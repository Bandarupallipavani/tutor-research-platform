"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const tooltipStyle = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };
const axisProps = { stroke: "var(--muted-foreground)", fontSize: 12, tickLine: false } as const;

export function shortDate(key: string) {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

function SrTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: (string | number)[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CorrectPerDayChart({ data, height = 220 }: { data: { date: string; answered: number; correct: number }[]; height?: number }) {
  const rows = data.map((d) => ({ ...d, label: shortDate(d.date) }));
  return (
    <figure>
      <div aria-hidden>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" {...axisProps} axisLine={{ stroke: "var(--border)" }} interval="preserveStartEnd" minTickGap={12} />
            <YAxis {...axisProps} axisLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ fill: "var(--muted)" }}
              formatter={(value, _name, item) => [`${value} of ${(item.payload as { answered: number }).answered}`, "Correct"]}
            />
            <Bar dataKey="correct" name="Correct answers" fill="var(--chart-3)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption="Correct answers per day" headers={["Day", "Correct", "Answered"]} rows={rows.map((d) => [d.label, d.correct, d.answered])} />
    </figure>
  );
}

export function ScoreTrendChart({ data }: { data: { label: string; date: string; scorePct: number }[] }) {
  return (
    <figure>
      <div aria-hidden>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" {...axisProps} axisLine={{ stroke: "var(--border)" }} />
            <YAxis {...axisProps} axisLine={false} domain={[0, 100]} unit="%" />
            <Tooltip
              contentStyle={tooltipStyle}
              labelFormatter={(label, payload) => `Quiz ${label} · ${payload?.[0] ? shortDate((payload[0].payload as { date: string }).date) : ""}`}
              formatter={(value) => [`${value}%`, "Score"]}
            />
            <Line type="monotone" dataKey="scorePct" name="Score" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption="Quiz scores" headers={["Quiz", "Date", "Score"]} rows={data.map((d) => [d.label, shortDate(d.date), `${d.scorePct}%`])} />
    </figure>
  );
}

export function TopicAccuracyChart({ data }: { data: { label: string; accuracyPct: number; correct: number; answered: number }[] }) {
  const height = Math.max(120, data.length * 36 + 30);
  return (
    <figure>
      <div aria-hidden>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} unit="%" {...axisProps} axisLine={false} />
            <YAxis type="category" dataKey="label" width={130} {...axisProps} axisLine={{ stroke: "var(--border)" }} />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ fill: "var(--muted)" }}
              formatter={(value, _name, item) => {
                const p = item.payload as { correct: number; answered: number };
                return [`${value}% (${p.correct} of ${p.answered})`, "Accuracy"];
              }}
            />
            <Bar dataKey="accuracyPct" name="Accuracy" fill="var(--chart-1)" radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption="Accuracy by topic" headers={["Topic", "Accuracy", "Correct", "Answered"]} rows={data.map((d) => [d.label, `${d.accuracyPct}%`, d.correct, d.answered])} />
    </figure>
  );
}
