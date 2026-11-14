import type { ConversationMessage } from "@prisma/client";
import type { ChatMessage } from "@/lib/ai/types";

/** Tutor's point of view: its own prior turns are "assistant", the student's are "user". */
export function toTutorHistory(messages: ConversationMessage[]): ChatMessage[] {
  return messages
    .filter((m) => m.role === "TUTOR" || m.role === "STUDENT")
    .map((m) => ({ role: m.role === "TUTOR" ? "assistant" : "user", content: m.content }));
}

/** Student's point of view: the tutor's turns are "user", the student's own prior turns are "assistant". */
export function toStudentHistory(messages: ConversationMessage[]): ChatMessage[] {
  return messages
    .filter((m) => m.role === "TUTOR" || m.role === "STUDENT")
    .map((m) => ({ role: m.role === "STUDENT" ? "assistant" : "user", content: m.content }));
}

export function lastTutorState(messages: ConversationMessage[]): Record<string, unknown> | undefined {
  const lastTutor = [...messages].reverse().find((m) => m.role === "TUTOR");
  return (lastTutor?.metadata as Record<string, unknown> | null) ?? undefined;
}
