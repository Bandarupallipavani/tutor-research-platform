import type { ExperimentConfig } from "../../src/lib/validation/experiment";

export const STARTER_PROJECT = {
  name: "Improving tutor performance",
  description: "Small ready-made experiments. Each changes one thing from the baseline, so a difference in results points to that change.",
};

/** Model and student-profile ids are filled in by the seed, because they differ per database. */
export type StarterConfig = Omit<ExperimentConfig, "studentProfileIds" | "modelConfigIds" | "judgeModelConfigId">;

/** Small and one run at a time, to stay within free API tiers. */
const BASELINE: StarterConfig = {
  tutorAgentKeys: ["hybrid"],
  maxTurnPairs: 3,
  concurrencyLimit: 1,
  temperature: 0.7,
  protocol: "per_question",
  repetitions: 1,
  questionLimit: 3,
};

export const STARTER_STUDENT_KEYS = ["beginner", "misconception"];

export const starterExperiments: { name: string; description: string; config: StarterConfig }[] = [
  {
    name: "1. Baseline",
    description: "The Hybrid tutor with normal settings: 3 exchanges, temperature 0.7. Run this first and compare the others with it.",
    config: BASELINE,
  },
  {
    name: "2. Longer conversations",
    description: "Same as the baseline, but 6 exchanges instead of 3. Does more tutoring time help students learn more?",
    config: { ...BASELINE, maxTurnPairs: 6 },
  },
  {
    name: "3. More focused answers",
    description: "Same as the baseline, but temperature 0.2 instead of 0.7. Do steadier, less varied replies teach better?",
    config: { ...BASELINE, temperature: 0.2 },
  },
  {
    name: "4. Other teaching styles",
    description: "Same as the baseline, but with the Socratic and Direct-Answer tutors instead of Hybrid. Which style works best?",
    config: { ...BASELINE, tutorAgentKeys: ["socratic", "direct"] },
  },
];
