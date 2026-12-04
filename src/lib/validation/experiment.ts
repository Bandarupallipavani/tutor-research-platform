import { z } from "zod";

export const experimentConfigSchema = z.object({
  tutorAgentKeys: z.array(z.enum(["socratic", "direct", "hybrid"])).min(1),
  studentProfileIds: z.array(z.string()).min(1),
  modelConfigIds: z.array(z.string()).min(1),
  judgeModelConfigId: z.string(),
  maxTurnPairs: z.number().int().min(1).max(20).default(6),
  concurrencyLimit: z.number().int().min(1).max(10).default(3),
  temperature: z.number().min(0).max(2).default(0.7),
  seed: z.number().int().optional(),
  // per_question: the proposal's design — for each concept-test item the simulated student answers it, talks to the
  // tutor about it, then answers it again (one run and one conversation per item). whole_test: full 20-item pretest,
  // one open-ended conversation, full 20-item posttest.
  protocol: z.enum(["per_question", "whole_test"]).default("per_question"),
  repetitions: z.number().int().min(1).max(10).default(1),
  /** Use only the first N active concept-test items (bank order); omit for all of them. */
  questionLimit: z.number().int().min(1).max(200).optional(),
});
export type ExperimentConfig = z.infer<typeof experimentConfigSchema>;

export interface PlannedRun {
  tutorKey: string;
  studentProfileId: string;
  modelConfigId: string;
  questionId: string | null;
  repetition: number;
  seed: number | null;
}

/** The full run matrix: tutors × student profiles × models × (questions, per-question protocol only) × repetitions. */
export function planRunMatrix(config: ExperimentConfig, questionIds: string[]): PlannedRun[] {
  const items: (string | null)[] = config.protocol === "per_question" ? questionIds.slice(0, config.questionLimit) : [null];
  const runs: PlannedRun[] = [];
  for (const tutorKey of config.tutorAgentKeys) {
    for (const studentProfileId of config.studentProfileIds) {
      for (const modelConfigId of config.modelConfigIds) {
        for (const questionId of items) {
          for (let repetition = 0; repetition < config.repetitions; repetition++) {
            runs.push({
              tutorKey,
              studentProfileId,
              modelConfigId,
              questionId,
              repetition,
              seed: config.seed != null ? config.seed + runs.length : null,
            });
          }
        }
      }
    }
  }
  return runs;
}

export const createExperimentSchema = z.object({
  projectId: z.string(),
  name: z.string().min(2).max(200),
  description: z.string().max(2000).optional(),
  config: experimentConfigSchema,
});
export type CreateExperimentInput = z.infer<typeof createExperimentSchema>;
