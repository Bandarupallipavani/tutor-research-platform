import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function TutorsPage() {
  await requireResearchAccess();
  const tutorAgents = await prisma.tutorAgent.findMany({ orderBy: { key: "asc" } });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Try a tutor</h1>
        <p className="text-sm text-muted-foreground">
          Pick a teaching strategy and chat with it directly. This is a live sandbox for exploring tutor behavior — it is separate from the automated
          simulated-learner experiments and isn&apos;t recorded as research data.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {tutorAgents.map((t) => (
          <Card key={t.id}>
            <CardHeader>
              <CardTitle>{t.name}</CardTitle>
              <CardDescription>{t.description}</CardDescription>
            </CardHeader>
            <CardContent />
            <CardFooter>
              <Button asChild className="w-full">
                <Link href={`/tutors/${t.key}/chat`}>Chat with {t.name}</Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
