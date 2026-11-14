import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { SHARED_BASE_PROMPT } from "../src/server/services/tutors/base-prompt";
import { SOCRATIC_POLICY_PROMPT, DIRECT_POLICY_PROMPT, HYBRID_POLICY_PROMPT } from "../src/server/services/tutors/prompts";
import { BEGINNER_STUDENT_PROMPT, INTERMEDIATE_STUDENT_PROMPT, MISCONCEPTION_STUDENT_PROMPT } from "../src/server/services/students/prompts";
import { learningModules } from "./seed-data/learning-modules";
import { assessmentQuestions } from "./seed-data/assessment-questions";

const prisma = new PrismaClient();

async function seedUsers() {
  const email = "admin@tutor-research.local";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;
  return prisma.user.create({
    data: {
      email,
      name: "Platform Admin",
      role: "ADMIN",
      passwordHash: await hashPassword("ChangeMe123!"),
    },
  });
}

async function seedTutorAgents() {
  const definitions = [
    { key: "socratic", name: "Socratic Tutor", description: "Guides students to discover answers through questioning.", policyPrompt: SOCRATIC_POLICY_PROMPT },
    { key: "direct", name: "Direct-Answer Tutor", description: "Gives complete, direct explanations and solutions.", policyPrompt: DIRECT_POLICY_PROMPT },
    { key: "hybrid", name: "Hybrid Adaptive Tutor", description: "Starts Socratic, switches to direct explanation after two failed attempts on a step, then verifies understanding.", policyPrompt: HYBRID_POLICY_PROMPT },
  ] as const;

  for (const def of definitions) {
    const tutorAgent = await prisma.tutorAgent.upsert({
      where: { key: def.key },
      update: { name: def.name, description: def.description },
      create: {
        key: def.key,
        name: def.name,
        description: def.description,
        policy: { teachingPolicy: def.key },
      },
    });

    const systemPrompt = `${SHARED_BASE_PROMPT}\n\n${def.policyPrompt}`;
    const existingVersion = await prisma.tutorPromptVersion.findFirst({
      where: { tutorAgentId: tutorAgent.id },
      orderBy: { version: "desc" },
    });
    if (!existingVersion) {
      await prisma.tutorPromptVersion.create({
        data: { tutorAgentId: tutorAgent.id, version: 1, systemPrompt, isActive: true },
      });
    }
  }
}

async function seedStudentAgents() {
  const definitions = [
    {
      key: "beginner",
      name: "Beginner Student",
      description: "Limited knowledge, confuses base/recursive cases, needs simple explanations.",
      systemPrompt: BEGINNER_STUDENT_PROMPT,
      knowledgeProfile: { masteryLevel: "low", confusesBaseAndRecursiveCase: true },
      misconceptionProfile: null,
      difficultyLevel: 1,
    },
    {
      key: "intermediate",
      name: "Intermediate Student",
      description: "Understands fundamentals, makes occasional mistakes on deeper topics.",
      systemPrompt: INTERMEDIATE_STUDENT_PROMPT,
      knowledgeProfile: { masteryLevel: "medium", canTraceSimpleRecursion: true },
      misconceptionProfile: null,
      difficultyLevel: 2,
    },
    {
      key: "misconception",
      name: "Misconception-Holder Student",
      description: "Holds and defends specific incorrect beliefs about recursion.",
      systemPrompt: MISCONCEPTION_STUDENT_PROMPT,
      knowledgeProfile: { masteryLevel: "medium" },
      misconceptionProfile: {
        beliefs: [
          "recursion is always slower than iteration no matter what",
          "a recursive function without an explicit return in the recursive case still works fine",
          "the call stack doesn't actually consume memory",
        ],
      },
      difficultyLevel: 3,
    },
  ] as const;

  for (const def of definitions) {
    const studentAgent = await prisma.studentAgent.upsert({
      where: { key: def.key },
      update: { name: def.name, description: def.description },
      create: { key: def.key, name: def.name, description: def.description },
    });

    const existingProfile = await prisma.studentProfile.findFirst({ where: { studentAgentId: studentAgent.id } });
    if (!existingProfile) {
      await prisma.studentProfile.create({
        data: {
          studentAgentId: studentAgent.id,
          name: `${def.name} — default profile`,
          systemPrompt: def.systemPrompt,
          knowledgeProfile: def.knowledgeProfile,
          misconceptionProfile: def.misconceptionProfile ?? undefined,
          responseStrategy: { style: def.key },
          difficultyLevel: def.difficultyLevel,
        },
      });
    }
  }
}

async function seedModelConfigurations() {
  const configs = [
    { provider: "OPENAI" as const, modelName: "gpt-4o-mini", displayName: "GPT-4o mini", costPerInputToken: 0.00000015, costPerOutputToken: 0.0000006 },
    { provider: "GEMINI" as const, modelName: "gemini-1.5-flash", displayName: "Gemini 1.5 Flash", costPerInputToken: 0.000000075, costPerOutputToken: 0.0000003 },
    { provider: "GROQ" as const, modelName: "llama-3.3-70b-versatile", displayName: "Llama 3.3 70B (Groq)", costPerInputToken: 0.00000059, costPerOutputToken: 0.00000079 },
    { provider: "MOCK" as const, modelName: "mock-deterministic", displayName: "Mock (dev/test, no API key required)", costPerInputToken: 0, costPerOutputToken: 0 },
  ];

  for (const c of configs) {
    await prisma.modelConfiguration.upsert({
      where: { provider_modelName: { provider: c.provider, modelName: c.modelName } },
      update: { displayName: c.displayName },
      create: { ...c, temperature: 0.7, maxTokens: 1024, isActive: true },
    });
  }
}

async function seedLearningModules() {
  for (const m of learningModules) {
    await prisma.learningModule.upsert({
      where: { slug: m.slug },
      update: { ...m },
      create: { ...m },
    });
  }
}

async function seedAssessmentQuestions() {
  const count = await prisma.assessmentQuestion.count();
  if (count > 0) return;
  for (const q of assessmentQuestions) {
    await prisma.assessmentQuestion.create({
      data: {
        text: q.text,
        category: q.category,
        difficulty: q.difficulty,
        learningOutcome: q.learningOutcome,
        misconception: q.misconception,
        explanation: q.explanation,
        options: { create: q.options },
      },
    });
  }
}

async function main() {
  console.log("Seeding admin user...");
  await seedUsers();
  console.log("Seeding tutor agents + prompt versions...");
  await seedTutorAgents();
  console.log("Seeding student agents + profiles...");
  await seedStudentAgents();
  console.log("Seeding model configurations...");
  await seedModelConfigurations();
  console.log("Seeding learning modules...");
  await seedLearningModules();
  console.log("Seeding assessment questions...");
  await seedAssessmentQuestions();
  console.log("Seed complete.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
