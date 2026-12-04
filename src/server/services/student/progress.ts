import { prisma } from "@/lib/db/prisma";
import {
  categoryLabel,
  computeAchievements,
  computeStreak,
  dailyGoalMessage,
  localDateKey,
  longestCorrectRun,
  shiftDateKey,
} from "@/lib/student/motivation";

const ACTIVITY_WINDOW_DAYS = 14;

export async function getStudentProgress(userId: string, timeZone: string) {
  const [answers, attempts, chatMessages, preference, categories, lastChat] = await Promise.all([
    prisma.studentQuizAnswer.findMany({
      where: { attempt: { userId } },
      orderBy: { answeredAt: "asc" },
      select: { isCorrect: true, answeredAt: true, question: { select: { category: true } } },
    }),
    prisma.studentQuizAttempt.findMany({
      where: { userId, completedAt: { not: null } },
      orderBy: { completedAt: "asc" },
      select: { id: true, score: true, questionCount: true, completedAt: true },
    }),
    prisma.studentChatMessage.findMany({
      where: { role: "USER", chat: { userId } },
      select: { createdAt: true },
    }),
    prisma.studentPreference.findUnique({ where: { userId }, select: { dailyGoal: true } }),
    prisma.assessmentQuestion.findMany({ where: { isActive: true }, distinct: ["category"], select: { category: true } }),
    prisma.studentChat.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, updatedAt: true } }),
  ]);

  const todayKey = localDateKey(new Date(), timeZone);
  const dailyGoal = preference?.dailyGoal ?? 5;

  const activeDays = new Set<string>();
  const perDay = new Map<string, { answered: number; correct: number }>();
  for (const a of answers) {
    const key = localDateKey(a.answeredAt, timeZone);
    activeDays.add(key);
    const day = perDay.get(key) ?? { answered: 0, correct: 0 };
    day.answered += 1;
    if (a.isCorrect) day.correct += 1;
    perDay.set(key, day);
  }
  for (const m of chatMessages) activeDays.add(localDateKey(m.createdAt, timeZone));

  const dailyActivity = Array.from({ length: ACTIVITY_WINDOW_DAYS }, (_, i) => {
    const date = shiftDateKey(todayKey, i - (ACTIVITY_WINDOW_DAYS - 1));
    const day = perDay.get(date) ?? { answered: 0, correct: 0 };
    return { date, ...day };
  });

  const byCategoryMap = new Map<string, { answered: number; correct: number }>();
  for (const a of answers) {
    const bucket = byCategoryMap.get(a.question.category) ?? { answered: 0, correct: 0 };
    bucket.answered += 1;
    if (a.isCorrect) bucket.correct += 1;
    byCategoryMap.set(a.question.category, bucket);
  }
  const byCategory = categories
    .map(({ category }) => {
      const bucket = byCategoryMap.get(category);
      return {
        category,
        label: categoryLabel(category),
        answered: bucket?.answered ?? 0,
        correct: bucket?.correct ?? 0,
        // null, not 0, for a topic never attempted — "not tried yet" is different from "got everything wrong".
        accuracyPct: bucket ? Math.round((bucket.correct / bucket.answered) * 100) : null,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

  const quizHistory = attempts.map((a, i) => ({
    id: a.id,
    label: `#${i + 1}`,
    date: localDateKey(a.completedAt!, timeZone),
    scorePct: a.questionCount ? Math.round((a.score / a.questionCount) * 100) : 0,
    score: a.score,
    questionCount: a.questionCount,
  }));

  const totalAnswered = answers.length;
  const totalCorrect = answers.filter((a) => a.isCorrect).length;
  const answeredToday = perDay.get(todayKey)?.answered ?? 0;
  const streakDays = computeStreak(activeDays, todayKey);
  const attempted = byCategory.filter((c) => c.accuracyPct != null);
  const best = attempted.reduce<{ accuracy: number; answered: number } | null>((acc, c) => {
    const accuracy = c.correct / c.answered;
    if (c.answered < 5) return acc;
    return !acc || accuracy > acc.accuracy ? { accuracy, answered: c.answered } : acc;
  }, null);

  return {
    totals: {
      answered: totalAnswered,
      correct: totalCorrect,
      accuracyPct: totalAnswered ? Math.round((totalCorrect / totalAnswered) * 100) : null,
      quizzesCompleted: attempts.length,
      questionsAsked: chatMessages.length,
      bestScorePct: quizHistory.length ? Math.max(...quizHistory.map((q) => q.scorePct)) : null,
    },
    today: { answered: answeredToday, goal: dailyGoal, message: dailyGoalMessage(answeredToday, dailyGoal) },
    streakDays,
    dailyActivity,
    quizHistory: quizHistory.slice(-20),
    byCategory,
    achievements: computeAchievements({
      quizzesCompleted: attempts.length,
      totalCorrect,
      longestCorrectRun: longestCorrectRun(answers.map((a) => a.isCorrect)),
      perfectQuizzes: attempts.filter((a) => a.questionCount >= 5 && a.score === a.questionCount).length,
      streakDays,
      questionsAsked: chatMessages.length,
      categoriesAnswered: attempted.length,
      totalCategories: categories.length,
      bestCategoryAccuracy: best,
    }),
    lastChat,
  };
}

export type StudentProgress = Awaited<ReturnType<typeof getStudentProgress>>;
