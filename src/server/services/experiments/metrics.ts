import type { ConversationMessage, JudgeCriterionScore } from "@prisma/client";

export interface ComputedMetrics {
  preTestScore: number;
  postTestScore: number;
  absoluteImprovement: number;
  percentPointImprovement: number;
  normalizedGain: number | null;
  conversationLength: number;
  hintCount: number;
  directAnswerCount: number;
  answerLeakageRate: number;
  teachingQualityScore: number;
  engagementScore: number;
}

/**
 * Hake's normalized gain: g = (post - pre) / (max - pre). Undefined (null)
 * when pre already equals the maximum possible score, since there is no
 * room left to measure a gain.
 */
function normalizedGain(preCount: number, postCount: number, maxPossible: number): number | null {
  if (maxPossible - preCount <= 0) return null;
  return Number(((postCount - preCount) / (maxPossible - preCount)).toFixed(4));
}

export function computeMetrics(params: {
  tutorKey: string;
  preCount: number;
  postCount: number;
  totalQuestions: number;
  tutorMessages: ConversationMessage[];
  studentMessages: ConversationMessage[];
  judgeCriterionScores: JudgeCriterionScore[];
  judgeOverallScore: number;
}): ComputedMetrics {
  const { preCount, postCount, totalQuestions, tutorMessages, studentMessages, judgeCriterionScores, judgeOverallScore, tutorKey } = params;

  const preTestScore = totalQuestions > 0 ? (preCount / totalQuestions) * 100 : 0;
  const postTestScore = totalQuestions > 0 ? (postCount / totalQuestions) * 100 : 0;

  let hintCount = 0;
  let directAnswerCount = 0;
  for (const m of tutorMessages) {
    const meta = (m.metadata as Record<string, unknown> | null) ?? {};
    if (tutorKey === "socratic") {
      hintCount += 1;
    } else if (tutorKey === "direct") {
      directAnswerCount += 1;
    } else if (tutorKey === "hybrid") {
      if (meta.lastAction === "direct_explanation") directAnswerCount += 1;
      else hintCount += 1;
    }
  }

  const leakageScore = judgeCriterionScores.find((c) => c.criterion === "ANSWER_LEAKAGE")?.score;
  const answerLeakageRate = leakageScore != null ? Number(((5 - leakageScore) / 4).toFixed(4)) : 0;

  const totalStudentWords = studentMessages.reduce((sum, m) => sum + m.content.trim().split(/\s+/).filter(Boolean).length, 0);
  const engagementScore = studentMessages.length > 0 ? Number((totalStudentWords / studentMessages.length).toFixed(2)) : 0;

  return {
    preTestScore: Number(preTestScore.toFixed(2)),
    postTestScore: Number(postTestScore.toFixed(2)),
    absoluteImprovement: Number((postCount - preCount).toFixed(2)),
    percentPointImprovement: Number((postTestScore - preTestScore).toFixed(2)),
    normalizedGain: normalizedGain(preCount, postCount, totalQuestions),
    conversationLength: tutorMessages.length + studentMessages.length,
    hintCount,
    directAnswerCount,
    answerLeakageRate,
    teachingQualityScore: judgeOverallScore,
    engagementScore,
  };
}
