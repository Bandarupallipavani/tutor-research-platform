# Architecture

## Layering

```
src/app/                    Next.js App Router — pages (route groups) + API routes
  (app)/                    authenticated app shell (layout.tsx checks session, renders Sidebar+Topbar)
    dashboard/               Module B
    experiments/             Module G UI (list, new, detail w/ expand+run+retry)
  api/                       REST endpoints — thin: parse input, call a server service, map errors
  login/, register/          public auth pages (outside the (app) shell)

src/server/services/        business logic — the only place that talks to Prisma + the LLM client directly
  tutors/                   Socratic / Direct / Hybrid policies (Module C)
  students/                 Beginner / Intermediate / Misconception-holder agents (Module F)
  assessment/               pre/post-test execution + scoring (Module E runtime)
  experiments/               orchestrator (single run) + batch (expand/execute many) (Module G)
  judge/                     rubric, prompt builder, structured-output evaluator (Module H)
  conversation/               shared history-shaping helpers (tutor-view vs student-view transcripts)
  dashboard/                  aggregate queries for Module B
  audit.ts                    AuditLog writer

src/lib/
  ai/                        provider-independent LLM client — see below
  auth/                      session (JWT cookie), password hashing, RBAC guard
  db/prisma.ts               singleton PrismaClient
  validation/                Zod schemas for API input
  api/                       shared API error mapping + in-memory rate limiter

prisma/
  schema.prisma              full data model (see DATABASE_SCHEMA.md)
  seed.ts + seed-data/        tutor/student/model seed data, 20 learning modules, 20 assessment questions
```

