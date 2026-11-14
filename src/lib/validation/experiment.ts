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
});
export type ExperimentConfig = z.infer<typeof experimentConfigSchema>;

export const createExperimentSchema = z.object({
  projectId: z.string(),
  name: z.string().min(2).max(200),
  description: z.string().max(2000).optional(),
  config: experimentConfigSchema,
});
export type CreateExperimentInput = z.infer<typeof createExperimentSchema>;
