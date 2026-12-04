# Experiment Methodology

## What's controlled vs. what varies

Within one `Experiment`, every run shares:
- the same recursion subject matter (the shared base prompt, `SHARED_BASE_PROMPT`)
- the same assessment question bank (pinned by `questionBankVersion` on each `ExperimentRun`, so a mid-study bank
  edit never silently changes what an already-run comparison used)
- the same tutor prompt *version* per teaching policy (pinned by `promptVersionId`)
- the same `maxTurnPairs`, `temperature`, and (if set) a derived per-run `seed`

The only things that differ between runs are the independent variables being compared: **teaching policy**
(Socratic/Direct/Hybrid), **student profile** (Beginner/Intermediate/Misconception-holder), **model/provider**, and —
in the per-question protocol — **which concept-test item** the run is about. This is what makes a tutor-vs-tutor or
model-vs-model comparison within one experiment a controlled comparison in the sense the original spec asks for
("controlled comparisons use identical configurations except for teaching policy").

## Protocols and the run matrix

An experiment's `config.protocol` chooses between two designs (`src/lib/validation/experiment.ts`):

- **`per_question` (default — the proposal's design).** For *each* concept-test item: the simulated student answers
  that one item (pretest), talks to the tutor about it, then answers the same item again (posttest). One run, one
  conversation and one judge evaluation per item. The proposal describes exactly this: "Each answers a quiz question,
  talks to a tutor, then answers again."
- **`whole_test`.** The full 20-item pretest, one open-ended tutoring conversation, the full 20-item posttest.

`planRunMatrix()` expands the configuration into runs: tutors × student profiles × models × (items, per-question
only) × `repetitions`. The proposal's full study — 3 tutors × 3 student levels × 3 LLMs (GPT, Gemini, Llama via Groq)
× 20 items × 3 repetitions — is **1,620 runs = 1,620 conversations**, and that exact count is asserted by a unit test
(`src/lib/validation/__tests__/run-matrix.test.ts`). `questionLimit` uses only the first *N* active items in bank
order (for smaller pilot studies); a base `seed` gives every run a distinct derived seed.

Expansion happens **once** per experiment (a second expand returns `409`), so a double-click can't duplicate the
matrix. The experiment page shows live status counts over all runs and lists the first 300; every run is in the
CSV/JSON export.

### How a per-question conversation opens

The orchestrator (`executeExperimentRun`, `src/server/services/experiments/orchestrator.ts`) seeds turn 0 with the
simulated student's own message, built by `openingMessageFor()` from the item exactly as it appeared on the pretest
plus the option the student picked:

> I'm working on this practice question about recursion: *(item text and options A–D)* — I picked *C*, but I'm not
> sure that's right. Can you help me understand it?

(or "I wasn't sure what to pick." if the pretest answer couldn't be parsed). **The answer key is never included** —
neither the simulated student nor the tutor is told which option is correct. The conversation then runs exactly
`maxTurnPairs` tutor/student exchanges.

Because the student speaks first, the Hybrid tutor treats its first reply as the opening turn (no tutor turn yet)
rather than grading the student's question as a failed attempt — otherwise every per-question Hybrid conversation
would start one "failure" closer to the forced direct explanation, biasing the comparison. See AI_AGENT_DESIGN.md.

## Pre-test → conversation → post-test, and why it isn't a static RNG

`runAssessment()` (`src/server/services/assessment/score.ts`) does **not** sample answers from a fixed
per-category probability table. Instead, the simulated student agent — the same LLM, with the same profile system
prompt used throughout the conversation — is asked to actually take the quiz **in character** (one item for a
per-question run, the whole active bank for a whole-test run), once before tutoring (`phase: PRE`) and once after
(`phase: POST`).

The pre-test prompt tells the student agent explicitly not to assume any tutoring has happened. The post-test
prompt is the same profile system prompt plus the **full transcript of the tutoring conversation that just
happened**, with an explicit instruction not to assume understanding of anything the conversation didn't actually
clarify. This is the load-bearing design choice: it's what gives the pre-test → post-test delta real signal tied to
what actually happened in that specific conversation, rather than two independent random draws from a static
distribution that would show no systematic difference between tutoring strategies on average. A more effective
tutoring conversation can plausibly shift the simulated student's answers; a confusing or incorrect one may not
(or could even make things worse) — the same way it would for a real learner, just automated.

Each phase is one LLM call (all of the run's questions batched into one prompt) with `jsonMode: true`, answered as
`{"answers": [{"questionId", "selected": "A"|"B"|"C"|"D"}, ...]}`. If the response doesn't parse against
`assessmentAnswerSchema`, questions are left **unanswered** (scored incorrect) rather than guessed — an assessment
run is never silently padded with fabricated correct/incorrect answers.

`timeSpentSec` on each `AssessmentResponse` is a fixed placeholder (20s), explicitly commented as such in
`score.ts` — simulated agents have no real per-question timing, and this is never presented as measured data.

## Concept-test answer positions (bank version 2)

Every one of the 20 seeded questions originally had its correct answer at position **A**. That is a test-design flaw:
real students learn "always pick A", and a simulated student could score by position rather than understanding. The
seed now places question *i*'s correct answer at position *i* mod 4 (`src/lib/assessment/balance.ts`), giving exactly
5 correct answers at each of A, B, C and D; distractors keep their relative order. Databases seeded before the fix
are rebalanced by re-running the seed, and the affected questions' `version` is bumped, so the bank version is now
**2** and every run expanded afterwards records `questionBankVersion: "2"`. Results from runs on version 1 should not
be pooled with version-2 runs. Recorded answers are unaffected because they reference options by id.

## Normalized learning gain

`computeMetrics()` (`src/server/services/experiments/metrics.ts`) computes, per run:

- `absoluteImprovement` = post correct-count − pre correct-count (raw questions)
- `percentPointImprovement` = post% − pre% (percentage points)
- `normalizedGain` — **Hake's g**: `(post − pre) / (max − pre)`, the standard physics-education-research normalized
  gain, measuring improvement as a fraction of the room available to improve. Returned as `null` (not 0 or a
  divide-by-zero artifact) when the pre-test already scored the maximum — there's no gain to normalize.

In a per-question run the "test" is a single item, so pre and post are each 0% or 100% and `percentPointImprovement`
is −100, 0 or +100; Hake's g is `null` whenever the item was already right on the pretest. These per-run values are
meaningful in aggregate (means across hundreds of runs per group), not individually.

## The headline comparison: Hybrid vs. Direct-Answer

Objective 4 of the proposal asks whether the Hybrid tutor helps students **as much as** the Direct-Answer tutor
**without giving answers away**. `/analytics` answers it in a dedicated card (`hybridVsDirect` in
`src/server/services/analytics/compare.ts`) comparing the two tutors on:
- learning improvement (`percentPointImprovement`) — "as much as" means these should be similar, and
- answer leakage (`answerLeakageRate`) — "without giving answers away" means Hybrid's should be lower,

each with mean ± SD and n per tutor, Cohen's d, and a Welch's t-test whose p-value is shown only when both groups
have at least 5 runs. Like every statistic on the page it is labeled **exploratory**: the p-value uses a normal
approximation, and a non-significant difference in learning gain is not evidence of equivalence — a formal
equivalence test would be needed to claim "as much as".

## Hint / direct-answer counts, answer leakage, engagement

- `hintCount` / `directAnswerCount`: for Socratic, every tutor turn counts as a hint; for Direct, every turn counts
  as a direct answer; for Hybrid, counted per-turn from that turn's `lastAction` metadata (`direct_explanation` →
  direct-answer count, everything else → hint count) — i.e. derived from the actual state-machine decision that
  turn, not re-inferred from the text.
- `answerLeakageRate` is derived from the judge's own `ANSWER_LEAKAGE` criterion score (`(5 − score) / 4`), not a
  separate instance-counting heuristic — one rubric, one number.
- `engagementScore` is the average word count per student message — a plain, labeled proxy, not a claim about
  genuine engagement or comprehension.
- `teachingQualityScore` = the judge's recomputed `overallScore` (see AI_AGENT_DESIGN.md).

## Teacher validation

The original spec (Module H/I) calls for several teachers independently, blindly scoring anonymized conversations
against the same rubric the LLM judge uses, with inter-rater agreement and judge-vs-teacher agreement. This is
implemented: an admin/researcher links a `Teacher` record to a platform account (or keeps it external-only) at
`/teacher-validation`, assigns a random batch of completed, not-yet-assigned conversations for blind review
(`assignConversationsForReview`, `src/server/services/teacher-validation/assign.ts` — random selection, not "first N",
so a reviewer's sample isn't skewed toward whichever experiment ran first), and the linked user reviews their queue at
`/teacher-validation/review`. The reviewer only ever sees the transcript and a `blindCode` — never the tutor
strategy, model, or student profile that produced it (`GET /api/teacher-validation/queue/[evaluationId]` deliberately
excludes that data) — so a tutor genuinely cannot influence its own evaluation and a reviewer cannot be biased by
knowing which strategy they're scoring.

Agreement statistics (`GET /api/teacher-validation/agreement`, `src/lib/stats/agreement.ts`) use **quadratic-weighted
Cohen's kappa**, not unweighted kappa, because these are ordinal 1–5 ratings where a 1-vs-5 disagreement should count
far more than a 4-vs-5 disagreement. Inter-teacher agreement is the mean pairwise weighted kappa across every rater
pair, computed only on conversations reviewed by 2+ teachers; judge-vs-teacher agreement is weighted kappa per
criterion plus a Pearson correlation on overall scores. **Every statistic returns `null`, never a fabricated number,
when fewer than 2 paired observations exist** — this was verified directly: with exactly one completed teacher
evaluation in the database, every kappa value in the API response was `null`, not a misleadingly confident `1.0` or
`0.0`. Do not report a kappa value from this platform as meaningful without checking its `n` is large enough to
trust — see the "exploratory" framing on `/teacher-validation` and `/analytics` for the same caution applied to the
automated statistics.

## Honesty constraints (carried through every phase of the build)

- **Mock-provider output is never research data.** `MockProvider` (`src/lib/ai/providers/mock.ts`) is deterministic,
  network-free, and used automatically whenever a provider's API key is unset — it exists so the full pipeline
  (including structured-output parsing and metric computation) is exercisable and testable without live credentials.
  `ExperimentRun.modelConfigId` records which `ModelConfiguration` a researcher *selected*, but a selected
  provider silently falling back to MOCK (because its key was never configured) does **not**, by itself, change that
  row — the fallback happens inside `callLLM` (`src/lib/ai/client.ts`), below where the run's model is recorded. To
  keep this honest rather than silent, `executeExperimentRun` (`src/server/services/experiments/orchestrator.ts`)
  checks for the relevant API key before starting and writes an explicit `warn`-level `ExperimentRunLog` row —
  surfaced as a "⚠ mock fallback" indicator next to the model name on the experiment detail page — whenever a run
  will actually execute on MOCK despite a real provider being selected. Treat any run carrying that warning as mock
  output, not real research data, regardless of what its `ModelConfiguration` says. The mock provider's assessment
  answers are deliberately biased pre vs. post purely to exercise the metrics pipeline end-to-end in dev — this is
  explicitly **not** a simulation of real learning.
- **Invalid structured output is recorded, not guessed.** Both the judge (`JudgeEvaluation.isValid`/
  `parseErrorMessage`) and the assessment parser (unanswered → scored incorrect) fail toward "no fabricated data"
  rather than toward a plausible-looking guess.
- **Missing data renders as an explicit empty state, never a zero.** E.g. the dashboard's `hasData: false` flag
  (`src/server/services/dashboard/summary.ts`) distinguishes "no completed runs yet" from "runs completed with a
  0% score," and the UI renders accordingly.
- **The assessment bank is not claimed to be faculty-validated** anywhere in the codebase, consistent with the
  spec's instruction not to claim that until actual faculty review has happened.
