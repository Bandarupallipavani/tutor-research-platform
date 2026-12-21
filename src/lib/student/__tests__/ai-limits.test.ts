import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DAILY_MESSAGES, dailyAiLimit } from "../ai-limits";

afterEach(() => vi.unstubAllEnvs());

describe("dailyAiLimit", () => {
  it("uses the configured number, with a higher allowance for audio", () => {
    vi.stubEnv("STUDENT_DAILY_AI_LIMIT", "10");
    expect(dailyAiLimit("message")).toBe(10);
    expect(dailyAiLimit("voice")).toBe(40);
  });

  it("falls back to the default, never to unlimited, when the setting is missing or invalid", () => {
    for (const value of ["", "abc", "-1", "5.5", "Infinity"]) {
      vi.stubEnv("STUDENT_DAILY_AI_LIMIT", value);
      expect(dailyAiLimit("message")).toBe(DEFAULT_DAILY_MESSAGES);
    }
  });
});
