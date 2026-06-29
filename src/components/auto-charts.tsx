import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DatasetStats } from "@/lib/stats";
import { pickChartCandidates } from "@/lib/stats";

function aggregate(rows: Record<string, unknown>[], catCol: string, numCol: string) {
  const map = new Map<string, { sum: number; count: number }>();
  for (const r of rows) {
    const k = String(r[catCol] ?? "—");
    const v = Number(r[numCol]);
    if (!Number.isFinite(v)) continue;
    const cur = map.get(k) ?? { sum: 0, count: 0 };
    cur.sum += v; cur.count++;
    map.set(k, cur);
  }
  return [...map.entries()]
    .map(([name, { sum, count }]) => ({ name, value: Math.round((sum / count) * 100) / 100 }))
    .slice(0, 20);
}

export function AutoCharts({ stats, sample }: { stats: DatasetStats; sample: Record<string, unknown>[] }) {
  const { categoricals, numerics } = pickChartCandidates(stats);
  if (categoricals.length === 0 || numerics.length === 0) {
    return <p className="text-sm text-muted-foreground">No suitable categorical × numeric columns detected for auto charts.</p>;
  }
  const charts: { cat: string; num: string; kind: "bar" | "line" }[] = [];
  for (let i = 0; i < Math.min(2, categoricals.length); i++) {
    for (let j = 0; j < Math.min(2, numerics.length); j++) {
      const cat = categoricals[i].name;
      const num = numerics[j].name;
      const kind: "bar" | "line" = /quarter|date|time|year|month/i.test(cat) ? "line" : "bar";
      charts.push({ cat, num, kind });
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {charts.map(({ cat, num, kind }) => {
        const data = aggregate(sample, cat, num);
        return (
          <div key={`${cat}-${num}`} className="rounded-lg border border-border bg-card p-4">
            <h4 className="mb-3 text-sm font-medium">
              <span className="text-muted-foreground">{num} by</span> {cat}
            </h4>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                {kind === "bar" ? (
                  <BarChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                    <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                    <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="value" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                ) : (
                  <LineChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                    <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                    <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="value" stroke="var(--color-chart-2)" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        );
      })}
    </div>
  );
}