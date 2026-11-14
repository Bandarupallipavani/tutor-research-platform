import { callLLM } from "@/lib/ai/client";
import type { TutorContext, TutorPolicy, TutorTurnResult } from "./types";

export const directPolicy: TutorPolicy = {
  key: "direct",
  async generateTurn(ctx: TutorContext): Promise<TutorTurnResult> {
    const result = await callLLM(ctx.modelConfig, {
      messages: [{ role: "system", content: ctx.systemPrompt }, ...ctx.history],
      seed: ctx.seed,
    });

    return {
      content: result.content,
      metadata: {},
      usage: result.usage,
      costUsd: result.costUsd,
    };
  },
};
