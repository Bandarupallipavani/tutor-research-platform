"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FlaskConical,
  MessagesSquare,
  BookOpen,
  ClipboardList,
  TrendingUp,
  GraduationCap,
  BarChart3,
  FileText,
  Settings,
  MessageCircle,
  School,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/experiments", label: "Experiments", icon: FlaskConical },
  { href: "/learn", label: "Student App", icon: School },
  { href: "/student-performance", label: "Student Performance", icon: TrendingUp },
  { href: "/tutors", label: "Try a Tutor", icon: MessageCircle },
  { href: "/conversations", label: "Conversation Explorer", icon: MessagesSquare },
  { href: "/learning-content", label: "Learning Modules", icon: BookOpen },
  { href: "/assessment", label: "Assessment Bank", icon: ClipboardList },
  { href: "/teacher-validation", label: "Teacher Validation", icon: GraduationCap },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ showStudentPerformance }: { showStudentPerformance: boolean }) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((item) => showStudentPerformance || item.href !== "/student-performance");

  return (
    <aside className="hidden w-64 shrink-0 border-r bg-card md:flex md:flex-col print:hidden">
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <span className="text-sm font-semibold">Tutor Research Platform</span>
      </div>
      <nav className="flex-1 overflow-y-auto p-2">
        {items.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
