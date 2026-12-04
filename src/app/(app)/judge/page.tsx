import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { JUDGE_CRITERIA, JUDGE_RUBRIC } from "@/server/services/judge/rubric";

export default async function JudgePage() {
  await requireResearchAccess();

  const evaluations = await prisma.judgeEvaluation.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { conversation: { include: { experimentRun: { include: { tutorAgent: true, experiment: { select: { name: true } } } } } } },
  });

  const invalidCount = evaluations.filter((e) => !e.isValid).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">LLM-as-a-Judge</h1>
        <p className="text-sm text-muted-foreground">
          Every completed conversation is scored against the same five-criterion rubric, regardless of tutor strategy. The judge only ever sees the
          transcript — never the tutor&apos;s own system prompt or internal state — so a tutor can&apos;t influence its own evaluation.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Scoring rubric</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {JUDGE_CRITERIA.map((key) => (
            <div key={key} className="rounded-md border p-3">
              <p className="mb-1 text-sm font-semibold">{JUDGE_RUBRIC[key].title}</p>
              <p className="text-xs text-muted-foreground">
                1: {JUDGE_RUBRIC[key].levels[1]} &nbsp;·&nbsp; 5: {JUDGE_RUBRIC[key].levels[5]}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent evaluations</CardTitle>
          <CardDescription>{evaluations.length} shown{invalidCount > 0 && ` · ${invalidCount} had invalid/unparseable judge output`}</CardDescription>
        </CardHeader>
        <CardContent>
          {evaluations.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No judge evaluations yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Experiment</TableHead>
                  <TableHead>Tutor</TableHead>
                  <TableHead>Overall score</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {evaluations.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.conversation.experimentRun.experiment.name}</TableCell>
                    <TableCell>{e.conversation.experimentRun.tutorAgent.name}</TableCell>
                    <TableCell>
                      {e.isValid ? `${e.overallScore} / 5` : <Badge variant="destructive">invalid output</Badge>}
                    </TableCell>
                    <TableCell>
                      <Link href={`/conversations/${e.conversationId}`} className="text-primary hover:underline">
                        View conversation
                      </Link>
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
