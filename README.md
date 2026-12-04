# Recursion Tutor — Tutor Research Platform

**Socratic vs. Direct-Answer LLM Tutor Agents: A Simulated-Learner and Expert Evaluation of Teaching Behaviour.**

Two things in one app:

1. **A ChatGPT-style learning app for students** (`/learn`): chat with an AI tutor about recursion in the teaching
   style you choose, listen to short spoken summaries instead of reading, speak your questions, practice with
   instant-feedback quizzes, and watch your progress grow in charts, streaks and achievements.
2. **A research platform** (`/dashboard` and the research workspace): controlled, reproducible experiments comparing
   three AI teaching strategies against three simulated-student profiles on three LLMs, scored by an LLM judge that is
   validated against blind teacher ratings.

Start with **[USER_GUIDE.md](USER_GUIDE.md)** (also as `USER_GUIDE.pdf`). For detail: [ARCHITECTURE.md](ARCHITECTURE.md),
[DATABASE_SCHEMA.md](DATABASE_SCHEMA.md), [API_DOCUMENTATION.md](API_DOCUMENTATION.md),
[AI_AGENT_DESIGN.md](AI_AGENT_DESIGN.md), [EXPERIMENT_METHODOLOGY.md](EXPERIMENT_METHODOLOGY.md),
[DEPLOYMENT.md](DEPLOYMENT.md), [TESTING.md](TESTING.md), and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) (build
log, decisions, and bugs found along the way).

## What it studies

Three tutor agents share the same base prompt, the same recursion knowledge base, and — within one experiment run —
the same LLM, differing **only** in teaching policy:

| Tutor (student-facing name) | Policy |
|---|---|
| **Socratic** ("Guide me") | Never reveals the answer directly; asks guiding questions, gives progressive hints, pushes the student to reason for themselves. |
| **Direct-Answer** ("Explain it") | Explains concepts and gives complete solutions up front, with working code and execution traces. |
| **Hybrid Adaptive** ("Adapt to me") | Starts Socratic; after the student fails the same step **twice** (tracked by an explicit state machine, not just a prompt — see [AI_AGENT_DESIGN.md](AI_AGENT_DESIGN.md)), gives one direct explanation, checks understanding, then returns to questioning. |

Each tutor is run against three simulated-student agents — **Beginner** (gives up easily), **Intermediate**, and
**Misconception-holder** (e.g. believes "the base case runs first" and argues until convinced). The default
**per-question protocol** follows the proposal: for each of the 20 concept-test items the simulated student answers
it, talks to the tutor about it, then answers again. 3 tutors × 3 students × 3 LLMs × 20 items × 3 repetitions =
**1,620 conversations**, each scored by an LLM judge on a five-criterion rubric. See
[EXPERIMENT_METHODOLOGY.md](EXPERIMENT_METHODOLOGY.md).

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
# is unset automatically falls back to the deterministic MOCK provider. OPENAI_API_KEY also
# enables higher-quality server voice; without it, the browser's own voice is used.

npm run db:migrate   # applies prisma/migrations
npm run db:seed      # tutor agents, simulated students, model configs, 20 lessons, 20 quiz questions, admin user
npm run dev          # http://localhost:3000 (or the next free port — check the output)
```

- **Students:** register at `/register` — every new account is a **student** and lands on `/learn`.
- **Researchers / teachers / admins:** sign in with the seeded admin (`admin@tutor-research.local` / `ChangeMe123!` —
  **change this before any shared use**), then promote accounts in **Settings → Users & roles**. Role changes apply
  immediately, no re-login needed.

## Feature status

Reflects the actual code — see [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for the build log.

### Student app (end users)

| Feature | Status |
|---|---|
| Student accounts | Done: `STUDENT` is the default role; students see only `/learn` and get `403` from research APIs. |
| Home | Done: greeting, today's goal, learning streak, quick actions, this week's correct answers, next achievement. |
| Chat | Done: ChatGPT-style saved chats with history, teaching-style picker, starter prompts, markdown with copyable code, **Listen** (spoken summary) / **Read it all** / **Copy** on every reply, microphone voice input, optional auto-read. |
| Topics | Done: the 20 lessons, each with **Listen to summary** / **Listen to full lesson**, and **Ask the tutor about this** (a chat grounded in that lesson). |
| Practice quiz | Done: 5, 10 or all 20 questions, optionally one topic; instant feedback, encouragement and explanation; questions read aloud; keyboard 1–4 + Enter; results by topic, answer review, **Ask the tutor about what I missed**. |
| Progress | Done: stat tiles, daily goal, correct answers per day, quiz score trend, accuracy by topic (untried topics shown as "not tried yet", never 0%), 10 achievements computed from real activity. |
| Voice & accessibility | Done: spoken summaries (LLM with deterministic fallback), browser voice or OpenAI server voice, voice input (Chrome/Edge), adjustable speed and voice, text size up to 125%, dark mode, keyboard support, screen-reader live regions and data tables behind charts, no chart animation. |

### Research platform

| Module | Status |
|---|---|
| A — Auth & roles | Done: register/login/logout/session, bcrypt, JWT cookie, roles `ADMIN/RESEARCHER/TEACHER/VIEWER/STUDENT` re-checked against the database on every request, route protection (`src/proxy.ts`), admin role management. |
| B — Research dashboard | Done: totals, averages, tutor/model comparisons, recent experiments (`/dashboard`). |
| C — AI tutoring system | Done: Socratic, Direct, Hybrid policies with versioned prompts; researcher sandbox chat at `/tutors`. |
| D — Learning content | Done: 20 recursion modules (`/learning-content`; students use `/learn/topics`). |
| E — 20-question assessment | Done: bank with inline explanation editing at `/assessment`; correct answers balanced 5 each at A–D (bank version 2). |
| F — Simulated students | Done: Beginner / Intermediate / Misconception-holder (`/simulated-learners`). |
| G — Experiment engine | Done: per-question (default) and whole-test protocols, repetitions, once-only expansion, concurrency-limited batches, retry, logs, cost/token tracking, live status counts, explicit warning when a run fell back to MOCK. |
| H — LLM-as-a-Judge | Done: 5-criterion rubric, structured output, invalid-output handling (`/judge`, `/conversations`). |
| H/I — Teacher validation | Done: blind assignment and review, quadratic-weighted Cohen's kappa (inter-teacher and judge-vs-teacher). |
| I — Analytics | Done: headline **Hybrid vs. Direct-Answer** card, group comparisons, radar and distribution charts, Welch's t-test + Cohen's d (exploratory). |
| J — Reports | Done: CSV/JSON export and a print-styled report page (browser Print → Save as PDF). |
| Docker | Done and verified: `docker compose up --build`. |
| Tests | Done: 11 Vitest files / 93 tests and a Playwright student-journey test, all passing; production build compiles 47 routes — see [TESTING.md](TESTING.md). |

## Tech stack

Next.js 16 (App Router) + TypeScript + Tailwind v4, hand-built shadcn-style UI primitives, Prisma 6 + PostgreSQL,
OpenAI / Google Gemini / Groq SDKs behind a provider-independent abstraction (`src/lib/ai/`) with a deterministic
mock fallback, OpenAI TTS and the browser Web Speech API for voice, Zod validation, Recharts. See
[ARCHITECTURE.md](ARCHITECTURE.md) for why a few choices differ from the original spec.
