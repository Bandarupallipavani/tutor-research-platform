import { prisma } from "@/lib/db/prisma";
import { experimentConfigSchema } from "@/lib/validation/experiment";

function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
}

export async function getExperimentReport(experimentId: string) {
  const experiment = await prisma.experiment.findUniqueOrThrow({
    where: { id: experimentId },
    include: {
      project: true,
      createdBy: { select: { name: true, email: true } },
      runs: {
        include: { tutorAgent: true, studentProfile: { include: { studentAgent: true } }, modelConfig: true, metrics: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const config = experimentConfigSchema.safeParse(experiment.config);
  const completedRuns = experiment.runs.filter((r) => r.metrics);

  const byTutor = new Map<string, { label: string; pre: number[]; post: number[]; quality: number[] }>();
  for (const r of completedRuns) {
    const bucket = byTutor.get(r.tutorAgent.key) ?? { label: r.tutorAgent.name, pre: [], post: [], quality: [] };
    bucket.pre.push(r.metrics!.preTestScore);
    bucket.post.push(r.metrics!.postTestScore);
    bucket.quality.push(r.metrics!.teachingQualityScore);
    byTutor.set(r.tutorAgent.key, bucket);
  }

  return {
    experiment,
    config: config.success ? config.data : null,
    totalRuns: experiment.runs.length,
    completedRunCount: completedRuns.length,
    failedRunCount: experiment.runs.filter((r) => r.status === "FAILED").length,
    tutorComparison: Array.from(byTutor.entries()).map(([key, v]) => ({
      key,
      label: v.label,
      n: v.pre.length,
      avgPreTestScore: average(v.pre),
      avgPostTestScore: average(v.post),
      avgTeachingQualityScore: average(v.quality),
    })),
  };
}

export type ExperimentReport = Awaited<ReturnType<typeof getExperimentReport>>;
