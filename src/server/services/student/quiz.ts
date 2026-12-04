import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AuthError } from "@/lib/auth/guard";
import { answerEncouragement, quizEncouragement } from "@/lib/student/motivation";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function startQuiz(userId: string, input: { questionCount: number; category?: string }) {
  const pool = await prisma.assessmentQuestion.findMany({
    where: { isActive: true, ...(input.category ? { category: input.category } : {}) },
    select: { id: true },
  });
  if (pool.length === 0) throw new AuthError("No questions available for that topic yet", 400);

  const questionIds = shuffle(pool.map((q) => q.id)).slice(0, input.questionCount);
  return prisma.studentQuizAttempt.create({
    data: { userId, questionIds, questionCount: questionIds.length },
  });
}

async function getOwnedAttempt(userId: string, attemptId: string) {
  const attempt = await prisma.studentQuizAttempt.findUnique({
    where: { id: attemptId },
    include: { answers: { orderBy: { answeredAt: "asc" } } },
  });
  if (!attempt || attempt.userId !== userId) throw new AuthError("Quiz not found", 404);
  return attempt;
}

/** Questions are sent without `isCorrect`; the correct option and explanation are only revealed for already-answered questions. */
export async function getQuiz(userId: string, attemptId: string) {
  const attempt = await getOwnedAttempt(userId, attemptId);
  const questionIds = attempt.questionIds as string[];
  const questions = await prisma.assessmentQuestion.findMany({
    where: { id: { in: questionIds } },
    include: { options: { orderBy: { order: "asc" } } },
  });
  const byId = new Map(questions.map((q) => [q.id, q]));
  const answerByQuestion = new Map(attempt.answers.map((a) => [a.questionId, a]));

  return {
    id: attempt.id,
    questionCount: attempt.questionCount,
    score: attempt.score,
    completedAt: attempt.completedAt,
    questions: questionIds
      .map((id) => byId.get(id))
      .filter((q): q is NonNullable<typeof q> => !!q)
      .map((q) => {
        const answer = answerByQuestion.get(q.id);
        return {
          id: q.id,
          text: q.text,
          category: q.category,
          difficulty: q.difficulty,
          options: q.options.map((o) => ({ id: o.id, text: o.text })),
          result: answer
            ? {
                selectedOptionId: answer.selectedOptionId,
                isCorrect: answer.isCorrect,
                correctOptionId: q.options.find((o) => o.isCorrect)?.id ?? null,
                explanation: q.explanation,
              }
            : null,
        };
      }),
  };
}

export async function answerQuestion(
  userId: string,
  attemptId: string,
  input: { questionId: string; selectedOptionId: string; timeSpentSec: number }
) {
  const attempt = await getOwnedAttempt(userId, attemptId);
  const questionIds = attempt.questionIds as string[];
  if (!questionIds.includes(input.questionId)) throw new AuthError("That question isn't part of this quiz", 400);
  if (attempt.answers.some((a) => a.questionId === input.questionId)) throw new AuthError("Already answered", 409);

  const question = await prisma.assessmentQuestion.findUniqueOrThrow({
    where: { id: input.questionId },
    include: { options: true },
  });
  const selected = question.options.find((o) => o.id === input.selectedOptionId);
  if (!selected) throw new AuthError("That option doesn't belong to this question", 400);
  const correctOption = question.options.find((o) => o.isCorrect);

  const answeredCount = attempt.answers.length + 1;
  const completed = answeredCount >= attempt.questionCount;

  let updated;
  try {
    [, updated] = await prisma.$transaction([
      prisma.studentQuizAnswer.create({
        data: {
          attemptId,
          questionId: question.id,
          selectedOptionId: selected.id,
          isCorrect: selected.isCorrect,
          timeSpentSec: Math.max(0, Math.min(3600, Math.round(input.timeSpentSec))),
        },
      }),
      prisma.studentQuizAttempt.update({
        where: { id: attemptId },
        data: {
          score: selected.isCorrect ? { increment: 1 } : undefined,
          completedAt: completed ? new Date() : undefined,
        },
      }),
    ]);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new AuthError("Already answered", 409);
    throw err;
  }

  let correctStreak = 0;
  for (const a of [...attempt.answers.map((a) => a.isCorrect), selected.isCorrect].reverse()) {
    if (!a) break;
    correctStreak += 1;
  }

  let summary: { headline: string; message: string; scorePct: number } | null = null;
  if (completed) {
    const scorePct = Math.round((updated.score / attempt.questionCount) * 100);
    const previous = await prisma.studentQuizAttempt.findMany({
      where: { userId, completedAt: { not: null }, id: { not: attemptId } },
      select: { score: true, questionCount: true },
    });
    const previousBestPct = previous.length
      ? Math.max(...previous.map((p) => (p.questionCount ? (p.score / p.questionCount) * 100 : 0)))
      : null;
    summary = { ...quizEncouragement(scorePct, previousBestPct), scorePct };
  }

  return {
    isCorrect: selected.isCorrect,
    correctOptionId: correctOption?.id ?? null,
    explanation: question.explanation,
    encouragement: answerEncouragement(selected.isCorrect, correctStreak, answeredCount),
    correctStreak,
    score: updated.score,
    answeredCount,
    completed,
    summary,
  };
}

export function listQuizzes(userId: string) {
  return prisma.studentQuizAttempt.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take: 20,
    select: { id: true, questionCount: true, score: true, startedAt: true, completedAt: true },
  });
}
