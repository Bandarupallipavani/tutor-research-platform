# User Guide — Tutor Research Platform

This guide walks through using the application itself (not the codebase). For setup/deployment commands, see
`README.md` and `DEPLOYMENT.md`.

## 1. Signing in

Go to `/login`. Use the seeded admin account (`admin@tutor-research.local` / `ChangeMe123!` — change this password
before any real/shared use) or register a new account at `/register`, which creates a `RESEARCHER`-role account.

Roles: `ADMIN` (full access, including Settings), `RESEARCHER` (everything except admin-only settings),
`TEACHER`/`VIEWER` (read access; a `TEACHER` role is separate from having a `Teacher` reviewer profile — see §6).

## 2. Try a tutor (no setup required)

The fastest way to see the system work: **Try a Tutor** in the sidebar (`/tutors`). Pick Socratic, Direct-Answer, or
Hybrid Adaptive and chat with it directly about recursion. This is a live sandbox — it's not saved as research data,
so it's the right place to just explore how each teaching policy behaves (watch the Hybrid tutor switch to a direct
explanation after you get something wrong twice in a row, then check your understanding before moving on).

## 3. Running a research experiment

This is the core workflow (spec Module G): comparing how tutor strategies perform across simulated students.

1. **Experiments → New experiment.**
2. Fill in a name, pick or create a research project, and choose:
   - **Tutor strategies** — select any of the three; each selected one runs against every selected student profile and model.
   - **Simulated student profiles** — Beginner, Intermediate, Misconception-holder.
   - **Models** — the seeded `MOCK` model needs no API key and is the safe default for trying this out; OpenAI/Gemini/Groq need real keys in `.env` (see §8) or they'll silently run on MOCK anyway (with a warning — see below).
   - **Judge model** — which model grades the conversations afterward.
   - **Max conversation turn-pairs** and **temperature**.
3. Click **Create experiment**, then on the experiment page click **Expand into runs** (this creates one run per tutor × student × model combination), then **Run experiment**.
4. The page polls automatically while runs are in progress. Each run goes through: pre-test → tutoring conversation → post-test → judge evaluation → metrics. A failed run can be retried individually.
5. If a run shows **⚠ mock fallback** next to its model name, that model's API key wasn't configured in `.env` — the run executed on the mock provider instead, and its results are **not** real research data. (See §8.)

## 4. Reading the results

- **Dashboard** — totals, average scores, a tutor-comparison chart, and recent experiments at a glance.
- **Analytics** (`/analytics`) — deeper comparisons by tutor, student profile, and model: a radar chart, mean±SD distribution charts, and pairwise statistical tests (Welch's t-test, Cohen's d). These are labeled **exploratory** — treat them as suggestive, not conclusive, especially with few runs.
- **Conversation Explorer** (`/conversations`) — every transcript generated, with its judge score; click one to see the full conversation and per-criterion scores.
- **LLM Judge** (`/judge`) — the scoring rubric itself (what each 1–5 level means per criterion) and recent evaluations.

## 5. Learning content & assessment bank

- **Learning Modules** (`/learning-content`) — the 20 seeded recursion topics (what the tutors and students draw on), with Python examples and practice exercises.
- **Assessment Bank** (`/assessment`) — the 20-question pre/post-test bank. Researchers/admins can edit a question's explanation inline; the answer options themselves come from the seed data.

## 6. Teacher validation (independent human scoring)

This cross-checks the LLM judge against real people, blindly.

1. On **Teacher Validation** (`/teacher-validation`), add a teacher — optionally linking it to an existing platform account's email so that person can log in and review their own queue.
2. Click **Assign N conversations** for that teacher — this randomly picks completed, not-yet-assigned conversations.
3. The linked user signs in and goes to `/teacher-validation/review` to score their queue one conversation at a time. They only see the transcript and an anonymized code — never which tutor, model, or student profile produced it.
4. Back on `/teacher-validation`, the **Agreement statistics** panel shows inter-teacher and judge-vs-teacher agreement (weighted Cohen's kappa). These show `—` until there's enough data (at least 2 overlapping scores) — that's intentional, not a bug.

## 7. Reports

**Reports** (`/reports`) lists experiments with export options per experiment: **CSV**, **JSON** (raw run/metric data), and **Print report**, a formatted page covering methodology, configuration, and results — use your browser's Print → Save as PDF on that page to get a PDF.

## 8. Connecting real LLM providers

Everything above works out of the box on the `MOCK` model (deterministic, no cost, no network calls) so you can explore the whole platform immediately. For actual research results, add real API keys to `.env`:

```
OPENAI_API_KEY="..."
GOOGLE_GEMINI_API_KEY="..."
GROQ_API_KEY="..."
```

Then on **Settings** (`/settings`, admin only) you can see which providers are configured and toggle which model configurations are selectable for new experiments/chats. Restart the app after changing `.env`.

## 9. Admin settings

`/settings` (ADMIN role only) shows which provider API keys are configured (never the key values themselves), lets you activate/deactivate individual model configurations, and shows your own account info.
