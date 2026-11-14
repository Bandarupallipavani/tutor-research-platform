import { prisma } from "@/lib/db/prisma";
import { callLLM } from "@/lib/ai/client";
import { buildJudgePrompt } from "./prompt";
import { judgeOutputSchema } from "./schema";
import { JUDGE_CRITERIA } from "./rubric";

const TUTOR_LABELS: Record<string, string> = {
  socratic: "Socratic",
  direct: "Direct-Answer",
  hybrid: "Hybrid Adaptive",
};

/**
 * Evaluates a completed conversation with the LLM-as-a-Judge and persists the
 * result. The judge only ever sees the conversation transcript as inert data
 * — never the tutor's system prompt or internal state — so the tutor being
 * graded cannot influence its own evaluation.
 */
export async function evaluateConversation(conversationId: string, judgeModelConfigId: string) {
  const conversation = await prisma.conversation.findUniqueOrThrow({
    where: { id: conversationId },
    include: {
      messages: { orderBy: { turnIndex: "asc" } },
      experimentRun: { include: { tutorAgent: true, studentProfile: { include: { studentAgent: true } } } },
    },
  });

  const judgeModelConfig = await prisma.modelConfiguration.findUniqueOrThrow({
    where: { id: judgeModelConfigId },
  });

  const { system, user } = buildJudgePrompt({
    tutorStrategyLabel: TUTOR_LABELS[conversation.experimentRun.tutorAgent.key] ?? conversation.experimentRun.tutorAgent.key,
    studentProfileLabel: conversation.experimentRun.studentProfile.studentAgent.name,
    transcript: conversation.messages
      .filter((m) => m.role === "TUTOR" || m.role === "STUDENT")
      .map((m) => ({ role: m.role as "TUTOR" | "STUDENT", content: m.content, turnIndex: m.turnIndex })),
  });

  const result = await callLLM(judgeModelConfig, {
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0,
    jsonMode: true,
    maxTokens: 2048,
  });

  let isValid = true;
  let parseErrorMessage: string | null = null;
  let overallScore = 0;
  let criteriaScores: { criterion: (typeof JUDGE_CRITERIA)[number]; score: number; explanation: string; evidence: string[] }[] = [];
  let answerLeakageInstances: string[] = [];
  let teachingMistakes: string[] = [];
  let improvementSuggestions: string[] = [];
  let rawParsed: unknown = null;

  try {
    rawParsed = JSON.parse(result.content);
    const parsed = judgeOutputSchema.parse(rawParsed);
    criteriaScores = parsed.criteria;
    // Recompute the overall score as the mean of the five criterion scores
    // rather than trusting the model's self-reported figure, so aggregate
    // statistics stay internally consistent even if the model's own average
    // arithmetic is off.
    overallScore = Number(
      (criteriaScores.reduce((sum, c) => sum + c.score, 0) / criteriaScores.length).toFixed(2)
    );
    answerLeakageInstances = parsed.answerLeakageInstances;
    teachingMistakes = parsed.teachingMistakes;
    improvementSuggestions = parsed.improvementSuggestions;
  } catch (err) {
    isValid = false;
    parseErrorMessage = err instanceof Error ? err.message : "Unknown parse error";
  }

  const evaluation = await prisma.judgeEvaluation.create({
    data: {
      conversationId,
      judgeModelConfigId,
      overallScore,
      rawOutput: (rawParsed ?? { raw: result.content }) as object,
      isValid,
      parseErrorMessage,
      answerLeakageInstances,
      teachingMistakes,
      improvementSuggestions,
      criterionScores: isValid
        ? {
            create: criteriaScores.map((c) => ({
              criterion: c.criterion,
              score: c.score,
              explanation: c.explanation,
              evidence: c.evidence,
            })),
          }
        : undefined,
    },
    include: { criterionScores: true },
  });

  return { evaluation, usage: result.usage, costUsd: result.costUsd };
}
