import { requireSession } from "@/lib/auth/guard";
import { StudentHome } from "@/components/student/student-home";

export default async function LearnHomePage() {
  const user = await requireSession();
  return <StudentHome name={user.name} />;
}
