import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireSession();
    const { id } = await params;
    const experiment = await prisma.experiment.findUniqueOrThrow({
      where: { id },
      include: {
        project: { select: { id: true, name: true } },
        runs: {
          include: {
            tutorAgent: true,
            studentProfile: { include: { studentAgent: true } },
            modelConfig: true,
            metrics: true,
            logs: { where: { level: { in: ["warn", "error"] } }, orderBy: { createdAt: "asc" } },
          },
          orderBy: { createdAt: "asc" },
        },
        metrics: true,
      },
    });
    return NextResponse.json({ experiment });
  } catch (error) {
    return apiError(error);
  }
}
