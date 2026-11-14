# Testing

## Current state

A test suite exists and passes: **7 test files, 60 tests, all green** (`npx vitest run`), plus one Playwright E2E
spec. This reflects the codebase at the time this doc was written — re-run the commands below rather than trusting
this count if the suite has grown since.

```bash
npm run test         # vitest run — unit + integration tests under src/**/*.test.ts
npm run test:watch    # vitest, watch mode
npm run test:e2e      # playwright test — tests/e2e/**/*.spec.ts
```

## Unit tests (Vitest, `vitest.config.ts`, jsdom environment)

| File | Covers |
|---|---|
| `src/lib/validation/__tests__/auth.test.ts` | `registerSchema`/`loginSchema` accept/reject cases (password length, email format, name length). |
| `src/lib/validation/__tests__/experiment.test.ts` | `experimentConfigSchema`/`createExperimentSchema` — required fields, range limits (`maxTurnPairs` 1-20, `temperature` 0-2), rejection of empty arrays/unknown tutor keys. |
| `src/lib/ai/__tests__/retry.test.ts` | `withRetry` — succeeds first try, retries then succeeds, exhausts attempts and throws `LLMProviderError`, treats a timeout as a retryable failure. |
| `src/server/services/judge/__tests__/schema.test.ts` | `judgeOutputSchema`/`judgeCriterionResultSchema` — requires all 5 distinct criteria, rejects out-of-range/non-integer scores, rejects malformed shapes, defaults optional arrays. |
| `src/server/services/experiments/__tests__/metrics.test.ts` | `computeMetrics` — pre/post percentage math, Hake's normalized gain (including the `null`-when-already-maxed case and the `totalQuestions = 0` no-divide-by-zero case), hint/direct-answer counting per tutor policy (including Hybrid's `lastAction`-based split), `answerLeakageRate` derivation, `engagementScore`, `conversationLength`. |
| `src/server/services/tutors/__tests__/hybrid.test.ts` | The Hybrid state machine end-to-end at the unit level, with `@/lib/ai/client`'s `callLLM` mocked via `vi.mock` (not the `MockProvider` — this isolates the state-machine logic from the provider layer entirely). Covers: opening turn skips classification, one failed attempt stays Socratic with `failedAttemptsOnStep` incremented, a second failure switches to `direct_explanation`, a confirmed understanding check advances `stepIndex`, the safety-valve path still advances when understanding isn't confirmed (rather than looping), resolving on the first attempt skips the direct-explanation path entirely, usage/cost from the classification call and the generation call are summed, and a malformed classifier response fails safe to "not resolved" instead of throwing. |
| `src/server/services/__tests__/seed-data.integration.test.ts` | **Integration test — needs a running, seeded database** (reads live rows via `prisma`, does not mock anything). Verifies the seed invariants the rest of the app depends on: exactly 3 tutor agents each with exactly one active prompt version, exactly 3 student agents each with at least one profile, a `MOCK` model configuration exists, exactly 20 active assessment questions each with exactly 4 options and exactly 1 correct option, and exactly 20 learning modules with unique sequential `order` values 1-20. Run `docker compose up -d db && npm run db:migrate && npm run db:seed` before this test, or it will fail against an empty/missing database rather than skip silently. |

Two different mocking strategies are both legitimate and used deliberately: `hybrid.test.ts` mocks `callLLM` itself
(fastest, fully isolates business logic from any provider), while anything exercising the full pipeline end-to-end
(e.g. a future test running `executeExperimentRun`) should instead set `LLM_FORCE_MOCK=true` and let requests flow
through the real `MockProvider` (`src/lib/ai/providers/mock.ts`), since that provider already returns
caller-appropriate structured JSON (assessment answers, hybrid classification, judge output) and is what
actually backs local dev/demo runs.

## End-to-end (Playwright, `playwright.config.ts`)

Single worker, not fully parallel, `testDir: "./tests/e2e"`. `webServer` runs `npm run dev` and reuses an existing
server if one's already up at `PLAYWRIGHT_BASE_URL` (default `http://localhost:3001` — matches this project's dev
server defaulting to 3001 when 3000 is occupied; override `PLAYWRIGHT_PORT`/`PLAYWRIGHT_BASE_URL` if yours runs
elsewhere). Needs the same seeded, running database as any other dev-mode run.

- `tests/e2e/register-and-dashboard.spec.ts` — registers a new researcher with a timestamp-unique email, confirms
  the redirect to `/dashboard`, and confirms the "Research Dashboard" heading renders — the primary researcher
  workflow entry point (register → authenticated app shell), per the spec's requirement for an E2E test of the
  primary researcher workflow.

## What's not covered yet

No tests currently exercise: the API routes directly (request/response-level integration tests for
`/api/experiments/*`, auth routes, etc. — today's coverage is at the service/schema level underneath them), the
full `executeExperimentRun`/`runExperimentBatch` pipeline end-to-end against a real (mocked-provider) run, the
Socratic/Direct tutor policies or the student agents (only Hybrid's state machine has dedicated tests — Socratic
and Direct are single-call wrappers with less branching logic to cover, but still untested today), or anything in
`src/server/services/judge/evaluate.ts` / `assessment/score.ts` beyond their Zod schemas. There is also no CI
workflow file wiring these commands into GitHub Actions or similar yet. Teacher-validation and report-generation
modules have no tests because those modules don't exist yet (see EXPERIMENT_METHODOLOGY.md).

## Real-provider integration

The spec calls for separately verifying real provider integrations when credentials are configured, distinct from
the deterministic mocked-response tests above. No such gated integration tests exist yet (e.g. a test that only
runs when `OPENAI_API_KEY` is present and makes one real, cheap call to confirm `OpenAIProvider`/`GeminiProvider`/
`GroqProvider` actually parse a real response correctly). Until that exists, provider-SDK integration is only
verified manually.
