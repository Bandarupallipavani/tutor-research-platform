export const DEFAULT_DAILY_MESSAGES = 50;
/** Audio is cheaper than a tutor reply, and one spoken reply can take several requests. */
const VOICE_PER_MESSAGE = 4;

export type AiUseKind = "message" | "voice";

/** Reads STUDENT_DAILY_AI_LIMIT. Anything that isn't a whole number of 0 or more falls back to the default, never to "no limit". */
export function dailyAiLimit(kind: AiUseKind): number {
  const raw = process.env.STUDENT_DAILY_AI_LIMIT?.trim() ?? "";
  const messages = /^\d+$/.test(raw) ? Number(raw) : DEFAULT_DAILY_MESSAGES;
  return kind === "voice" ? messages * VOICE_PER_MESSAGE : messages;
}
