import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { LayoutDashboard, Filter, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDataset } from "@/lib/datasets.functions";
import { aggregateBy, type AggOp, type DatasetStats } from "@/lib/stats";

export const Route = createFileRoute("/_authenticated/app/d/$datasetId/dashboard")({
  component: DashboardPage,
});

const CHART_COLORS = [
  "var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)",
  "var(--color-chart-4)", "var(--color-chart-5)",
];

function DashboardPage() {
  const { datasetId } = Route.useParams();
  const { t } = useTranslation();
  const fn = useServerFn(getDataset);
  const ds = useQuery({ queryKey: ["dataset", datasetId], queryFn: () => fn({ data: { id: datasetId } }) });

  if (!ds.data) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;

  const stats = ds.data.stats as unknown as DatasetStats;
  const sample = (ds.data.sample ?? []) as Record<string, unknown>[];
  const cats = stats.columns.filter((c) => (c.type === "string" || c.type === "date") && c.unique > 1 && c.unique <= 50);
  const nums = stats.columns.filter((c) => c.type === "number");
  const filterableCats = cats.filter((c) => c.unique <= 25);

  return <DashboardInner name={ds.data.name} sample={sample} cats={cats} nums={nums} filterableCats={filterableCats} t={t} />;
}

function DashboardInner({ name, sample, cats, nums, filterableCats, t }: {
  name: string;
  sample: Record<string, unknown>[];
  cats: DatasetStats["columns"];
  nums: DatasetStats["columns"];
  filterableCats: DatasetStats["columns"];
  t: (k: string) => string;
}) {
  const [catCol, setCatCol] = useState(cats[0]?.name ?? "");
  const [numCol, setNumCol] = useState(nums[0]?.name ?? "");
  const [op, setOp] = useState<AggOp>("sum");
  const [chart, setChart] = useState<"bar" | "line" | "pie">("bar");
  const [filters, setFilters] = useState<Record<string, string>>({});

  const filtered = useMemo(
    () => sample.filter((r) => Object.entries(filters).every(([k, v]) => !v || String(r[k] ?? "") === v)),
    [sample, filters]
  );

  const data = useMemo(
    () => (catCol && (numCol || op === "count") ? aggregateBy(filtered, catCol, numCol, op) : []),
    [filtered, catCol, numCol, op]
  );

  const totalValue = data.reduce((a, b) => a + b.value, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <LayoutDashboard className="h-6 w-6 text-primary" /> {t("dashboard.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{name}</p>
        </div>
        <Button variant="outline" onClick={() => exportDashboardHtml(name, data, { catCol, numCol, op, chart })}>
          <Download className="mr-2 h-4 w-4" /> {t("dashboard.exportHtml")}
        </Button>
      </header>

      <section className="grid gap-4 rounded-xl border border-border bg-card p-4 md:grid-cols-4">
        <Field label={t("dashboard.category")}>
          <select className="rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={catCol} onChange={(e) => setCatCol(e.target.value)}>
            {cats.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label={t("dashboard.value")}>
          <select className="rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={numCol} onChange={(e) => setNumCol(e.target.value)}>
            {nums.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label={t("dashboard.agg")}>
          <select className="rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={op} onChange={(e) => setOp(e.target.value as AggOp)}>
            <option value="sum">{t("dashboard.sum")}</option>
            <option value="avg">{t("dashboard.avg")}</option>
            <option value="count">{t("dashboard.count")}</option>
            <option value="min">{t("dashboard.min")}</option>
            <option value="max">{t("dashboard.max")}</option>
          </select>
        </Field>
        <Field label={t("dashboard.chartType")}>
          <select className="rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={chart} onChange={(e) => setChart(e.target.value as "bar" | "line" | "pie")}>
            <option value="bar">Bar</option>
            <option value="line">Line</option>
            <option value="pie">Pie</option>
          </select>
        </Field>
      </section>

      {filterableCats.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Filter className="h-4 w-4 text-muted-foreground" /> {t("dashboard.filters")}
          </div>
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-4">
            {filterableCats.slice(0, 8).map((c) => {
              const opts = Array.from(new Set(sample.map((r) => String(r[c.name] ?? "")))).filter(Boolean).slice(0, 50);
              return (
                <Field key={c.name} label={c.name}>
                  <select
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                    value={filters[c.name] ?? ""}
                    onChange={(e) => setFilters((f) => ({ ...f, [c.name]: e.target.value }))}
                  >
                    <option value="">All</option>
                    {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </Field>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <Kpi label="Rows (filtered)" value={filtered.length.toLocaleString()} />
        <Kpi label="Categories" value={data.length.toLocaleString()} />
        <Kpi label="Total" value={totalValue.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          {numCol} <span className="text-foreground">({op})</span> by {catCol}
        </h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            {chart === "bar" ? (
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="value" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : chart === "line" ? (
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                <Line type="monotone" dataKey="value" stroke="var(--color-chart-2)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            ) : (
              <PieChart>
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                <Pie data={data} dataKey="value" nameKey="name" outerRadius={120} label>
                  {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
              </PieChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold">{value}</p>
    </div>
  );
}

function exportDashboardHtml(
  name: string,
  data: { name: string; value: number }[],
  cfg: { catCol: string; numCol: string; op: string; chart: string }
) {
  const rows = data.map((d) => `<tr><td>${escapeHtml(d.name)}</td><td>${d.value}</td></tr>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(name)} — MEVA dashboard</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;padding:32px;color:#0f172a}h1{color:#0f766e}
table{border-collapse:collapse;width:100%;margin-top:16px}th,td{border:1px solid #e2e8f0;padding:8px 12px;text-align:left}th{background:#f1f5f9}</style>
</head><body>
<h1>${escapeHtml(name)}</h1>
<p>${escapeHtml(cfg.numCol)} (${escapeHtml(cfg.op)}) by ${escapeHtml(cfg.catCol)} — ${escapeHtml(cfg.chart)} chart</p>
<table><thead><tr><th>${escapeHtml(cfg.catCol)}</th><th>Value</th></tr></thead><tbody>${rows}</tbody></table>
<p style="margin-top:32px;color:#64748b;font-size:12px">Generated by MEVA AI</p>
</body></html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${name}-dashboard.html`;
  document.body.append(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}