import { prisma } from "@/lib/db/prisma";
import { requireResearchAccess } from "@/lib/auth/guard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AssessmentTable } from "@/components/assessment/assessment-table";

export default async function AssessmentPage() {
  const session = await requireResearchAccess();
  const questions = await prisma.assessmentQuestion.findMany({
    where: { isActive: true },
    include: { options: true },
    orderBy: { createdAt: "asc" },
  });
  const canEdit = session.role === "RESEARCHER" || session.role === "ADMIN";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Assessment bank</h1>
        <p className="text-sm text-muted-foreground">
          The 20-question recursion assessment used for every experiment&apos;s pre-test and post-test. Simulated students
          answer these automatically inside experiment runs — this page is for reviewing and maintaining the bank.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Questions ({questions.length})</CardTitle>
          <CardDescription>Click a row to expand its options and explanation.{canEdit ? " Explanations can be edited inline." : ""}</CardDescription>
        </CardHeader>
        <CardContent>
          {questions.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No assessment questions seeded yet.</p>
          ) : (
            <AssessmentTable questions={questions} canEdit={canEdit} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
