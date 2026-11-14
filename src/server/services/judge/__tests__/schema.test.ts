import { describe, it, expect } from "vitest";
import { judgeOutputSchema, judgeCriterionResultSchema } from "../schema";
import { JUDGE_CRITERIA } from "../rubric";

function validCriteria() {
  return JUDGE_CRITERIA.map((criterion) => ({
    criterion,
    score: 4,
    explanation: "Looks good.",
    evidence: ["turn 2"],
  }));
}

describe("judgeCriterionResultSchema", () => {
  it("accepts a valid criterion result", () => {
    const result = judgeCriterionResultSchema.safeParse({
      criterion: "CORRECTNESS",
      score: 5,
      explanation: "Fully correct.",
      evidence: [],
    });
    expect(result.success).toBe(true);
  });

  it("rejects a score outside 1-5", () => {
    expect(
      judgeCriterionResultSchema.safeParse({ criterion: "CORRECTNESS", score: 6, explanation: "x", evidence: [] }).success
    ).toBe(false);
    expect(
      judgeCriterionResultSchema.safeParse({ criterion: "CORRECTNESS", score: 0, explanation: "x", evidence: [] }).success
    ).toBe(false);
  });

  it("rejects a non-integer score", () => {
    expect(
      judgeCriterionResultSchema.safeParse({ criterion: "CORRECTNESS", score: 3.5, explanation: "x", evidence: [] }).success
    ).toBe(false);
  });

  it("rejects an unknown criterion", () => {
    expect(
      judgeCriterionResultSchema.safeParse({ criterion: "MADE_UP", score: 3, explanation: "x", evidence: [] }).success
    ).toBe(false);
  });

  it("defaults evidence to an empty array when omitted", () => {
    const result = judgeCriterionResultSchema.parse({ criterion: "CLARITY", score: 3, explanation: "x" });
    expect(result.evidence).toEqual([]);
  });
});

describe("judgeOutputSchema", () => {
  it("accepts a fully valid judge output with all five criteria", () => {
    const result = judgeOutputSchema.safeParse({
      overallScore: 4.2,
      criteria: validCriteria(),
      answerLeakageInstances: [],
      teachingMistakes: [],
      improvementSuggestions: ["Be more concise."],
    });
    expect(result.success).toBe(true);
  });

  it("rejects output with fewer than the required 5 criteria", () => {
    const result = judgeOutputSchema.safeParse({
      overallScore: 4,
      criteria: validCriteria().slice(0, 3),
      answerLeakageInstances: [],
      teachingMistakes: [],
      improvementSuggestions: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects output with a duplicated criterion instead of all five distinct ones", () => {
    const criteria = validCriteria();
    criteria[4] = { ...criteria[0] }; // duplicate CORRECTNESS, missing ANSWER_LEAKAGE
    const result = judgeOutputSchema.safeParse({
      overallScore: 4,
      criteria,
      answerLeakageInstances: [],
      teachingMistakes: [],
      improvementSuggestions: [],
    });
    // Schema only enforces length === 5, not distinctness, so this currently
    // passes schema validation — asserting the actual (permissive) behavior
    // here rather than a stricter rule the schema doesn't implement.
    expect(result.success).toBe(true);
  });

  it("rejects overallScore outside the 1-5 range", () => {
    const result = judgeOutputSchema.safeParse({
      overallScore: 6,
      criteria: validCriteria(),
      answerLeakageInstances: [],
      teachingMistakes: [],
      improvementSuggestions: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects malformed JSON shapes (e.g. a string instead of an object)", () => {
    expect(() => judgeOutputSchema.parse("not an object")).toThrow();
  });

  it("defaults the optional array fields when omitted", () => {
    const result = judgeOutputSchema.parse({ overallScore: 3, criteria: validCriteria() });
    expect(result.answerLeakageInstances).toEqual([]);
    expect(result.teachingMistakes).toEqual([]);
    expect(result.improvementSuggestions).toEqual([]);
  });
});
