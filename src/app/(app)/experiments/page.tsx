import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { summarizeRuns } from "@/lib/stats/experiment-results";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "success" | "destructive" | "outline"> = {
  DRAFT: "outline",
  QUEUED: "secondary",
  RUNNING: "default",
  PAUSED: "secondary",
  COMPLETED: "success",
  FAILED: "destructive",
};

export default async function ExperimentsPage() {
  await requireResearchAccess();
  const experiments = await prisma.experiment.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      project: { select: { name: true } },
      _count: { select: { runs: true } },
      metrics: {
        select: {
          percentPointImprovement: true,
          teachingQualityScore: true,
          experimentRun: {
            select: { modelConfig: { select: { provider: true } }, _count: { select: { logs: { where: { level: "warn", message: { contains: "MOCK provider" } } } } } },
          },
        },
      },
    },
  });
  const rows = experiments.map((e) => ({
    ...e,
    result: summarizeRuns(
      e.metrics.map((m) => ({
        provider: m.experimentRun.modelConfig.provider,
        usedMockFallback: m.experimentRun._count.logs > 0,
        improvement: m.percentPointImprovement,
        quality: m.teachingQualityScore,
      }))
    ),
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Experiments</h1>
          <p className="text-sm text-muted-foreground">Configure and run controlled tutor-strategy comparisons.</p>
        </div>
        <Button asChild>
          <Link href="/experiments/new">New experiment</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All experiments</CardTitle>
          <CardDescription>
            {experiments.length} total. Learning gain is the average change in simulated students&apos; test scores, in percentage points. Teaching quality is
            the AI judge&apos;s average score out of 5.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {experiments.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No experiments yet. <Link href="/experiments/new" className="text-primary underline-offset-4 hover:underline">Create your first one.</Link>
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Runs</TableHead>
                  <TableHead>Learning gain</TableHead>
                  <TableHead>Teaching quality</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <Link href={`/experiments/${e.id}`} className="font-medium hover:underline">
                        {e.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{e.project.name}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[e.status] ?? "outline"}>{e.status}</Badge>
                    </TableCell>
                    <TableCell>{e._count.runs}</TableCell>
                    <TableCell className="tabular-nums">
                      {e.result ? `${e.result.improvement > 0 ? "+" : ""}${e.result.improvement}` : "—"}
                      {e.result?.usesMock && <span className="ml-1 text-xs text-amber-600">⚠ mock data</span>}
                    </TableCell>
                    <TableCell className="tabular-nums">{e.result ? `${e.result.quality} / 5` : "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{e.createdAt.toLocaleDateString()}</TableCell>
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
