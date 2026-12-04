import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

export async function GET() {
  try {
    await requireResearchAccess();
    const tutorAgents = await prisma.tutorAgent.findMany({
      include: { promptVersions: { where: { isActive: true }, orderBy: { version: "desc" }, take: 1 } },
      orderBy: { key: "asc" },
    });
    return NextResponse.json({ tutorAgents });
  } catch (error) {
    return apiError(error);
  }
}
