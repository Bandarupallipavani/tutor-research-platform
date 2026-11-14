import type { ModelConfiguration, ModelProvider } from "@prisma/client";
import { MockProvider } from "./providers/mock";
import { OpenAIProvider } from "./providers/openai";
import { GeminiProvider } from "./providers/gemini";
import { GroqProvider } from "./providers/groq";
import { LLMCallOptions, LLMProvider, LLMResult } from "./types";
import { withRetry } from "./retry";

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_ATTEMPTS = 3;

function forceMock(): boolean {
  return process.env.LLM_FORCE_MOCK === "true";
}

function buildProvider(provider: ModelProvider): LLMProvider {
  if (forceMock()) return new MockProvider();

  switch (provider) {
    case "OPENAI": {
      const key = process.env.OPENAI_API_KEY;
      return key ? new OpenAIProvider(key) : new MockProvider();
    }
    case "GEMINI": {
      const key = process.env.GOOGLE_GEMINI_API_KEY;
      return key ? new GeminiProvider(key) : new MockProvider();
    }
    case "GROQ": {
      const key = process.env.GROQ_API_KEY;
      return key ? new GroqProvider(key) : new MockProvider();
    }
    case "MOCK":
    default:
      return new MockProvider();
  }
}

export interface CallLLMResult extends LLMResult {
  costUsd: number;
}

/**
 * Provider-independent entry point used by tutor agents, student agents and
 * the judge. Swapping models/providers never requires touching business
 * logic — only the ModelConfiguration row passed in here changes.
 */
export async function callLLM(
  modelConfig: Pick<
    ModelConfiguration,
    "provider" | "modelName" | "temperature" | "maxTokens" | "costPerInputToken" | "costPerOutputToken"
  >,
  options: Omit<LLMCallOptions, "temperature" | "maxTokens"> &
    Partial<Pick<LLMCallOptions, "temperature" | "maxTokens">>
): Promise<CallLLMResult> {
  const provider = buildProvider(modelConfig.provider);

  const { result, retries } = await withRetry(
    () =>
      provider.complete(modelConfig.modelName, {
        ...options,
        temperature: options.temperature ?? modelConfig.temperature,
        maxTokens: options.maxTokens ?? modelConfig.maxTokens,
        timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      }),
    {
      attempts: DEFAULT_ATTEMPTS,
      baseDelayMs: 500,
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      providerName: provider.name,
    }
  );

  const costUsd =
    result.usage.inputTokens * modelConfig.costPerInputToken +
    result.usage.outputTokens * modelConfig.costPerOutputToken;

  return { ...result, retries, costUsd };
}

export { MockProvider, OpenAIProvider, GeminiProvider, GroqProvider };
export * from "./types";
