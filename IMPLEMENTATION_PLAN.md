# Implementation Plan — Socratic vs. Direct-Answer LLM Tutor Agents

## Repository state at start

Empty directory, no git history, no prior code. This is a greenfield build.

## Stack decisions and deviations from the spec (with rationale)

| Area | Decision | Why |
|---|---|---|
| Framework | Next.js 16 (App Router), TypeScript, Tailwind v4 | As specified |
| ORM | Prisma **6.19.3** (not 7/8) | Prisma 7+ removed `datasource.url` from `schema.prisma` in favor of `prisma.config.ts` + driver adapters — a real architecture change (connection management moves to app code). 6.x is still fully supported and keeps the simple, well-documented `DATABASE_URL` pattern appropriate for this project's scope. |
| UI components | Hand-built shadcn-style primitives in `src/components/ui` | The `shadcn` CLI requires an interactive TTY wizard that isn't available in this environment; the components themselves are the same markup/approach shadcn generates. |
| Auth | Custom session (HttpOnly JWT cookie via `jose`, bcrypt password hashing, RBAC via `UserRole` enum) instead of NextAuth/Auth.js | Full control over session shape and role checks without depending on a third-party auth library's compatibility with Next 16 App Router; still meets "secure sessions, hashed passwords, protected routes, roles." |
| `Role` DB model | Implemented as a `UserRole` enum on `User`, not a separate table | No requirement surfaced for dynamically-defined roles; enum is simpler and still supports Admin/Researcher/Teacher/Viewer. Documented here as the assumption. |
| Route protection | `src/proxy.ts` (Next.js 16 renamed `middleware.ts` → `proxy.ts`; migrated via the official codemod) | Framework requirement in this Next version. |
| Postgres port | Host port **55432** (container internal port still 5432) | Port 5432 is already bound by another project's container on this shared host. |
| Dev server port | Falls back to 3001 automatically | Port 3000 is occupied by an unrelated process on this shared host. |
| Rate limiting | In-memory fixed-window limiter | Adequate for a single Node instance / this project's scope; swap for Redis if horizontally scaled. |

## Database schema (Prisma) — implemented

All models from the spec section 5 are implemented in `prisma/schema.prisma`, migrated and applied (`prisma/migrations/20261113103247_init`):
User, ResearchProject, Experiment, ExperimentRun (+ ExperimentRunLog), TutorAgent, TutorPromptVersion, StudentAgent, StudentProfile, LearningModule, AssessmentQuestion, AssessmentOption, AssessmentAttempt, AssessmentResponse, Conversation, ConversationMessage, JudgeEvaluation, JudgeCriterionScore, Teacher, TeacherEvaluation, TeacherCriterionScore, ModelConfiguration, ExperimentMetrics, AuditLog.

## AI provider abstraction — implemented

`src/lib/ai/` — a provider-independent `callLLM(modelConfig, options)` entry point (`client.ts`) used by every agent and the judge:
- `providers/openai.ts`, `providers/gemini.ts`, `providers/groq.ts` — real SDK-backed providers.
- `providers/mock.ts` — deterministic, network-free provider used automatically when no API key is configured (or when `LLM_FORCE_MOCK=true`), so tutor/student/judge logic is testable without live credentials. **Research-grade results require real provider keys** — mock output is clearly not research data and must never be reported as such.
- `retry.ts` — shared timeout + exponential-backoff retry wrapper; failures surface as `LLMProviderError`.
- Swapping a model/provider is a `ModelConfiguration` row change — no business-logic edits.

## Phased checklist

