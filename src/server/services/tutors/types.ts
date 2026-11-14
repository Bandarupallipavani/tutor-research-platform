import type { ModelConfiguration } from "@prisma/client";
import type { ChatMessage } from "@/lib/ai/types";

export interface TutorContext {
  modelConfig: ModelConfiguration;
  /** Fully assembled system prompt (shared base + policy-specific instructions), as stored on TutorPromptVersion. */
  systemPrompt: string;
  /** Prior turns, oldest first, NOT including the system prompt. */
  history: ChatMessage[];
  /** Metadata attached to the previous TUTOR message, used by stateful policies (Hybrid). */
  priorState?: Record<string, unknown>;
  seed?: number;
}

export interface TutorTurnResult {
  content: string;
  metadata: Record<string, unknown>;
  usage: { inputTokens: number; outputTokens: number; totalTokens: number };
  costUsd: number;
}

export interface TutorPolicy {
  key: "socratic" | "direct" | "hybrid";
  generateTurn(ctx: TutorContext): Promise<TutorTurnResult>;
}
