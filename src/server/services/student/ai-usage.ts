import { prisma } from "@/lib/db/prisma";
import { AuthError, isStudent } from "@/lib/auth/guard";
import type { SessionPayload } from "@/lib/auth/session";
import { dailyAiLimit, type AiUseKind } from "@/lib/student/ai-limits";

function limitMessage(kind: AiUseKind, limit: number): string {
  return kind === "message"
    ? `You've used all ${limit} tutor messages for today. Lessons and quizzes are still open, and you can chat with the tutor again tomorrow.`
    : "You've reached today's limit for AI voice.";
}

/**
 * Runs `request` if the student has allowance left today (UTC), and gives the allowance back if it fails. Staff aren't
 * limited. Counted in its own table, not from saved messages, so deleting a chat doesn't restore the allowance. The
 * count goes up before the AI call, so parallel requests can't slip past the limit.
 */
export async function withDailyAiLimit<T>(session: SessionPayload, kind: AiUseKind, request: () => Promise<T>): Promise<T> {
  if (!isStudent(session.role)) return request();

  const limit = dailyAiLimit(kind);
  const key = { userId: session.userId, day: new Date().toISOString().slice(0, 10), kind };
  const giveBack = () => prisma.studentAiUsage.update({ where: { userId_day_kind: key }, data: { count: { decrement: 1 } } });

  const { count } = await prisma.studentAiUsage.upsert({
    where: { userId_day_kind: key },
    create: { ...key, count: 1 },
    update: { count: { increment: 1 } },
  });
  if (count > limit) {
    await giveBack();
    throw new AuthError(limitMessage(kind, limit), 429);
  }
  try {
    return await request();
  } catch (error) {
    await giveBack();
    throw error;
  }
}