- [x] Phase 1: Repository inspection (empty) — architecture decided above.
- [x] Phase 2: Project init, dependencies, Tailwind theme, Prisma schema + migration, Docker Compose for Postgres.
- [x] Phase 3: Auth — register/login/logout/session API routes, route-protection proxy, login/register pages, RBAC-gated API routes (`requireRole`) used throughout (settings, teacher creation, assignment, assessment editing).
- [x] Phase 4: LLM provider abstraction layer.
- [x] Phase 5: Three tutor agents (Socratic / Direct / Hybrid), the Hybrid state machine (`src/server/services/tutors/hybrid.ts`) with an explicit code-driven strategy switch (unit-tested), versioned prompts. Plus a live, human-facing chat sandbox (`/tutors`, `/tutors/[key]/chat`, `POST /api/tutor-chat`) beyond the original automated-pipeline scope, since the spec's "tutor selection"/"chat interface" pages imply direct human interaction, not only simulated-student runs.
- [x] Phase 6: 20 recursion learning modules + 20-question assessment bank seeded, browsable at `/learning-content` and `/assessment` (with inline explanation editing); pre/post-test taken automatically by the student agent in character (`src/server/services/assessment/score.ts`).
- [x] Phase 7: Three simulated student agents (Beginner / Intermediate / Misconception-holder), browsable at `/simulated-learners`.
- [x] Phase 8: Automated experiment engine — expand-into-runs, concurrency-limited batch execution, retry, run-level logs, cost/token tracking, and an explicit `warn` log (surfaced in the UI) whenever a run silently falls back to MOCK because the selected provider's key isn't configured.
- [x] Phase 9: LLM-as-a-Judge — 5-criterion rubric, structured JSON output, invalid-output handling, browsable at `/judge` and `/conversations`.
- [x] Phase 10: Teacher validation — blind assignment/review flow (`/teacher-validation`, `/teacher-validation/review`), quadratic-weighted Cohen's kappa for inter-teacher and judge-vs-teacher agreement, verified to return `null` (not a fabricated number) below n=2.
- [x] Phase 11: Research dashboard + `/analytics` — group comparisons, radar + distribution charts, Welch's t-test + Cohen's d (explicitly labeled exploratory, normal-approximated p-value).
- [x] Phase 12: Research report generation — CSV/JSON export (`GET /api/experiments/[id]/export`) and a print-styled report page for PDF via the browser's own Print dialog (no fabricated one-click PDF library integration).
- [x] Phase 13: Seed script, documentation set (README/ARCHITECTURE/DATABASE_SCHEMA/API_DOCUMENTATION/AI_AGENT_DESIGN/EXPERIMENT_METHODOLOGY/DEPLOYMENT/TESTING), automated tests (60 Vitest unit/integration tests + 1 Playwright E2E, all passing), production build verified, and a full Docker Compose build+run verified end to end (login → dashboard against the built image and the same migrated/seeded Postgres container).

Everything above was built directly in this session except the documentation set, the test suite, and the four
researcher-facing content pages (`/learning-content`, `/assessment`, `/simulated-learners`, `/settings`, `/reports`),
which were delegated to three parallel background forks with explicit scope boundaries and then integrated and
re-typechecked/re-built here.

## Honesty constraints carried through every phase

- Mock provider output is never written into analytics/report tables as if it were a real result. `ExperimentRun.modelConfigId` records what a researcher *selected*, but a silent fallback to MOCK (missing API key) happens below that — so `executeExperimentRun` additionally writes an explicit `warn`-level `ExperimentRunLog` row whenever this happens, shown as a "⚠ mock fallback" indicator on the experiment detail page. Treat any run carrying that warning as non-research mock output regardless of its recorded `ModelConfiguration`.
- Teacher validation scores are only ever real submissions through the teacher review UI — nothing is fabricated, and the judge never sees its own tutor's system prompt or state, only the transcript.
- Agreement/significance statistics (Cohen's/weighted kappa, Pearson correlation, Welch's t-test, Cohen's d) return `null`/omit rather than a fabricated figure whenever the sample is too small to compute meaningfully — verified directly against a real n=1 case.
- Missing data (e.g., an experiment not yet run, a report section with no data) is rendered as an explicit empty state, never a zero or placeholder number.
