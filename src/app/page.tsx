import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    title: "Three tutor strategies",
    description: "Socratic, Direct-Answer, and Hybrid Adaptive tutors share the same base prompt, model, and content — only the teaching policy differs.",
  },
  {
    title: "Simulated learners",
    description: "Beginner, Intermediate, and Misconception-holder student agents interact with each tutor under controlled, reproducible conditions.",
  },
  {
    title: "LLM-as-a-Judge + teacher validation",
    description: "A five-criterion rubric scores every conversation automatically, cross-checked against independent blind teacher evaluation.",
  },
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center justify-between border-b px-6">
        <div className="flex items-center gap-2 font-semibold">
          <GraduationCap className="size-5" />
          Tutor Research Platform
        </div>
        <div className="flex gap-2">
          <Button asChild variant="ghost">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/register">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-20 text-center">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Socratic vs. Direct-Answer LLM Tutor Agents
          </h1>
          <p className="mt-4 text-balance text-muted-foreground">
            A research platform for running controlled, reproducible experiments comparing AI teaching strategies —
            simulated-learner outcomes and independent expert evaluation, side by side.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/register">Create a research account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>

        <div className="grid max-w-5xl grid-cols-1 gap-4 text-left sm:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.title}>
              <CardHeader>
                <CardTitle className="text-base">{f.title}</CardTitle>
                <CardDescription>{f.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
