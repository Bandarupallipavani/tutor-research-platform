import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

// A full proposal-scale experiment has ~1,620 runs; the page polls this every few seconds, so it gets live
// status counts for all of them but only the first page of run rows.
const RUN_ROW_LIMIT = 300;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireResearchAccess();
    const { id } = await params;
    const [experiment, statusGroups] = await Promise.all([
      prisma.experiment.findUniqueOrThrow({
        where: { id },
        include: {
          project: { select: { id: true, name: true } },
          runs: {
            include: {
              tutorAgent: true,
              studentProfile: { include: { studentAgent: true } },
              modelConfig: true,
              metrics: true,
              question: { select: { text: true } },
              logs: { where: { level: { in: ["warn", "error"] } }, orderBy: { createdAt: "asc" } },
            },
            orderBy: { createdAt: "asc" },
            take: RUN_ROW_LIMIT,
          },
        },
      }),
      prisma.experimentRun.groupBy({ by: ["status"], where: { experimentId: id }, _count: { _all: true } }),
    ]);
    const statusCounts = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all]));
    const totalRuns = statusGroups.reduce((sum, g) => sum + g._count._all, 0);
    return NextResponse.json({ experiment, statusCounts, totalRuns });
  } catch (error) {
    return apiError(error);
  }
}
