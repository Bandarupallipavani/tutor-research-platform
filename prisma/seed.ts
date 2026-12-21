import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { SHARED_BASE_PROMPT } from "../src/server/services/tutors/base-prompt";
import { SOCRATIC_POLICY_PROMPT, DIRECT_POLICY_PROMPT, HYBRID_POLICY_PROMPT } from "../src/server/services/tutors/prompts";
import { BEGINNER_STUDENT_PROMPT, INTERMEDIATE_STUDENT_PROMPT, MISCONCEPTION_STUDENT_PROMPT } from "../src/server/services/students/prompts";
import { learningModules } from "./seed-data/learning-modules";
import { assessmentQuestions } from "./seed-data/assessment-questions";
import { STARTER_PROJECT, STARTER_STUDENT_KEYS, starterExperiments } from "./seed-data/starter-experiments";
import { balancedOptionOrder } from "../src/lib/assessment/balance";

const prisma = new PrismaClient();

const DEV_ADMIN_PASSWORD = "ChangeMe123!";

/**
 * In production the admin password must come from ADMIN_PASSWORD: the development default is published in the
 * README, so a deployed site must never be created with it. Only consulted when the admin is first created: the app
 * has no password-change screen, so changing ADMIN_PASSWORD later does not change an existing admin's password.
 */
function adminPassword() {
  const fromEnv = process.env.ADMIN_PASSWORD?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_PASSWORD must be set to create the admin account in production.");
  }
  return DEV_ADMIN_PASSWORD;
}

async function seedUsers() {
  const email = "admin@tutor-research.local";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // Optional recovery: when ADMIN_PASSWORD_RESET is set, the existing admin's password is replaced with it on
    // every start. Remove the variable once you have signed in.
    const reset = process.env.ADMIN_PASSWORD_RESET?.trim();
    if (reset) {
      console.log("  ADMIN_PASSWORD_RESET set; resetting the admin password.");
      return prisma.user.update({ where: { email }, data: { passwordHash: await hashPassword(reset) } });
    }
    return existing;
  }
  return prisma.user.create({
    data: {
      email,
      name: "Platform Admin",
      role: "ADMIN",
      passwordHash: await hashPassword(adminPassword()),
    },
  });
}

/**
 * Optional demo accounts, one per audience, so a prototype demo can sign straight in. Created only when
 * DEMO_PASSWORD is set, and never overwritten: an account that already exists keeps its password and data.
 */
async function seedDemoUsers() {
  const password = process.env.DEMO_PASSWORD?.trim();
  if (!password) {
    console.log("  DEMO_PASSWORD not set; skipping demo accounts.");
    return;
  }
  const accounts = [
    { email: "student@demo.tutor-research.local", name: "Demo Student", role: "STUDENT" as const },
    { email: "researcher@demo.tutor-research.local", name: "Demo Researcher", role: "RESEARCHER" as const },
    { email: "teacher@demo.tutor-research.local", name: "Demo Teacher", role: "TEACHER" as const },
  ];
  const passwordHash = await hashPassword(password);
  for (const a of accounts) {
    const user =
      (await prisma.user.findUnique({ where: { email: a.email } })) ??
      (await prisma.user.create({ data: { ...a, passwordHash } }));
    // The teacher review queue finds work through the Teacher record linked to the signed-in user.
    if (a.role === "TEACHER") {
      await prisma.teacher.upsert({
        where: { email: a.email },
        update: {},
        create: { name: a.name, email: a.email, userId: user.id },
      });
    }
  }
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
          "the base case runs first, before any of the recursive calls happen",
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

    const profileData = {
      systemPrompt: def.systemPrompt,
      knowledgeProfile: def.knowledgeProfile,
      misconceptionProfile: def.misconceptionProfile ?? undefined,
      responseStrategy: { style: def.key },
      difficultyLevel: def.difficultyLevel,
    };
    const existingProfile = await prisma.studentProfile.findFirst({ where: { studentAgentId: studentAgent.id } });
    if (existingProfile) {
      // Keeps the default profile in sync with the prompt text in version control. Runs record their
      // studentProfileId, so re-seeding mid-study changes what later runs see — re-seed only between studies.
      await prisma.studentProfile.update({ where: { id: existingProfile.id }, data: profileData });
    } else {
      await prisma.studentProfile.create({
        data: { studentAgentId: studentAgent.id, name: `${def.name} — default profile`, ...profileData },
      });
    }
  }
}

