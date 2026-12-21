import { redirect } from "next/navigation";
import { canViewStudentPerformance, getCurrentUser, isStudent } from "@/lib/auth/guard";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (isStudent(user.role)) redirect("/learn");

  return (
    <div className="flex min-h-screen">
      <Sidebar showStudentPerformance={canViewStudentPerformance(user.role)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={{ name: user.name, role: user.role }} />
        <main className="flex-1 overflow-y-auto bg-muted/30 p-6 print:bg-white print:p-0">{children}</main>
      </div>
    </div>
  );
}
