import { describe, it, expect, afterAll } from "vitest";
import { prisma } from "@/lib/db/prisma";

/**
 * Read-only integration tests against the already-migrated, already-seeded
 * Postgres instance (see .env DATABASE_URL). These assert invariants the
 * seed script (prisma/seed.ts) is responsible for, not business logic —
 * they must never write/delete rows, since the same database is shared with
 * manual testing and other work happening in parallel.
 */
describe("seeded reference data invariants", () => {
  it("has exactly the three tutor agents, each with exactly one active prompt version", async () => {
    const tutorAgents = await prisma.tutorAgent.findMany({
      include: { promptVersions: { where: { isActive: true } } },
    });
    const keys = tutorAgents.map((t) => t.key).sort();
    expect(keys).toEqual(["direct", "hybrid", "socratic"]);
    for (const agent of tutorAgents) {
      expect(agent.promptVersions.length).toBe(1);
    }
  });

  it("has exactly the three student agents, each with at least one profile", async () => {
    const studentAgents = await prisma.studentAgent.findMany({
      include: { profiles: true },
    });
    const keys = studentAgents.map((s) => s.key).sort();
    expect(keys).toEqual(["beginner", "intermediate", "misconception"]);
    for (const agent of studentAgents) {
      expect(agent.profiles.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("has a MOCK model configuration available (required for mock-based test/dev runs)", async () => {
    const mock = await prisma.modelConfiguration.findFirst({ where: { provider: "MOCK" } });
    expect(mock).not.toBeNull();
  });

  it("has exactly 20 active assessment questions, each with exactly 4 options and exactly 1 correct option", async () => {
    const questions = await prisma.assessmentQuestion.findMany({
      where: { isActive: true },
      include: { options: true },
    });
    expect(questions.length).toBe(20);
    for (const q of questions) {
      expect(q.options.length).toBe(4);
      expect(q.options.filter((o) => o.isCorrect).length).toBe(1);
    }
  });

  it("has exactly 20 learning modules with unique, sequential order values 1-20", async () => {
    const modules = await prisma.learningModule.findMany({ orderBy: { order: "asc" } });
    expect(modules.length).toBe(20);
    expect(modules.map((m) => m.order)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    const slugs = new Set(modules.map((m) => m.slug));
    expect(slugs.size).toBe(20);
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
