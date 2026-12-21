import { describe, it, expect } from "vitest";
import { summarizeRuns } from "../experiment-results";
import { experimentConfigSchema, planRunMatrix } from "@/lib/validation/experiment";
import { starterExperiments } from "../../../../prisma/seed-data/starter-experiments";

const run = { provider: "GROQ", usedMockFallback: false, improvement: 0, quality: 4 };

describe("summarizeRuns", () => {
  it("has no result before any run completes", () => {
    expect(summarizeRuns([])).toBeNull();
  });

  it("averages improvement and quality", () => {
    expect(summarizeRuns([run, { ...run, improvement: 100, quality: 3 }])).toEqual({ improvement: 50, quality: 3.5, usesMock: false });
  });

  it("flags results if any run used the mock provider, chosen or as a fallback", () => {
    expect(summarizeRuns([run, { ...run, provider: "MOCK" }])?.usesMock).toBe(true);
    expect(summarizeRuns([run, { ...run, usedMockFallback: true }])?.usesMock).toBe(true);
  });
});

describe("starter experiments", () => {
  const ids = { studentProfileIds: ["a", "b"], modelConfigIds: ["m"], judgeModelConfigId: "m" };

  it("are valid and stay small", () => {
    for (const e of starterExperiments) {
      const config = experimentConfigSchema.parse({ ...e.config, ...ids });
      expect(planRunMatrix(config, ["q1", "q2", "q3", "q4"]).length).toBeLessThanOrEqual(12);
    }
  });

  it("each change exactly one setting from the baseline", () => {
    const [baseline, ...others] = starterExperiments;
    for (const e of others) {
      const changed = Object.entries(e.config).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(baseline.config[k as keyof typeof baseline.config]));
      expect(changed).toHaveLength(1);
    }
  });
});
