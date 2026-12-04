"use client";

import Link from "next/link";
import { Flame, Target, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CorrectPerDayChart, ScoreTrendChart, TopicAccuracyChart } from "@/components/student/charts/progress-charts";
import { AchievementCard } from "@/components/student/achievement-card";
import { useStudentProgress } from "@/components/student/use-progress";

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="gap-1 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

export default function ProgressPage() {
  const { data, error } = useStudentProgress();

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading your progress…</p>;

  const attemptedTopics = data.byCategory.filter((c): c is typeof c & { accuracyPct: number } => c.accuracyPct != null);
  const untriedTopics = data.byCategory.filter((c) => c.accuracyPct == null);
  const earned = data.achievements.filter((a) => a.earned).length;
  const hasAnswers = data.totals.answered > 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">My progress</h1>
        <p className="text-sm text-muted-foreground">Every correct answer counts. Here&apos;s how far you&apos;ve come.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Day streak" value={data.streakDays} hint={data.streakDays ? "days in a row" : "Learn today to start one"} />
        <Stat label="Correct answers" value={data.totals.correct} hint={`out of ${data.totals.answered} answered`} />
        <Stat label="Accuracy" value={data.totals.accuracyPct != null ? `${data.totals.accuracyPct}%` : "—"} hint={data.totals.accuracyPct == null ? "No answers yet" : undefined} />
        <Stat
          label="Quizzes completed"
          value={data.totals.quizzesCompleted}
          hint={data.totals.bestScorePct != null ? `Best score ${data.totals.bestScorePct}%` : undefined}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="size-4 text-primary" aria-hidden /> Today&apos;s goal
          </CardTitle>
          <CardDescription>{data.today.message}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          <Progress value={Math.min(100, (data.today.answered / data.today.goal) * 100)} aria-label="Daily goal progress" />
          <span className="shrink-0 text-sm tabular-nums">
            {data.today.answered}/{data.today.goal}
          </span>
        </CardContent>
      </Card>

      {!hasAnswers ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Flame className="size-8 text-primary" aria-hidden />
            <p className="font-medium">Your charts will appear after your first quiz.</p>
            <p className="max-w-md text-sm text-muted-foreground">Answer a few practice questions and you&apos;ll see your correct answers, scores, and strongest topics grow here.</p>
            <Button asChild>
              <Link href="/learn/quiz">Take a quick quiz</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Correct answers — last 14 days</CardTitle>
            </CardHeader>
            <CardContent>
              <CorrectPerDayChart data={data.dailyActivity} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quiz scores</CardTitle>
              <CardDescription>Your score on each completed quiz.</CardDescription>
            </CardHeader>
            <CardContent>
              {data.quizHistory.length > 0 ? (
                <ScoreTrendChart data={data.quizHistory} />
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">Finish a quiz to see your score trend.</p>
              )}
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Accuracy by topic</CardTitle>
              <CardDescription>Topics you&apos;ve practiced. Aim for 80% to master a topic.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <TopicAccuracyChart data={attemptedTopics} />
              {untriedTopics.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium">Not tried yet</p>
                  <div className="flex flex-wrap gap-2">
                    {untriedTopics.map((t) => (
                      <Link
                        key={t.category}
                        href={`/learn/quiz?category=${encodeURIComponent(t.category)}`}
                        className="rounded-full border px-3 py-1 text-sm hover:bg-accent"
                      >
                        Practice {t.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="size-4 text-primary" aria-hidden /> Achievements
          </CardTitle>
          <CardDescription>
            {earned} of {data.achievements.length} earned
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.achievements.map((a) => (
            <AchievementCard key={a.id} achievement={a} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
