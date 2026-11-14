"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface Option {
  id: string;
  text: string;
  isCorrect: boolean;
  order: number;
}
interface Question {
  id: string;
  text: string;
  category: string;
  difficulty: string;
  learningOutcome: string;
  explanation: string;
  options: Option[];
}

const DIFFICULTY_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  easy: "secondary",
  medium: "default",
  hard: "outline",
};

export function AssessmentTable({ questions, canEdit }: { questions: Question[]; canEdit: boolean }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8" />
          <TableHead>Question</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Difficulty</TableHead>
          <TableHead>Learning outcome</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {questions.map((q) => (
          <QuestionRow key={q.id} question={q} expanded={expanded.has(q.id)} onToggle={() => toggle(q.id)} canEdit={canEdit} />
        ))}
      </TableBody>
    </Table>
  );
}

function QuestionRow({ question, expanded, onToggle, canEdit }: { question: Question; expanded: boolean; onToggle: () => void; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [explanation, setExplanation] = useState(question.explanation);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/assessment-questions/${question.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ explanation }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to save");
      toast.success("Explanation updated");
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <TableRow className="cursor-pointer" onClick={onToggle}>
        <TableCell>{expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}</TableCell>
        <TableCell className="max-w-md truncate font-medium">{question.text}</TableCell>
        <TableCell className="text-muted-foreground">{question.category}</TableCell>
        <TableCell>
          <Badge variant={DIFFICULTY_VARIANT[question.difficulty] ?? "outline"}>{question.difficulty}</Badge>
        </TableCell>
        <TableCell className="text-muted-foreground">{question.learningOutcome}</TableCell>
      </TableRow>
      {expanded && (
        <TableRow>
          <TableCell />
          <TableCell colSpan={4}>
            <div className="flex flex-col gap-3 py-2">
              <p className="text-sm">{question.text}</p>
              <ul className="flex flex-col gap-1">
                {question.options
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((o) => (
                    <li
                      key={o.id}
                      className={cn(
                        "flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm",
                        o.isCorrect && "border-success bg-success/10"
                      )}
                    >
                      {o.isCorrect && <Check className="size-4 text-success" />}
                      {o.text}
                    </li>
                  ))}
              </ul>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Explanation</span>
                  {canEdit && !editing && (
                    <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setEditing(true)}>
                      Edit
                    </Button>
                  )}
                </div>
                {editing ? (
                  <div className="flex flex-col gap-2">
                    <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={3} />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={save} disabled={saving}>
                        {saving ? "Saving…" : "Save"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setExplanation(question.explanation);
                          setEditing(false);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{explanation}</p>
                )}
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
