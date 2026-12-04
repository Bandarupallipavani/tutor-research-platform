"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Flame, MessageCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { categoryLabel, quizEncouragement } from "@/lib/student/motivation";
import { TopicAccuracyChart } from "./charts/progress-charts";
import { ListenButton } from "./listen-button";
import { usePreferences } from "./preferences-provider";
import { useSpeech } from "./speech-provider";
import { createChatWithMessage } from "./chat-client";

interface QuizQuestion {
  id: string;
  text: string;
  category: string;
  difficulty: string;
  options: { id: string; text: string }[];
  result: { selectedOptionId: string; isCorrect: boolean; correctOptionId: string | null; explanation: string } | null;
}
interface Quiz {
  id: string;
  questionCount: number;
  score: number;
  completedAt: string | null;
  questions: QuizQuestion[];
}
interface Feedback {
  isCorrect: boolean;
  encouragement: string;
  correctStreak: number;
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function QuizRunner({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const { prefs } = usePreferences();
  const { speak } = useSpeech();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [summary, setSummary] = useState<{ headline: string; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [askingTutor, setAskingTutor] = useState(false);
  const shownAtRef = useRef(0); // set when each question is shown
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/student/quiz/${attemptId}`);
      if (!res.ok) {
        toast.error("That quiz couldn't be found.");
        router.replace("/learn/quiz");
        return;
      }
      const { quiz: loaded } = (await res.json()) as { quiz: Quiz };
      setQuiz(loaded);
      const firstUnanswered = loaded.questions.findIndex((q) => !q.result);
      setIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
      shownAtRef.current = Date.now();
    })();
  }, [attemptId, router]);

  const question = quiz?.questions[index];
  const answered = question?.result ?? null;
  const finished = !!quiz && quiz.questions.every((q) => q.result) && !feedback;

  const submit = useCallback(async () => {
    if (!quiz || !question || !selected || submitting || answered) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/student/quiz/${quiz.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, selectedOptionId: selected, timeSpentSec: (Date.now() - shownAtRef.current) / 1000 }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Couldn't submit your answer");

      setQuiz((q) =>
        q && {
          ...q,
          score: body.score,
          completedAt: body.completed ? new Date().toISOString() : q.completedAt,
          questions: q.questions.map((x) =>
            x.id === question.id
              ? { ...x, result: { selectedOptionId: selected, isCorrect: body.isCorrect, correctOptionId: body.correctOptionId, explanation: body.explanation } }
              : x
          ),
        }
      );
      setFeedback({ isCorrect: body.isCorrect, encouragement: body.encouragement, correctStreak: body.correctStreak });
      if (body.summary) setSummary({ headline: body.summary.headline, message: body.summary.message });
      requestAnimationFrame(() => feedbackRef.current?.focus());
      if (prefs.autoVoice) {
        speak(`${body.isCorrect ? "Correct." : "Not quite."} ${body.encouragement} ${body.explanation}`, `quiz-feedback-${question.id}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }, [quiz, question, selected, submitting, answered, prefs.autoVoice, speak]);

  const next = useCallback(() => {
    if (!quiz) return;
    setFeedback(null);
    setSelected(null);
    const nextUnanswered = quiz.questions.findIndex((q, i) => i > index && !q.result);
    if (nextUnanswered !== -1) setIndex(nextUnanswered);
    shownAtRef.current = Date.now();
  }, [quiz, index]);

  // Keyboard: 1–4 or A–D picks an option, Enter submits or moves on.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!question || finished || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      const key = e.key.toUpperCase();
      const byNumber = Number(key) - 1;
      const byLetter = LETTERS.indexOf(key);
      const optionIndex = byNumber >= 0 && byNumber < question.options.length ? byNumber : byLetter;
      if (!answered && optionIndex >= 0 && optionIndex < question.options.length) {
        setSelected(question.options[optionIndex].id);
      } else if (key === "ENTER" && !(e.target instanceof HTMLButtonElement)) {
        if (feedback) next();
        else submit();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, answered, feedback, finished, next, submit]);

