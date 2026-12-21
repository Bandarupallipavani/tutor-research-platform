import { Badge } from "@/components/ui/badge";
import type { PerformanceStatus } from "@/lib/student/performance";

const STATUS: Record<PerformanceStatus, { label: string; variant: "success" | "destructive" | "secondary" | "outline" }> = {
  on_track: { label: "On track", variant: "success" },
  needs_support: { label: "Needs support", variant: "destructive" },
  getting_started: { label: "Getting started", variant: "secondary" },
  not_started: { label: "Not started", variant: "outline" },
};

export function StatusBadge({ status }: { status: PerformanceStatus }) {
  return <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>;
}
