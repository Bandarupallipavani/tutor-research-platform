# API Documentation

All routes are under `src/app/api/`. Every route except `POST /api/auth/*` and `GET /api/auth/session` requires a
valid session cookie, enforced both by the route handler and by `src/proxy.ts` (unauthenticated API requests get a
`401` before the handler runs). Errors are mapped by `apiError()` (`src/lib/api/handler.ts`): `AuthError` → its own
status (400/401/403/404/409/429), Zod `ZodError` → `400` with `{error, issues}`, anything else → `500` with a generic
message (the real error is logged server-side, never leaked to the client).

## Access levels

Guards live in `src/lib/auth/guard.ts`. The session cookie proves identity, but **the role is re-read from the
database on every check** (`getCurrentUser`), so a role change made by an admin takes effect on the user's next
request — no re-login.

| Guard | Who passes | Used for |
|---|---|---|
| `requireSession()` | any signed-in user, including `STUDENT` | the student app (`/api/student/*`), teacher review queue |
| `requireResearchAccess()` | `ADMIN`, `RESEARCHER`, `TEACHER`, `VIEWER` — every role **except** `STUDENT` | read-only research data |
| `requireResearcher()` | `ADMIN`, `RESEARCHER` | creating and running research (projects, experiments, expand/run/retry) |
| `requireRole(...)` | the listed roles | admin settings, exports, edits |

Students therefore get `403` from every research route; Viewers and Teachers can read research data but not create
or run experiments.

## Auth — `src/app/api/auth/`

### `POST /api/auth/register`
No auth. Rate-limited: 5 requests/min per IP. Body: `{ name: string (2-100), email: string, password: string (min 8) }`
(`registerFormSchema`), plus `signupCode` when the `SIGNUP_CODE` variable is set.
- `403` if the sign-up code is missing or wrong.
- `409` if the email is already registered.
- `200` → `{ user: { id, name, email, role } }` and sets the `tutor_session` HttpOnly cookie. **Every new account is a
  `STUDENT`.** Researchers, teachers and admins are promoted by an admin (`PATCH /api/users/[id]`).

### `POST /api/auth/login`
No auth. Rate-limited: 10 requests/min per IP. Body: `{ email, password }`.
- `401` on invalid credentials (same message whether the email or the password is wrong).
- `200` → `{ user: { id, name, email, role } }`, sets the cookie. The login page sends `STUDENT` to `/learn` and every
  other role to `/dashboard` (unless a `?next=` path was given).

### `POST /api/auth/password`
Any signed-in user. Rate-limited: 5 requests/min per user. Body: `{ currentPassword, newPassword (8-72) }`.
- `400` if the current password is wrong; `403` for the shared demo accounts.
- `200` → `{ ok: true }`. Renews this session; the user's other sessions stop working.

### `POST /api/auth/logout`
Clears the cookie; logs `USER_LOGOUT` if a session existed. `200` → `{ ok: true }`.

### `GET /api/auth/session`
`200` → `{ session: { userId, email, name, role } | null }` (checked against the database).

## Users — `src/app/api/users/[id]/route.ts`

### `PATCH /api/users/[id]`
`ADMIN` only. Body: `{ role: "ADMIN"|"RESEARCHER"|"TEACHER"|"VIEWER"|"STUDENT" }`.
- `400` if an admin tries to change their **own** role (prevents locking yourself out of admin settings).
- `200` → `{ user: { id, name, email, role } }`. Logs `USER_ROLE_CHANGED` with `{ from, to }`.
The admin UI for this is the "Users & roles" card on `/settings`.

## Student app — `src/app/api/student/`

All `requireSession()` (any signed-in user — researchers can use the student app too). Every chat and quiz is scoped
to its owner: someone else's chat or quiz returns `404` (the same as a missing one, so ids can't be probed).

### Chats
- **`GET /api/student/chats`** → `{ chats: { id, title, tutorKey, topicSlug, updatedAt }[] }`, newest first.
- **`POST /api/student/chats`** — body `{ tutorKey: "socratic"|"direct"|"hybrid", topicSlug?: string, message?: string
  (1-4000) }`. Creates a chat; if `message` is given it is sent as the first turn in the same request
  (rate-limited 20 messages/min per user). `400` for an unknown `topicSlug`. `200` → `{ chat, messages }` where
  `messages` is `[userMessage, assistantMessage]` (empty without `message`). A chat started from a topic is titled
  with the topic; otherwise the title is the first message (truncated to 60 chars).
- **`GET /api/student/chats/[id]`** → `{ chat, messages }`, messages oldest first.
- **`DELETE /api/student/chats/[id]`** → `{ ok: true }` (messages cascade).
- **`POST /api/student/chats/[id]/messages`** — body `{ content: string (1-4000) }`. Rate-limited 20/min per user.
  Runs one tutor turn with the chat's teaching policy and returns `{ chat, userMessage, assistantMessage }`. The tutor
  reply is generated **before** anything is saved, so a failed model call leaves no unanswered message behind.

