import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireRole } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { logAudit } from "@/server/services/audit";

const updateRoleSchema = z.object({ role: z.enum(["ADMIN", "RESEARCHER", "TEACHER", "VIEWER", "STUDENT"]) });

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    const { role } = updateRoleSchema.parse(await req.json());
    // Prevents an admin from accidentally locking themselves (and possibly everyone) out of admin settings.
    if (id === session.userId) {
      return NextResponse.json({ error: "You can't change your own role." }, { status: 400 });
    }
    const before = await prisma.user.findUniqueOrThrow({ where: { id }, select: { role: true } });
    const user = await prisma.user.update({ where: { id }, data: { role }, select: { id: true, name: true, email: true, role: true } });
    await logAudit({ userId: session.userId, action: "USER_ROLE_CHANGED", entityType: "User", entityId: id, metadata: { from: before.role, to: role } });
    return NextResponse.json({ user });
  } catch (error) {
    return apiError(error);
  }
}
