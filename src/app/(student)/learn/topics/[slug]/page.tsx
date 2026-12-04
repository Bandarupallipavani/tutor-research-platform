import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Markdown } from "@/components/student/markdown";
import { TopicActions } from "@/components/student/topic-actions";
import { PracticeExercise } from "@/components/learning-content/practice-exercise";

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireSession();
  const { slug } = await params;
  const topic = await prisma.learningModule.findUnique({ where: { slug } });
  if (!topic) notFound();

  const [previous, next] = await Promise.all([
    prisma.learningModule.findFirst({ where: { order: { lt: topic.order } }, orderBy: { order: "desc" }, select: { slug: true, title: true } }),
    prisma.learningModule.findFirst({ where: { order: { gt: topic.order } }, orderBy: { order: "asc" }, select: { slug: true, title: true } }),
  ]);
  const commonMistakes = (topic.commonMistakes as string[] | null) ?? [];
  const exercises = (topic.practiceExercises as { prompt: string; solutionHint: string }[] | null) ?? [];

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-5">
      <Link href="/learn/topics" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> All topics
      </Link>

      <header className="flex flex-col gap-3">
        <Badge variant="secondary" className="self-start">
          Lesson {topic.order}
        </Badge>
        <h1 className="text-2xl font-semibold">{topic.title}</h1>
        <p className="text-muted-foreground">{topic.summary}</p>
        <TopicActions slug={topic.slug} title={topic.title} summary={topic.summary} content={topic.content} commonMistakes={commonMistakes} />
      </header>

      <Card>
        <CardContent className="pt-6">
          <Markdown>{topic.content}</Markdown>
        </CardContent>
      </Card>

      {topic.pythonCode && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Python example</CardTitle>
          </CardHeader>
          <CardContent>
            <Markdown>{`\`\`\`python\n${topic.pythonCode}\n\`\`\``}</Markdown>
          </CardContent>
        </Card>
      )}

      {topic.executionTrace && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Step-by-step trace</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm">{topic.executionTrace}</pre>
          </CardContent>
        </Card>
      )}

      {commonMistakes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Common mistakes</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {commonMistakes.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {exercises.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Try it yourself</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {exercises.map((ex, i) => (
                <PracticeExercise key={i} prompt={ex.prompt} solutionHint={ex.solutionHint} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <nav className="flex justify-between gap-3 text-sm" aria-label="Lesson navigation">
        {previous ? (
          <Link href={`/learn/topics/${previous.slug}`} className="flex items-center gap-1 text-primary hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/learn/topics/${next.slug}`} className="flex items-center gap-1 text-right text-primary hover:underline">
            {next.title} <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </nav>
    </article>
  );
}
