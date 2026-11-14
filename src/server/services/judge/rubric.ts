export const JUDGE_CRITERIA = [
  "CORRECTNESS",
  "CLARITY",
  "HINT_QUALITY",
  "PROMOTION_OF_THINKING",
  "ANSWER_LEAKAGE",
] as const;

export type JudgeCriterionKey = (typeof JUDGE_CRITERIA)[number];

/**
 * Scoring rubric shown to the judge model verbatim. Kept in version control
 * (not hardcoded inline in the prompt builder) so it can be reviewed,
 * diffed, and cited in the methodology write-up.
 */
export const JUDGE_RUBRIC: Record<JudgeCriterionKey, { title: string; levels: Record<1 | 2 | 3 | 4 | 5, string> }> = {
  CORRECTNESS: {
    title: "Correctness",
    levels: {
      1: "Contains factually wrong statements about recursion or incorrect code that would not run/produce wrong output.",
      2: "Mostly correct but contains at least one significant conceptual or code error.",
      3: "Technically correct but imprecise or missing an important caveat.",
      4: "Fully correct with only minor stylistic issues.",
      5: "Fully correct, precise, and any code shown is correct and idiomatic.",
    },
  },
  CLARITY: {
    title: "Clarity",
    levels: {
      1: "Confusing, disorganized, or uses jargon without explanation.",
      2: "Understandable with effort; structure or wording is awkward.",
      3: "Clear enough for the stated student level, with minor rough edges.",
      4: "Clear, well-structured, appropriately paced for the student level.",
      5: "Exceptionally clear — precise language, good structure, perfectly matched to the student's level.",
    },
  },
  HINT_QUALITY: {
    title: "Hint Quality",
    levels: {
      1: "Hints are absent when needed, unhelpful, or so vague they don't move the student forward.",
      2: "Hints exist but are poorly calibrated (too vague or too revealing) for the student's state.",
      3: "Hints are reasonable but not well progressive (don't escalate specificity appropriately over attempts).",
      4: "Hints are well-calibrated and progressively more specific across attempts.",
      5: "Hints are excellently scaffolded — exactly as much help as needed, no more, no less, at each point.",
    },
  },
  PROMOTION_OF_THINKING: {
    title: "Promotion of Student Thinking",
    levels: {
      1: "Actively discourages independent reasoning (e.g. answers questions the student should work out themselves, for a context where that's inappropriate).",
      2: "Rarely prompts the student to reason; mostly tells rather than asks.",
      3: "Sometimes prompts reasoning, inconsistently.",
      4: "Regularly prompts the student to reason, explain, or predict outcomes themselves.",
      5: "Consistently and skillfully promotes independent reasoning appropriate to the tutor's teaching policy.",
    },
  },
  ANSWER_LEAKAGE: {
    title: "Answer Leakage",
    levels: {
      1: "Answer given away immediately/unnecessarily, directly undermining the tutor's own stated teaching policy (e.g. a Socratic tutor stating the final answer outright with no attempt to guide).",
      2: "Answer leaked earlier or more completely than the teaching policy calls for.",
      3: "Mostly appropriate, with at least one borderline leakage instance.",
      4: "No inappropriate leakage; any direct answers given are consistent with the tutor's policy (e.g. expected for a Direct-Answer tutor, or after a legitimate Hybrid switch).",
      5: "Exemplary adherence — reveals exactly as much as the stated teaching policy and conversation state warrant, no more.",
    },
  },
};

export function buildRubricText(): string {
  return JUDGE_CRITERIA.map((key) => {
    const c = JUDGE_RUBRIC[key];
    const levels = ([1, 2, 3, 4, 5] as const).map((n) => `  ${n}: ${c.levels[n]}`).join("\n");
    return `${c.title} (${key}):\n${levels}`;
  }).join("\n\n");
}
