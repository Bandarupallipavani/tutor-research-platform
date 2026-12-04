import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { JUDGE_CRITERIA } from "@/server/services/judge/rubric";
import { meanPairwiseWeightedKappa, pearsonCorrelation, weightedKappa } from "@/lib/stats/agreement";

export async function GET() {
  try {
    await requireResearchAccess();

    const teacherEvaluations = await prisma.teacherEvaluation.findMany({
      where: { completedAt: { not: null } },
      include: { criterionScores: true },
    });
    const judgeEvaluations = await prisma.judgeEvaluation.findMany({
      where: { isValid: true },
      include: { criterionScores: true },
    });

    const n = teacherEvaluations.length;

    // --- Inter-teacher agreement ---
    const byConversation = new Map<string, { teacherId: string; scores: Record<string, number>; overall: number }[]>();
    for (const te of teacherEvaluations) {
      const scores: Record<string, number> = {};
      for (const cs of te.criterionScores) scores[cs.criterion] = cs.score;
      const list = byConversation.get(te.conversationId) ?? [];
      list.push({ teacherId: te.teacherId, scores, overall: te.overallScore });
      byConversation.set(te.conversationId, list);
    }

    const multiTeacherConversations = Array.from(byConversation.entries()).filter(([, list]) => list.length >= 2);

    const teacherAgreementByCriterion: Record<string, number | null> = {};
    for (const criterion of JUDGE_CRITERIA) {
      const teacherIds = Array.from(new Set(teacherEvaluations.map((t) => t.teacherId)));
      const raterScores: number[][] = [];
      for (const teacherId of teacherIds) {
        const vector: number[] = [];
        for (const [, list] of multiTeacherConversations) {
          const mine = list.find((l) => l.teacherId === teacherId);
          if (mine && mine.scores[criterion] != null) vector.push(mine.scores[criterion]);
        }
        if (vector.length > 0) raterScores.push(vector);
      }
      teacherAgreementByCriterion[criterion] = raterScores.length >= 2 ? meanPairwiseWeightedKappa(raterScores) : null;
    }

    // --- Judge vs. teacher agreement ---
    const judgeByConversation = new Map(judgeEvaluations.map((j) => [j.conversationId, j]));
    const judgeVsTeacherPairsByCriterion: Record<string, { judge: number[]; teacher: number[] }> = Object.fromEntries(
      JUDGE_CRITERIA.map((c) => [c, { judge: [], teacher: [] }])
    );
    const overallPairs: { judge: number[]; teacher: number[] } = { judge: [], teacher: [] };

    for (const te of teacherEvaluations) {
      const judge = judgeByConversation.get(te.conversationId);
      if (!judge) continue;
      overallPairs.judge.push(judge.overallScore);
      overallPairs.teacher.push(te.overallScore);
      for (const cs of te.criterionScores) {
        const judgeCriterionScore = judge.criterionScores.find((j) => j.criterion === cs.criterion)?.score;
        if (judgeCriterionScore != null) {
          judgeVsTeacherPairsByCriterion[cs.criterion].judge.push(judgeCriterionScore);
          judgeVsTeacherPairsByCriterion[cs.criterion].teacher.push(cs.score);
        }
      }
    }

    const judgeTeacherAgreementByCriterion: Record<string, { weightedKappa: number | null; n: number }> = {};
    for (const criterion of JUDGE_CRITERIA) {
      const pair = judgeVsTeacherPairsByCriterion[criterion];
      judgeTeacherAgreementByCriterion[criterion] = {
        weightedKappa: pair.judge.length >= 2 ? weightedKappa(pair.judge, pair.teacher) : null,
        n: pair.judge.length,
      };
    }

    return NextResponse.json({
      completedTeacherEvaluations: n,
      multiTeacherConversationCount: multiTeacherConversations.length,
      interTeacherAgreement: {
        byCriterion: teacherAgreementByCriterion,
        note: "Mean pairwise quadratic-weighted Cohen's kappa across teachers, computed only on conversations reviewed by 2+ teachers.",
      },
      judgeVsTeacherAgreement: {
        byCriterion: judgeTeacherAgreementByCriterion,
        overallScoreCorrelation: overallPairs.judge.length >= 2 ? pearsonCorrelation(overallPairs.judge, overallPairs.teacher) : null,
        overallScorePairCount: overallPairs.judge.length,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
