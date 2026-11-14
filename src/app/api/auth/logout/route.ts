import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth/session";
import { logAudit } from "@/server/services/audit";
import { apiError } from "@/lib/api/handler";

export async function POST() {
  try {
    const session = await getSession();
    await clearSessionCookie();
    if (session) {
      await logAudit({ userId: session.userId, action: "USER_LOGOUT", entityType: "User", entityId: session.userId });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
