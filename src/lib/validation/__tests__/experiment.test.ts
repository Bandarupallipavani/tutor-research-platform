import { describe, it, expect } from "vitest";
import { experimentConfigSchema, createExperimentSchema } from "../experiment";

function validConfig() {
  return {
    tutorAgentKeys: ["socratic", "direct"] as const,
    studentProfileIds: ["sp1"],
    modelConfigIds: ["mc1"],
    judgeModelConfigId: "mc1",
  };
}

describe("experimentConfigSchema", () => {
  it("accepts a minimal valid config and fills in defaults", () => {
    const result = experimentConfigSchema.parse(validConfig());
    expect(result.maxTurnPairs).toBe(6);
    expect(result.concurrencyLimit).toBe(3);
    expect(result.temperature).toBe(0.7);
  });

  it("rejects an empty tutorAgentKeys array", () => {
    const result = experimentConfigSchema.safeParse({ ...validConfig(), tutorAgentKeys: [] });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown tutor key", () => {
    const result = experimentConfigSchema.safeParse({ ...validConfig(), tutorAgentKeys: ["socratic", "made_up"] });
    expect(result.success).toBe(false);
  });

  it("rejects an empty studentProfileIds array", () => {
    const result = experimentConfigSchema.safeParse({ ...validConfig(), studentProfileIds: [] });
    expect(result.success).toBe(false);
  });

  it("rejects an empty modelConfigIds array", () => {
    const result = experimentConfigSchema.safeParse({ ...validConfig(), modelConfigIds: [] });
    expect(result.success).toBe(false);
  });

  it("rejects maxTurnPairs out of the 1-20 range", () => {
    expect(experimentConfigSchema.safeParse({ ...validConfig(), maxTurnPairs: 0 }).success).toBe(false);
    expect(experimentConfigSchema.safeParse({ ...validConfig(), maxTurnPairs: 21 }).success).toBe(false);
  });

  it("rejects temperature out of the 0-2 range", () => {
    expect(experimentConfigSchema.safeParse({ ...validConfig(), temperature: -0.1 }).success).toBe(false);
    expect(experimentConfigSchema.safeParse({ ...validConfig(), temperature: 2.1 }).success).toBe(false);
  });

  it("requires a judgeModelConfigId", () => {
    const { judgeModelConfigId, ...rest } = validConfig();
    void judgeModelConfigId;
    expect(experimentConfigSchema.safeParse(rest).success).toBe(false);
  });
});

describe("createExperimentSchema", () => {
  it("accepts a valid experiment creation payload", () => {
    const result = createExperimentSchema.safeParse({
      projectId: "p1",
      name: "Socratic vs Direct pilot",
      config: validConfig(),
    });
    expect(result.success).toBe(true);
  });

  it("rejects a name shorter than 2 characters", () => {
    const result = createExperimentSchema.safeParse({ projectId: "p1", name: "x", config: validConfig() });
    expect(result.success).toBe(false);
  });

  it("rejects a missing projectId", () => {
    const result = createExperimentSchema.safeParse({ name: "Valid name", config: validConfig() });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid nested config", () => {
    const result = createExperimentSchema.safeParse({
      projectId: "p1",
      name: "Valid name",
      config: { ...validConfig(), tutorAgentKeys: [] },
    });
    expect(result.success).toBe(false);
  });
});
