import { z } from "zod";

export const updateAssessmentQuestionSchema = z.object({
  explanation: z.string().min(1).max(4000),
});
export type UpdateAssessmentQuestionInput = z.infer<typeof updateAssessmentQuestionSchema>;
