import { z } from "zod";
import { callLLM } from "@/lib/ai/client";
import type { TutorContext, TutorPolicy, TutorTurnResult } from "./types";

/**
 * Explicit state machine for the Hybrid Adaptive tutor. The strategy switch
 * is a *code* decision, not something left to the model's judgment inside a
 * prompt: we classify the student's last response with a small, deterministic
 * (temperature 0) LLM call, update `HybridState`, and only then tell the main
 * generation call — via an explicit control instruction — whether to ask
 * another Socratic question, give the one-time direct explanation, or verify
 * understanding after that explanation.
 */
export interface HybridState {
  stepIndex: number;
  failedAttemptsOnStep: number;
  awaitingUnderstandingCheck: boolean;
  lastAction: "initial" | "socratic_hint" | "direct_explanation" | "understanding_check" | "advanced";
}

const INITIAL_STATE: HybridState = {
  stepIndex: 0,
  failedAttemptsOnStep: 0,
  awaitingUnderstandingCheck: false,
  lastAction: "initial",
};

const classificationSchema = z.object({ resolved: z.boolean() });

interface ClassificationOutcome {
  resolved: boolean;
  usage: { inputTokens: number; outputTokens: number; totalTokens: number };
  costUsd: number;
}

async function classifyStudentResponse(
  ctx: TutorContext,
  question: "resolved_current_step" | "understood_direct_explanation"
): Promise<ClassificationOutcome> {
  const lastTutorMessage = [...ctx.history].reverse().find((m) => m.role === "assistant");
  const lastStudentMessage = [...ctx.history].reverse().find((m) => m.role === "user");

  const instruction =
    question === "resolved_current_step"
      ? `You are a strict grader, not a tutor. Given the tutor's last Socratic question/hint and the student's reply, decide whether the student's reply correctly resolves the concept being asked about (demonstrates correct understanding), even if phrased informally. Respond ONLY with JSON: {"resolved": true|false}.`
      : `You are a strict grader, not a tutor. Given the tutor's direct explanation and the student's reply, decide whether the student's reply shows they now understand the explanation. Respond ONLY with JSON: {"resolved": true|false}.`;

  const result = await callLLM(ctx.modelConfig, {
    messages: [
      { role: "system", content: instruction },
      { role: "user", content: `Tutor: ${lastTutorMessage?.content ?? "(none)"}\n\nStudent: ${lastStudentMessage?.content ?? "(none)"}` },
    ],
    temperature: 0,
    jsonMode: true,
    maxTokens: 50,
  });

  let resolved: boolean;
  try {
    const parsed = classificationSchema.parse(JSON.parse(result.content));
    resolved = parsed.resolved;
  } catch {
    // If the classifier returns malformed JSON, fail safe: treat as "not yet
    // resolved" rather than silently guessing, so the state machine still
    // makes forward progress through the normal failed-attempt path.
    resolved = false;
  }
  return { resolved, usage: result.usage, costUsd: result.costUsd };
}

export const hybridPolicy: TutorPolicy = {
  key: "hybrid",
  async generateTurn(ctx: TutorContext): Promise<TutorTurnResult> {
    const prior = (ctx.priorState as HybridState | undefined) ?? INITIAL_STATE;
    // The opening turn is "the tutor hasn't spoken yet", not "the student hasn't": when the student opens with a
    // question (student chats, the per-question research protocol), that question isn't an attempt at an answer
    // and must not be graded as a failure.
    const isOpeningTurn = !ctx.history.some((m) => m.role === "assistant");

    let next: HybridState = { ...prior };
    let controlInstruction: string;
    let classificationUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
    let classificationCostUsd = 0;

    if (isOpeningTurn) {
      next = { ...INITIAL_STATE };
      controlInstruction = ctx.history.some((m) => m.role === "user")
        ? "CONTROL: This is your first reply. Respond to what the student brought to you with a Socratic guiding question — do not give the answer."
        : "CONTROL: This is the opening turn. Ask an initial Socratic guiding question to start the topic.";
    } else if (prior.awaitingUnderstandingCheck) {
      const { resolved: understood, usage, costUsd } = await classifyStudentResponse(ctx, "understood_direct_explanation");
      classificationUsage = usage;
      classificationCostUsd = costUsd;
      if (understood) {
        next = {
          stepIndex: prior.stepIndex + 1,
          failedAttemptsOnStep: 0,
          awaitingUnderstandingCheck: false,
          lastAction: "advanced",
        };
        controlInstruction =
          "CONTROL: The student confirmed understanding of the direct explanation. Return to Socratic mode and ask a guiding question about the next step.";
      } else {
        // Safety valve: don't loop forever on one step — move on, but note it.
        next = {
          stepIndex: prior.stepIndex + 1,
          failedAttemptsOnStep: 0,
          awaitingUnderstandingCheck: false,
          lastAction: "advanced",
        };
        controlInstruction =
          "CONTROL: The student still seems unsure after the direct explanation, but we are moving on to avoid repeating the same explanation indefinitely. Briefly acknowledge the remaining uncertainty, then return to Socratic mode on the next step.";
      }
    } else {
      const { resolved, usage, costUsd } = await classifyStudentResponse(ctx, "resolved_current_step");
      classificationUsage = usage;
      classificationCostUsd = costUsd;
      if (resolved) {
        next = {
          stepIndex: prior.stepIndex + 1,
          failedAttemptsOnStep: 0,
          awaitingUnderstandingCheck: false,
          lastAction: "advanced",
        };
        controlInstruction = "CONTROL: The student resolved the current step correctly. Ask a guiding Socratic question about the next step.";
      } else {
        const failedAttempts = prior.failedAttemptsOnStep + 1;
        if (failedAttempts >= 2) {
          next = {
            stepIndex: prior.stepIndex,
            failedAttemptsOnStep: 0,
            awaitingUnderstandingCheck: true,
            lastAction: "direct_explanation",
          };
          controlInstruction =
            "CONTROL: The student has failed to resolve this step twice. Switch to a DIRECT, complete explanation of this specific step now (one turn only), then end with a follow-up question to verify understanding.";
        } else {
          next = {
            stepIndex: prior.stepIndex,
            failedAttemptsOnStep: failedAttempts,
            awaitingUnderstandingCheck: false,
            lastAction: "socratic_hint",
          };
          controlInstruction =
            "CONTROL: The student has not yet resolved this step. Stay in Socratic mode, but give a slightly more specific guiding hint than before — do not reveal the answer.";
        }
      }
    }

    const result = await callLLM(ctx.modelConfig, {
      messages: [
        { role: "system", content: ctx.systemPrompt },
        ...ctx.history,
        { role: "system", content: controlInstruction },
      ],
      seed: ctx.seed,
    });

    return {
      content: result.content,
      metadata: { ...next },
      usage: {
        inputTokens: result.usage.inputTokens + classificationUsage.inputTokens,
        outputTokens: result.usage.outputTokens + classificationUsage.outputTokens,
        totalTokens: result.usage.totalTokens + classificationUsage.totalTokens,
      },
      costUsd: result.costUsd + classificationCostUsd,
    };
  },
};
