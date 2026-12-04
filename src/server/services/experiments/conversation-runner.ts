import type { ModelConfiguration, TutorAgent, TutorPromptVersion, StudentProfile, StudentAgent, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { runTutorTurn } from "@/server/services/tutors";
import { runStudentTurn } from "@/server/services/students";
import { toTutorHistory, toStudentHistory, lastTutorState } from "@/server/services/conversation/history";

export interface ConversationRunParams {
  experimentRunId: string;
  tutorAgent: TutorAgent;
  promptVersion: TutorPromptVersion;
  studentProfile: StudentProfile & { studentAgent: StudentAgent };
  modelConfig: ModelConfiguration;
  maxTurnPairs: number;
  /** Per-question protocol: the student opens by bringing the concept-test item (and their answer) to the tutor. */
  openingStudentMessage?: string;
  seed?: number;
}

export interface ConversationRunResult {
  conversationId: string;
  transcriptText: string;
  totalUsage: { inputTokens: number; outputTokens: number; totalTokens: number };
  totalCostUsd: number;
}

/**
 * Runs the tutor/student conversation loop for exactly `maxTurnPairs`
 * exchanges and persists every turn. Each tutor turn and student turn is one
 * LLM call.
 */
export async function runConversation(params: ConversationRunParams): Promise<ConversationRunResult> {
  const conversation = await prisma.conversation.create({
    data: { experimentRunId: params.experimentRunId },
  });

  let totalUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  let totalCostUsd = 0;
  let turnIndex = 0;

  if (params.openingStudentMessage) {
    await prisma.conversationMessage.create({
      data: { conversationId: conversation.id, role: "STUDENT", content: params.openingStudentMessage, turnIndex: turnIndex++ },
    });
  }

  for (let pair = 0; pair < params.maxTurnPairs; pair++) {
    const messagesSoFar = await prisma.conversationMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { turnIndex: "asc" },
    });

    // Tutor turn
    const tutorResult = await runTutorTurn(params.tutorAgent.key, {
      modelConfig: params.modelConfig,
      systemPrompt: params.promptVersion.systemPrompt,
      history: toTutorHistory(messagesSoFar),
      priorState: lastTutorState(messagesSoFar),
      seed: params.seed,
    });
    await prisma.conversationMessage.create({
      data: {
        conversationId: conversation.id,
        role: "TUTOR",
        content: tutorResult.content,
        turnIndex: turnIndex++,
        metadata: tutorResult.metadata as Prisma.InputJsonValue,
      },
    });
    totalUsage = addUsage(totalUsage, tutorResult.usage);
    totalCostUsd += tutorResult.costUsd;

    // Student turn
    const messagesWithTutorTurn = await prisma.conversationMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { turnIndex: "asc" },
    });
    const studentResult = await runStudentTurn({
      modelConfig: params.modelConfig,
      systemPrompt: params.studentProfile.systemPrompt,
      history: toStudentHistory(messagesWithTutorTurn),
      seed: params.seed,
    });
    await prisma.conversationMessage.create({
      data: {
        conversationId: conversation.id,
        role: "STUDENT",
        content: studentResult.content,
        turnIndex: turnIndex++,
      },
    });
    totalUsage = addUsage(totalUsage, studentResult.usage);
    totalCostUsd += studentResult.costUsd;
  }

  const finalMessages = await prisma.conversationMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { turnIndex: "asc" },
  });

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { status: "COMPLETED", turnCount: finalMessages.length, endedAt: new Date() },
  });

  const transcriptText = finalMessages.map((m) => `${m.role}: ${m.content}`).join("\n\n");

  return { conversationId: conversation.id, transcriptText, totalUsage, totalCostUsd };
}

function addUsage(
  a: { inputTokens: number; outputTokens: number; totalTokens: number },
  b: { inputTokens: number; outputTokens: number; totalTokens: number }
) {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    totalTokens: a.totalTokens + b.totalTokens,
  };
}
