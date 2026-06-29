import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageSquare, LayoutDashboard, FileText, Brush } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDataset } from "@/lib/datasets.functions";
import { createThread } from "@/lib/threads.functions";
import type { DatasetStats } from "@/lib/stats";
import { AutoCharts } from "@/components/auto-charts";
import { InsightsPanel } from "@/components/insights-panel";
import { AnalysisContextSelect } from "@/components/analysis-context-select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/d/$datasetId")({
  component: DatasetPage,
});

function DatasetPage() {
  const { datasetId } = Route.useParams();
  const { t } = useTranslation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const fn = useServerFn(getDataset);
  const createTh = useServerFn(createThread);
  const { data, isLoading } = useQuery({
    queryKey: ["dataset", datasetId],
    queryFn: () => fn({ data: { id: datasetId } }),
  });

  async function startChat() {
    try {
      const th = await createTh({ data: { dataset_id: datasetId, title: data?.name ? `About ${data.name}` : "New conversation" } });
      qc.invalidateQueries({ queryKey: ["threads"] });
      nav({ to: "/app/chat/$threadId", params: { threadId: th.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to start chat");
    }
  }

  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading...</div>;
  if (!data) return <div className="p-8 text-sm text-destructive">Dataset not found</div>;

  const stats = data.stats as unknown as DatasetStats;
  const sample = (data.sample ?? []) as Record<string, unknown>[];
  const insightsMd = (data.insights as { markdown?: string } | null)?.markdown ?? null;
  const columns = stats.columns.map((c) => c.name);
  const previewRows = sample.slice(0, 10);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{data.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{data.source_format.toUpperCase()} · imported {new Date(data.created_at).toLocaleString()}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/app/d/$datasetId/clean" params={{ datasetId }}>
              <Brush className="mr-2 h-4 w-4" /> {t("explorer.openClean")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/app/d/$datasetId/dashboard" params={{ datasetId }}>
              <LayoutDashboard className="mr-2 h-4 w-4" /> {t("explorer.openDashboard")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/app/d/$datasetId/report" params={{ datasetId }}>
              <FileText className="mr-2 h-4 w-4" /> {t("explorer.openReport")}
            </Link>
          </Button>
          <Button onClick={startChat}>
            <MessageSquare className="mr-2 h-4 w-4" /> {t("explorer.chatAboutThis")}
          </Button>
        </div>
      </header>

      <div className="rounded-xl border border-border bg-card p-3">
        <AnalysisContextSelect />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label={t("explorer.rows")} value={stats.rowCount.toLocaleString()} />
        <Kpi label={t("explorer.cols")} value={stats.columnCount.toLocaleString()} />
        <Kpi label={t("explorer.missing")} value={stats.missingTotal.toLocaleString()} tone={stats.missingTotal > 0 ? "warning" : "default"} />
        <Kpi label={t("explorer.duplicates")} value={stats.duplicateRows.toLocaleString()} tone={stats.duplicateRows > 0 ? "warning" : "default"} />
      </div>

      <InsightsPanel datasetId={data.id} initialMarkdown={insightsMd} />

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 font-semibold">{t("explorer.autoCharts")}</h2>
        <AutoCharts stats={stats} sample={sample} />
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 font-semibold">{t("explorer.columnStats")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Column</th>
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 pr-4 font-medium">Missing</th>
                <th className="py-2 pr-4 font-medium">Unique</th>
                <th className="py-2 pr-4 font-medium">Min</th>
                <th className="py-2 pr-4 font-medium">Mean</th>
                <th className="py-2 pr-4 font-medium">Max</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {stats.columns.map((c) => (
                <tr key={c.name} className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium text-foreground">{c.name}</td>
                  <td className="py-2 pr-4 text-muted-foreground">{c.type}</td>
                  <td className="py-2 pr-4">{c.missing}</td>
                  <td className="py-2 pr-4">{c.unique}</td>
                  <td className="py-2 pr-4">{c.min ?? "—"}</td>
                  <td className="py-2 pr-4">{c.mean ?? "—"}</td>
                  <td className="py-2 pr-4">{c.max ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 font-semibold">{t("explorer.preview")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                {columns.map((c) => <th key={c} className="py-2 pr-4 font-medium">{c}</th>)}
              </tr>
            </thead>
            <tbody className="font-mono">
              {previewRows.map((row, i) => (
                <tr key={i} className="border-b border-border/40">
                  {columns.map((c) => (
                    <td key={c} className="py-1.5 pr-4 text-muted-foreground">{row[c] === null || row[c] === undefined ? <span className="text-warning">—</span> : String(row[c])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Kpi({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "warning" }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={"mt-1 font-mono text-2xl font-semibold " + (tone === "warning" ? "text-warning" : "text-foreground")}>{value}</p>
    </div>
  );
}