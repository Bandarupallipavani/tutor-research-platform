"use client";

import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Legend, Tooltip } from "recharts";
import type { GroupStats } from "@/server/services/analytics/compare";

const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export function TutorRadarChart({ groups }: { groups: GroupStats[] }) {
  const axes = ["Post-test", "Pre-test", "Teaching quality", "Non-leakage"] as const;

  const data = axes.map((axis) => {
    const row: Record<string, number | string> = { axis };
    for (const g of groups) {
      let value = 0;
      if (axis === "Post-test") value = g.postTestScore?.mean ?? 0;
      if (axis === "Pre-test") value = g.preTestScore?.mean ?? 0;
      if (axis === "Teaching quality") value = (g.teachingQualityScore?.mean ?? 0) * 20;
      if (axis === "Non-leakage") value = (1 - (g.answerLeakageRate?.mean ?? 0)) * 100;
      row[g.label] = Number(value.toFixed(1));
    }
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={320}>
      <RadarChart data={data}>
        <PolarGrid stroke="var(--border)" />
        <PolarAngleAxis dataKey="axis" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
        <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {groups.map((g, i) => (
          <Radar key={g.key} name={g.label} dataKey={g.label} stroke={CHART_COLORS[i % CHART_COLORS.length]} fill={CHART_COLORS[i % CHART_COLORS.length]} fillOpacity={0.25} />
        ))}
      </RadarChart>
    </ResponsiveContainer>
  );
}
