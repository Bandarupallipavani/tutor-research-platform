# Database Schema

PostgreSQL via Prisma 6 (see [ARCHITECTURE.md](ARCHITECTURE.md) for why not 7/8). Full source of truth:
`prisma/schema.prisma`. Migration history: `prisma/migrations/` (initial migration:
`20261113103247_init`, applied).

## Auth

**`User`** — `email` (unique), `passwordHash` (bcrypt), `name`, `role` (`UserRole` enum:
`ADMIN | RESEARCHER | TEACHER | VIEWER`, default `RESEARCHER`). Owns `ResearchProject`s and `Experiment`s, has
`AuditLog`s, and optionally a `Teacher` profile (`User.teacherProfile`, 1:1, nullable — a teacher account doesn't
have to exist as a `Teacher`, and vice versa a `Teacher` row's `userId` is nullable so external reviewers without a
platform login can still be tracked).

*Why an enum, not a `Role` table (the original spec listed `Role` as a separate model):* no requirement surfaced for
roles defined at runtime rather than compile time; the enum is simpler and still supports the four named roles.
Documented as an explicit assumption in IMPLEMENTATION_PLAN.md.

## Research projects / experiments

**`ResearchProject`** — a researcher's container for experiments (`name`, `description`, `ownerId → User`).

**`Experiment`** (`status`: `DRAFT|QUEUED|RUNNING|PAUSED|COMPLETED|FAILED`) — belongs to one `ResearchProject`,
created by one `User`. `config: Json` holds the whole experiment configuration validated against
`experimentConfigSchema` (`src/lib/validation/experiment.ts`): which tutor strategies, student profiles, model
configs, judge model, `maxTurnPairs`, `concurrencyLimit`, `temperature`, optional `seed`. Storing this as one JSON
blob (rather than normalized join tables for "selected tutors" etc.) keeps the whole configuration atomic and
versioned with the experiment, and is exactly what `expandExperimentRuns()` reads to generate runs.

**`ExperimentRun`** (`status`: `PENDING|RUNNING_PRETEST|RUNNING_CONVERSATION|RUNNING_POSTTEST|RUNNING_JUDGE|
COMPLETED|FAILED|RETRYING`) — one (tutor × student profile × model) combination. Pins down everything needed to
*reproduce* the run: `tutorAgentId` + `promptVersionId` (the exact prompt text used, not just "the socratic tutor"),
`studentProfileId`, `modelConfigId`, `questionBankVersion`, `temperature`, `seed`, plus `attemptCount`,
`totalTokensUsed`, `costUsd`, `errorMessage`, `startedAt`/`completedAt`. Has at most one `Conversation` (1:1,
`@unique` on `experimentRunId`) and at most one `ExperimentMetrics` row (1:1).

