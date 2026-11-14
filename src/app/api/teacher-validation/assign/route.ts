import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { assignSchema } from "@/lib/validation/teacher";
import { assignConversationsForReview } from "@/server/services/teacher-validation/assign";
import { logAudit } from "@/server/services/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireRole("ADMIN", "RESEARCHER");
    const input = assignSchema.parse(await req.json());
    const created = await assignConversationsForReview(input.teacherId, input.count);
    await logAudit({
      userId: session.userId,
      action: "TEACHER_EVALUATIONS_ASSIGNED",
      entityType: "Teacher",
      entityId: input.teacherId,
      metadata: { count: created.length },
    });
    return NextResponse.json({ assigned: created.length });
  } catch (error) {
    return apiError(error);
  }
}
