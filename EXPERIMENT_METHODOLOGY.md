# Experiment Methodology

## What's controlled vs. what varies

Within one `Experiment`, every selected (tutor × student profile × model) combination shares:
- the same recursion subject matter (the shared base prompt, `SHARED_BASE_PROMPT`)
- the same assessment question bank (pinned by `questionBankVersion` on each `ExperimentRun`, so a mid-study bank
  edit never silently changes what an already-run comparison used)
- the same `maxTurnPairs`, `temperature`, and (if set) a derived `seed`

The only things that differ between runs are the independent variables being compared: **teaching policy**
(Socratic/Direct/Hybrid), **student profile** (Beginner/Intermediate/Misconception-holder), and **model/provider**.
This is what makes a tutor-vs-tutor or model-vs-model comparison within one experiment a controlled comparison in
the sense the original spec asks for ("controlled comparisons use identical configurations except for teaching
policy").

## Pre-test → conversation → post-test, and why it isn't a static RNG

`runAssessment()` (`src/server/services/assessment/score.ts`) does **not** sample answers from a fixed
per-category probability table. Instead, the simulated student agent — the same LLM, with the same profile system
prompt used throughout the conversation — is asked to actually take the 20-question quiz **in character**, once
before tutoring (`phase: PRE`) and once after (`phase: POST`).

The pre-test prompt tells the student agent explicitly not to assume any tutoring has happened. The post-test
prompt is the same profile system prompt plus the **full transcript of the tutoring conversation that just
happened**, with an explicit instruction not to assume understanding of anything the conversation didn't actually
clarify. This is the load-bearing design choice: it's what gives the pre-test → post-test delta real signal tied to
what actually happened in that specific conversation, rather than two independent random draws from a static
distribution that would show no systematic difference between tutoring strategies on average. A more effective
tutoring conversation can plausibly shift the simulated student's answers; a confusing or incorrect one may not
(or could even make things worse) — the same way it would for a real learner, just automated.

Each phase is one LLM call (all 20 questions batched into one prompt, not 20 separate calls) with `jsonMode: true`,
answered as `{"answers": [{"questionId", "selected": "A"|"B"|"C"|"D"}, ...]}`. If the response doesn't parse against
`assessmentAnswerSchema`, questions are left **unanswered** (scored incorrect) rather than guessed — an assessment
run is never silently padded with fabricated correct/incorrect answers.

`timeSpentSec` on each `AssessmentResponse` is a fixed placeholder (20s), explicitly commented as such in
`score.ts` — simulated agents have no real per-question timing, and this is never presented as measured data.

## Normalized learning gain

`computeMetrics()` (`src/server/services/experiments/metrics.ts`) computes, per run:

- `absoluteImprovement` = post correct-count − pre correct-count (raw questions)
- `percentPointImprovement` = post% − pre% (percentage points)
- `normalizedGain` — **Hake's g**: `(post − pre) / (max − pre)`, the standard physics-education-research normalized
  gain, measuring improvement as a fraction of the room available to improve. Returned as `null` (not 0 or a
  divide-by-zero artifact) when the pre-test already scored the maximum — there's no gain to normalize.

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
