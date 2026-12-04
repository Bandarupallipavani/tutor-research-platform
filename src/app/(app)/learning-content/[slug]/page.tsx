import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PracticeExercise } from "@/components/learning-content/practice-exercise";

interface Exercise {
  prompt: string;
  solutionHint: string;
}

export default async function LearningModuleDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireResearchAccess();
  const { slug } = await params;
  const mod = await prisma.learningModule.findUnique({ where: { slug } });
  if (!mod) notFound();

  const commonMistakes = (mod.commonMistakes as unknown as string[]) ?? [];
  const practiceExercises = (mod.practiceExercises as unknown as Exercise[]) ?? [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link href="/learning-content" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All modules
      </Link>

      <div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Module {mod.order}</Badge>
        </div>
        <h1 className="mt-2 text-2xl font-semibold">{mod.title}</h1>
        <p className="mt-1 text-muted-foreground">{mod.summary}</p>
      </div>

      <Card>
        <CardContent className="prose prose-sm dark:prose-invert max-w-none pt-6">
          <ReactMarkdown>{mod.content}</ReactMarkdown>
        </CardContent>
      </Card>

      {mod.pythonCode && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Python example</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-md bg-muted p-4 text-sm">
              <code>{mod.pythonCode}</code>
            </pre>
          </CardContent>
        </Card>
      )}

      {mod.executionTrace && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Execution trace</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-md bg-muted p-4 text-sm">{mod.executionTrace}</pre>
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
              {commonMistakes.map((mistake, i) => (
                <li key={i}>{mistake}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {practiceExercises.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Practice exercises</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {practiceExercises.map((ex, i) => (
                <PracticeExercise key={i} prompt={ex.prompt} solutionHint={ex.solutionHint} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
