import { z } from "zod";

export const assessmentAnswerSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string(),
      selected: z.enum(["A", "B", "C", "D"]),
    })
  ),
});
export type AssessmentAnswers = z.infer<typeof assessmentAnswerSchema>;