**`ExperimentRunLog`** — append-only `(level, message, metadata)` rows per run, written at every orchestrator phase
transition and on failure (`orchestrator.ts`'s `log()` helper) — the execution log the spec's Module G asks for.

## Tutor agents (Module C)

**`TutorAgent`** — one row per strategy (`key`: `socratic | direct | hybrid`, unique), `policy: Json` (a small
structured marker, `{ teachingPolicy: key }`, consumed by the agent's code-level state machine — the *actual*
teaching logic lives in `src/server/services/tutors/`, not in this JSON).

**`TutorPromptVersion`** — versioned `systemPrompt` text per `TutorAgent` (`@@unique([tutorAgentId, version])`,
`isActive` flag). `ExperimentRun` references a specific version, not just the tutor, so changing a prompt later
never silently changes what an already-run experiment used or reports.

## Simulated student agents (Module F)

**`StudentAgent`** — one row per profile type (`key`: `beginner | intermediate | misconception`).

**`StudentProfile`** — a concrete configured instance of a `StudentAgent` (`systemPrompt`, `knowledgeProfile: Json`,
`misconceptionProfile: Json?`, `responseStrategy: Json`, `difficultyLevel`). The seed script creates exactly one
default profile per agent type, but the model supports multiple profiles per agent (e.g. an "easy beginner" vs.
"very confused beginner" variant) without a schema change.

## Learning content (Module D)

**`LearningModule`** — one of the 20 recursion topics (`order` 1–20, unique `slug`, `title`, `summary`, markdown
`content`, optional `pythonCode` / `executionTrace`, `commonMistakes: Json` (string array), `practiceExercises: Json`
(`{prompt, solutionHint}[]`)). Seeded from `prisma/seed-data/learning-modules.ts`.

## Assessment (Module E)

**`AssessmentQuestion`** — `category`, `difficulty`, `learningOutcome`, optional `misconception` (which
misconception a question's wrong options target), `explanation`, `version` (bumped when the bank is revised —
`ExperimentRun.questionBankVersion` pins a run to the bank version active when it ran), `isActive`.

**`AssessmentOption`** — 4 per question (`order` 0–3, exactly one `isCorrect`).

**`AssessmentAttempt`** (`phase`: `PRE | POST`) — one per phase per `ExperimentRun`, holds `score`/`totalQuestions`.

**`AssessmentResponse`** — one per question per attempt (`selectedOptionId` nullable — null means the simulated
student's answer couldn't be parsed, scored as incorrect rather than a fabricated guess; see `score.ts`).

## Conversations

**`Conversation`** (`status`: `IN_PROGRESS|COMPLETED|FAILED`) — 1:1 with `ExperimentRun`.

**`ConversationMessage`** (`role`: `TUTOR|STUDENT|SYSTEM`, `turnIndex`, `metadata: Json?`) — `metadata` is where the
Hybrid tutor's state machine (`stepIndex`, `failedAttemptsOnStep`, `awaitingUnderstandingCheck`, `lastAction`) and
the Socratic tutor's `hintLevel` live, read back by `lastTutorState()` to resume state on the next turn without any
in-process memory.

## LLM-as-a-Judge (Module H)

**`JudgeEvaluation`** (1:1 with `Conversation`) — `overallScore` (recomputed server-side as the mean of the 5
criterion scores, not trusted from the model's own arithmetic — see AI_AGENT_DESIGN.md), `rawOutput: Json` (the
full raw model response, kept even when invalid), `isValid` + `parseErrorMessage` (structured-output failures are
recorded, not silently discarded or guessed), `answerLeakageInstances` / `teachingMistakes` /
`improvementSuggestions` (string arrays).

**`JudgeCriterionScore`** — one row per criterion per evaluation (`@@unique([judgeEvaluationId, criterion])`),
`criterion: JudgeCriterion` enum (`CORRECTNESS|CLARITY|HINT_QUALITY|PROMOTION_OF_THINKING|ANSWER_LEAKAGE`), `score`
1–5, `explanation`, `evidence: Json`.

## Teacher validation (Module H/I)

**`Teacher`**, **`TeacherEvaluation`** (`blindCode` — an anonymized reference shown to the teacher instead of
tutor/model identity, for blind scoring; `@@unique([teacherId, conversationId])` so one teacher can't double-score
the same conversation), **`TeacherCriterionScore`** (same `JudgeCriterion` enum as the LLM judge, so judge-vs-teacher
agreement statistics compare like-for-like criteria). Fully wired up: assignment, blind review, and weighted-kappa
agreement statistics (`src/server/services/teacher-validation/`, `src/lib/stats/agreement.ts`, `/teacher-validation`).

Modeling note: `TeacherEvaluation.overallScore` is a required `Float` with no separate "pending" status field, so a
freshly-assigned-but-not-yet-reviewed evaluation is created with `overallScore: 0` and real pending/completed state
is read off the existing nullable `completedAt` instead (`null` = pending). This avoided a schema migration for a
status enum the rest of the model (`TeacherCriterionScore` rows only exist once scored) already implies.

## LLM provider configuration

**`ModelConfiguration`** (`@@unique([provider, modelName])`) — `provider: ModelProvider` enum
(`OPENAI|GEMINI|GROQ|MOCK`), `modelName`, `displayName`, default `temperature`/`maxTokens`, `costPerInputToken` /
`costPerOutputToken` (used to compute `ExperimentRun.costUsd`). Swapping which model an experiment uses is choosing
a different row here — see ARCHITECTURE.md's provider-abstraction section.

## Metrics (Module I)

**`ExperimentMetrics`** (1:1 with `ExperimentRun`, also linked to the parent `Experiment` for cross-run
aggregation) — `preTestScore`/`postTestScore` (0–100%), `absoluteImprovement` (raw question-count delta),
`percentPointImprovement`, `normalizedGain` (Hake's g, nullable — undefined when the pre-test already scored the
maximum), `conversationLength`, `hintCount`/`directAnswerCount`, `answerLeakageRate` (derived from the judge's
`ANSWER_LEAKAGE` criterion score, not a separate LLM call), `teachingQualityScore` (= judge `overallScore`),
`engagementScore` (average words per student message). See `src/server/services/experiments/metrics.ts` for exact
formulas.

## Audit

**`AuditLog`** — `(userId?, action, entityType, entityId?, metadata?)`, written on every auth event and every
experiment/project mutation (`src/server/services/audit.ts`).
