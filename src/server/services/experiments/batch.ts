import { prisma } from "@/lib/db/prisma";
import { experimentConfigSchema } from "@/lib/validation/experiment";
import { executeExperimentRun } from "./orchestrator";

/** Creates one ExperimentRun per (tutor × student profile × model) combination, all starting PENDING. */
export async function expandExperimentRuns(experimentId: string): Promise<string[]> {
  const experiment = await prisma.experiment.findUniqueOrThrow({ where: { id: experimentId } });
  const config = experimentConfigSchema.parse(experiment.config);

  const tutorAgents = await prisma.tutorAgent.findMany({
    where: { key: { in: config.tutorAgentKeys } },
    include: { promptVersions: { where: { isActive: true }, orderBy: { version: "desc" }, take: 1 } },
  });
  const latestQuestionVersion = await prisma.assessmentQuestion.aggregate({ _max: { version: true } });
  const questionBankVersion = String(latestQuestionVersion._max.version ?? 1);

  const runIds: string[] = [];
  let index = 0;
  for (const tutorKey of config.tutorAgentKeys) {
    const tutorAgent = tutorAgents.find((t) => t.key === tutorKey);
    const promptVersion = tutorAgent?.promptVersions[0];
    if (!tutorAgent || !promptVersion) {
      throw new Error(`No active prompt version found for tutor "${tutorKey}" — seed the database first.`);
    }

    for (const studentProfileId of config.studentProfileIds) {
      for (const modelConfigId of config.modelConfigIds) {
        const run = await prisma.experimentRun.create({
          data: {
            experimentId,
            tutorAgentId: tutorAgent.id,
            promptVersionId: promptVersion.id,
            studentProfileId,
            modelConfigId,
            questionBankVersion,
            temperature: config.temperature,
            seed: config.seed != null ? config.seed + index : null,
            status: "PENDING",
          },
        });
        runIds.push(run.id);
        index += 1;
      }
    }
  }

  return runIds;
}

/** Runs all PENDING runs for an experiment with a concurrency cap, retrying nothing automatically — failed runs stay FAILED for manual/explicit retry. */
export async function runExperimentBatch(experimentId: string): Promise<{ completed: string[]; failed: string[] }> {
  const experiment = await prisma.experiment.findUniqueOrThrow({ where: { id: experimentId } });
  const config = experimentConfigSchema.parse(experiment.config);

  const pendingRuns = await prisma.experimentRun.findMany({
    where: { experimentId, status: "PENDING" },
    select: { id: true },
  });

  await prisma.experiment.update({ where: { id: experimentId }, data: { status: "RUNNING" } });

  const completed: string[] = [];
  const failed: string[] = [];
  const queue = [...pendingRuns.map((r) => r.id)];
  const concurrency = Math.max(1, config.concurrencyLimit);

  async function worker() {
    while (queue.length > 0) {
      const runId = queue.shift();
      if (!runId) return;
      try {
        await executeExperimentRun(runId);
        completed.push(runId);
      } catch {
        failed.push(runId);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  await prisma.experiment.update({
    where: { id: experimentId },
    data: { status: failed.length > 0 && completed.length === 0 ? "FAILED" : "COMPLETED" },
  });

  return { completed, failed };
}
