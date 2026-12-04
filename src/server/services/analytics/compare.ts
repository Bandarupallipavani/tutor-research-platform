import { prisma } from "@/lib/db/prisma";
import { describe, cohensD, welchTTest, type DescriptiveStats } from "@/lib/stats/significance";

export interface GroupStats {
  key: string;
  label: string;
  n: number;
  postTestScore: DescriptiveStats | null;
  preTestScore: DescriptiveStats | null;
  percentPointImprovement: DescriptiveStats | null;
  teachingQualityScore: DescriptiveStats | null;
  answerLeakageRate: DescriptiveStats | null;
  hintCount: DescriptiveStats | null;
  directAnswerCount: DescriptiveStats | null;
}

export interface PairwiseComparison {
  groupA: string;
  groupB: string;
  metric: string;
  cohensD: number | null;
  welch: { t: number; approxPValue: number; df: number } | null;
  meaningful: boolean;
}

export interface HeadlineMetric {
  hybrid: DescriptiveStats | null;
  direct: DescriptiveStats | null;
  cohensD: number | null;
  welch: { t: number; approxPValue: number; df: number } | null;
}

/**
 * Objective 4's headline question: does the Hybrid tutor produce learning gains comparable to the Direct-Answer
 * tutor while leaking fewer answers? Null when either tutor has no completed runs yet.
 */
export interface HybridVsDirect {
  improvement: HeadlineMetric;
  answerLeakage: HeadlineMetric;
  meaningful: boolean;
}

export interface AnalyticsResult {
  byTutor: GroupStats[];
  byStudentAgent: GroupStats[];
  byModelProvider: GroupStats[];
  tutorPairwiseComparisons: PairwiseComparison[];
  hybridVsDirect: HybridVsDirect | null;
  hasData: boolean;
  minSampleSizeForInference: number;
}

const MIN_N = 5;

function buildGroupStats(key: string, label: string, rows: { postTestScore: number; preTestScore: number; percentPointImprovement: number; teachingQualityScore: number; answerLeakageRate: number; hintCount: number; directAnswerCount: number }[]): GroupStats {
  return {
    key,
    label,
    n: rows.length,
    postTestScore: describe(rows.map((r) => r.postTestScore)),
    preTestScore: describe(rows.map((r) => r.preTestScore)),
    percentPointImprovement: describe(rows.map((r) => r.percentPointImprovement)),
    teachingQualityScore: describe(rows.map((r) => r.teachingQualityScore)),
    answerLeakageRate: describe(rows.map((r) => r.answerLeakageRate)),
    hintCount: describe(rows.map((r) => r.hintCount)),
    directAnswerCount: describe(rows.map((r) => r.directAnswerCount)),
  };
}

export async function getAnalytics(): Promise<AnalyticsResult> {
  const metrics = await prisma.experimentMetrics.findMany({
    include: {
      experimentRun: {
        include: { tutorAgent: true, studentProfile: { include: { studentAgent: true } }, modelConfig: true },
      },
    },
  });

  const tutorGroups = new Map<string, { label: string; rows: typeof metrics }>();
  const studentGroups = new Map<string, { label: string; rows: typeof metrics }>();
  const modelGroups = new Map<string, { label: string; rows: typeof metrics }>();

  for (const m of metrics) {
    const tutorKey = m.experimentRun.tutorAgent.key;
    const tutorBucket = tutorGroups.get(tutorKey) ?? { label: m.experimentRun.tutorAgent.name, rows: [] };
    tutorBucket.rows.push(m);
    tutorGroups.set(tutorKey, tutorBucket);

    const studentKey = m.experimentRun.studentProfile.studentAgent.key;
    const studentBucket = studentGroups.get(studentKey) ?? { label: m.experimentRun.studentProfile.studentAgent.name, rows: [] };
    studentBucket.rows.push(m);
    studentGroups.set(studentKey, studentBucket);

    const modelKey = m.experimentRun.modelConfig.provider;
    const modelBucket = modelGroups.get(modelKey) ?? { label: m.experimentRun.modelConfig.provider, rows: [] };
    modelBucket.rows.push(m);
    modelGroups.set(modelKey, modelBucket);
  }

  const toGroupStats = (groups: Map<string, { label: string; rows: typeof metrics }>) =>
    Array.from(groups.entries()).map(([key, { label, rows }]) => buildGroupStats(key, label, rows));

  const byTutor = toGroupStats(tutorGroups);
  const byStudentAgent = toGroupStats(studentGroups);
  const byModelProvider = toGroupStats(modelGroups);

  const tutorPostScores = new Map(Array.from(tutorGroups.entries()).map(([k, v]) => [k, v.rows.map((r) => r.postTestScore)]));
  const tutorKeys = Array.from(tutorGroups.keys());
  const tutorPairwiseComparisons: PairwiseComparison[] = [];
  for (let i = 0; i < tutorKeys.length; i++) {
    for (let j = i + 1; j < tutorKeys.length; j++) {
      const a = tutorPostScores.get(tutorKeys[i])!;
      const b = tutorPostScores.get(tutorKeys[j])!;
      const welch = a.length >= MIN_N && b.length >= MIN_N ? welchTTest(a, b) : null;
      tutorPairwiseComparisons.push({
        groupA: tutorGroups.get(tutorKeys[i])!.label,
        groupB: tutorGroups.get(tutorKeys[j])!.label,
        metric: "postTestScore",
        cohensD: cohensD(a, b),
        welch,
        meaningful: a.length >= MIN_N && b.length >= MIN_N,
      });
    }
  }

  const hybridRows = tutorGroups.get("hybrid")?.rows ?? [];
  const directRows = tutorGroups.get("direct")?.rows ?? [];
  const compare = (pick: (r: (typeof metrics)[number]) => number): HeadlineMetric => {
    const a = hybridRows.map(pick);
    const b = directRows.map(pick);
    return {
      hybrid: describe(a),
      direct: describe(b),
      cohensD: cohensD(a, b),
      welch: a.length >= MIN_N && b.length >= MIN_N ? welchTTest(a, b) : null,
    };
  };
  const hybridVsDirect: HybridVsDirect | null =
    hybridRows.length && directRows.length
      ? {
          improvement: compare((r) => r.percentPointImprovement),
          answerLeakage: compare((r) => r.answerLeakageRate),
          meaningful: hybridRows.length >= MIN_N && directRows.length >= MIN_N,
        }
      : null;

  return {
    byTutor,
    byStudentAgent,
    byModelProvider,
    tutorPairwiseComparisons,
    hybridVsDirect,
    hasData: metrics.length > 0,
    minSampleSizeForInference: MIN_N,
  };
}
