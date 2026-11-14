import { z } from "zod";

export const updateModelConfigSchema = z.object({
  isActive: z.boolean(),
});
export type UpdateModelConfigInput = z.infer<typeof updateModelConfigSchema>;
