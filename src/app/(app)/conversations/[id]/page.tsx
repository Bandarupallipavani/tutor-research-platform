import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function ConversationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireResearchAccess();
  const { id } = await params;

  const conversation = await prisma.conversation.findUniqueOrThrow({
    where: { id },
    include: {
      messages: { orderBy: { turnIndex: "asc" } },
      experimentRun: {
        include: { tutorAgent: true, studentProfile: { include: { studentAgent: true } }, modelConfig: true, experiment: { select: { name: true } }, metrics: true },
      },
      judgeEvaluation: { include: { criterionScores: true } },
    },
  });

  const run = conversation.experimentRun;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">{run.experiment.name}</h1>
        <p className="text-sm text-muted-foreground">
          {run.tutorAgent.name} · {run.studentProfile.studentAgent.name} · {run.modelConfig.displayName}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transcript</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {conversation.messages.map((m) => (
            <div key={m.id} className={m.role === "TUTOR" ? "rounded-md bg-muted p-3" : "rounded-md border p-3"}>
              <p className="mb-1 text-xs font-medium text-muted-foreground">{m.role === "TUTOR" ? run.tutorAgent.name : "Student"}</p>
              <p className="whitespace-pre-wrap text-sm">{m.content}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {conversation.judgeEvaluation ? (
        <Card>
          <CardHeader>
            <CardTitle>Judge evaluation</CardTitle>
            <CardDescription>
              Overall: {conversation.judgeEvaluation.overallScore} / 5 {!conversation.judgeEvaluation.isValid && <Badge variant="destructive">invalid output</Badge>}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {conversation.judgeEvaluation.criterionScores.map((c) => (
              <div key={c.id} className="flex items-start justify-between gap-4 border-b pb-2 text-sm last:border-0">
                <div>
                  <p className="font-medium">{c.criterion}</p>
                  <p className="text-muted-foreground">{c.explanation}</p>
                </div>
                <Badge variant="outline">{c.score} / 5</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-6 text-center text-sm text-muted-foreground">Not yet evaluated by the judge.</CardContent>
        </Card>
      )}

      {run.metrics && (
        <Card>
          <CardHeader>
            <CardTitle>Learning outcome</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-6 text-sm">
            <p>
              Pre-test: <span className="font-semibold">{run.metrics.preTestScore}%</span>
            </p>
            <p>
              Post-test: <span className="font-semibold">{run.metrics.postTestScore}%</span>
            </p>
            <p>
              Normalized gain: <span className="font-semibold">{run.metrics.normalizedGain ?? "—"}</span>
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
