import { prisma } from "@/lib/db/prisma";
import { AuthError } from "@/lib/auth/guard";
import { experimentConfigSchema, planRunMatrix } from "@/lib/validation/experiment";
import { executeExperimentRun } from "./orchestrator";

/**
 * Creates every run in the experiment's matrix (see planRunMatrix), all PENDING. Each run pins the tutor's active
 * prompt version and the question-bank version at expansion time so it stays reproducible if either changes later.
 */
export async function expandExperimentRuns(experimentId: string): Promise<string[]> {
  const experiment = await prisma.experiment.findUniqueOrThrow({ where: { id: experimentId } });
  const config = experimentConfigSchema.parse(experiment.config);

  if ((await prisma.experimentRun.count({ where: { experimentId } })) > 0) {
    throw new AuthError("This experiment has already been expanded into runs.", 409);
  }

  const tutorAgents = await prisma.tutorAgent.findMany({
    where: { key: { in: config.tutorAgentKeys } },
    include: { promptVersions: { where: { isActive: true }, orderBy: { version: "desc" }, take: 1 } },
  });
  const promptByTutor = new Map<string, { tutorAgentId: string; promptVersionId: string }>();
  for (const tutorKey of config.tutorAgentKeys) {
    const tutorAgent = tutorAgents.find((t) => t.key === tutorKey);
    const promptVersion = tutorAgent?.promptVersions[0];
    if (!tutorAgent || !promptVersion) {
      throw new Error(`No active prompt version found for tutor "${tutorKey}" — seed the database first.`);
    }
    promptByTutor.set(tutorKey, { tutorAgentId: tutorAgent.id, promptVersionId: promptVersion.id });
  }

  const [latestQuestionVersion, questions] = await Promise.all([
    prisma.assessmentQuestion.aggregate({ _max: { version: true } }),
    prisma.assessmentQuestion.findMany({ where: { isActive: true }, orderBy: { createdAt: "asc" }, select: { id: true } }),
  ]);
  const questionBankVersion = String(latestQuestionVersion._max.version ?? 1);

  const plan = planRunMatrix(config, questions.map((q) => q.id));
  if (plan.length === 0) throw new Error("This configuration produces no runs — check that the question bank is seeded.");

  const created = await prisma.experimentRun.createManyAndReturn({
    data: plan.map((p) => ({
      experimentId,
      ...promptByTutor.get(p.tutorKey)!,
      studentProfileId: p.studentProfileId,
      modelConfigId: p.modelConfigId,
      questionId: p.questionId,
      repetition: p.repetition,
      questionBankVersion,
      temperature: config.temperature,
      seed: p.seed,
      status: "PENDING" as const,
    })),
    select: { id: true },
  });
  return created.map((r) => r.id);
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
