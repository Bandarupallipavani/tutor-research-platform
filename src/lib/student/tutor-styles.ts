export type TutorStyleKey = "hybrid" | "socratic" | "direct";

/** Student-facing names for the three research tutor policies, in the order shown (recommended first). */
export const TUTOR_STYLES: { key: TutorStyleKey; label: string; strategy: string; description: string; color: string }[] = [
  {
    key: "hybrid",
    label: "Adapt to me",
    strategy: "Hybrid Adaptive",
    description: "Asks guiding questions first, and explains directly if you get stuck twice on the same step.",
    color: "var(--chart-3)",
  },
  {
    key: "socratic",
    label: "Guide me",
    strategy: "Socratic",
    description: "Never just hands over the answer — helps you discover it with questions and hints.",
    color: "var(--chart-1)",
  },
  {
    key: "direct",
    label: "Explain it",
    strategy: "Direct-Answer",
    description: "Clear, complete explanations with worked Python examples.",
    color: "var(--chart-2)",
  },
];

export function tutorStyle(key: string) {
  return TUTOR_STYLES.find((s) => s.key === key) ?? TUTOR_STYLES[0];
}

export const STARTER_PROMPTS = [
  "What is recursion, in simple words?",
  "Why does my recursive function never stop?",
  "Walk me through factorial(4) on the call stack",
  "How is recursion different from a loop?",
];