Client message shape (`toClientMessage`): `{ id, role: "user"|"assistant", content, createdAt, switchedToDirect }` —
`switchedToDirect` is true on a Hybrid reply where the tutor switched to a direct explanation. Internal tutor state
(e.g. `HybridState`) is stored on the message but never sent to the browser.

### Spoken summaries and voice
- **`POST /api/student/chats/[id]/messages/[messageId]/summary`** → `{ summary, cached, source? }`. A 2-3 sentence,
  speech-friendly summary of one tutor reply (`src/server/services/student/speech-summary.ts`). Generated once with the
  default model, falling back to a deterministic extractive summary when no real model is configured or the call
  fails (`source: "extractive"`), then cached on the message. Rate-limited 30/min per user. `404` if the message isn't
  a tutor reply in that chat.
- **`GET /api/student/speech/tts`** → `{ serverTts: boolean }` — whether server-side voice is available
  (`OPENAI_API_KEY` set and `LLM_FORCE_MOCK` not `true`).
- **`POST /api/student/speech/tts`** — body `{ text: string (1-1500) }`. Rate-limited 30/min per user. `200` →
  `audio/mpeg` bytes from OpenAI TTS (`OPENAI_TTS_MODEL`, default `gpt-4o-mini-tts`; `OPENAI_TTS_VOICE`, default
  `coral`). `501` when server voice isn't configured — the client then uses the browser's own speech synthesis.

### Practice quiz
- **`GET /api/student/quiz`** → `{ attempts: { id, questionCount, score, startedAt, completedAt }[] }` (latest 20).
- **`POST /api/student/quiz`** — body `{ questionCount: 1-20, category?: string }`. Picks random active questions
  server-side (fewer if the category has fewer) and stores their order on the attempt. `400` if none match.
  `200` → `{ attemptId }`.
- **`GET /api/student/quiz/[attemptId]`** → `{ quiz: { id, questionCount, score, completedAt, questions[] } }`. Each
  question has `{ id, text, category, difficulty, options: { id, text }[], result }`. **Options never include
  `isCorrect`**; `result` (`{ selectedOptionId, isCorrect, correctOptionId, explanation }`) is filled in only for
  questions already answered.
- **`POST /api/student/quiz/[attemptId]/answer`** — body `{ questionId, selectedOptionId, timeSpentSec (0-3600) }`.
  `400` if the question isn't in this quiz or the option isn't one of its options; `409` if already answered.
  `200` → `{ isCorrect, correctOptionId, explanation, encouragement, correctStreak, score, answeredCount, completed,
  summary }` — `summary` (`{ headline, message, scorePct }`, e.g. "New personal best!") is set only on the answer that
  completes the quiz.

### Progress and preferences
- **`GET /api/student-performance/[id]?tz=<IANA zone>`** — staff view of one student's results (ADMIN, RESEARCHER,
  TEACHER). `404` if the account isn't a student. Returns activity counts only, never chat content.
