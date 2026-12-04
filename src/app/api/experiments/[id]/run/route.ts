import { NextResponse } from "next/server";
import { requireResearcher } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { runExperimentBatch } from "@/server/services/experiments/batch";
import { logAudit } from "@/server/services/audit";

/**
 * Starts batch execution and returns immediately (202) rather than blocking
 * the request for the full run duration — runs can take minutes. Progress is
 * polled via GET /api/experiments/[id], which reflects each run's live
 * status as the background batch updates it.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireResearcher();
    const { id } = await params;

    await logAudit({ userId: session.userId, action: "EXPERIMENT_BATCH_STARTED", entityType: "Experiment", entityId: id });

    runExperimentBatch(id).catch((err) => {
      console.error(`Experiment batch ${id} failed to complete:`, err);
    });

    return NextResponse.json({ status: "started" }, { status: 202 });
  } catch (error) {
    return apiError(error);
  }
}
