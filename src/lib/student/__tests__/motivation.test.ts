import { describe, it, expect } from "vitest";
import {
  answerEncouragement,
  computeAchievements,
  computeStreak,
  dailyGoalMessage,
  localDateKey,
  longestCorrectRun,
  quizEncouragement,
  safeTimeZone,
  shiftDateKey,
  type AchievementStats,
} from "../motivation";

describe("computeStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(computeStreak(["2026-11-18", "2026-11-19", "2026-11-20"], "2026-11-20")).toBe(3);
  });

  it("still counts yesterday's streak when the student hasn't been active yet today", () => {
    expect(computeStreak(["2026-11-18", "2026-11-19"], "2026-11-20")).toBe(2);
  });

  it("breaks on a missed day", () => {
    expect(computeStreak(["2026-11-16", "2026-11-18", "2026-11-19", "2026-11-20"], "2026-11-20")).toBe(3);
    expect(computeStreak(["2026-11-17"], "2026-11-20")).toBe(0);
  });

  it("handles month boundaries", () => {
    expect(computeStreak(["2026-10-31", "2026-11-01"], "2026-11-01")).toBe(2);
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("localDateKey / safeTimeZone", () => {
  it("uses the student's time zone for the calendar day", () => {
    const lateEveningUtc = new Date("2026-11-20T20:00:00Z"); // already Nov 21 in India (UTC+5:30)
    expect(localDateKey(lateEveningUtc, "UTC")).toBe("2026-11-20");
    expect(localDateKey(lateEveningUtc, "Asia/Kolkata")).toBe("2026-11-21");
  });

  it("falls back to UTC for an invalid zone instead of throwing", () => {
    expect(safeTimeZone("Not/A_Zone")).toBe("UTC");
    expect(safeTimeZone(null)).toBe("UTC");
    expect(safeTimeZone("Asia/Kolkata")).toBe("Asia/Kolkata");
  });
});

describe("encouragement", () => {
  it("escalates with a correct streak", () => {
    expect(answerEncouragement(true, 2)).toMatch(/two in a row/i);
    expect(answerEncouragement(true, 3)).toMatch(/three in a row/i);
    expect(answerEncouragement(true, 6)).toContain("6 correct in a row");
  });

  it("stays supportive when wrong", () => {
    expect(answerEncouragement(false, 0)).toMatch(/learning|explanation/i);
  });

  it("celebrates a new personal best over the score band", () => {
    expect(quizEncouragement(60, 40).headline).toBe("New personal best!");
    expect(quizEncouragement(95, null).headline).toBe("Outstanding!");
    expect(quizEncouragement(20, null).headline).toMatch(/every attempt/i);
  });

  it("describes daily goal progress", () => {
    expect(dailyGoalMessage(0, 5)).toContain("Answer 5 questions");
    expect(dailyGoalMessage(4, 5)).toContain("1 more question");
    expect(dailyGoalMessage(5, 5)).toMatch(/goal reached/i);
  });
});

describe("longestCorrectRun", () => {
  it("finds the longest run of consecutive correct answers", () => {
    expect(longestCorrectRun([true, true, false, true, true, true, false])).toBe(3);
    expect(longestCorrectRun([])).toBe(0);
  });
});

describe("computeAchievements", () => {
  const base: AchievementStats = {
    quizzesCompleted: 0,
    totalCorrect: 0,
    longestCorrectRun: 0,
    perfectQuizzes: 0,
    streakDays: 0,
    questionsAsked: 0,
    categoriesAnswered: 0,
    totalCategories: 10,
    bestCategoryAccuracy: null,
  };

  it("earns nothing for a brand-new student", () => {
    expect(computeAchievements(base).every((a) => !a.earned)).toBe(true);
  });

  it("earns badges exactly at their thresholds and caps progress at the target", () => {
    const earned = computeAchievements({ ...base, quizzesCompleted: 1, totalCorrect: 12, streakDays: 3 });
    const byId = Object.fromEntries(earned.map((a) => [a.id, a]));
    expect(byId["first-steps"].earned).toBe(true);
    expect(byId["ten-correct"].earned).toBe(true);
    expect(byId["ten-correct"].progress).toEqual({ current: 10, target: 10 });
    expect(byId["fifty-correct"].earned).toBe(false);
    expect(byId["habit-3"].earned).toBe(true);
    expect(byId["habit-7"].earned).toBe(false);
  });

  it("requires at least 5 answers before a topic counts as mastered", () => {
    const few = computeAchievements({ ...base, bestCategoryAccuracy: { accuracy: 1, answered: 3 } });
    const enough = computeAchievements({ ...base, bestCategoryAccuracy: { accuracy: 0.8, answered: 5 } });
    expect(few.find((a) => a.id === "topic-master")!.earned).toBe(false);
    expect(enough.find((a) => a.id === "topic-master")!.earned).toBe(true);
  });
});
