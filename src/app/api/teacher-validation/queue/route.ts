import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

export async function GET() {
  try {
    const session = await requireSession();
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.userId } });
    if (!teacher) return NextResponse.json({ error: "No teacher profile linked to this account" }, { status: 404 });

    const evaluations = await prisma.teacherEvaluation.findMany({
      where: { teacherId: teacher.id },
      select: { id: true, blindCode: true, completedAt: true, overallScore: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      teacher: { id: teacher.id, name: teacher.name },
      pending: evaluations.filter((e) => !e.completedAt),
      completed: evaluations.filter((e) => e.completedAt),
    });
  } catch (error) {
    return apiError(error);
  }
}
