import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { updateAssessmentQuestionSchema } from "@/lib/validation/assessment";
import { logAudit } from "@/server/services/audit";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("RESEARCHER", "ADMIN");
    const { id } = await params;
    const input = updateAssessmentQuestionSchema.parse(await req.json());

    const question = await prisma.assessmentQuestion.update({
      where: { id },
      data: { explanation: input.explanation },
    });

    await logAudit({
      userId: session.userId,
      action: "ASSESSMENT_QUESTION_EXPLANATION_UPDATED",
      entityType: "AssessmentQuestion",
      entityId: id,
    });

    return NextResponse.json({ question });
  } catch (error) {
    return apiError(error);
  }
}
