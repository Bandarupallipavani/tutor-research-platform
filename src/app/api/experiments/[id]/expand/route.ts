import { NextResponse } from "next/server";
import { requireResearcher } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { expandExperimentRuns } from "@/server/services/experiments/batch";
import { logAudit } from "@/server/services/audit";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireResearcher();
    const { id } = await params;
    const runIds = await expandExperimentRuns(id);
    await logAudit({ userId: session.userId, action: "EXPERIMENT_EXPANDED", entityType: "Experiment", entityId: id, metadata: { runCount: runIds.length } });
    return NextResponse.json({ runIds });
  } catch (error) {
    return apiError(error);
  }
}
