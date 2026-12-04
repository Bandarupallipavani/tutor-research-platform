import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TopicListenSummary } from "@/components/student/topic-actions";

export default async function TopicsPage() {
  await requireSession();
  const topics = await prisma.learningModule.findMany({ orderBy: { order: "asc" }, select: { slug: true, order: true, title: true, summary: true } });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Topics</h1>
        <p className="text-sm text-muted-foreground">
          {topics.length} short lessons on recursion, in order. Read them, or press Listen to hear a quick summary.
        </p>
      </div>

      {topics.length === 0 ? (
        <p className="text-sm text-muted-foreground">No lessons have been added yet.</p>
      ) : (
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {topics.map((t) => (
            <li key={t.slug}>
              <Card className="h-full gap-2 p-4">
                <CardHeader className="gap-1">
                  <p className="text-xs font-medium text-muted-foreground">Lesson {t.order}</p>
                  <CardTitle className="text-base">
                    <Link href={`/learn/topics/${t.slug}`} className="hover:underline">
                      {t.title}
                    </Link>
                  </CardTitle>
                  <CardDescription className="line-clamp-2">{t.summary}</CardDescription>
                </CardHeader>
                <div className="mt-auto flex items-center justify-between">
                  <TopicListenSummary slug={t.slug} title={t.title} summary={t.summary} />
                  <Link href={`/learn/topics/${t.slug}`} className="text-sm font-medium text-primary hover:underline">
                    Open lesson
                  </Link>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
