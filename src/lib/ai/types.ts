export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface LLMCallOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Deterministic seed, honored by providers that support it (OpenAI, Groq). */
  seed?: number;
  /** When set, the provider is asked to return raw JSON (used by the judge). */
  jsonMode?: boolean;
  timeoutMs?: number;
}

export interface LLMUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface LLMResult {
  content: string;
  usage: LLMUsage;
  model: string;
  provider: string;
  /** Number of retry attempts consumed before this result was produced. */
  retries: number;
}

export class LLMProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = "LLMProviderError";
  }
}

export interface LLMProvider {
  readonly name: string;
  complete(modelName: string, options: LLMCallOptions): Promise<LLMResult>;
}
