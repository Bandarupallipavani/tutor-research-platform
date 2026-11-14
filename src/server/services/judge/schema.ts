import { z } from "zod";
import { JUDGE_CRITERIA } from "./rubric";

export const judgeCriterionResultSchema = z.object({
  criterion: z.enum(JUDGE_CRITERIA),
  score: z.number().int().min(1).max(5),
  explanation: z.string().min(1),
  evidence: z.array(z.string()).default([]),
});

export const judgeOutputSchema = z.object({
  overallScore: z.number().min(1).max(5),
  criteria: z.array(judgeCriterionResultSchema).length(JUDGE_CRITERIA.length),
  answerLeakageInstances: z.array(z.string()).default([]),
  teachingMistakes: z.array(z.string()).default([]),
  improvementSuggestions: z.array(z.string()).default([]),
});

export type JudgeOutput = z.infer<typeof judgeOutputSchema>;
