import { prisma } from "@/lib/db/prisma";
import { AuthError } from "@/lib/auth/guard";
import { accuracyByTopic, performanceStatus, summarizeAnswers } from "@/lib/student/performance";
import { getStudentProgress } from "@/server/services/student/progress";

/** Every student account with its quiz results and activity, plus the whole class's accuracy by topic. */
export async function getClassPerformance() {
  const students = await prisma.user.findMany({
    where: { role: "STUDENT" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      quizAttempts: {
        select: {
          completedAt: true,
          answers: { select: { isCorrect: true, answeredAt: true, question: { select: { category: true } } } },
        },
      },
      studentChats: {
        select: {
          _count: { select: { messages: { where: { role: "USER" } } } },
          messages: { where: { role: "USER" }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
        },
      },
    },
  });

  const allAnswers: { isCorrect: boolean; category: string }[] = [];
  const rows = students.map((s) => {
    const raw = s.quizAttempts.flatMap((a) => a.answers);
    const answers = raw.map((a) => ({ isCorrect: a.isCorrect, category: a.question.category }));
    allAnswers.push(...answers);
    const totals = summarizeAnswers(answers);
    const questionsAsked = s.studentChats.reduce((n, c) => n + c._count.messages, 0);
    const activity = [...raw.map((a) => a.answeredAt), ...s.studentChats.flatMap((c) => c.messages.map((m) => m.createdAt))];
    return {
      id: s.id,
      name: s.name,
      email: s.email,
      ...totals,
      quizzesCompleted: s.quizAttempts.filter((a) => a.completedAt).length,
      questionsAsked,
      lastActiveAt: activity.reduce<Date | null>((latest, d) => (!latest || d > latest ? d : latest), null),
      status: performanceStatus(totals.answered, totals.accuracyPct, questionsAsked),
    };
  });

  return { students: rows, classTotals: summarizeAnswers(allAnswers), topics: accuracyByTopic(allAnswers) };
}

/** One student's results for staff. Chat content and titles are deliberately left out: only activity counts are shared. */
export async function getStudentPerformance(studentId: string, timeZone: string) {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!student || student.role !== "STUDENT") throw new AuthError("Student not found", 404);

  const { totals, streakDays, dailyActivity, quizHistory, byCategory } = await getStudentProgress(studentId, timeZone);
  return {
    student: { id: student.id, name: student.name, email: student.email },
    status: performanceStatus(totals.answered, totals.accuracyPct, totals.questionsAsked),
    totals,
    streakDays,
    dailyActivity,
    quizHistory,
    byCategory,
  };
}

export type StudentPerformance = Awaited<ReturnType<typeof getStudentPerformance>>;
