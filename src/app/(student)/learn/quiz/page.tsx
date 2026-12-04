import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { categoryLabel } from "@/lib/student/motivation";
import { listQuizzes } from "@/server/services/student/quiz";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StartQuizForm } from "@/components/student/start-quiz-form";

export default async function QuizHomePage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const user = await requireSession();
  const { category } = await searchParams;
  const [categories, attempts] = await Promise.all([
    prisma.assessmentQuestion.findMany({ where: { isActive: true }, distinct: ["category"], select: { category: true } }),
    listQuizzes(user.userId),
  ]);
  const options = categories.map((c) => ({ value: c.category, label: categoryLabel(c.category) })).sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Practice quiz</h1>
        <p className="text-sm text-muted-foreground">
          Real concept-test questions with instant feedback and an explanation for every answer. Mistakes are part of learning — they don&apos;t count against you.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Start a new quiz</CardTitle>
        </CardHeader>
        <CardContent>
          <StartQuizForm categories={options} initialCategory={options.some((o) => o.value === category) ? category : undefined} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your recent quizzes</CardTitle>
          <CardDescription>{attempts.length === 0 ? "No quizzes yet — your first one is just a click away." : "Pick up where you left off or review your answers."}</CardDescription>
        </CardHeader>
        {attempts.length > 0 && (
          <CardContent>
            <ul className="divide-y">
              {attempts.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span>
                    {a.startedAt.toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {a.questionCount} questions
                  </span>
                  <span className="flex items-center gap-3">
                    {a.completedAt ? (
                      <Badge variant="secondary">
                        {a.score}/{a.questionCount} correct
                      </Badge>
                    ) : (
                      <Badge variant="outline">In progress</Badge>
                    )}
                    <Link href={`/learn/quiz/${a.id}`} className="font-medium text-primary hover:underline">
                      {a.completedAt ? "Review" : "Resume"}
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
