import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

export async function GET() {
  try {
    await requireResearchAccess();
    const studentProfiles = await prisma.studentProfile.findMany({
      include: { studentAgent: true },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ studentProfiles });
  } catch (error) {
    return apiError(error);
  }
}
