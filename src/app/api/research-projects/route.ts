import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess, requireResearcher } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { logAudit } from "@/server/services/audit";

const createSchema = z.object({
  name: z.string().min(2).max(200),
  description: z.string().max(2000).optional(),
});

export async function GET() {
  try {
    const session = await requireResearchAccess();
    const projects = await prisma.researchProject.findMany({
      where: { ownerId: session.userId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { experiments: true } } },
    });
    return NextResponse.json({ projects });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireResearcher();
    const input = createSchema.parse(await req.json());
    const project = await prisma.researchProject.create({
      data: { name: input.name, description: input.description, ownerId: session.userId },
    });
    await logAudit({ userId: session.userId, action: "PROJECT_CREATED", entityType: "ResearchProject", entityId: project.id });
    return NextResponse.json({ project });
  } catch (error) {
    return apiError(error);
  }
}
