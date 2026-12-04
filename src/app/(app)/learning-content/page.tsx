import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function LearningContentPage() {
  await requireResearchAccess();
  const modules = await prisma.learningModule.findMany({ orderBy: { order: "asc" } });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Recursion learning modules</h1>
        <p className="text-sm text-muted-foreground">
          The shared knowledge base every tutor strategy draws from — {modules.length} topics, from introduction to
          recursion through space complexity.
        </p>
      </div>

      {modules.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">No learning modules seeded yet.</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => (
            <Link key={m.id} href={`/learning-content/${m.slug}`}>
              <Card className="h-full transition-colors hover:bg-accent/50">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{m.order}</Badge>
                    <CardTitle className="text-base">{m.title}</CardTitle>
                  </div>
                  <CardDescription>{m.summary}</CardDescription>
                </CardHeader>
                <CardContent />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
