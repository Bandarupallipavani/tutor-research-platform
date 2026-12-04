import { NextResponse } from "next/server";
import { requireResearcher } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { retryExperimentRun } from "@/server/services/experiments/orchestrator";
import { logAudit } from "@/server/services/audit";

export async function POST(_req: Request, { params }: { params: Promise<{ runId: string }> }) {
  try {
    const session = await requireResearcher();
    const { runId } = await params;

    await logAudit({ userId: session.userId, action: "EXPERIMENT_RUN_RETRIED", entityType: "ExperimentRun", entityId: runId });

    retryExperimentRun(runId).catch((err) => {
      console.error(`Retry for run ${runId} failed:`, err);
    });

    return NextResponse.json({ status: "retrying" }, { status: 202 });
  } catch (error) {
    return apiError(error);
  }
}
