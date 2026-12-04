import { redirect } from "next/navigation";
import { getCurrentUser, isStudent } from "@/lib/auth/guard";
import { getPreferences } from "@/server/services/student/preferences";
import { PreferencesProvider } from "@/components/student/preferences-provider";
import { SpeechProvider } from "@/components/student/speech-provider";
import { StudentBottomNav, StudentSidebar, StudentTopbar } from "@/components/student/student-nav";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/learn");
  const preferences = await getPreferences(user.userId);

  return (
    <PreferencesProvider initial={preferences}>
      <SpeechProvider>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2">
          Skip to content
        </a>
        <div className="flex min-h-screen">
          <StudentSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <StudentTopbar name={user.name} showResearchLink={!isStudent(user.role)} />
            <main id="main" className="flex-1 bg-muted/30 p-4 pb-24 md:p-6 md:pb-6">
              {children}
            </main>
          </div>
        </div>
        <StudentBottomNav />
      </SpeechProvider>
    </PreferencesProvider>
  );
}
