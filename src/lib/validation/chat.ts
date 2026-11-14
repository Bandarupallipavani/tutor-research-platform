import { z } from "zod";

export const chatMessageSchema = z.object({
  role: z.enum(["system", "user", "assistant"]),
  content: z.string(),
});

export const tutorChatSchema = z.object({
  tutorKey: z.enum(["socratic", "direct", "hybrid"]),
  history: z.array(chatMessageSchema),
  priorState: z.record(z.string(), z.unknown()).optional(),
  modelConfigId: z.string().optional(),
});