  async function askTutorAboutMistakes() {
    if (!quiz) return;
    const missed = quiz.questions.filter((q) => q.result && !q.result.isCorrect).slice(0, 5);
    const list = missed.map((q) => `- ${q.text.length > 200 ? `${q.text.slice(0, 197)}…` : q.text}`).join("\n");
    setAskingTutor(true);
    try {
      const chat = await createChatWithMessage({
        tutorKey: prefs.preferredTutor,
        message: `I just took a practice quiz and got these questions wrong:\n${list}\n\nCan you help me understand where my thinking went wrong?`,
      });
      router.push(`/learn/chat/${chat.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't start the chat");
      setAskingTutor(false);
    }
  }

  if (!quiz || !question) return <p className="text-sm text-muted-foreground">Loading quiz…</p>;

  if (finished) {
    const scorePct = Math.round((quiz.score / quiz.questionCount) * 100);
    const result = summary ?? quizEncouragement(scorePct, null);
    const perTopic = new Map<string, { correct: number; answered: number }>();
    for (const q of quiz.questions) {
      const t = perTopic.get(q.category) ?? { correct: 0, answered: 0 };
      t.answered += 1;
      if (q.result?.isCorrect) t.correct += 1;
      perTopic.set(q.category, t);
    }
    const topicData = [...perTopic.entries()].map(([category, t]) => ({
      label: categoryLabel(category),
      accuracyPct: Math.round((t.correct / t.answered) * 100),
      ...t,
    }));
    const missedCount = quiz.questions.filter((q) => !q.result?.isCorrect).length;

    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <Card className="items-center text-center">
          <p className="text-sm text-muted-foreground">Your score</p>
          <p className="text-5xl font-semibold">
            {quiz.score}/{quiz.questionCount}
          </p>
          <h1 className="text-xl font-semibold">{result.headline}</h1>
          <p className="max-w-md text-sm text-muted-foreground">{result.message}</p>
          <ListenButton
            id={`quiz-result-${quiz.id}`}
            variant="outline"
            label="Listen to my result"
            getText={() => `You scored ${quiz.score} out of ${quiz.questionCount}. ${result.headline} ${result.message}`}
          />
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/learn/quiz">Try another quiz</Link>
            </Button>
            {missedCount > 0 && (
              <Button variant="outline" onClick={askTutorAboutMistakes} disabled={askingTutor}>
                <MessageCircle aria-hidden /> {askingTutor ? "Opening chat…" : "Ask the tutor about what I missed"}
              </Button>
            )}
            <Button asChild variant="ghost">
              <Link href="/learn/progress">See my progress</Link>
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">How you did by topic</CardTitle>
          </CardHeader>
          <CardContent>
            <TopicAccuracyChart data={topicData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Review your answers</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-3">
              {quiz.questions.map((q, i) => {
                const yours = q.options.find((o) => o.id === q.result?.selectedOptionId);
                const correct = q.options.find((o) => o.id === q.result?.correctOptionId);
                return (
                  <li key={q.id} className="rounded-lg border p-3 text-sm">
                    <p className="flex items-start gap-2 font-medium">
                      {q.result?.isCorrect ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Correct" />
                      ) : (
                        <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Incorrect" />
                      )}
                      <span>
                        {i + 1}. {q.text}
                      </span>
                    </p>
                    <p className="mt-1 pl-6 text-muted-foreground">Your answer: {yours?.text ?? "—"}</p>
                    {!q.result?.isCorrect && <p className="pl-6 text-muted-foreground">Correct answer: {correct?.text ?? "—"}</p>}
                    <details className="mt-1 pl-6">
                      <summary className="cursor-pointer text-primary">Why?</summary>
                      <p className="mt-1">{q.result?.explanation}</p>
                    </details>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      </div>
    );
  }

  const answeredCount = quiz.questions.filter((q) => q.result).length;
  const spokenQuestion = `Question ${index + 1}. ${question.text} ${question.options.map((o, i) => `Option ${LETTERS[i]}: ${o.text}.`).join(" ")}`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          Question {index + 1} of {quiz.questionCount}
        </p>
        <div className="flex items-center gap-2 text-sm">
          {feedback && feedback.correctStreak >= 2 && (
            <Badge variant="secondary" className="gap-1">
              <Flame className="size-3.5" aria-hidden /> {feedback.correctStreak} in a row
            </Badge>
          )}
          <span className="tabular-nums text-muted-foreground">Score: {quiz.score}</span>
        </div>
      </div>
      <Progress value={(answeredCount / quiz.questionCount) * 100} aria-label="Quiz progress" />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{categoryLabel(question.category)}</Badge>
            <Badge variant="outline" className="capitalize">
              {question.difficulty}
            </Badge>
            <span className="ml-auto">
              <ListenButton id={`quiz-q-${question.id}`} label="Read question aloud" getText={() => spokenQuestion} />
            </span>
          </div>
          <CardTitle className="whitespace-pre-wrap pt-2 text-base leading-relaxed">{question.text}</CardTitle>
          <CardDescription>Choose one answer. Tip: press 1–4 to pick and Enter to submit.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div role="radiogroup" aria-label="Answer options" className="flex flex-col gap-2">
            {question.options.map((o, i) => {
              const isSelected = (answered?.selectedOptionId ?? selected) === o.id;
              const isCorrectOption = answered?.correctOptionId === o.id;
              const isWrongPick = !!answered && isSelected && !answered.isCorrect;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={!!answered}
                  onClick={() => setSelected(o.id)}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors disabled:cursor-default",
                    !answered && (isSelected ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent"),
                    isCorrectOption && "border-success bg-success/10",
                    isWrongPick && "border-destructive bg-destructive/10"
                  )}
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold">{LETTERS[i]}</span>
                  <span className="flex-1 whitespace-pre-wrap">{o.text}</span>
                  {isCorrectOption && (
                    <span className="flex items-center gap-1 text-xs font-medium text-success">
                      <CheckCircle2 className="size-4" aria-hidden /> Correct answer
                    </span>
                  )}
                  {isWrongPick && (
                    <span className="flex items-center gap-1 text-xs font-medium text-destructive">
                      <XCircle className="size-4" aria-hidden /> Your answer
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {answered && feedback ? (
            <div
              ref={feedbackRef}
              tabIndex={-1}
              role="status"
              className={cn("rounded-lg border p-4 outline-none", feedback.isCorrect ? "border-success/50 bg-success/10" : "border-destructive/40 bg-destructive/5")}
            >
              <p className="flex items-center gap-2 font-semibold">
                {feedback.isCorrect ? <CheckCircle2 className="size-5 text-success" aria-hidden /> : <XCircle className="size-5 text-destructive" aria-hidden />}
                {feedback.isCorrect ? "Correct!" : "Not quite"}
              </p>
              <p className="mt-1 text-sm">{feedback.encouragement}</p>
              <p className="mt-2 text-sm text-muted-foreground">{answered.explanation}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button onClick={next}>{answeredCount === quiz.questionCount ? "See my results" : "Next question"}</Button>
                <ListenButton
                  id={`quiz-feedback-${question.id}`}
                  label="Listen to explanation"
                  getText={() => `${feedback.isCorrect ? "Correct." : "Not quite."} ${feedback.encouragement} ${answered.explanation}`}
                />
              </div>
            </div>
          ) : answered ? (
            <Button onClick={next} className="self-start">
              Continue
            </Button>
          ) : (
            <Button onClick={submit} disabled={!selected || submitting} className="self-start">
              {submitting ? "Checking…" : "Submit answer"}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
