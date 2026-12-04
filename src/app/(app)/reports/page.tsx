import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function ReportsPage() {
  await requireResearchAccess();
  const experiments = await prisma.experiment.findMany({
    where: { status: { in: ["COMPLETED", "RUNNING"] } },
    include: { project: { select: { name: true } }, _count: { select: { runs: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Research reports</h1>
        <p className="text-sm text-muted-foreground">
          Export raw run data as CSV or JSON, or open a print-friendly report (use your browser&apos;s Print → Save as
          PDF for a PDF copy).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Experiments available for reporting</CardTitle>
          <CardDescription>Draft, queued, or failed-with-no-runs experiments aren&apos;t shown — there&apos;s nothing to report on yet.</CardDescription>
        </CardHeader>
        <CardContent>
          {experiments.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No completed or in-progress experiments yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Runs</TableHead>
                  <TableHead>Export</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {experiments.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.name}</TableCell>
                    <TableCell className="text-muted-foreground">{e.project.name}</TableCell>
                    <TableCell>
                      <Badge variant={e.status === "COMPLETED" ? "success" : "default"}>{e.status}</Badge>
                    </TableCell>
                    <TableCell>{e._count.runs}</TableCell>
                    <TableCell className="flex gap-2">
                      <Button asChild size="sm" variant="outline">
                        <a href={`/api/experiments/${e.id}/export?format=csv`}>CSV</a>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <a href={`/api/experiments/${e.id}/export?format=json`}>JSON</a>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/reports/${e.id}/print`} target="_blank">
                          Print report
                        </Link>
                      </Button>
                    </TableCell>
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
