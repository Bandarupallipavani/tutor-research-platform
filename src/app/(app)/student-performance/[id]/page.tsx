import { redirect } from "next/navigation";
import { canViewStudentPerformance, requireResearchAccess } from "@/lib/auth/guard";
import { StudentDetail } from "@/components/student-performance/student-detail";

export default async function StudentPerformanceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireResearchAccess();
  if (!canViewStudentPerformance(session.role)) redirect("/dashboard");
  const { id } = await params;
  return <StudentDetail key={id} studentId={id} />;
}