`src/proxy.ts` (Next.js 16's renamed `middleware.ts`) gates every route except `/`, `/login`, `/register`, and
`/api/auth/*`: no valid session cookie → redirect to `/login` (or `401` for API routes).

## LLM provider abstraction

Every tutor turn, student turn, assessment answer, and judge call goes through one function:

```ts
callLLM(modelConfig: ModelConfiguration, options: LLMCallOptions): Promise<CallLLMResult>
```

(`src/lib/ai/client.ts`). `buildProvider()` picks an implementation purely from `modelConfig.provider` —
`OpenAIProvider` / `GeminiProvider` / `GroqProvider` (each a thin wrapper around its SDK, normalizing to a common
`{content, usage, model, provider}` shape) — and falls back to `MockProvider` whenever the corresponding API key
env var is unset, or whenever `LLM_FORCE_MOCK=true`. **No calling code branches on provider** — swapping a model or
provider for an experiment is a `ModelConfiguration` database row, not a code change. `withRetry` (`retry.ts`) wraps
every provider call with a per-attempt timeout and exponential-backoff retry (3 attempts, 500ms base delay +
jitter), surfacing exhausted retries as `LLMProviderError`.

The mock provider (`providers/mock.ts`) is not just a stub: it inspects the prompt to return a shape matching
whichever of the three different JSON-mode callers is asking (assessment-quiz answers, hybrid-tutor classification,
or judge rubric output) so the full pipeline — including JSON parsing and metric computation — exercises real code
paths without API keys or network calls. It deliberately biases pre- vs. post-test answers differently (see the
comment in that file) purely so a mock-provider demo run produces a plausible non-zero delta; this is explicitly
**not** a model of real learning and must never be treated as research data (see EXPERIMENT_METHODOLOGY.md).

## Experiment engine pipeline

One `ExperimentRun` = one (tutor × student profile × model) combination. `expandExperimentRuns()`
(`experiments/batch.ts`) reads `Experiment.config` (validated by `experimentConfigSchema`), takes the active
`TutorPromptVersion` for each selected tutor, and creates one `ExperimentRun` row per combination, `PENDING`.

`executeExperimentRun(runId)` (`experiments/orchestrator.ts`) then runs, in order, catching any failure and marking
the run `FAILED` with the error recorded (prior steps' data stays in the DB — nothing is rolled back):

```
PENDING
  → RUNNING_PRETEST      runAssessment(phase: PRE)            — student agent answers the quiz in character
  → RUNNING_CONVERSATION runConversation(...)                 — tutor/student turn loop, maxTurnPairs exchanges
  → RUNNING_POSTTEST     runAssessment(phase: POST, transcript) — same quiz, now with the conversation in context
  → RUNNING_JUDGE        evaluateConversation(...)             — 5-criterion LLM-judge scoring
  → COMPLETED            ExperimentMetrics row written (pre/post scores, Hake's g, hint/direct counts, leakage rate, quality, engagement)
```

`runExperimentBatch(experimentId)` runs every `PENDING` run for an experiment through a small in-process worker
pool sized by `config.concurrencyLimit` (default 3) — a fixed-size queue drained by that many concurrent `worker()`
loops, not a job queue/broker. The `/api/experiments/[id]/run` route fires this and returns `202` immediately
(`runExperimentBatch(id).catch(...)`, not awaited); the UI polls `GET /api/experiments/[id]` for live run status.
Failed runs stay `FAILED` for an explicit retry (`retryExperimentRun`, resets to `PENDING` and re-executes) — there
is no automatic run-level retry, only the LLM-call-level retry inside `callLLM`.

```mermaid
flowchart LR
  A[Experiment + config] -->|expand| B[ExperimentRun × N, PENDING]
  B -->|batch, concurrency-limited| C[executeExperimentRun]
  C --> D[Pre-test]
  D --> E[Tutor/Student conversation loop]
  E --> F[Post-test w/ transcript]
  F --> G[LLM Judge]
  G --> H[ExperimentMetrics]
```

## Conversation loop

`runConversation()` (`experiments/conversation-runner.ts`) alternates tutor and student turns up to
`maxTurnPairs` times, persisting each `ConversationMessage` immediately. Each side's history is re-shaped from its
own point of view by `toTutorHistory` / `toStudentHistory` (`conversation/history.ts`) — the tutor's own prior turns
look like `assistant` messages to itself and the student's like `user`, and vice versa for the student agent's call.
The Hybrid tutor's state (see AI_AGENT_DESIGN.md) is carried forward by reading `metadata` off the most recent
`TUTOR` message (`lastTutorState()`), not kept in any in-memory/process state — so the loop is resumable from the DB
alone.

## Auth

Custom session, not NextAuth/Auth.js (see IMPLEMENTATION_PLAN.md for why): `jose`-signed JWT in an HttpOnly,
`SameSite=Lax` cookie (`tutor_session`, 7-day TTL), bcrypt (`bcryptjs`, 12 rounds) password hashing,
`UserRole` enum (`ADMIN | RESEARCHER | TEACHER | VIEWER`) for RBAC via `requireSession()` / `requireRole(...roles)`
(`src/lib/auth/guard.ts`). Every mutating API route calls `requireSession()` and writes an `AuditLog` row.

## Deviations from the original spec, with rationale

Reproduced from [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) (source of truth — update that file, not this
copy, if a decision changes):

| Area | Decision | Why |
|---|---|---|
| ORM | Prisma **6.19.3** (not 7/8) | Prisma 7+ removed `datasource.url` from `schema.prisma` in favor of `prisma.config.ts` + driver adapters. 6.x keeps the simpler `DATABASE_URL` pattern. |
| UI components | Hand-built shadcn-style primitives in `src/components/ui` | The `shadcn` CLI needs an interactive TTY not available in this environment; same markup/approach shadcn generates. |
| Auth | Custom JWT-cookie session instead of NextAuth/Auth.js | Full control over session shape/role checks without a third-party library's Next-16-App-Router compatibility risk. |
| `Role` DB model | `UserRole` enum, not a table | No requirement surfaced for dynamically-defined roles. |
| Route protection | `src/proxy.ts` | Next.js 16 renamed `middleware.ts` → `proxy.ts`; migrated via the official codemod. |
| Rate limiting | In-memory fixed-window limiter | Sufficient for a single Node instance; swap for Redis if horizontally scaled. |
