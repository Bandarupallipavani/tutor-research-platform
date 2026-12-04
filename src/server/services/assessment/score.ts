import type { AssessmentPhase, ModelConfiguration } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { callLLM } from "@/lib/ai/client";
import { assessmentAnswerSchema } from "./schema";

const LETTERS = ["A", "B", "C", "D"] as const;

/**
 * Has the simulated student agent actually take the pre/post assessment in
 * character (spec step: "Student agent answers questions"), rather than
 * sampling from a static probability table. This is what gives the
 * pre-test → post-test comparison real signal: the post-test prompt includes
 * the full tutoring transcript the student just had, so a more effective
 * tutoring conversation can plausibly change the simulated student's
 * answers, the same way it would for a real learner.
 */
export async function runAssessment(params: {
  experimentRunId: string;
  phase: AssessmentPhase;
  studentSystemPrompt: string;
  modelConfig: ModelConfiguration;
  /** Required (and only used) for the POST phase: the just-completed tutoring conversation, as plain text turns. */
  conversationTranscript?: string;
  /** Restrict to these items (the per-question protocol passes exactly one); omit for the whole active bank. */
  questionIds?: string[];
  seed?: number;
}) {
  const questions = await prisma.assessmentQuestion.findMany({
    where: params.questionIds ? { id: { in: params.questionIds } } : { isActive: true },
    include: { options: true },
    orderBy: { createdAt: "asc" },
  });

  const attempt = await prisma.assessmentAttempt.create({
    data: {
      experimentRunId: params.experimentRunId,
      phase: params.phase,
      totalQuestions: questions.length,
    },
  });

  const questionBlock = questions
    .map((q, i) => {
      const options = q.options
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((o, oi) => `   ${LETTERS[oi]}. ${o.text}`)
        .join("\n");
      return `${i + 1}. [id:${q.id}] ${q.text}\n${options}`;
    })
    .join("\n\n");

  const phaseInstruction =
    params.phase === "PRE"
      ? "This is a PRE-TEST, before any tutoring on this material. Answer based only on what you already know from your profile — do not assume any tutoring has happened yet."
      : `This is a POST-TEST, after the tutoring conversation below. Answer based on your honest understanding now, which may or may not have improved depending on what was actually explained well in the conversation — do not assume you now understand something the conversation didn't actually clarify for you.\n\nTutoring conversation you just had:\n${params.conversationTranscript ?? "(no conversation recorded)"}`;

  const system = `${params.studentSystemPrompt}

You are now taking a ${questions.length}-question multiple-choice quiz about recursion, answering strictly as this student would. ${phaseInstruction}

Respond with ONLY a JSON object: {"answers": [{"questionId": "<id>", "selected": "A"|"B"|"C"|"D"}, ...]} covering every question, in order, using the given question ids.`;

  const result = await callLLM(params.modelConfig, {
    messages: [
      { role: "system", content: system },
      { role: "user", content: questionBlock },
    ],
    temperature: 0.3,
    jsonMode: true,
    maxTokens: 2048,
    seed: params.seed,
  });

  let answerByQuestionId = new Map<string, "A" | "B" | "C" | "D">();
  try {
    const parsed = assessmentAnswerSchema.parse(JSON.parse(result.content));
    answerByQuestionId = new Map(parsed.answers.map((a) => [a.questionId, a.selected]));
  } catch {
    // Leave the map empty — every question below falls through to "unanswered"
    // rather than silently fabricating a guess.
  }

  let score = 0;
  const responses: { questionId: string; selectedLetter: string | null; isCorrect: boolean }[] = [];
  for (const question of questions) {
    const sortedOptions = question.options.slice().sort((a, b) => a.order - b.order);
    const letter = answerByQuestionId.get(question.id);
    const selectedOption = letter ? sortedOptions[LETTERS.indexOf(letter)] : undefined;
    const isCorrect = selectedOption?.isCorrect ?? false;
    if (isCorrect) score += 1;
    responses.push({ questionId: question.id, selectedLetter: selectedOption ? letter! : null, isCorrect });

    await prisma.assessmentResponse.create({
      data: {
        attemptId: attempt.id,
        questionId: question.id,
        selectedOptionId: selectedOption?.id ?? null,
        isCorrect,
        // Simulated agents don't have real per-question timing; this is a
        // fixed placeholder, not a measured value, and is documented as such.
        timeSpentSec: 20,
      },
    });
  }

  const completed = await prisma.assessmentAttempt.update({
    where: { id: attempt.id },
    data: { score, completedAt: new Date() },
  });

  return { attempt: completed, responses, usage: result.usage, costUsd: result.costUsd };
}
