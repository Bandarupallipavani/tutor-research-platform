"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface RunRow {
  id: string;
  status: string;
  errorMessage: string | null;
  costUsd: number;
  totalTokensUsed: number;
  tutorAgent: { name: string };
  studentProfile: { studentAgent: { name: string } };
  modelConfig: { displayName: string };
  metrics: { preTestScore: number; postTestScore: number; teachingQualityScore: number } | null;
  logs: { level: string; message: string }[];
}

interface ExperimentDetail {
  id: string;
  name: string;
  description: string | null;
  status: string;
  project: { name: string };
  runs: RunRow[];
}

const RUN_STATUS_VARIANT: Record<string, "default" | "secondary" | "success" | "destructive" | "outline"> = {
  PENDING: "outline",
  RUNNING_PRETEST: "secondary",
  RUNNING_CONVERSATION: "secondary",
  RUNNING_POSTTEST: "secondary",
  RUNNING_JUDGE: "secondary",
  COMPLETED: "success",
  FAILED: "destructive",
  RETRYING: "secondary",
};

const ACTIVE_STATUSES = new Set(["RUNNING_PRETEST", "RUNNING_CONVERSATION", "RUNNING_POSTTEST", "RUNNING_JUDGE", "RETRYING"]);

export default function ExperimentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [experiment, setExperiment] = useState<ExperimentDetail | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/experiments/${id}`);
    if (res.ok) setExperiment((await res.json()).experiment);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const anyActive = experiment?.runs.some((r) => ACTIVE_STATUSES.has(r.status) || r.status === "PENDING");
    if (!anyActive) return;
    const interval = setInterval(load, 4000);
    return () => clearInterval(interval);
  }, [experiment, load]);

  async function handleExpand() {
    setBusy(true);
    try {
      const res = await fetch(`/api/experiments/${id}/expand`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to expand experiment");
      toast.success("Runs created");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function handleRun() {
    setBusy(true);
    try {
      const res = await fetch(`/api/experiments/${id}/run`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to start run");
      toast.success("Batch execution started");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function handleRetry(runId: string) {
    const res = await fetch(`/api/experiments/${id}/runs/${runId}/retry`, { method: "POST" });
    if (res.ok) {
      toast.success("Retrying run");
      await load();
    } else {
      toast.error((await res.json()).error ?? "Retry failed");
    }
  }

  if (!experiment) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">{experiment.name}</h1>
          <p className="text-sm text-muted-foreground">{experiment.project.name}</p>
          {experiment.description && <p className="mt-1 max-w-xl text-sm">{experiment.description}</p>}
        </div>
        <Badge variant={RUN_STATUS_VARIANT[experiment.status] ?? "outline"}>{experiment.status}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Execution</CardTitle>
          <CardDescription>
            Expand creates one run per (tutor × student profile × model) combination; Run executes every pending run with
            the configured concurrency limit.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Button onClick={handleExpand} disabled={busy} variant="outline">
            Expand into runs
          </Button>
          <Button onClick={handleRun} disabled={busy || experiment.runs.length === 0}>
            Run experiment
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Runs ({experiment.runs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {experiment.runs.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No runs yet — click &ldquo;Expand into runs&rdquo; to generate them.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tutor</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pre → Post</TableHead>
                  <TableHead>Quality</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {experiment.runs.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.tutorAgent.name}</TableCell>
                    <TableCell>{r.studentProfile.studentAgent.name}</TableCell>
                    <TableCell>
                      {r.modelConfig.displayName}
                      {r.logs.some((l) => l.level === "warn") && (
                        <span
                          className="ml-1 cursor-help text-xs text-amber-600"
                          title={r.logs.filter((l) => l.level === "warn").map((l) => l.message).join("\n")}
                        >
                          ⚠ mock fallback
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={RUN_STATUS_VARIANT[r.status] ?? "outline"}>{r.status}</Badge>
                      {r.errorMessage && <p className="mt-1 max-w-xs truncate text-xs text-destructive">{r.errorMessage}</p>}
                    </TableCell>
                    <TableCell>{r.metrics ? `${r.metrics.preTestScore}% → ${r.metrics.postTestScore}%` : "—"}</TableCell>
                    <TableCell>{r.metrics ? `${r.metrics.teachingQualityScore} / 5` : "—"}</TableCell>
                    <TableCell className="tabular-nums">${r.costUsd.toFixed(4)}</TableCell>
                    <TableCell>
                      {r.status === "FAILED" && (
                        <Button size="sm" variant="ghost" onClick={() => handleRetry(r.id)}>
                          Retry
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
