"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { BookOpen, ClipboardCheck, FlaskConical, GraduationCap, Home, LogOut, MessageCircle, Moon, Settings, Sun, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/learn", label: "Home", icon: Home, exact: true },
  { href: "/learn/chat", label: "Chat", icon: MessageCircle },
  { href: "/learn/topics", label: "Topics", icon: BookOpen },
  { href: "/learn/quiz", label: "Quiz", icon: ClipboardCheck },
  { href: "/learn/progress", label: "Progress", icon: TrendingUp },
  { href: "/learn/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function StudentSidebar() {
  const pathname = usePathname() ?? "";
  return (
    <aside className="hidden w-60 shrink-0 border-r bg-card md:flex md:flex-col" aria-label="Main navigation">
      <Link href="/learn" className="flex h-14 items-center gap-2 border-b px-4 font-semibold">
        <GraduationCap className="size-5 text-primary" aria-hidden />
        Recursion Tutor
      </Link>
      <nav className="flex-1 p-2">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="size-4" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function StudentBottomNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card md:hidden" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href, item.exact);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[0.7rem] font-medium", active ? "text-primary" : "text-muted-foreground")}
          >
            <Icon className="size-5" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function StudentTopbar({ name, showResearchLink }: { name: string; showResearchLink: boolean }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="flex h-14 items-center justify-between border-b bg-background px-4">
      <Link href="/learn" className="flex items-center gap-2 font-semibold md:hidden">
        <GraduationCap className="size-5 text-primary" aria-hidden />
        Recursion Tutor
      </Link>
      <div className="hidden md:block" />
      <div className="flex items-center gap-1">
        {showResearchLink && (
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard">
              <FlaskConical aria-hidden /> Research workspace
            </Link>
          </Button>
        )}
        <span className="hidden px-2 text-sm font-medium sm:inline">{name}</span>
        <Button variant="ghost" size="icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle dark mode">
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" />
        </Button>
        <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Sign out">
          <LogOut className="size-4" />
        </Button>
      </div>
    </header>
  );
}
