import { describe, it, expect } from "vitest";
import { accuracyByTopic, performanceStatus, summarizeAnswers } from "../performance";

const answer = (category: string, isCorrect: boolean) => ({ category, isCorrect });

describe("performanceStatus", () => {
  it("separates students who have done nothing from those who have only chatted", () => {
    expect(performanceStatus(0, null, 0)).toBe("not_started");
    expect(performanceStatus(0, null, 3)).toBe("getting_started");
  });

  it("does not judge a student on fewer than 5 answers", () => {
    expect(performanceStatus(4, 0, 0)).toBe("getting_started");
    expect(performanceStatus(5, 0, 0)).toBe("needs_support");
  });

  it("treats 60% as on track", () => {
    expect(performanceStatus(10, 59, 0)).toBe("needs_support");
    expect(performanceStatus(10, 60, 0)).toBe("on_track");
  });
});

describe("summarizeAnswers", () => {
  it("reports no accuracy, rather than 0%, when nothing was answered", () => {
    expect(summarizeAnswers([])).toEqual({ answered: 0, correct: 0, accuracyPct: null });
  });

  it("rounds accuracy to a whole percent", () => {
    expect(summarizeAnswers([answer("a", true), answer("a", true), answer("a", false)]).accuracyPct).toBe(67);
  });
});

describe("accuracyByTopic", () => {
  it("groups by topic, weakest first", () => {
    const topics = accuracyByTopic([answer("call_stack", true), answer("base_case", false), answer("base_case", true)]);
    expect(topics.map((t) => [t.category, t.accuracyPct, t.answered])).toEqual([
      ["base_case", 50, 2],
      ["call_stack", 100, 1],
    ]);
  });
});
