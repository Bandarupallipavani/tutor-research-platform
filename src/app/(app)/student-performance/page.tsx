import Link from "next/link";
import { redirect } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { canViewStudentPerformance, requireResearchAccess } from "@/lib/auth/guard";
import { MIN_ANSWERS_FOR_STATUS, NEEDS_SUPPORT_BELOW_PCT } from "@/lib/student/performance";
import { getClassPerformance } from "@/server/services/student/performance";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TopicAccuracyChart } from "@/components/student/charts/progress-charts";
import { Stat } from "@/components/student-performance/stat";
import { StatusBadge } from "@/components/student-performance/status-badge";

export default async function StudentPerformancePage() {
  const session = await requireResearchAccess();
  if (!canViewStudentPerformance(session.role)) redirect("/dashboard");

  const { students, classTotals, topics } = await getClassPerformance();
  const active = students.filter((s) => s.status !== "not_started").length;
  const needSupport = students.filter((s) => s.status === "needs_support").length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Student performance</h1>
        <p className="text-sm text-muted-foreground">
          Quiz results and activity for real students using the student app. Simulated students are under Analytics.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Students" value={students.length} hint={`${active} started learning`} />
        <Stat label="Questions answered" value={classTotals.answered} hint={`${classTotals.correct} correct`} />
        <Stat label="Class accuracy" value={classTotals.accuracyPct != null ? `${classTotals.accuracyPct}%` : "—"} hint={classTotals.accuracyPct == null ? "No answers yet" : undefined} />
        <Stat label="Need support" value={needSupport} hint={`Below ${NEEDS_SUPPORT_BELOW_PCT}% after ${MIN_ANSWERS_FOR_STATUS}+ answers`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Students</CardTitle>
          <CardDescription>Select a student for their scores, topics and activity.</CardDescription>
        </CardHeader>
        <CardContent>
          {students.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No students yet. Anyone who registers appears here.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Accuracy</TableHead>
                  <TableHead>Quizzes completed</TableHead>
                  <TableHead>Tutor questions asked</TableHead>
                  <TableHead>Last active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link href={`/student-performance/${s.id}`} className="font-medium hover:underline">
                        {s.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{s.email}</p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={s.status} />
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {s.accuracyPct != null ? `${s.accuracyPct}%` : "—"}
                      {s.answered > 0 && (
                        <span className="text-muted-foreground">
                          {" "}
                          ({s.correct}/{s.answered})
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">{s.quizzesCompleted}</TableCell>
                    <TableCell className="tabular-nums">{s.questionsAsked}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {s.lastActiveAt ? formatDistanceToNow(s.lastActiveAt, { addSuffix: true }) : "Never"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {topics.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Class accuracy by topic</CardTitle>
            <CardDescription>Weakest topics first, across all students.</CardDescription>
          </CardHeader>
          <CardContent>
            <TopicAccuracyChart data={topics} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
