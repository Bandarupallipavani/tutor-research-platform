import Groq from "groq-sdk";
import { LLMCallOptions, LLMProvider, LLMProviderError, LLMResult } from "../types";

export class GroqProvider implements LLMProvider {
  readonly name = "GROQ";
  private client: Groq;

  constructor(apiKey: string) {
    this.client = new Groq({ apiKey });
  }

  async complete(modelName: string, options: LLMCallOptions): Promise<LLMResult> {
    try {
      const response = await this.client.chat.completions.create({
        model: modelName,
        messages: options.messages.map((m) => ({ role: m.role, content: m.content })),
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        seed: options.seed,
        response_format: options.jsonMode ? { type: "json_object" } : undefined,
      });

      const choice = response.choices[0];
      return {
        content: choice?.message?.content ?? "",
        usage: {
          inputTokens: response.usage?.prompt_tokens ?? 0,
          outputTokens: response.usage?.completion_tokens ?? 0,
          totalTokens: response.usage?.total_tokens ?? 0,
        },
        model: response.model,
        provider: this.name,
        retries: 0,
      };
    } catch (err) {
      throw new LLMProviderError(
        err instanceof Error ? err.message : "Groq request failed",
        this.name,
        err
      );
    }
  }
}
