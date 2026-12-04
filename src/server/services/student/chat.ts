import type { Prisma, StudentChat, StudentChatMessage } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AuthError } from "@/lib/auth/guard";
import { runTutorTurn } from "@/server/services/tutors";
import { pickDefaultModelConfig } from "@/server/services/models/default-model";
import type { ChatMessage } from "@/lib/ai/types";

export const TUTOR_KEYS = ["socratic", "direct", "hybrid"] as const;
export type TutorKey = (typeof TUTOR_KEYS)[number];

interface MessageMetadata {
  tutorState?: Record<string, unknown>;
  spokenSummary?: string;
  spokenSummarySource?: "llm" | "extractive";
}

export async function getOwnedChat(userId: string, chatId: string): Promise<StudentChat> {
  const chat = await prisma.studentChat.findUnique({ where: { id: chatId } });
  // Same 404 whether it doesn't exist or belongs to someone else, so chat ids can't be probed.
  if (!chat || chat.userId !== userId) throw new AuthError("Chat not found", 404);
  return chat;
}

export function listChats(userId: string) {
  return prisma.studentChat.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, tutorKey: true, topicSlug: true, updatedAt: true },
  });
}

export async function createChat(userId: string, input: { tutorKey: TutorKey; topicSlug?: string }) {
  let title = "New chat";
  if (input.topicSlug) {
    const topic = await prisma.learningModule.findUnique({ where: { slug: input.topicSlug }, select: { title: true } });
    if (!topic) throw new AuthError("Unknown topic", 400);
    title = topic.title;
  }
  return prisma.studentChat.create({
    data: { userId, tutorKey: input.tutorKey, topicSlug: input.topicSlug ?? null, title },
  });
}

function titleFromFirstMessage(content: string): string {
  const oneLine = content.replace(/\s+/g, " ").trim();
  return oneLine.length > 60 ? `${oneLine.slice(0, 57).trimEnd()}…` : oneLine || "New chat";
}

async function topicContext(topicSlug: string | null): Promise<string | null> {
  if (!topicSlug) return null;
  const topic = await prisma.learningModule.findUnique({ where: { slug: topicSlug } });
  if (!topic) return null;
  return `Lesson focus for this session: "${topic.title}". ${topic.summary}\n\nReference notes from the shared course material (use them to stay accurate; follow your teaching policy about how much to reveal):\n${topic.content.slice(0, 3000)}`;
}

export async function sendStudentMessage(userId: string, chatId: string, content: string) {
  const chat = await getOwnedChat(userId, chatId);
  const existing = await prisma.studentChatMessage.findMany({ where: { chatId }, orderBy: { createdAt: "asc" } });

  const tutorAgent = await prisma.tutorAgent.findUniqueOrThrow({
    where: { key: chat.tutorKey },
    include: { promptVersions: { where: { isActive: true }, orderBy: { version: "desc" }, take: 1 } },
  });
  const promptVersion = tutorAgent.promptVersions[0];
  if (!promptVersion) throw new Error(`No active prompt version for tutor "${chat.tutorKey}"`);

  const context = await topicContext(chat.topicSlug);
  const history: ChatMessage[] = [
    ...existing.map((m): ChatMessage => ({ role: m.role === "USER" ? "user" : "assistant", content: m.content })),
    { role: "user", content },
  ];
  const lastAssistant = [...existing].reverse().find((m) => m.role === "ASSISTANT");
  const priorState = (lastAssistant?.metadata as MessageMetadata | null)?.tutorState;

  const reply = await runTutorTurn(chat.tutorKey, {
    modelConfig: await pickDefaultModelConfig(),
    systemPrompt: context ? `${promptVersion.systemPrompt}\n\n${context}` : promptVersion.systemPrompt,
    history,
    priorState,
  });

  const isFirstMessage = existing.length === 0;
  const [userMessage, assistantMessage, updatedChat] = await prisma.$transaction([
    prisma.studentChatMessage.create({ data: { chatId, role: "USER", content } }),
    prisma.studentChatMessage.create({
      data: {
        chatId,
        role: "ASSISTANT",
        content: reply.content,
        metadata: { tutorState: reply.metadata } as Prisma.InputJsonValue,
      },
    }),
    prisma.studentChat.update({
      where: { id: chatId },
      data: isFirstMessage && !chat.topicSlug ? { title: titleFromFirstMessage(content) } : { updatedAt: new Date() },
    }),
  ]);

  return { chat: updatedChat, userMessage: toClientMessage(userMessage), assistantMessage: toClientMessage(assistantMessage) };
}

/** Strips internal tutor state before anything reaches the browser. */
export function toClientMessage(m: StudentChatMessage) {
  const meta = (m.metadata as MessageMetadata | null) ?? {};
  const tutorState = meta.tutorState ?? {};
  return {
    id: m.id,
    role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
    content: m.content,
    createdAt: m.createdAt,
    switchedToDirect: tutorState.lastAction === "direct_explanation",
  };
}

export async function getSpokenSummaryCache(messageId: string): Promise<{ message: StudentChatMessage; cached?: string }> {
  const message = await prisma.studentChatMessage.findUniqueOrThrow({ where: { id: messageId } });
  const meta = (message.metadata as MessageMetadata | null) ?? {};
  return { message, cached: meta.spokenSummary };
}

export async function storeSpokenSummary(message: StudentChatMessage, summary: string, source: "llm" | "extractive") {
  const meta = (message.metadata as MessageMetadata | null) ?? {};
  await prisma.studentChatMessage.update({
    where: { id: message.id },
    data: { metadata: { ...meta, spokenSummary: summary, spokenSummarySource: source } as Prisma.InputJsonValue },
  });
}
