import { callLLM } from "@/lib/ai/client";
import type { TutorContext, TutorPolicy, TutorTurnResult } from "./types";

export const socraticPolicy: TutorPolicy = {
  key: "socratic",
  async generateTurn(ctx: TutorContext): Promise<TutorTurnResult> {
    const priorHintLevel = (ctx.priorState?.hintLevel as number | undefined) ?? 0;

    const result = await callLLM(ctx.modelConfig, {
      messages: [{ role: "system", content: ctx.systemPrompt }, ...ctx.history],
      seed: ctx.seed,
    });

    return {
      content: result.content,
      metadata: { hintLevel: priorHintLevel + 1 },
      usage: result.usage,
      costUsd: result.costUsd,
    };
  },
};
