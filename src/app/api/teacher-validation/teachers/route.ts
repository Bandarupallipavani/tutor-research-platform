import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, requireResearchAccess } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { createTeacherSchema } from "@/lib/validation/teacher";
import { logAudit } from "@/server/services/audit";

export async function GET() {
  try {
    await requireResearchAccess();
    const teachers = await prisma.teacher.findMany({
      include: { _count: { select: { evaluations: true } } },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ teachers });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireRole("ADMIN", "RESEARCHER");
    const input = createTeacherSchema.parse(await req.json());

    let userId: string | null = null;
    if (input.linkToUserEmail) {
      const user = await prisma.user.findUnique({ where: { email: input.linkToUserEmail } });
      userId = user?.id ?? null;
    }

    const teacher = await prisma.teacher.create({
      data: { name: input.name, email: input.email, userId },
    });
    await logAudit({ userId: session.userId, action: "TEACHER_CREATED", entityType: "Teacher", entityId: teacher.id });
    return NextResponse.json({ teacher });
  } catch (error) {
    return apiError(error);
  }
}
