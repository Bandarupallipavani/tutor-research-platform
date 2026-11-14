import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

/** Returns one assignment's transcript for blind review — deliberately excludes tutor strategy, model, and student profile identity. */
export async function GET(_req: Request, { params }: { params: Promise<{ evaluationId: string }> }) {
  try {
    const session = await requireSession();
    const { evaluationId } = await params;

    const evaluation = await prisma.teacherEvaluation.findUniqueOrThrow({
      where: { id: evaluationId },
      include: {
        teacher: true,
        conversation: { include: { messages: { orderBy: { turnIndex: "asc" }, select: { role: true, content: true, turnIndex: true } } } },
      },
    });

    if (evaluation.teacher.userId !== session.userId) {
      return NextResponse.json({ error: "Not your assignment" }, { status: 403 });
    }

    return NextResponse.json({
      id: evaluation.id,
      blindCode: evaluation.blindCode,
      completedAt: evaluation.completedAt,
      transcript: evaluation.conversation.messages,
    });
  } catch (error) {
    return apiError(error);
  }
}
