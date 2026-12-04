import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

export async function GET() {
  try {
    await requireResearchAccess();
    return NextResponse.json({ activeCount: await prisma.assessmentQuestion.count({ where: { isActive: true } }) });
  } catch (error) {
    return apiError(error);
  }
}
