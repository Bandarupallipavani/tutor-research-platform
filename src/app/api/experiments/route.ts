import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess, requireResearcher } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { createExperimentSchema } from "@/lib/validation/experiment";
import { logAudit } from "@/server/services/audit";

export async function GET() {
  try {
    await requireResearchAccess();
    const experiments = await prisma.experiment.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        project: { select: { id: true, name: true } },
        _count: { select: { runs: true } },
      },
    });
    return NextResponse.json({ experiments });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireResearcher();
    const input = createExperimentSchema.parse(await req.json());

    const project = await prisma.researchProject.findUniqueOrThrow({ where: { id: input.projectId } });
    if (project.ownerId !== session.userId) {
      return NextResponse.json({ error: "You do not own this research project" }, { status: 403 });
    }

    const experiment = await prisma.experiment.create({
      data: {
        projectId: input.projectId,
        name: input.name,
        description: input.description,
        config: input.config,
        createdById: session.userId,
      },
    });

    await logAudit({ userId: session.userId, action: "EXPERIMENT_CREATED", entityType: "Experiment", entityId: experiment.id });
    return NextResponse.json({ experiment });
  } catch (error) {
    return apiError(error);
  }
}
