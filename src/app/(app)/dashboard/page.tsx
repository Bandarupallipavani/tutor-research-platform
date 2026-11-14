import Link from "next/link";
import { getDashboardSummary } from "@/server/services/dashboard/summary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TutorComparisonChart } from "@/components/charts/tutor-comparison-chart";

function StatTile({ label, value, suffix }: { label: string; value: string | number; suffix?: string }) {
  return (
    <Card className="gap-2 p-5">
      <CardDescription>{label}</CardDescription>
      <div className="text-2xl font-semibold tabular-nums">
        {value}
        {suffix && <span className="ml-1 text-sm font-normal text-muted-foreground">{suffix}</span>}
      </div>
    </Card>
  );
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "success" | "destructive" | "outline"> = {
  DRAFT: "outline",
  QUEUED: "secondary",
  RUNNING: "default",
  PAUSED: "secondary",
  COMPLETED: "success",
  FAILED: "destructive",
};

export default async function DashboardPage() {
  const summary = await getDashboardSummary();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Research Dashboard</h1>
          <p className="text-sm text-muted-foreground">Socratic vs. Direct-Answer vs. Hybrid tutor agents — simulated-learner outcomes.</p>
        </div>
        <Button asChild>
          <Link href="/experiments">New experiment</Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Total experiments" value={summary.totals.experiments} />
        <StatTile label="Total conversations" value={summary.totals.conversations} />
        <StatTile label="Simulated learner profiles" value={summary.totals.simulatedLearners} />
        <StatTile
          label="Avg. teaching quality"
          value={summary.averages.teachingQualityScore ?? "—"}
          suffix={summary.averages.teachingQualityScore != null ? "/ 5" : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <StatTile label="Avg. pre-test score" value={summary.averages.preTestScore ?? "—"} suffix={summary.averages.preTestScore != null ? "%" : undefined} />
        <StatTile label="Avg. post-test score" value={summary.averages.postTestScore ?? "—"} suffix={summary.averages.postTestScore != null ? "%" : undefined} />
        <StatTile
          label="Avg. learning improvement"
          value={summary.averages.learningImprovementPercent ?? "—"}
          suffix={summary.averages.learningImprovementPercent != null ? "pp" : undefined}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tutor strategy comparison</CardTitle>
          <CardDescription>Average pre/post assessment scores by teaching policy, across all completed runs.</CardDescription>
        </CardHeader>
        <CardContent>
          {summary.hasData && summary.tutorComparison.length > 0 ? (
            <TutorComparisonChart rows={summary.tutorComparison} />
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No completed experiment runs yet. Results will appear here once an experiment finishes.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tutor comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <ComparisonTable rows={summary.tutorComparison} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Model comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <ComparisonTable rows={summary.modelComparison} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent experiments</CardTitle>
        </CardHeader>
        <CardContent>
          {summary.recentExperiments.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No experiments created yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Runs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.recentExperiments.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <Link href={`/experiments/${e.id}`} className="font-medium hover:underline">
                        {e.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{e.projectName}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[e.status] ?? "outline"}>{e.status}</Badge>
                    </TableCell>
                    <TableCell>{e.runCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ComparisonTable({ rows }: { rows: { key: string; label: string; n: number; avgPreTestScore: number | null; avgPostTestScore: number | null; avgTeachingQualityScore: number | null }[] }) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No data yet.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Group</TableHead>
          <TableHead>N</TableHead>
          <TableHead>Pre-test</TableHead>
          <TableHead>Post-test</TableHead>
          <TableHead>Quality</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key}>
            <TableCell className="font-medium">{r.label}</TableCell>
            <TableCell>{r.n}</TableCell>
            <TableCell>{r.avgPreTestScore ?? "—"}</TableCell>
            <TableCell>{r.avgPostTestScore ?? "—"}</TableCell>
            <TableCell>{r.avgTeachingQualityScore ?? "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
