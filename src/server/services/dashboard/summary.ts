import { prisma } from "@/lib/db/prisma";

function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
}

export interface ComparisonRow {
  key: string;
  label: string;
  n: number;
  avgPreTestScore: number | null;
  avgPostTestScore: number | null;
  avgTeachingQualityScore: number | null;
}

export interface DashboardSummary {
  totals: { experiments: number; conversations: number; simulatedLearners: number };
  averages: {
    preTestScore: number | null;
    postTestScore: number | null;
    learningImprovementPercent: number | null;
    teachingQualityScore: number | null;
  };
  hasData: boolean;
  tutorComparison: ComparisonRow[];
  modelComparison: ComparisonRow[];
  recentExperiments: {
    id: string;
    name: string;
    status: string;
    projectName: string;
    runCount: number;
    createdAt: Date;
  }[];
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [totalExperiments, totalConversations, totalSimulatedLearners, recentExperiments, metrics] = await Promise.all([
    prisma.experiment.count(),
    prisma.conversation.count({ where: { status: "COMPLETED" } }),
    prisma.studentProfile.count(),
    prisma.experiment.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { project: { select: { name: true } }, _count: { select: { runs: true } } },
    }),
    prisma.experimentMetrics.findMany({
      include: { experimentRun: { include: { tutorAgent: true, modelConfig: true } } },
    }),
  ]);

  const byTutor = new Map<string, { label: string; pre: number[]; post: number[]; quality: number[] }>();
  const byModel = new Map<string, { label: string; pre: number[]; post: number[]; quality: number[] }>();
  const allPre: number[] = [];
  const allPost: number[] = [];
  const allQuality: number[] = [];
  const allImprovement: number[] = [];

  for (const m of metrics) {
    allPre.push(m.preTestScore);
    allPost.push(m.postTestScore);
    allQuality.push(m.teachingQualityScore);
    allImprovement.push(m.percentPointImprovement);

    const tutorKey = m.experimentRun.tutorAgent.key;
    const tutorBucket = byTutor.get(tutorKey) ?? { label: m.experimentRun.tutorAgent.name, pre: [], post: [], quality: [] };
    tutorBucket.pre.push(m.preTestScore);
    tutorBucket.post.push(m.postTestScore);
    tutorBucket.quality.push(m.teachingQualityScore);
    byTutor.set(tutorKey, tutorBucket);

    const modelKey = m.experimentRun.modelConfig.displayName;
    const modelBucket = byModel.get(modelKey) ?? { label: modelKey, pre: [], post: [], quality: [] };
    modelBucket.pre.push(m.preTestScore);
    modelBucket.post.push(m.postTestScore);
    modelBucket.quality.push(m.teachingQualityScore);
    byModel.set(modelKey, modelBucket);
  }

  const toRows = (map: Map<string, { label: string; pre: number[]; post: number[]; quality: number[] }>): ComparisonRow[] =>
    Array.from(map.entries()).map(([key, v]) => ({
      key,
      label: v.label,
      n: v.pre.length,
      avgPreTestScore: average(v.pre),
      avgPostTestScore: average(v.post),
      avgTeachingQualityScore: average(v.quality),
    }));

  return {
    totals: {
      experiments: totalExperiments,
      conversations: totalConversations,
      simulatedLearners: totalSimulatedLearners,
    },
    averages: {
      preTestScore: average(allPre),
      postTestScore: average(allPost),
      learningImprovementPercent: average(allImprovement),
      teachingQualityScore: average(allQuality),
    },
    hasData: metrics.length > 0,
    tutorComparison: toRows(byTutor),
    modelComparison: toRows(byModel),
    recentExperiments: recentExperiments.map((e) => ({
      id: e.id,
      name: e.name,
      status: e.status,
      projectName: e.project.name,
      runCount: e._count.runs,
      createdAt: e.createdAt,
    })),
  };
}
