import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { runConversation } from "./conversation-runner";
import { runAssessment } from "@/server/services/assessment/score";
import { evaluateConversation } from "@/server/services/judge/evaluate";
import { computeMetrics } from "./metrics";
import type { ExperimentConfig } from "@/lib/validation/experiment";

function forceMock(): boolean {
  return process.env.LLM_FORCE_MOCK === "true";
}

function hasApiKeyFor(provider: string): boolean {
  if (provider === "OPENAI") return !!process.env.OPENAI_API_KEY;
  if (provider === "GEMINI") return !!process.env.GOOGLE_GEMINI_API_KEY;
  if (provider === "GROQ") return !!process.env.GROQ_API_KEY;
  return true;
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/**
 * The student's first message in a per-question conversation: the item as they saw it on the pretest plus the
 * answer they chose. Correctness is never included — neither the student nor the tutor is told the answer key.
 */
export function openingMessageFor(question: { text: string; options: { text: string }[] }, selectedLetter: string | null): string {
  const options = question.options.map((o, i) => `${LETTERS[i]}. ${o.text}`).join("\n");
  const choice = selectedLetter ? `I picked ${selectedLetter}, but I'm not sure that's right.` : "I wasn't sure what to pick.";
  return `I'm working on this practice question about recursion:\n\n${question.text}\n${options}\n\n${choice} Can you help me understand it?`;
}

async function log(runId: string, level: "info" | "warn" | "error", message: string, metadata?: Record<string, unknown>) {
  await prisma.experimentRunLog.create({
    data: { runId, level, message, metadata: metadata as Prisma.InputJsonValue | undefined },
  });
}

/**
 * Executes the full pipeline for a single ExperimentRun: pretest →
 * tutoring conversation → posttest → judge evaluation → metrics. Any
 * failure at any step marks the run FAILED with the error recorded, rather
 * than leaving it stuck in an intermediate status or silently dropping data
 * already produced (pretest/conversation/posttest rows already written
 * stay in the database even if a later step fails).
 */
export async function executeExperimentRun(runId: string): Promise<void> {
  const run = await prisma.experimentRun.findUniqueOrThrow({
    where: { id: runId },
    include: {
      experiment: true,
      tutorAgent: true,
      promptVersion: true,
      studentProfile: { include: { studentAgent: true } },
      modelConfig: true,
      question: { include: { options: { orderBy: { order: "asc" } } } },
    },
  });

  const config = run.experiment.config as unknown as ExperimentConfig;
  // Per-question protocol is decided by the run itself (it was expanded with a question), not re-read from config.
  const questionIds = run.questionId ? [run.questionId] : undefined;
  let totalUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  let totalCostUsd = 0;

  if (run.modelConfig.provider !== "MOCK" && (forceMock() || !hasApiKeyFor(run.modelConfig.provider))) {
    await log(
      runId,
      "warn",
      `ModelConfiguration "${run.modelConfig.displayName}" (${run.modelConfig.provider}) ${forceMock() ? "is overridden by LLM_FORCE_MOCK" : "has no API key configured"} — this run will actually execute on the MOCK provider, not ${run.modelConfig.provider}. Its results are not valid research data.`
    );
  }

  try {
    await prisma.experimentRun.update({
      where: { id: runId },
      data: { status: "RUNNING_PRETEST", startedAt: run.startedAt ?? new Date(), attemptCount: { increment: 1 } },
    });
    await log(runId, "info", "Starting pre-test");

    const pre = await runAssessment({
      experimentRunId: runId,
      phase: "PRE",
      studentSystemPrompt: run.studentProfile.systemPrompt,
      modelConfig: run.modelConfig,
      questionIds,
      seed: run.seed ?? undefined,
    });
    totalUsage = addUsage(totalUsage, pre.usage);
    totalCostUsd += pre.costUsd;

    await prisma.experimentRun.update({ where: { id: runId }, data: { status: "RUNNING_CONVERSATION" } });
    await log(runId, "info", "Starting tutoring conversation");

    const conversation = await runConversation({
      experimentRunId: runId,
      tutorAgent: run.tutorAgent,
      promptVersion: run.promptVersion,
      studentProfile: run.studentProfile,
      // The experiment's temperature applies to the conversation; tests and the judge use their own fixed values.
      modelConfig: { ...run.modelConfig, temperature: run.temperature },
      maxTurnPairs: config.maxTurnPairs ?? 6,
      openingStudentMessage: run.question ? openingMessageFor(run.question, pre.responses[0]?.selectedLetter ?? null) : undefined,
      seed: run.seed ?? undefined,
    });
    totalUsage = addUsage(totalUsage, conversation.totalUsage);
    totalCostUsd += conversation.totalCostUsd;

    await prisma.experimentRun.update({ where: { id: runId }, data: { status: "RUNNING_POSTTEST" } });
    await log(runId, "info", "Starting post-test");

    const post = await runAssessment({
      experimentRunId: runId,
      phase: "POST",
      studentSystemPrompt: run.studentProfile.systemPrompt,
      modelConfig: run.modelConfig,
      conversationTranscript: conversation.transcriptText,
      questionIds,
      seed: run.seed ?? undefined,
    });
    totalUsage = addUsage(totalUsage, post.usage);
    totalCostUsd += post.costUsd;

    await prisma.experimentRun.update({ where: { id: runId }, data: { status: "RUNNING_JUDGE" } });
    await log(runId, "info", "Starting judge evaluation");

    const judgeModelConfigId = config.judgeModelConfigId ?? run.modelConfigId;
    const judge = await evaluateConversation(conversation.conversationId, judgeModelConfigId);
    totalUsage = addUsage(totalUsage, judge.usage);
    totalCostUsd += judge.costUsd;

    const tutorMessages = await prisma.conversationMessage.findMany({
      where: { conversationId: conversation.conversationId, role: "TUTOR" },
    });
    const studentMessages = await prisma.conversationMessage.findMany({
      where: { conversationId: conversation.conversationId, role: "STUDENT" },
    });

    const metrics = computeMetrics({
      tutorKey: run.tutorAgent.key,
      preCount: pre.attempt.score,
      postCount: post.attempt.score,
      totalQuestions: pre.attempt.totalQuestions,
      tutorMessages,
      studentMessages,
      judgeCriterionScores: judge.evaluation.criterionScores,
      judgeOverallScore: judge.evaluation.overallScore,
    });

    await prisma.experimentMetrics.create({
      data: {
        experimentId: run.experimentId,
        experimentRunId: runId,
        ...metrics,
      },
    });

    await prisma.experimentRun.update({
      where: { id: runId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        totalTokensUsed: totalUsage.totalTokens,
        costUsd: totalCostUsd,
      },
    });
    await log(runId, "info", "Run completed", { totalUsage, totalCostUsd });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    await prisma.experimentRun.update({
      where: { id: runId },
      data: {
        status: "FAILED",
        errorMessage: message,
        totalTokensUsed: totalUsage.totalTokens,
        costUsd: totalCostUsd,
      },
    });
    await log(runId, "error", `Run failed: ${message}`);
    throw err;
  }
}

export async function retryExperimentRun(runId: string): Promise<void> {
  await prisma.experimentRun.update({
    where: { id: runId },
    data: { status: "PENDING", errorMessage: null },
  });
  await log(runId, "info", "Run queued for retry");
  await executeExperimentRun(runId);
}

function addUsage(
  a: { inputTokens: number; outputTokens: number; totalTokens: number },
  b: { inputTokens: number; outputTokens: number; totalTokens: number }
) {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    totalTokens: a.totalTokens + b.totalTokens,
  };
}
