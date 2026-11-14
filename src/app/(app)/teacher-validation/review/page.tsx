"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { JUDGE_CRITERIA_LIST } from "@/lib/criteria-list";

interface PendingItem {
  id: string;
  blindCode: string;
}
interface TranscriptMessage {
  role: "TUTOR" | "STUDENT";
  content: string;
  turnIndex: number;
}

export default function TeacherReviewPage() {
  const [pending, setPending] = useState<PendingItem[] | null>(null);
  const [current, setCurrent] = useState<{ id: string; blindCode: string; transcript: TranscriptMessage[] } | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comments, setComments] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadQueue() {
    const res = await fetch("/api/teacher-validation/queue");
    if (res.status === 404) {
      setError("No teacher profile is linked to your account. Ask an admin to link one on the Teacher Validation page.");
      return;
    }
    if (!res.ok) {
      setError("Failed to load your review queue.");
      return;
    }
    const body = await res.json();
    setPending(body.pending);
    if (body.pending[0]) loadItem(body.pending[0].id);
  }

  async function loadItem(id: string) {
    const res = await fetch(`/api/teacher-validation/queue/${id}`);
    if (res.ok) {
      setCurrent(await res.json());
      setScores({});
      setComments("");
    }
  }

  useEffect(() => {
    loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit() {
    if (!current) return;
    if (Object.keys(scores).length !== JUDGE_CRITERIA_LIST.length) {
      toast.error("Score every criterion before submitting");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/teacher-validation/queue/${current.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ criterionScores: scores, comments: comments || undefined }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Submission failed");
      toast.success("Evaluation submitted");
      await loadQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  if (error) return <p className="text-sm text-muted-foreground">{error}</p>;
  if (!pending) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (pending.length === 0) return <p className="text-sm text-muted-foreground">No conversations assigned to you right now.</p>;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Blind review</h1>
          <p className="text-sm text-muted-foreground">
            {pending.length} assignment{pending.length === 1 ? "" : "s"} remaining. You are not shown which tutor strategy, model, or student profile
            produced this conversation.
          </p>
        </div>
        {current && <Badge variant="outline">{current.blindCode}</Badge>}
      </div>

      {current && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Transcript</CardTitle>
            </CardHeader>
            <CardContent className="flex max-h-[420px] flex-col gap-3 overflow-y-auto">
              {current.transcript.map((m) => (
                <div key={m.turnIndex} className={m.role === "TUTOR" ? "rounded-md bg-muted p-3" : "rounded-md border p-3"}>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">{m.role === "TUTOR" ? "Tutor" : "Student"}</p>
                  <p className="whitespace-pre-wrap text-sm">{m.content}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Score this conversation</CardTitle>
              <CardDescription>1 (poor) – 5 (excellent) on each criterion.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {JUDGE_CRITERIA_LIST.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{c.title}</p>
                  </div>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        type="button"
                        key={n}
                        onClick={() => setScores((s) => ({ ...s, [c.key]: n }))}
                        className={`size-8 rounded-md border text-sm font-medium ${
                          scores[c.key] === n ? "bg-primary text-primary-foreground" : "hover:bg-accent"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="comments">Comments (optional)</Label>
                <Textarea id="comments" value={comments} onChange={(e) => setComments(e.target.value)} />
              </div>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Submitting…" : "Submit evaluation"}
              </Button>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