- **`GET /api/student/progress?tz=<IANA zone>`** — `tz` is the browser's time zone (invalid → UTC), so "today" and
  streaks follow the student's own calendar. Returns `{ totals, today: { answered, goal, message }, streakDays,
  dailyActivity (14 days), quizHistory (last 20 completed), byCategory, achievements, lastChat }`. In `byCategory`, a
  topic never attempted has `accuracyPct: null` — **not 0** ("not tried yet" is different from "got everything
  wrong"). The 10 achievements are computed from the data on every request, never stored.
- **`GET /api/student/preferences`** → `{ preferences }` (defaults if never saved).
- **`PUT /api/student/preferences`** — body `{ autoVoice: boolean, voiceMode: "summary"|"full", speechRate: 0.5-2,
  voiceName: string|null, textSize: "normal"|"large"|"xlarge", dailyGoal: 1-50, preferredTutor:
  "socratic"|"direct"|"hybrid" }` → `{ preferences }`.

## Research projects — `src/app/api/research-projects/route.ts`
- **`GET`** — research access. The caller's **own** projects only → `{ projects }` with `_count.experiments`.
- **`POST`** — researcher. Body `{ name (2-200), description? (≤2000) }` → `{ project }`. Logs `PROJECT_CREATED`.

## Experiments — `src/app/api/experiments/`

### `GET /api/experiments`
Research access. All experiments platform-wide → `{ experiments }` with `project` and `_count.runs`.

### `POST /api/experiments`
Researcher. Body (`createExperimentSchema`):
```ts
{
  projectId: string,
  name: string,            // 2-200 chars
  description?: string,    // max 2000
  config: {
    tutorAgentKeys: ("socratic"|"direct"|"hybrid")[],  // min 1
    studentProfileIds: string[],                        // min 1
    modelConfigIds: string[],                            // min 1
    judgeModelConfigId: string,
    maxTurnPairs?: number,       // 1-20, default 6
    concurrencyLimit?: number,   // 1-10, default 3
    temperature?: number,        // 0-2, default 0.7
    seed?: number,
    protocol?: "per_question" | "whole_test",  // default "per_question"
    repetitions?: number,        // 1-10, default 1
    questionLimit?: number,      // per_question only: first N active items in bank order; omit for all
  }
}
```
`403` if the caller doesn't own `projectId`. `200` → `{ experiment }` (status `DRAFT`). Logs `EXPERIMENT_CREATED`.

### `GET /api/experiments/[id]`
Research access. → `{ experiment, statusCounts, totalRuns }`:
- `statusCounts` — `{ [RunStatus]: count }` over **all** runs;
- `totalRuns` — the full run count;
- `experiment.runs` — only the **first 300** runs (by `createdAt`), each with `tutorAgent`,
  `studentProfile.studentAgent`, `modelConfig`, `metrics`, `question.text` (per-question runs), `repetition`, and its
  `warn`/`error` logs. A proposal-scale experiment has ~1,620 runs and the page polls this every few seconds; use the
  export route for every run.

### `POST /api/experiments/[id]/expand`
Researcher. Creates the full run matrix once (`planRunMatrix`, `src/lib/validation/experiment.ts`): tutors × student
profiles × models × (concept-test items, per-question protocol only) × repetitions. Each run pins the tutor's active
prompt version and the question-bank version. `200` → `{ runIds }`. **`409` if the experiment already has runs** —
expansion is once-only so a double-click can't duplicate the matrix. Logs `EXPERIMENT_EXPANDED` with `{runCount}`.

### `POST /api/experiments/[id]/run`
Researcher. Fire-and-forget: starts `runExperimentBatch(id)` over every `PENDING` run and returns `202` →
`{ status: "started" }`. Poll `GET /api/experiments/[id]` for progress.

### `POST /api/experiments/[id]/runs/[runId]/retry`
Researcher. Resets the run to `PENDING` and re-executes it (fire-and-forget). `202` → `{ status: "retrying" }`.

### `GET /api/experiments/[id]/export?format=csv|json`
`RESEARCHER`/`ADMIN`. Every run of the experiment joined with its metrics, tutor, student profile and model, as a CSV
(`Content-Disposition: attachment`) or JSON download.

## Reference data (research access, read-only)
- **`GET /api/tutor-agents`** → `{ tutorAgents }`, each with its current active prompt version only.
- **`GET /api/student-profiles`** → `{ studentProfiles }` with `studentAgent` (the simulated learners, not real students).
- **`GET /api/model-configurations`** → `{ modelConfigurations }` — active configs, ordered by provider then model.
- **`GET /api/assessment-questions`** → `{ activeCount }` — size of the active concept-test bank (used to size the
  per-question protocol on the new-experiment form).
- **`GET /api/dashboard/summary`** → `DashboardSummary` (`src/server/services/dashboard/summary.ts`): totals, averages
  (null-valued fields when there is no data — never a fake 0), `hasData`, tutor/model comparison rows, latest 8
  experiments.

## Admin and researcher edits
- **`PATCH /api/assessment-questions/[id]`** — `RESEARCHER`/`ADMIN`. Body `{ explanation: string }`. Only the
  explanation is editable; options and correctness are seed-controlled.
- **`PATCH /api/model-configurations/[id]`** — `ADMIN`. Body `{ isActive: boolean }`.

## Teacher validation — `src/app/api/teacher-validation/`
- **`GET /teachers`** — research access → `{ teachers }`. **`POST /teachers`** — `ADMIN`/`RESEARCHER`; body
  `{ name, email, linkToUserEmail? }`.
- **`POST /assign`** — `ADMIN`/`RESEARCHER`; body `{ teacherId, count }`; randomly assigns up to `count` completed,
  not-yet-assigned conversations for blind review.
- **`GET /queue`** — any signed-in user; their own pending/completed assignments, resolved via `Teacher.userId`
  (`404` if no `Teacher` is linked to the account).
- **`GET /queue/[evaluationId]`** — the transcript only, deliberately without tutor/model/student-profile identity;
  `403` if it isn't the caller's assignment.
- **`POST /queue/[evaluationId]/submit`** — body `{ criterionScores: { CRITERION: 1-5, ... }, comments? }`;
  `overallScore` is the server-computed mean, never trusted from the client.
- **`GET /agreement`** — research access; quadratic-weighted Cohen's kappa (inter-teacher and judge-vs-teacher) and a
  Pearson correlation; every figure is `null`, not a fabricated number, with fewer than 2 paired observations.

## Research sandbox chat
**`POST /api/tutor-chat`** — research access (students use `/api/student/chats` instead). Body `{ tutorKey,
history: ChatMessage[], priorState?, modelConfigId? }`. One stateless tutor turn for the researcher-facing
`/tutors/[key]/chat` sandbox: the client round-trips the history and the Hybrid tutor's state; nothing is persisted.

Analytics (`/analytics`) and the print-report page (`/reports/[id]/print`) are server components that query Prisma
directly — see `src/server/services/analytics/compare.ts` and `src/server/services/experiments/report.ts`.
