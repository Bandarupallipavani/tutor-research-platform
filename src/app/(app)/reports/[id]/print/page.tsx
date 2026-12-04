import { requireResearchAccess } from "@/lib/auth/guard";
import { getExperimentReport } from "@/server/services/experiments/report";

export default async function ExperimentPrintReportPage({ params }: { params: Promise<{ id: string }> }) {
  await requireResearchAccess();
  const { id } = await params;
  const report = await getExperimentReport(id);
  const { experiment } = report;

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 text-sm text-foreground print:px-0 print:py-0">
      <p className="mb-4 rounded-md border border-dashed p-3 text-xs text-muted-foreground print:hidden">
        This is a print-friendly report. Use your browser&apos;s Print dialog (Ctrl/Cmd+P) and choose &ldquo;Save as
        PDF&rdquo; to export it — there is no separate one-click PDF generator.
      </p>

      <h1 className="text-2xl font-semibold">{experiment.name}</h1>
      <p className="text-muted-foreground">Research project: {experiment.project.name}</p>
      <p className="text-muted-foreground">Prepared by: {experiment.createdBy.name}</p>
      <p className="text-muted-foreground">Generated: {new Date().toLocaleString()}</p>

      <Section title="Abstract">
        <p>
          This report presents results from a controlled comparison of AI tutoring strategies (Socratic, Direct-Answer,
          Hybrid Adaptive) on simulated learners studying recursion, as part of the research project &ldquo;Socratic vs.
          Direct-Answer LLM Tutor Agents: A Simulated-Learner and Expert Evaluation of Teaching Behaviour.&rdquo;
        </p>
      </Section>

      <Section title="Methodology">
        <p>
          Each tutor strategy shares the same base system prompt, recursion knowledge base, and (within a run) the same
          underlying model and temperature — only the teaching policy differs. Simulated student agents answer a
          20-question recursion assessment before tutoring (pre-test) and again after (post-test, with the full
          tutoring transcript in context), then interact with the assigned tutor for a configured number of turns. An
          LLM judge scores each conversation on five criteria (correctness, clarity, hint quality, promotion of
          student thinking, answer leakage); independent teacher validation is a separate, manually-run process not
          captured in this automated export.
        </p>
      </Section>

      <Section title="Experiment configuration">
        {report.config ? (
          <ul className="list-disc space-y-1 pl-5">
            <li>Tutor strategies: {report.config.tutorAgentKeys.join(", ")}</li>
            <li>Max conversation turn-pairs: {report.config.maxTurnPairs}</li>
            <li>Temperature: {report.config.temperature}</li>
            <li>Concurrency limit: {report.config.concurrencyLimit}</li>
          </ul>
        ) : (
          <p className="text-muted-foreground">Configuration could not be parsed.</p>
        )}
      </Section>

      <Section title="Run summary">
        <p>
          {report.totalRuns} total run{report.totalRuns === 1 ? "" : "s"}, {report.completedRunCount} completed with
          metrics, {report.failedRunCount} failed.
        </p>
      </Section>

      <Section title="Tutor comparison">
        {report.tutorComparison.length === 0 ? (
          <p className="text-muted-foreground">No completed runs with metrics yet — nothing to compare.</p>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b">
                <th className="py-1 pr-4">Tutor</th>
                <th className="py-1 pr-4">N</th>
                <th className="py-1 pr-4">Avg. pre-test</th>
                <th className="py-1 pr-4">Avg. post-test</th>
                <th className="py-1 pr-4">Avg. teaching quality</th>
              </tr>
            </thead>
            <tbody>
              {report.tutorComparison.map((row) => (
                <tr key={row.key} className="border-b">
                  <td className="py-1 pr-4">{row.label}</td>
                  <td className="py-1 pr-4">{row.n}</td>
                  <td className="py-1 pr-4">{row.avgPreTestScore ?? "—"}%</td>
                  <td className="py-1 pr-4">{row.avgPostTestScore ?? "—"}%</td>
                  <td className="py-1 pr-4">{row.avgTeachingQualityScore ?? "—"} / 5</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Per-run results">
        {experiment.runs.length === 0 ? (
          <p className="text-muted-foreground">No runs have been generated for this experiment yet.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b">
                <th className="py-1 pr-3">Tutor</th>
                <th className="py-1 pr-3">Student</th>
                <th className="py-1 pr-3">Model</th>
                <th className="py-1 pr-3">Status</th>
                <th className="py-1 pr-3">Pre → Post</th>
                <th className="py-1 pr-3">Quality</th>
              </tr>
            </thead>
            <tbody>
              {experiment.runs.map((r) => (
                <tr key={r.id} className="border-b">
                  <td className="py-1 pr-3">{r.tutorAgent.name}</td>
                  <td className="py-1 pr-3">{r.studentProfile.studentAgent.name}</td>
                  <td className="py-1 pr-3">{r.modelConfig.displayName}</td>
                  <td className="py-1 pr-3">{r.status}</td>
                  <td className="py-1 pr-3">{r.metrics ? `${r.metrics.preTestScore}% → ${r.metrics.postTestScore}%` : "—"}</td>
                  <td className="py-1 pr-3">{r.metrics ? `${r.metrics.teachingQualityScore} / 5` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Limitations">
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Results reflect simulated-learner behaviour, not human learners, and should be read as exploratory.</li>
          <li>
            Any run using the MOCK provider (no API key configured) produces deterministic placeholder text, not real
            model output, and must not be treated as research data.
          </li>
          <li>Statistical significance testing and independent teacher-validation agreement are reported separately.</li>
        </ul>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 break-inside-avoid">
      <h2 className="mb-2 border-b pb-1 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}
