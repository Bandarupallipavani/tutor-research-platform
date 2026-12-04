import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ModelConfiguration } from "@prisma/client";
import type { TutorContext } from "../types";

const callLLMMock = vi.fn();
vi.mock("@/lib/ai/client", () => ({
  callLLM: (...args: unknown[]) => callLLMMock(...args),
}));

// Imported after the mock so hybrid.ts picks up the mocked callLLM.
const { hybridPolicy } = await import("../hybrid");

const modelConfig = {
  id: "m1",
  provider: "MOCK",
  modelName: "mock",
  temperature: 0.7,
  maxTokens: 512,
  costPerInputToken: 0,
  costPerOutputToken: 0,
} as unknown as ModelConfiguration;

const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };

function mockClassification(resolved: boolean) {
  callLLMMock.mockImplementationOnce(async () => ({
    content: JSON.stringify({ resolved }),
    usage,
    model: "mock",
    provider: "MOCK",
    retries: 0,
    costUsd: 0,
  }));
}

function mockGeneration(content = "tutor turn") {
  callLLMMock.mockImplementationOnce(async () => ({
    content,
    usage,
    model: "mock",
    provider: "MOCK",
    retries: 0,
    costUsd: 0,
  }));
}

function baseCtx(overrides: Partial<TutorContext> = {}): TutorContext {
  return {
    modelConfig,
    systemPrompt: "system",
    history: [],
    ...overrides,
  };
}

beforeEach(() => {
  callLLMMock.mockReset();
});

