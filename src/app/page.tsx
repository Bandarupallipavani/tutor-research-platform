import Link from "next/link";
import { Accessibility, BarChart3, GraduationCap, MessageCircle, Mic, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    icon: MessageCircle,
    title: "Chat with an AI tutor",
    description: "Ask anything about recursion, like ChatGPT — but built to make you think. Pick a style: guide me, explain it, or adapt to me.",
  },
  {
    icon: Volume2,
    title: "Listen instead of read",
    description: "Every answer can be read aloud as a short spoken summary — or speak your question with the microphone.",
  },
  {
    icon: BarChart3,
    title: "See yourself improve",
    description: "Practice quizzes with instant feedback, a daily goal, streaks, achievements, and charts of every correct answer.",
  },
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center justify-between border-b px-4 sm:px-6">
        <div className="flex items-center gap-2 font-semibold">
          <GraduationCap className="size-5 text-primary" aria-hidden />
          Recursion Tutor
        </div>
        <div className="flex gap-2">
          <Button asChild variant="ghost">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/register">Start learning</Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center gap-12 px-4 py-16 sm:px-6">
        <section className="max-w-2xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">Finally understand recursion.</h1>
          <p className="mt-4 text-lg text-muted-foreground text-balance">
            An AI tutor that asks the right questions, explains when you&apos;re stuck, reads its answers aloud, and cheers on every step you take.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/register">Create a free student account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">I already have an account</Link>
            </Button>
          </div>
        </section>

        <section className="grid w-full max-w-5xl grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Features">
          {FEATURES.map((f) => (
            <Card key={f.title} className="gap-3">
              <f.icon className="size-6 text-primary" aria-hidden />
              <CardHeader className="gap-1">
                <CardTitle className="text-base">{f.title}</CardTitle>
                <CardDescription>{f.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </section>

        <section className="flex max-w-3xl flex-col items-center gap-3 rounded-xl border bg-card p-6 text-center sm:flex-row sm:text-left">
          <div className="flex gap-2 text-primary" aria-hidden>
            <Accessibility className="size-7" />
            <Mic className="size-7" />
          </div>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">Built for every student.</strong> Voice output and voice input, adjustable text size, dark mode, full
            keyboard support, and screen-reader friendly pages — so students with visual or motor impairments can learn by listening and speaking.
          </p>
        </section>

        <p className="max-w-2xl text-center text-xs text-muted-foreground">
          Also a research platform: <em>Socratic vs. Direct-Answer LLM Tutor Agents — a simulated-learner and expert evaluation of teaching behaviour.</em>{" "}
          Researchers sign in to run controlled tutor comparisons.
        </p>
      </main>
    </div>
  );
}
