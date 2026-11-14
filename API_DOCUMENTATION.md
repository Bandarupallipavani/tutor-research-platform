# API Documentation

All routes are under `src/app/api/`. Every route except `POST /api/auth/*` requires a valid session cookie
(`requireSession()`), enforced both by the route handler itself and by `src/proxy.ts` (unauthenticated API requests
get a `401` before the handler even runs). Errors are mapped by `apiError()` (`src/lib/api/handler.ts`):
`AuthError` → its own status (401/403), Zod `ZodError` → `400` with `{error, issues}`, anything else → `500` with a
generic message (the real error is logged server-side, never leaked to the client).

## Auth — `src/app/api/auth/`

### `POST /api/auth/register`
No auth required. Rate-limited: 5 requests/min per IP (`checkRateLimit`).
Body: `{ name: string (2-100 chars), email: string, password: string (min 8) }` — validated by `registerSchema`.
- `409` if the email is already registered.
- `200` → `{ user: { id, name, email, role } }`, sets the `tutor_session` HttpOnly cookie. New accounts are always
  created with role `RESEARCHER`.

### `POST /api/auth/login`
No auth required. Rate-limited: 10 requests/min per IP.
Body: `{ email, password }` — validated by `loginSchema`.
- `401` on invalid credentials (same message whether the email doesn't exist or the password is wrong, to avoid
  user enumeration).
- `200` → `{ user: { id, name, email, role } }`, sets the session cookie.

### `POST /api/auth/logout`
No body. Clears the session cookie, logs a `USER_LOGOUT` audit entry if a session existed. `200` → `{ ok: true }`.

### `GET /api/auth/session`
`200` → `{ session: SessionPayload | null }` where `SessionPayload = { userId, email, name, role }`.

## Research projects — `src/app/api/research-projects/route.ts`

### `GET /api/research-projects`
Auth required. Returns the **caller's own** projects only (`where: { ownerId: session.userId }`).
`200` → `{ projects: (ResearchProject & { _count: { experiments: number } })[] }`.

### `POST /api/research-projects`
Auth required. Body: `{ name: string (2-200 chars), description?: string (max 2000) }`.
`200` → `{ project: ResearchProject }`. Logs `PROJECT_CREATED`.

## Experiments — `src/app/api/experiments/`

### `GET /api/experiments`
Auth required. Returns **all** experiments platform-wide (not scoped to the caller — any authenticated researcher
can see all experiments; only creating/mutating is ownership-checked).
`200` → `{ experiments: (Experiment & { project: {id,name}, _count: {runs} })[] }`.

