import { prisma } from "@/lib/db/prisma";

export async function getExperimentExportRows(experimentId: string) {
  const runs = await prisma.experimentRun.findMany({
    where: { experimentId },
    include: {
      tutorAgent: true,
      studentProfile: { include: { studentAgent: true } },
      modelConfig: true,
      metrics: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return runs.map((r) => ({
    runId: r.id,
    tutorStrategy: r.tutorAgent.key,
    studentProfile: r.studentProfile.studentAgent.key,
    model: r.modelConfig.displayName,
    status: r.status,
    preTestScore: r.metrics?.preTestScore ?? null,
    postTestScore: r.metrics?.postTestScore ?? null,
    absoluteImprovement: r.metrics?.absoluteImprovement ?? null,
    percentPointImprovement: r.metrics?.percentPointImprovement ?? null,
    normalizedGain: r.metrics?.normalizedGain ?? null,
    conversationLength: r.metrics?.conversationLength ?? null,
    hintCount: r.metrics?.hintCount ?? null,
    directAnswerCount: r.metrics?.directAnswerCount ?? null,
    answerLeakageRate: r.metrics?.answerLeakageRate ?? null,
    teachingQualityScore: r.metrics?.teachingQualityScore ?? null,
    totalTokensUsed: r.totalTokensUsed,
    costUsd: r.costUsd,
    errorMessage: r.errorMessage,
  }));
}

export type ExperimentExportRow = Awaited<ReturnType<typeof getExperimentExportRows>>[number];

export function rowsToCsv(rows: ExperimentExportRow[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    if (value === null || value === undefined) return "";
    const s = String(value);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(","), ...rows.map((row) => headers.map((h) => escape((row as Record<string, unknown>)[h])).join(","))];
  return lines.join("\n");
}
