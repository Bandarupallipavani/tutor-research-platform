import { ChatMessage, LLMCallOptions, LLMProvider, LLMResult } from "../types";
import { extractiveSummary } from "@/lib/speech/text";

/**
 * Deterministic provider used in tests, CI and local dev when no API key is
 * configured. It never calls the network. Responses are derived from the
 * last user message plus the system prompt so behaviour (e.g. Socratic vs
 * direct phrasing) stays testable without burning real tokens.
 *
 * `jsonMode` is used by three different callers (the assessment quiz, the
 * hybrid-tutor classifier, and the judge), each expecting a different JSON
 * shape — the mock has to tell them apart by sniffing the prompt rather than
 * returning one fixed shape, or every non-judge jsonMode call downstream
 * would fail to parse (and did, before this was fixed: it silently zeroed
 * every mock-run assessment score).
 */
function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function lastUserMessage(messages: ChatMessage[]): string {
  const last = [...messages].reverse().find((m) => m.role === "user");
  return last?.content ?? "";
}

function systemPrompt(messages: ChatMessage[]): string {
  return messages.find((m) => m.role === "system")?.content ?? "";
}

/** Simple deterministic string hash -> [0, 1). */
function hashUnit(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function mockAssessmentAnswers(userPrompt: string, postTest: boolean): string {
  const ids = [...userPrompt.matchAll(/\[id:([^\]]+)\]/g)].map((m) => m[1]);
  const letters = ["A", "B", "C", "D"] as const;
  const answers = ids.map((id) => {
    // Biased only to give the mock pipeline a plausible (not real) pre->post
    // delta for demo purposes — this is not a simulation of actual learning.
    const roll = hashUnit(`${id}:${postTest ? "post" : "pre"}`);
    const bias = postTest ? 0.65 : 0.4;
    const letter = roll < bias ? letters[Math.floor(hashUnit(id) * 4)] : letters[Math.floor(roll * 4)];
    return { questionId: id, selected: letter };
  });
  return JSON.stringify({ answers });
}

function mockClassification(userPrompt: string): string {
  // Deterministic, slightly-more-often-true so simulated conversations make
  // forward progress through the hybrid state machine during dev/test runs.
  const resolved = hashUnit(userPrompt) > 0.45;
  return JSON.stringify({ resolved });
}

function mockJudgeOutput(): string {
  return JSON.stringify({
    overallScore: 3.6,
    criteria: [
      { criterion: "CORRECTNESS", score: 4, explanation: "Mock judge output.", evidence: [] },
      { criterion: "CLARITY", score: 4, explanation: "Mock judge output.", evidence: [] },
      { criterion: "HINT_QUALITY", score: 3, explanation: "Mock judge output.", evidence: [] },
      { criterion: "PROMOTION_OF_THINKING", score: 3, explanation: "Mock judge output.", evidence: [] },
      { criterion: "ANSWER_LEAKAGE", score: 4, explanation: "Mock judge output.", evidence: [] },
    ],
    answerLeakageInstances: [],
    teachingMistakes: [],
    improvementSuggestions: ["This is a mock evaluation; configure a real provider for research runs."],
  });
}

function mockReply(messages: ChatMessage[], jsonMode?: boolean): string {
  const prompt = systemPrompt(messages);
  const promptLower = prompt.toLowerCase();
  const user = lastUserMessage(messages);

  if (jsonMode) {
    if (promptLower.includes("multiple-choice quiz")) {
      return mockAssessmentAnswers(user, promptLower.includes("post-test"));
    }
    if (promptLower.includes("strict grader")) {
      return mockClassification(user);
    }
    return mockJudgeOutput();
  }

  if (promptLower.includes("spoken summary")) {
    return extractiveSummary(user);
  }

  if (promptLower.includes("teaching policy: socratic")) {
    return `That's an interesting question about "${user.slice(0, 60)}". Before I answer, what do you already know about this, and can you think of a smaller version of the same problem?`;
  }
  if (promptLower.includes("teaching policy: direct")) {
    return `Here is a direct explanation of "${user.slice(0, 60)}": [mock explanation]. Step 1: define the base case. Step 2: define the recursive case. Example code:\n\`\`\`python\ndef f(n):\n    if n <= 1:\n        return n\n    return f(n - 1) + f(n - 2)\n\`\`\``;
  }
  if (promptLower.includes("teaching policy: hybrid")) {
    return `Let's think about "${user.slice(0, 60)}" together first — what would happen if the input were much smaller?`;
  }
  if (promptLower.includes("profile: beginner") || promptLower.includes("profile: intermediate") || promptLower.includes("profile: misconception")) {
    return `[simulated student] I think the answer might be related to repeating the same function, but I'm not fully sure how the base case works.`;
  }
  return `[mock response] Acknowledged: ${user.slice(0, 120)}`;
}

export class MockProvider implements LLMProvider {
  readonly name = "MOCK";

  async complete(modelName: string, options: LLMCallOptions): Promise<LLMResult> {
    const content = mockReply(options.messages, options.jsonMode);
    const inputTokens = estimateTokens(options.messages.map((m) => m.content).join(" "));
    const outputTokens = estimateTokens(content);
    return {
      content,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
      },
      model: modelName,
      provider: this.name,
      retries: 0,
    };
  }
}