describe("hybridPolicy state machine", () => {
  it("opening turn (no student reply yet) starts at the initial state with no classification call", async () => {
    mockGeneration("Let's start with a question.");
    const result = await hybridPolicy.generateTurn(baseCtx({ history: [] }));

    expect(callLLMMock).toHaveBeenCalledTimes(1); // only the generation call, no classification
    expect(result.metadata).toMatchObject({ stepIndex: 0, failedAttemptsOnStep: 0, awaitingUnderstandingCheck: false, lastAction: "initial" });
  });

  it("does not grade a student's opening question as a failed attempt when the student speaks first", async () => {
    mockGeneration("Good question — what do you think happens first?");
    const result = await hybridPolicy.generateTurn(baseCtx({ history: [{ role: "user", content: "What is recursion?" }] }));

    expect(callLLMMock).toHaveBeenCalledTimes(1); // no classification of the opening question
    expect(result.metadata).toMatchObject({ failedAttemptsOnStep: 0, lastAction: "initial" });
    const generationMessages = callLLMMock.mock.calls[0][1].messages as { role: string; content: string }[];
    expect(generationMessages.at(-1)?.content).toContain("first reply");
  });

  it("stays in Socratic mode with an incremented failedAttemptsOnStep after one unresolved attempt", async () => {
    mockClassification(false); // not resolved
    mockGeneration("Try again, here's a hint.");

    const result = await hybridPolicy.generateTurn(
      baseCtx({
        history: [
          { role: "assistant", content: "What's the base case?" },
          { role: "user", content: "I don't know." },
        ],
        priorState: { stepIndex: 0, failedAttemptsOnStep: 0, awaitingUnderstandingCheck: false, lastAction: "initial" },
      })
    );

    expect(result.metadata).toMatchObject({
      stepIndex: 0,
      failedAttemptsOnStep: 1,
      awaitingUnderstandingCheck: false,
      lastAction: "socratic_hint",
    });
  });

  it("switches to direct_explanation after two failed attempts on the same step", async () => {
    mockClassification(false); // second failure
    mockGeneration("Here is the direct explanation.");

    const result = await hybridPolicy.generateTurn(
      baseCtx({
        history: [
          { role: "assistant", content: "hint 2" },
          { role: "user", content: "still don't get it" },
        ],
        priorState: { stepIndex: 0, failedAttemptsOnStep: 1, awaitingUnderstandingCheck: false, lastAction: "socratic_hint" },
      })
    );

    expect(result.metadata).toMatchObject({
      stepIndex: 0,
      failedAttemptsOnStep: 0,
      awaitingUnderstandingCheck: true,
      lastAction: "direct_explanation",
    });

    // The control instruction passed to the generation call must tell the
    // model to switch to a direct explanation — this is the "explicit state
    // management, not just a prompt" requirement: the switch decision is
    // made in code before the generation call, not left to model judgment.
    const generationCallArgs = callLLMMock.mock.calls[1][1];
    const controlMessage = generationCallArgs.messages[generationCallArgs.messages.length - 1];
    expect(controlMessage.content).toMatch(/DIRECT/);
  });

  it("advances stepIndex and resets failedAttemptsOnStep when understanding is confirmed after a direct explanation", async () => {
    mockClassification(true); // understood
    mockGeneration("Great, let's move to the next step.");

    const result = await hybridPolicy.generateTurn(
      baseCtx({
        history: [
          { role: "assistant", content: "direct explanation + check" },
          { role: "user", content: "oh I get it now" },
        ],
        priorState: { stepIndex: 0, failedAttemptsOnStep: 0, awaitingUnderstandingCheck: true, lastAction: "direct_explanation" },
      })
    );

    expect(result.metadata).toMatchObject({
      stepIndex: 1,
      failedAttemptsOnStep: 0,
      awaitingUnderstandingCheck: false,
      lastAction: "advanced",
    });
  });

  it("safety valve: still advances (rather than looping forever) when understanding is not confirmed after the check", async () => {
    mockClassification(false); // still not understood
    mockGeneration("Let's move on anyway.");

    const result = await hybridPolicy.generateTurn(
      baseCtx({
        history: [
          { role: "assistant", content: "direct explanation + check" },
          { role: "user", content: "still confused" },
        ],
        priorState: { stepIndex: 0, failedAttemptsOnStep: 0, awaitingUnderstandingCheck: true, lastAction: "direct_explanation" },
      })
    );

    expect(result.metadata).toMatchObject({
      stepIndex: 1,
      failedAttemptsOnStep: 0,
      awaitingUnderstandingCheck: false,
      lastAction: "advanced",
    });
  });

  it("resolving the current step on the first attempt advances immediately without ever hitting direct_explanation", async () => {
    mockClassification(true);
    mockGeneration("Correct! Next question.");

    const result = await hybridPolicy.generateTurn(
      baseCtx({
        history: [
          { role: "assistant", content: "What's the base case?" },
          { role: "user", content: "It's the case that stops recursion." },
        ],
        priorState: { stepIndex: 0, failedAttemptsOnStep: 0, awaitingUnderstandingCheck: false, lastAction: "initial" },
      })
    );

    expect(result.metadata.lastAction).toBe("advanced");
    expect(result.metadata.stepIndex).toBe(1);
  });

  it("sums classification + generation usage and cost into the returned result", async () => {
    callLLMMock.mockImplementationOnce(async () => ({
      content: JSON.stringify({ resolved: false }),
      usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
      model: "mock",
      provider: "MOCK",
      retries: 0,
      costUsd: 0.01,
    }));
    callLLMMock.mockImplementationOnce(async () => ({
      content: "a hint",
      usage: { inputTokens: 20, outputTokens: 8, totalTokens: 28 },
      model: "mock",
      provider: "MOCK",
      retries: 0,
      costUsd: 0.02,
    }));

    const result = await hybridPolicy.generateTurn(
      baseCtx({
        history: [
          { role: "assistant", content: "hint" },
          { role: "user", content: "nope" },
        ],
        priorState: { stepIndex: 0, failedAttemptsOnStep: 0, awaitingUnderstandingCheck: false, lastAction: "initial" },
      })
    );

    expect(result.usage).toEqual({ inputTokens: 30, outputTokens: 13, totalTokens: 43 });
    expect(result.costUsd).toBeCloseTo(0.03, 5);
  });

  it("falls back to 'not resolved' when the classifier returns malformed JSON, rather than throwing", async () => {
    callLLMMock.mockImplementationOnce(async () => ({
      content: "not valid json {{{",
      usage,
      model: "mock",
      provider: "MOCK",
      retries: 0,
      costUsd: 0,
    }));
    mockGeneration("Let's try a different approach.");

    const result = await hybridPolicy.generateTurn(
      baseCtx({
        history: [
          { role: "assistant", content: "hint" },
          { role: "user", content: "nope" },
        ],
        priorState: { stepIndex: 0, failedAttemptsOnStep: 0, awaitingUnderstandingCheck: false, lastAction: "initial" },
      })
    );

    // Malformed classification -> treated as unresolved -> failedAttemptsOnStep increments.
    expect(result.metadata).toMatchObject({ failedAttemptsOnStep: 1, lastAction: "socratic_hint" });
  });
});
