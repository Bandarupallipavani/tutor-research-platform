"use client";

import { Bar, BarChart, CartesianGrid, ErrorBar, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GroupStats } from "@/server/services/analytics/compare";

/** Mean ± 1 SD per group, as a bar-with-error-bar distribution summary (a reasonable stand-in for a box plot with only descriptive stats on hand). */
export function DistributionChart({ groups, metric }: { groups: GroupStats[]; metric: "postTestScore" | "teachingQualityScore" }) {
  const data = groups.map((g) => {
    const stats = g[metric];
    return {
      name: g.label,
      mean: stats?.mean ?? 0,
      errorRange: stats ? [stats.stdDev, stats.stdDev] : [0, 0],
      n: g.n,
    };
  });

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
        <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />

        <Bar dataKey="mean" fill="var(--chart-3)" radius={[4, 4, 0, 0]} maxBarSize={56}>
          <ErrorBar dataKey="errorRange" width={6} stroke="var(--muted-foreground)" />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
