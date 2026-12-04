"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const LENGTHS = [
  { count: 5, label: "Quick", hint: "5 questions · ~3 min" },
  { count: 10, label: "Standard", hint: "10 questions · ~6 min" },
  { count: 20, label: "Full concept test", hint: "All 20 questions" },
];

export function StartQuizForm({ categories, initialCategory }: { categories: { value: string; label: string }[]; initialCategory?: string }) {
  const router = useRouter();
  const [count, setCount] = useState(5);
  const [category, setCategory] = useState(initialCategory ?? "");
  const [starting, setStarting] = useState(false);

  async function start() {
    setStarting(true);
    try {
      const res = await fetch("/api/student/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionCount: count, category: category || undefined }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Couldn't start the quiz");
      router.push(`/learn/quiz/${body.attemptId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't start the quiz");
      setStarting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="radiogroup" aria-label="Quiz length" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {LENGTHS.map((l) => (
          <button
            key={l.count}
            type="button"
            role="radio"
            aria-checked={count === l.count}
            onClick={() => setCount(l.count)}
            className={cn("rounded-lg border p-3 text-left", count === l.count ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent")}
          >
            <span className="block text-sm font-semibold">{l.label}</span>
            <span className="text-xs text-muted-foreground">{l.hint}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="quiz-topic">Topic</Label>
        <select
          id="quiz-topic"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm sm:max-w-xs"
        >
          <option value="">All topics (mixed)</option>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        {category && <p className="text-xs text-muted-foreground">A single topic has fewer questions, so the quiz may be shorter than you picked.</p>}
      </div>

      <Button size="lg" className="self-start" onClick={start} disabled={starting}>
        {starting ? "Starting…" : "Start quiz"}
      </Button>
    </div>
  );
}
