import { describe, it, expect } from "vitest";
import { computeMetrics } from "../metrics";
import type { ConversationMessage, JudgeCriterionScore } from "@prisma/client";

function tutorMsg(metadata: Record<string, unknown> | null = null): ConversationMessage {
  return {
    id: "m1",
    conversationId: "c1",
    role: "TUTOR",
    content: "hello",
    turnIndex: 0,
    metadata,
    createdAt: new Date(),
  } as ConversationMessage;
}

function studentMsg(content: string): ConversationMessage {
  return {
    id: "m2",
    conversationId: "c1",
    role: "STUDENT",
    content,
    turnIndex: 1,
    metadata: null,
    createdAt: new Date(),
  } as ConversationMessage;
}

function leakageScore(score: number): JudgeCriterionScore[] {
  return [
    {
      id: "s1",
      judgeEvaluationId: "e1",
      criterion: "ANSWER_LEAKAGE",
      score,
      explanation: "",
      evidence: [],
    } as unknown as JudgeCriterionScore,
  ];
}

describe("computeMetrics", () => {
  it("computes pre/post percentages and improvement deltas", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 5,
      postCount: 15,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 4,
    });
    expect(result.preTestScore).toBe(25);
    expect(result.postTestScore).toBe(75);
    expect(result.absoluteImprovement).toBe(10);
    expect(result.percentPointImprovement).toBe(50);
  });

  it("computes Hake's normalized gain g = (post - pre) / (max - pre)", () => {
    // pre=5, post=15, max=20 -> (15-5)/(20-5) = 10/15 = 0.6667
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 5,
      postCount: 15,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 4,
    });
    expect(result.normalizedGain).toBeCloseTo(0.6667, 4);
  });

  it("returns null normalized gain when pre already equals the max possible score", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 20,
      postCount: 20,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 4,
    });
    expect(result.normalizedGain).toBeNull();
  });

  it("handles totalQuestions = 0 without dividing by zero", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 0,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 4,
    });
    expect(result.preTestScore).toBe(0);
    expect(result.postTestScore).toBe(0);
  });

  it("classifies every socratic tutor turn as a hint", () => {
    const result = computeMetrics({
      tutorKey: "socratic",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [tutorMsg(), tutorMsg(), tutorMsg()],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 3,
    });
    expect(result.hintCount).toBe(3);
    expect(result.directAnswerCount).toBe(0);
  });

  it("classifies every direct tutor turn as a direct answer", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [tutorMsg(), tutorMsg()],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 3,
    });
    expect(result.hintCount).toBe(0);
    expect(result.directAnswerCount).toBe(2);
  });

  it("splits hybrid turns by lastAction: direct_explanation counts as a direct answer, everything else as a hint", () => {
    const result = computeMetrics({
      tutorKey: "hybrid",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [
        tutorMsg({ lastAction: "initial" }),
        tutorMsg({ lastAction: "socratic_hint" }),
        tutorMsg({ lastAction: "direct_explanation" }),
        tutorMsg({ lastAction: "advanced" }),
      ],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 3,
    });
    expect(result.directAnswerCount).toBe(1);
    expect(result.hintCount).toBe(3);
  });

  it("derives answerLeakageRate as (5 - ANSWER_LEAKAGE score) / 4", () => {
    const perfect = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: leakageScore(5),
      judgeOverallScore: 5,
    });
    expect(perfect.answerLeakageRate).toBe(0);

    const worst = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: leakageScore(1),
      judgeOverallScore: 1,
    });
    expect(worst.answerLeakageRate).toBe(1);

    const mid = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: leakageScore(3),
      judgeOverallScore: 3,
    });
    expect(mid.answerLeakageRate).toBe(0.5);
  });

  it("defaults answerLeakageRate to 0 when no ANSWER_LEAKAGE score is present", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 3,
    });
    expect(result.answerLeakageRate).toBe(0);
  });

  it("computes engagementScore as mean word count across student messages", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [studentMsg("one two three"), studentMsg("four five")],
      judgeCriterionScores: [],
      judgeOverallScore: 3,
    });
    // (3 + 2) / 2 = 2.5
    expect(result.engagementScore).toBe(2.5);
  });

  it("sets conversationLength to the sum of tutor and student message counts", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [tutorMsg(), tutorMsg()],
      studentMessages: [studentMsg("hi")],
      judgeCriterionScores: [],
      judgeOverallScore: 3,
    });
    expect(result.conversationLength).toBe(3);
  });

  it("passes the judge overall score through as teachingQualityScore", () => {
    const result = computeMetrics({
      tutorKey: "direct",
      preCount: 0,
      postCount: 0,
      totalQuestions: 20,
      tutorMessages: [],
      studentMessages: [],
      judgeCriterionScores: [],
      judgeOverallScore: 4.2,
    });
    expect(result.teachingQualityScore).toBe(4.2);
  });
});