async function seedModelConfigurations() {
  const configs = [
    { provider: "OPENAI" as const, modelName: "gpt-4o-mini", displayName: "GPT-4o mini", costPerInputToken: 0.00000015, costPerOutputToken: 0.0000006 },
    { provider: "GEMINI" as const, modelName: "gemini-2.5-flash", displayName: "Gemini 2.5 Flash", costPerInputToken: 0.0000003, costPerOutputToken: 0.0000025 },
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

  // Google retired gemini-1.5-flash (404 from the API); stop selecting it.
  await prisma.modelConfiguration.updateMany({
    where: { provider: "GEMINI", modelName: "gemini-1.5-flash" },
    data: { isActive: false },
  });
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
  for (const [index, q] of assessmentQuestions.entries()) {
    await prisma.assessmentQuestion.create({
      data: {
        text: q.text,
        category: q.category,
        difficulty: q.difficulty,
        learningOutcome: q.learningOutcome,
        misconception: q.misconception,
        explanation: q.explanation,
        options: { create: balancedOptionOrder([...q.options], index).map((o, order) => ({ ...o, order })) },
      },
    });
  }
}

/**
 * Databases seeded before position balancing had every correct answer at A. Re-orders those questions' options
 * and bumps their version, so runs record that the instrument changed. Safe for existing answers, which reference
 * options by id rather than position. A no-op once positions are balanced.
 */
async function balanceCorrectAnswerPositions() {
  const questions = await prisma.assessmentQuestion.findMany({
    orderBy: { createdAt: "asc" },
    include: { options: { orderBy: { order: "asc" } } },
  });
  let changed = 0;
  for (const [index, q] of questions.entries()) {
    const target = balancedOptionOrder(q.options, index);
    if (target.every((o, i) => o.id === q.options[i].id)) continue;
    await prisma.$transaction([
      ...target.map((o, order) => prisma.assessmentOption.update({ where: { id: o.id }, data: { order } })),
      prisma.assessmentQuestion.update({ where: { id: q.id }, data: { version: { increment: 1 } } }),
    ]);
    changed += 1;
  }
  if (changed) console.log(`  Rebalanced correct-answer positions on ${changed} question(s).`);
}

/** Same preference order as pickDefaultModelConfig: a provider that has an API key, otherwise MOCK. */
async function starterModelId() {
  const provider = process.env.OPENAI_API_KEY ? "OPENAI" : process.env.GOOGLE_GEMINI_API_KEY ? "GEMINI" : process.env.GROQ_API_KEY ? "GROQ" : "MOCK";
  const model =
    (await prisma.modelConfiguration.findFirst({ where: { provider, isActive: true } })) ??
    (await prisma.modelConfiguration.findFirstOrThrow({ where: { provider: "MOCK" } }));
  return model.id;
}

/**
 * Draft experiments to run and compare. Created once. Until an experiment is expanded into runs, each start also
 * updates its model, so adding an API key later moves it off MOCK. Experiments with runs are never changed.
 */
async function seedStarterExperiments(ownerId: string) {
  const project =
    (await prisma.researchProject.findFirst({ where: { name: STARTER_PROJECT.name, ownerId } })) ??
    (await prisma.researchProject.create({ data: { ...STARTER_PROJECT, ownerId } }));
  const profiles = await prisma.studentProfile.findMany({ where: { studentAgent: { key: { in: STARTER_STUDENT_KEYS } } }, select: { id: true } });
  const modelId = await starterModelId();

  // Created last to first: the experiments page lists the newest at the top, which puts the baseline first.
  for (const e of [...starterExperiments].reverse()) {
    const config = { ...e.config, studentProfileIds: profiles.map((p) => p.id), modelConfigIds: [modelId], judgeModelConfigId: modelId };
    const existing = await prisma.experiment.findFirst({
      where: { projectId: project.id, name: e.name },
      select: { id: true, _count: { select: { runs: true } } },
    });
    if (!existing) {
      await prisma.experiment.create({ data: { projectId: project.id, name: e.name, description: e.description, config, createdById: ownerId } });
    } else if (existing._count.runs === 0) {
      await prisma.experiment.update({ where: { id: existing.id }, data: { config } });
    }
  }
}

async function main() {
  console.log("Seeding admin user...");
  const admin = await seedUsers();
  console.log("Seeding demo accounts...");
  await seedDemoUsers();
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
  await balanceCorrectAnswerPositions();
  console.log("Seeding starter experiments...");
  await seedStarterExperiments(admin.id);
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
