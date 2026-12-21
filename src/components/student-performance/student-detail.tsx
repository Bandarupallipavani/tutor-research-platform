"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CorrectPerDayChart, ScoreTrendChart, TopicAccuracyChart } from "@/components/student/charts/progress-charts";
import { Stat } from "@/components/student-performance/stat";
import { StatusBadge } from "@/components/student-performance/status-badge";
import type { StudentPerformance } from "@/server/services/student/performance";

async function fetchPerformance(studentId: string): Promise<StudentPerformance> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const res = await fetch(`/api/student-performance/${encodeURIComponent(studentId)}?tz=${encodeURIComponent(tz)}`);
  if (res.status === 404) throw new Error("Student not found.");
  if (!res.ok) throw new Error("Couldn't load this student's results. Please refresh.");
  return res.json();
}

export function StudentDetail({ studentId }: { studentId: string }) {
  const [data, setData] = useState<StudentPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPerformance(studentId).then(
      (result) => !cancelled && setData(result),
      (err: Error) => !cancelled && setError(err.message)
    );
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/student-performance" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> All students
      </Link>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <Results data={data} />
      )}
    </div>
  );
}

function Results({ data }: { data: StudentPerformance }) {
  const { student, totals } = data;
  const attempted = data.byCategory
    .filter((c): c is typeof c & { accuracyPct: number } => c.accuracyPct != null)
    .sort((a, b) => a.accuracyPct - b.accuracyPct);
  const untried = data.byCategory.filter((c) => c.accuracyPct == null);

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{student.name}</h1>
          <p className="text-sm text-muted-foreground">{student.email}</p>
        </div>
        <StatusBadge status={data.status} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Accuracy" value={totals.accuracyPct != null ? `${totals.accuracyPct}%` : "—"} hint={`${totals.correct} of ${totals.answered} correct`} />
        <Stat
          label="Quizzes completed"
          value={totals.quizzesCompleted}
          hint={totals.bestScorePct != null ? `Best score ${totals.bestScorePct}%` : undefined}
        />
        <Stat label="Tutor questions asked" value={totals.questionsAsked} />
        <Stat label="Day streak" value={data.streakDays} />
      </div>

      {totals.answered === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No quiz answers yet. Charts appear after this student&apos;s first quiz.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quiz scores</CardTitle>
              <CardDescription>Up to the 20 most recent completed quizzes.</CardDescription>
            </CardHeader>
            <CardContent>
              {data.quizHistory.length > 0 ? (
                <ScoreTrendChart data={data.quizHistory} />
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">No completed quizzes yet.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Correct answers</CardTitle>
              <CardDescription>Last 14 days.</CardDescription>
            </CardHeader>
            <CardContent>
              <CorrectPerDayChart data={data.dailyActivity} />
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Accuracy by topic</CardTitle>
              <CardDescription>Weakest topics first.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <TopicAccuracyChart data={attempted} />
              {untried.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium">Not tried yet</p>
                  <div className="flex flex-wrap gap-2">
                    {untried.map((t) => (
                      <Badge key={t.category} variant="outline">
                        {t.label}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
