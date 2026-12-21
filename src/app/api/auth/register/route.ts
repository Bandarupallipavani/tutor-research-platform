import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { registerFormSchema } from "@/lib/validation/auth";
import { hashPassword } from "@/lib/auth/password";
import { signupCodeAccepted } from "@/lib/auth/signup-code";
import { setSessionCookie } from "@/lib/auth/session";
import { apiError } from "@/lib/api/handler";
import { checkRateLimit } from "@/lib/api/rate-limit";
import { logAudit } from "@/server/services/audit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "unknown";
    const { allowed } = checkRateLimit(`register:${ip}`, 5, 60_000);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await req.json();
    const input = registerFormSchema.parse(body);
    // Checked first, so without the code nobody can find out which emails have accounts.
    if (!signupCodeAccepted(input.signupCode)) {
      return NextResponse.json({ error: "That sign-up code isn't right. Ask your teacher for the current code." }, { status: 403 });
    }

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: "STUDENT",
      },
    });

    await setSessionCookie({ userId: user.id, email: user.email, name: user.name, role: user.role });
    await logAudit({ userId: user.id, action: "USER_REGISTERED", entityType: "User", entityId: user.id });

    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    return apiError(error);
  }
}
