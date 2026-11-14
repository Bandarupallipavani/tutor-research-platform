import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { submitEvaluationSchema } from "@/lib/validation/teacher";
import type { JudgeCriterionKey } from "@/server/services/judge/rubric";
import { logAudit } from "@/server/services/audit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ evaluationId: string }> }) {
  try {
    const session = await requireSession();
    const { evaluationId } = await params;
    const input = submitEvaluationSchema.parse(await req.json());

    const evaluation = await prisma.teacherEvaluation.findUniqueOrThrow({
      where: { id: evaluationId },
      include: { teacher: true },
    });
    if (evaluation.teacher.userId !== session.userId) {
      return NextResponse.json({ error: "Not your assignment" }, { status: 403 });
    }
    if (evaluation.completedAt) {
      return NextResponse.json({ error: "Already submitted" }, { status: 409 });
    }

    const scores = Object.entries(input.criterionScores);
    const overallScore = Number((scores.reduce((sum, [, v]) => sum + v, 0) / scores.length).toFixed(2));

    const updated = await prisma.teacherEvaluation.update({
      where: { id: evaluationId },
      data: {
        overallScore,
        comments: input.comments,
        completedAt: new Date(),
        criterionScores: {
          create: scores.map(([criterion, score]) => ({ criterion: criterion as JudgeCriterionKey, score })),
        },
      },
      include: { criterionScores: true },
    });

    await logAudit({ userId: session.userId, action: "TEACHER_EVALUATION_SUBMITTED", entityType: "TeacherEvaluation", entityId: evaluationId });

    return NextResponse.json({ evaluation: updated });
  } catch (error) {
    return apiError(error);
  }
}
