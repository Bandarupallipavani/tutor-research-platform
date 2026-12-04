import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProfileDetail } from "@/components/simulated-learners/profile-detail";

export default async function SimulatedLearnersPage() {
  await requireResearchAccess();
  const studentAgents = await prisma.studentAgent.findMany({
    include: { profiles: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Simulated learners</h1>
        <p className="text-sm text-muted-foreground">
          The three student agents every tutor strategy is evaluated against: Beginner, Intermediate, and
          Misconception-holder.
        </p>
      </div>

      {studentAgents.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">No student agents seeded yet.</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {studentAgents.map((agent) => (
            <Card key={agent.id}>
              <CardHeader>
                <CardTitle className="text-base">{agent.name}</CardTitle>
                <CardDescription>{agent.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {agent.profiles.map((p) => (
                  <div key={p.id} className="flex flex-col gap-3 rounded-md border p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{p.name}</span>
                      <Badge variant="outline">Difficulty {p.difficultyLevel}</Badge>
                    </div>
                    <ProfileDetail title="Knowledge profile" profile={p.knowledgeProfile} />
                    {p.misconceptionProfile != null && <ProfileDetail title="Misconception profile" profile={p.misconceptionProfile} />}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
