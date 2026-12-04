# Testing

## Current state

Verified on 2026-11-20/21: **11 Vitest files, 93 tests, all passing** (`npx vitest run`), **one Playwright
"student journey" test passing**, and `npm run build` compiling all **47 routes**. Re-run the commands below rather
than trusting these numbers if the suite has grown since.

```bash
npm run test         # vitest run — unit + integration tests under src/**/*.test.ts
npm run test:watch    # vitest, watch mode
npm run test:e2e      # playwright test — tests/e2e/**/*.spec.ts (needs the dev server + seeded DB)
npm run build         # production build; a quick end-to-end typecheck of every route
```

## Unit tests (Vitest, `vitest.config.ts`, jsdom environment)

| File | Covers |
|---|---|
| `src/lib/validation/__tests__/auth.test.ts` | `registerSchema`/`loginSchema` accept/reject cases (password length, email format, name length). |
| `src/lib/validation/__tests__/experiment.test.ts` | `experimentConfigSchema`/`createExperimentSchema` — required fields, range limits (`maxTurnPairs` 1-20, `temperature` 0-2), rejection of empty arrays/unknown tutor keys. |
| `src/lib/validation/__tests__/run-matrix.test.ts` | `planRunMatrix` — the proposal's design gives exactly **1,620** runs (3 tutors × 3 students × 3 LLMs × 20 items × 3 repetitions); per-question is the default (540 runs at 1 repetition); whole-test gives one run per combination; `questionLimit` takes the first N items in bank order; every run gets a distinct seed when a base seed is set. |
| `src/lib/assessment/__tests__/balance.test.ts` | `balancedOptionOrder` — question *i*'s correct answer lands at position *i* mod 4 with distractors in order; a 20-question bank gets exactly 5 correct answers at each of A–D. |
| `src/lib/speech/__tests__/text.test.ts` | Voice-out text: code blocks become one spoken note, markdown/links/inline code are stripped, `snake_case` reads as words; the extractive summary keeps the first sentences, respects its character budget, and **keeps a sentence ending in a closing quote** (regression test for a bug where such sentences were dropped); speech chunks stay under the length limit without losing words. |
| `src/lib/student/__tests__/motivation.test.ts` | Streaks (consecutive days, yesterday still counts, month boundaries), calendar days in the student's time zone (an evening in UTC is already tomorrow in India), invalid time zones fall back to UTC, encouragement messages, daily-goal messages, longest correct run, and the 10 achievements' thresholds (including "topic master" needing at least 5 answers). |
| `src/lib/ai/__tests__/retry.test.ts` | `withRetry` — succeeds first try, retries then succeeds, exhausts attempts and throws `LLMProviderError`, treats a timeout as a retryable failure. |
| `src/server/services/judge/__tests__/schema.test.ts` | `judgeOutputSchema`/`judgeCriterionResultSchema` — requires all 5 distinct criteria, rejects out-of-range/non-integer scores, rejects malformed shapes, defaults optional arrays. |
| `src/server/services/experiments/__tests__/metrics.test.ts` | `computeMetrics` — pre/post percentage math, Hake's normalized gain (including `null` when already maxed and no divide-by-zero), hint/direct-answer counting per policy (including Hybrid's `lastAction` split), `answerLeakageRate`, `engagementScore`, `conversationLength`. |
| `src/server/services/tutors/__tests__/hybrid.test.ts` | The Hybrid state machine with `callLLM` mocked via `vi.mock`: opening turn skips classification; **a student's opening question is not graded as a failed attempt**; one failure stays Socratic; a second failure switches to `direct_explanation`; a confirmed understanding check advances; the safety valve advances when it isn't confirmed; first-attempt resolution; usage/cost of both calls summed; malformed classifier output fails safe to "not resolved". |
| `src/server/services/__tests__/seed-data.integration.test.ts` | **Integration — needs a running, seeded database.** Seed invariants: 3 tutor agents each with exactly one active prompt version, 3 student agents with profiles, a `MOCK` model configuration, 20 active questions each with 4 options and exactly 1 correct, 20 learning modules ordered 1-20. Run `docker compose up -d db && npm run db:migrate && npm run db:seed` first. |

Two mocking strategies are used deliberately: `hybrid.test.ts` mocks `callLLM` itself (fully isolates the state
machine from any provider), while anything exercising the whole pipeline should set `LLM_FORCE_MOCK=true` and let
calls flow through the real `MockProvider` (`src/lib/ai/providers/mock.ts`), which returns caller-appropriate output
for each structured call (assessment answers, Hybrid classification, judge JSON, spoken summaries).

## End-to-end (Playwright, `playwright.config.ts`)

Single worker, `testDir: "./tests/e2e"`. `webServer` runs `npm run dev` and reuses a server already up at
`PLAYWRIGHT_BASE_URL` (default `http://localhost:3001`, since 3000 is often taken on a shared host). Needs the seeded,
running database.

`tests/e2e/student-journey.spec.ts` — one test, five steps, in a real headless Chromium:
1. register a new account and land on the student home (`/learn`) with the greeting;
2. visit `/dashboard` and get redirected back to `/learn` (students can't open the research workspace);
3. send a chat message, land on the saved chat's URL, see a **Listen** button, reload and still see the message;
4. start a practice quiz, pick an answer, submit, and see "Correct!" or "Not quite";
5. open `/learn/progress` and see the answer counted ("out of 1 answered").

It registers **once** on purpose: sign-ups are rate-limited to 5 per minute per IP, so a test-per-account suite fails
when re-run back to back (it did, which is why it was restructured).

### Checks done by hand this session (not automated)

- Every page was screenshotted in headless Chromium (desktop and a 390 px phone width) and inspected.
- Voice-out: with the browser speech engine stubbed to record its input, **Listen** spoke the cached summary at the
  student's saved speed, **Read it all** spoke the full reply, and **Read question aloud** spoke the question and all
  four options in two chunks. Actual audio can't be heard in a headless browser.
- API smoke tests with curl: roles and redirects, 403s for students on research routes, quiz answers never exposing
  `isCorrect` before answering, `409` on answering twice or expanding twice, a 12-run per-question experiment, and an
  admin promotion/demotion taking effect without re-login.

## What's not covered yet

No tests exercise the API routes at the HTTP level, the full `executeExperimentRun`/`runExperimentBatch` pipeline,
the student services' database code (`student/chat.ts`, `quiz.ts`, `progress.ts` — their pure logic is tested via
`motivation.ts`), `judge/evaluate.ts` or `assessment/score.ts` beyond their schemas, the Socratic/Direct wrappers, or
the voice hooks in a real browser with audio. There is no CI workflow wiring these commands into GitHub Actions yet.

## Real-provider integration

No gated tests make a real call to OpenAI/Gemini/Groq or OpenAI TTS when keys are present; real-provider behavior is
verified manually. Without keys, every model call — including spoken summaries — runs on the deterministic MOCK
provider or the extractive fallback, which is **not** research data.
