import { z } from "zod";

const tutorKey = z.enum(["socratic", "direct", "hybrid"]);
const messageContent = z.string().trim().min(1, "Message can't be empty").max(4000, "Message is too long (4,000 characters max)");

export const createChatSchema = z.object({
  tutorKey,
  topicSlug: z.string().max(200).optional(),
  message: messageContent.optional(),
});

export const sendMessageSchema = z.object({ content: messageContent });

export const startQuizSchema = z.object({
  questionCount: z.number().int().min(1).max(20),
  category: z.string().max(100).optional(),
});

export const answerQuizSchema = z.object({
  questionId: z.string().min(1),
  selectedOptionId: z.string().min(1),
  timeSpentSec: z.number().min(0).max(3600),
});

export const preferencesSchema = z.object({
  autoVoice: z.boolean(),
  voiceMode: z.enum(["summary", "full"]),
  speechRate: z.number().min(0.5).max(2),
  voiceName: z.string().max(200).nullable(),
  textSize: z.enum(["normal", "large", "xlarge"]),
  dailyGoal: z.number().int().min(1).max(50),
  preferredTutor: tutorKey,
});
export type Preferences = z.infer<typeof preferencesSchema>;

export const ttsSchema = z.object({ text: z.string().trim().min(1).max(1500) });
