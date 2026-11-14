import type { ModelConfiguration } from "@prisma/client";
import { callLLM } from "@/lib/ai/client";
import type { ChatMessage } from "@/lib/ai/types";
import { STUDENT_PROMPTS } from "./prompts";

export interface StudentContext {
  modelConfig: ModelConfiguration;
  /** Full system prompt for this student profile (shared base + profile specifics, from StudentProfile.systemPrompt). */
  systemPrompt: string;
  /** Conversation so far, from the student's point of view: tutor turns are "user", the student's own prior turns are "assistant". */
  history: ChatMessage[];
  seed?: number;
}

export interface StudentTurnResult {
  content: string;
  usage: { inputTokens: number; outputTokens: number; totalTokens: number };
  costUsd: number;
}

export async function runStudentTurn(ctx: StudentContext): Promise<StudentTurnResult> {
  const result = await callLLM(ctx.modelConfig, {
    messages: [{ role: "system", content: ctx.systemPrompt }, ...ctx.history],
    seed: ctx.seed,
  });
  return { content: result.content, usage: result.usage, costUsd: result.costUsd };
}

export { STUDENT_PROMPTS };
