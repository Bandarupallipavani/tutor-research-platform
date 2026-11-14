# Tutor Research Platform

**Socratic vs. Direct-Answer LLM Tutor Agents: A Simulated-Learner and Expert Evaluation of Teaching Behaviour.**

A research platform for running controlled, reproducible experiments comparing three AI tutoring strategies on the
same subject (recursion, CS1/CS2 level), against three simulated-student profiles, evaluated both automatically
(LLM-as-a-Judge) and — once that module is wired up — by independent human teachers.

See [ARCHITECTURE.md](ARCHITECTURE.md), [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md), [API_DOCUMENTATION.md](API_DOCUMENTATION.md),
[AI_AGENT_DESIGN.md](AI_AGENT_DESIGN.md), [EXPERIMENT_METHODOLOGY.md](EXPERIMENT_METHODOLOGY.md),
[DEPLOYMENT.md](DEPLOYMENT.md), [TESTING.md](TESTING.md), and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) (build
log and architecture decisions/rationale) for detail beyond this overview.

## What it studies

Three tutor agents share the same base prompt, the same recursion knowledge base, and — within one experiment run —
the same LLM/model, differing **only** in teaching policy:

| Tutor | Policy |
|---|---|
| **Socratic** | Never reveals the answer directly; asks guiding questions, gives progressive hints, pushes the student to reason for themselves. |
| **Direct-Answer** | Explains concepts and gives complete solutions up front, with working code and execution traces. |
| **Hybrid Adaptive** | Starts Socratic; after the student fails to resolve the same step **twice** (tracked by an explicit state machine, not just a prompt — see [AI_AGENT_DESIGN.md](AI_AGENT_DESIGN.md)), switches to one direct explanation turn, verifies understanding, then returns to Socratic questioning. |

Each tutor is paired against three simulated-student agents — **Beginner**, **Intermediate**, and
**Misconception-holder** (each with its own system prompt and knowledge/misconception profile, see
`src/server/services/students/prompts.ts`) — across however many (tutor × student × model) combinations an
experiment is configured to cover. Every run takes a pre-test, has the tutoring conversation, takes a post-test
answered in character with the conversation transcript in context, and is scored by an LLM judge against a
five-criterion rubric.

## Quickstart

```bash
git clone <repo-url>
cd project
npm install

# Start Postgres (see docker-compose.yml — host port 55432, not 5432)
docker compose up -d db

cp .env.example .env
# Edit .env: at minimum DATABASE_URL (already points at the compose db) and AUTH_SECRET.
# OPENAI_API_KEY / GOOGLE_GEMINI_API_KEY / GROQ_API_KEY are optional — any model whose key
# is unset automatically falls back to the deterministic MOCK provider.

npm run db:migrate   # applies prisma/migrations
npm run db:seed      # seeds tutor agents, student profiles, model configs, 20 learning modules, 20 assessment questions
npm run dev           # http://localhost:3000 (or next available port — see note below)
```

> Next.js will pick the next free port automatically if 3000 is taken (common on a shared host) — check the
> `npm run dev` output for the actual URL.

Register an account at `/register`, or sign in with the seeded admin (`admin@tutor-research.local` /
`ChangeMe123!` — **change this before any shared/production use**).

## Feature status by module

This reflects the actual state of the code, not the original spec — see [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)
for the phase-by-phase build log.

| Module | Status |
|---|---|
| A — Auth & user management | Done: register/login/logout/session, hashed passwords, JWT session cookie, `UserRole` RBAC, route protection (`src/proxy.ts`). |
| B — Research dashboard | Done: totals, averages, tutor/model comparison tables, a chart, recent experiments (`/dashboard`). |
| C — AI tutoring system | Done: Socratic, Direct, Hybrid policies (`src/server/services/tutors/`), versioned prompts (`TutorPromptVersion`). |
| D — Learning content | Done: 20 recursion modules seeded (`prisma/seed-data/learning-modules.ts`), browsable at `/learning-content`. |
| E — 20-question assessment | Done: question bank seeded (`prisma/seed-data/assessment-questions.ts`), pre/post-test taken automatically by the student agent in character; researcher-facing bank viewer with inline explanation editing at `/assessment`. |
| F — Simulated student agents | Done: Beginner / Intermediate / Misconception-holder (`src/server/services/students/`), browsable at `/simulated-learners`. |
| G — Automated experiment engine | Done: expand-into-runs, concurrency-limited batch execution, retry, run-level logs, cost/token tracking (`src/server/services/experiments/`). Logs an explicit `warn` entry (surfaced in the experiment detail UI) whenever a run silently fell back to the MOCK provider because the selected provider's API key wasn't configured. |
| C (chat) — Live tutor chat | Done: `/tutors` lets a real person pick a strategy and chat with it directly via `POST /api/tutor-chat`, separate from the automated simulated-student pipeline (not persisted as research data). |
| H — LLM-as-a-Judge | Done: 5-criterion rubric, structured JSON output, invalid-output handling (`src/server/services/judge/`), browsable at `/judge`; full transcripts at `/conversations`. |
| H/I — Teacher validation + Cohen's kappa | Done: `Teacher`/`TeacherEvaluation`/`TeacherCriterionScore` models, blind-review assignment (`/teacher-validation`), a reviewer's own queue (`/teacher-validation/review`), and quadratic-weighted Cohen's kappa for both inter-teacher and judge-vs-teacher agreement (`src/lib/stats/agreement.ts`). |
| I — Research analytics | Done: `/analytics` — group comparisons (tutor / student profile / model provider), a radar chart and mean±SD distribution charts, and pairwise Welch's t-test + Cohen's d (normal-approximated p-value, explicitly labeled exploratory; `src/lib/stats/significance.ts`). |
| J — Research reports | Done: `/reports` — CSV and JSON export per experiment (`GET /api/experiments/[id]/export`), and a print-styled report page (`/reports/[id]/print`) for PDF via the browser's own Print → Save as PDF (no server-side PDF library). |
| Docker / deployment | Done and verified: `docker compose build && docker compose up` — real login + dashboard request tested against the built image and the same migrated/seeded Postgres container. |
| Tests | Done: Vitest unit/integration suite (60 tests) and one Playwright E2E smoke test — see [TESTING.md](TESTING.md). |

## Tech stack

Next.js 16 (App Router) + TypeScript + Tailwind v4, hand-built shadcn-style UI primitives, Prisma 6 + PostgreSQL,
OpenAI / Google Gemini / Groq SDKs behind a provider-independent abstraction (`src/lib/ai/`) with a deterministic
mock fallback, Zod validation, Recharts. See [ARCHITECTURE.md](ARCHITECTURE.md) for why a few choices differ from
the original spec (Prisma major version, auth library, UI tooling).
