import { z } from "zod";
import { JUDGE_CRITERIA } from "@/server/services/judge/rubric";

export const createTeacherSchema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  linkToUserEmail: z.string().email().optional(),
});

export const assignSchema = z.object({
  teacherId: z.string(),
  count: z.number().int().min(1).max(60).default(10),
});

export const submitEvaluationSchema = z.object({
  criterionScores: z.record(z.enum(JUDGE_CRITERIA), z.number().int().min(1).max(5)),
  comments: z.string().max(5000).optional(),
});
