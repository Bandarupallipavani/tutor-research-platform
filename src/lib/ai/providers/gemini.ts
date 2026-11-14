import { GoogleGenerativeAI } from "@google/generative-ai";
import { ChatMessage, LLMCallOptions, LLMProvider, LLMProviderError, LLMResult } from "../types";

function splitSystemPrompt(messages: ChatMessage[]) {
  const systemParts = messages.filter((m) => m.role === "system").map((m) => m.content);
  const rest = messages.filter((m) => m.role !== "system");
  return { systemInstruction: systemParts.join("\n\n"), rest };
}

export class GeminiProvider implements LLMProvider {
  readonly name = "GEMINI";
  private client: GoogleGenerativeAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenerativeAI(apiKey);
  }

  async complete(modelName: string, options: LLMCallOptions): Promise<LLMResult> {
    try {
      const { systemInstruction, rest } = splitSystemPrompt(options.messages);
      const model = this.client.getGenerativeModel({
        model: modelName,
        systemInstruction: systemInstruction || undefined,
        generationConfig: {
          temperature: options.temperature,
          maxOutputTokens: options.maxTokens,
          responseMimeType: options.jsonMode ? "application/json" : undefined,
        },
      });

      // Gemini uses "model" instead of "assistant" and requires history to
      // end before the final user turn, which is sent as the prompt.
      const history = rest.slice(0, -1).map((m) => ({
        role: m.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: [{ text: m.content }],
      }));
      const finalMessage = rest[rest.length - 1]?.content ?? "";

      const chat = model.startChat({ history });
      const result = await chat.sendMessage(finalMessage);
      const response = result.response;

      return {
        content: response.text(),
        usage: {
          inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
          totalTokens: response.usageMetadata?.totalTokenCount ?? 0,
        },
        model: modelName,
        provider: this.name,
        retries: 0,
      };
    } catch (err) {
      throw new LLMProviderError(
        err instanceof Error ? err.message : "Gemini request failed",
        this.name,
        err
      );
    }
  }
}
