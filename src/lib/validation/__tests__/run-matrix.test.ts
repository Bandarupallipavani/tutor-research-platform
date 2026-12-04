import { describe, it, expect } from "vitest";
import { experimentConfigSchema, planRunMatrix } from "../experiment";

const questionIds = Array.from({ length: 20 }, (_, i) => `q${i + 1}`);

function config(overrides: Record<string, unknown> = {}) {
  return experimentConfigSchema.parse({
    tutorAgentKeys: ["socratic", "direct", "hybrid"],
    studentProfileIds: ["beginner", "intermediate", "misconception"],
    modelConfigIds: ["gpt", "gemini", "llama"],
    judgeModelConfigId: "gpt",
    ...overrides,
  });
}

describe("planRunMatrix", () => {
  it("reproduces the proposal's design: 3 tutors × 3 students × 3 LLMs × 20 items × 3 repetitions = 1,620 conversations", () => {
    expect(planRunMatrix(config({ repetitions: 3 }), questionIds)).toHaveLength(1620);
  });

  it("defaults to the per-question protocol with one run per item", () => {
    const runs = planRunMatrix(config(), questionIds);
    expect(runs).toHaveLength(540);
    expect(new Set(runs.map((r) => r.questionId)).size).toBe(20);
  });

  it("uses a single whole-test run per combination for the whole_test protocol", () => {
    const runs = planRunMatrix(config({ protocol: "whole_test", repetitions: 2 }), questionIds);
    expect(runs).toHaveLength(54);
    expect(runs.every((r) => r.questionId === null)).toBe(true);
  });

  it("honours questionLimit by taking the first N items in bank order", () => {
    const runs = planRunMatrix(config({ questionLimit: 2, tutorAgentKeys: ["hybrid"], studentProfileIds: ["beginner"], modelConfigIds: ["gpt"] }), questionIds);
    expect(runs.map((r) => r.questionId)).toEqual(["q1", "q2"]);
  });

  it("gives every run a distinct seed when a base seed is set, and none otherwise", () => {
    const seeded = planRunMatrix(config({ seed: 100, repetitions: 2 }), questionIds);
    expect(new Set(seeded.map((r) => r.seed)).size).toBe(seeded.length);
    expect(planRunMatrix(config(), questionIds).every((r) => r.seed === null)).toBe(true);
  });
});
