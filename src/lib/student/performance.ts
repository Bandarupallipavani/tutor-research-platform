import { categoryLabel } from "@/lib/student/motivation";

/** Below this many answers, accuracy says too little about a student to judge how they're doing. */
export const MIN_ANSWERS_FOR_STATUS = 5;
export const NEEDS_SUPPORT_BELOW_PCT = 60;

export type PerformanceStatus = "not_started" | "getting_started" | "needs_support" | "on_track";

export interface AnswerRecord {
  isCorrect: boolean;
  category: string;
}

function percent(correct: number, answered: number): number | null {
  return answered ? Math.round((correct / answered) * 100) : null;
}

export function performanceStatus(answered: number, accuracyPct: number | null, questionsAsked: number): PerformanceStatus {
  if (answered === 0 && questionsAsked === 0) return "not_started";
  if (answered < MIN_ANSWERS_FOR_STATUS || accuracyPct == null) return "getting_started";
  return accuracyPct < NEEDS_SUPPORT_BELOW_PCT ? "needs_support" : "on_track";
}

export function summarizeAnswers(answers: AnswerRecord[]) {
  const correct = answers.filter((a) => a.isCorrect).length;
  return { answered: answers.length, correct, accuracyPct: percent(correct, answers.length) };
}

/** Accuracy per topic, weakest first. Topics nobody has answered are left out rather than shown as 0%. */
export function accuracyByTopic(answers: AnswerRecord[]) {
  const groups = new Map<string, AnswerRecord[]>();
  for (const a of answers) groups.set(a.category, [...(groups.get(a.category) ?? []), a]);
  return [...groups]
    .map(([category, group]) => {
      const { answered, correct, accuracyPct } = summarizeAnswers(group);
      return { category, label: categoryLabel(category), answered, correct, accuracyPct: accuracyPct ?? 0 };
    })
    .sort((a, b) => a.accuracyPct - b.accuracyPct || a.label.localeCompare(b.label));
}
