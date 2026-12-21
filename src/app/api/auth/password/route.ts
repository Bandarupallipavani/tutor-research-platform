import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { isDemoAccount } from "@/lib/auth/demo-account";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { changePasswordSchema } from "@/lib/validation/auth";
import { apiError } from "@/lib/api/handler";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { logAudit } from "@/server/services/audit";

/** Changes the signed-in user's password. Every other session of theirs stops working; this one is renewed. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(`password:${session.userId}`, 5, 60_000);
    if (isDemoAccount(session.email)) {
      return NextResponse.json({ error: "Demo accounts are shared, so their password can't be changed." }, { status: 403 });
    }
    const input = changePasswordSchema.parse(await req.json());

    const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { passwordHash: true } });
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
      return NextResponse.json({ error: "Your current password isn't right" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: session.userId },
      data: { passwordHash: await hashPassword(input.newPassword), passwordChangedAt: new Date() },
    });
    await setSessionCookie(session);
    await logAudit({ userId: session.userId, action: "PASSWORD_CHANGED", entityType: "User", entityId: session.userId });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