### `POST /api/experiments`
Auth required. Body (`createExperimentSchema`):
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
  }
}
```
- `403` if the caller doesn't own `projectId`.
- `200` → `{ experiment: Experiment }` (status starts `DRAFT`). Logs `EXPERIMENT_CREATED`.

### `GET /api/experiments/[id]`
Auth required. `200` → `{ experiment: Experiment & { project, metrics, runs: (ExperimentRun & { tutorAgent,
studentProfile: {studentAgent}, modelConfig, metrics })[] } }`, runs ordered by `createdAt` ascending.

### `POST /api/experiments/[id]/expand`
Auth required. Creates one `ExperimentRun` per (tutor × student profile × model) combination from the experiment's
config (see `expandExperimentRuns`, ARCHITECTURE.md). `200` → `{ runIds: string[] }`. Logs `EXPERIMENT_EXPANDED`
with `{runCount}`. Throws (→ `500`) if a selected tutor has no active `TutorPromptVersion` (i.e. the DB wasn't
seeded).

### `POST /api/experiments/[id]/run`
Auth required. **Fire-and-forget**: starts `runExperimentBatch(id)` without awaiting it and returns immediately.
`202` → `{ status: "started" }`. Logs `EXPERIMENT_BATCH_STARTED` *before* the batch runs (not after completion).
Poll `GET /api/experiments/[id]` for live status; a batch failure is logged server-side via `console.error`, not
surfaced through this response.

### `POST /api/experiments/[id]/runs/[runId]/retry`
Auth required. Resets the run to `PENDING` and re-executes it (fire-and-forget, same pattern as `/run`).
`202` → `{ status: "retrying" }`. Logs `EXPERIMENT_RUN_RETRIED`.

## Reference data (all `GET`, auth required, read-only)

### `GET /api/tutor-agents`
`200` → `{ tutorAgents: (TutorAgent & { promptVersions: TutorPromptVersion[1] })[] }` — each tutor's current active
prompt version only (`where: isActive, orderBy: version desc, take: 1`).

### `GET /api/student-profiles`
`200` → `{ studentProfiles: (StudentProfile & { studentAgent: StudentAgent })[] }`.

### `GET /api/model-configurations`
`200` → `{ modelConfigurations: ModelConfiguration[] }` — active configs only, ordered by provider then model name.

### `GET /api/dashboard/summary`
`200` → see `DashboardSummary` in `src/server/services/dashboard/summary.ts`:
```ts
{
  totals: { experiments: number, conversations: number, simulatedLearners: number },
  averages: { preTestScore, postTestScore, learningImprovementPercent, teachingQualityScore } | null-valued fields,
  hasData: boolean,              // false when no ExperimentMetrics rows exist yet — UI renders an explicit empty state, never a fake 0
  tutorComparison: ComparisonRow[],
  modelComparison: ComparisonRow[],
  recentExperiments: { id, name, status, projectName, runCount, createdAt }[],  // latest 8
}
```
Note: `conversations` counts only `Conversation` rows with `status: COMPLETED`; `simulatedLearners` counts configured
`StudentProfile` rows (not conversation participations — see the comment in `summary.ts` if this needs revisiting).

## Added after this document was first written

All authenticated via `requireSession()`/`requireRole()` and erroring through `apiError()` exactly like the routes
above, unless noted.

- **`PATCH /api/assessment-questions/[id]`** — RESEARCHER/ADMIN. Body `{ explanation: string }`. Updates one
  question's explanation text only (the bank's options/correctness are seed-controlled, not edited via this route).
- **`PATCH /api/model-configurations/[id]`** — ADMIN only. Body `{ isActive: boolean }`. Toggles whether a model
  config is selectable for new experiments/chats.
- **`GET /api/experiments/[id]/export?format=csv|json`** — RESEARCHER/ADMIN. Streams that experiment's
  `ExperimentRun` rows joined with `ExperimentMetrics`/tutor/student/model as a real CSV (`Content-Disposition:
  attachment`) or JSON file — not a placeholder.
- **Teacher validation** (`src/app/api/teacher-validation/`):
  - `GET/POST /api/teacher-validation/teachers` — list/create `Teacher` records, optionally linked to a user account.
  - `POST /api/teacher-validation/assign` — body `{ teacherId, count }`; randomly assigns up to `count` completed,
    not-yet-assigned conversations to that teacher for blind review.
  - `GET /api/teacher-validation/queue` — the calling user's own pending/completed assignments (resolved via
    `Teacher.userId`; 404 if no `Teacher` is linked to the session).
  - `GET /api/teacher-validation/queue/[evaluationId]` — one assignment's transcript, deliberately excluding
    tutor/model/student-profile identity (blind review); 403 if it isn't the caller's own assignment.
  - `POST /api/teacher-validation/queue/[evaluationId]/submit` — body `{ criterionScores: {CRITERION: 1-5, ...},
    comments? }`; `overallScore` is computed server-side as the mean of the five scores, never trusted from the
    client.
  - `GET /api/teacher-validation/agreement` — inter-teacher and judge-vs-teacher quadratic-weighted Cohen's kappa
    (`src/lib/stats/agreement.ts`); every figure is `null`, not a fabricated number, when fewer than 2 paired
    observations exist.
- **`POST /api/tutor-chat`** — any authenticated user. Body `{ tutorKey, history: ChatMessage[], priorState?,
  modelConfigId? }`. Runs one live tutor turn for the human-facing `/tutors/[key]/chat` sandbox; **stateless on the
  server** — the client round-trips `history` and the Hybrid tutor's `priorState` on every call, since this chat is
  deliberately not persisted as a `Conversation`/`ExperimentRun` (that schema is for the automated research
  pipeline). Picks a default model whose provider actually has an API key configured in this environment (falling
  back to MOCK) rather than defaulting to whichever `ModelConfiguration` sorts first alphabetically.

Analytics (`/analytics`) and the print-report page (`/reports/[id]/print`) are server components that query Prisma
directly rather than going through a dedicated API route — see `src/server/services/analytics/compare.ts` and
`src/server/services/experiments/report.ts`.
