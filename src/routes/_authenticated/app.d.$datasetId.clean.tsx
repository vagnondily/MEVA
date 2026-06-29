import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Brush, RefreshCw, Save, AlertTriangle, CheckCircle2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDataset, saveDataset } from "@/lib/datasets.functions";
import { computeStats, type DatasetStats } from "@/lib/stats";
import {
  detectIssues,
  removeDuplicates,
  dropRowsWithMissing,
  imputeColumn,
  trimStrings,
  normalizeCase,
  removeOutliers,
  coerceTypes,
  type CleaningIssue,
} from "@/lib/cleaning";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/d/$datasetId/clean")({
  component: CleanPage,
});

function CleanPage() {
  const { datasetId } = Route.useParams();
  const { t } = useTranslation();
  const getDs = useServerFn(getDataset);
  const save = useServerFn(saveDataset);
  const qc = useQueryClient();
  const nav = useNavigate();

  const ds = useQuery({
    queryKey: ["dataset", datasetId],
    queryFn: () => getDs({ data: { id: datasetId } }),
  });

  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const currentRows = useMemo(() => {
    if (rows) return rows;
    return (ds.data?.sample ?? []) as Record<string, unknown>[];
  }, [rows, ds.data]);

  const currentStats: DatasetStats = useMemo(() => computeStats(currentRows), [currentRows]);
  const issues = useMemo(() => detectIssues(currentRows, currentStats), [currentRows, currentStats]);

  function apply(label: string, fn: (rs: Record<string, unknown>[]) => Record<string, unknown>[]) {
    const before = currentRows.length;
    const next = fn(currentRows);
    setRows(next);
    setHistory((h) => [`${label} · ${before} → ${next.length} lignes`, ...h].slice(0, 12));
    toast.success(label);
  }

  function reset() {
    setRows(null);
    setHistory([]);
  }

  async function saveCleaned() {
    if (!ds.data) return;
    setSaving(true);
    try {
      const cols = currentStats.columns.map((c) => ({ name: c.name, type: c.type }));
      const saved = await save({
        data: {
          name: `${ds.data.name} (cleaned)`,
          source_format: ds.data.source_format,
          row_count: currentRows.length,
          column_count: currentStats.columnCount,
          columns: cols,
          sample: currentRows.slice(0, 500),
          stats: currentStats as unknown as Record<string, unknown>,
        },
      });
      qc.invalidateQueries({ queryKey: ["datasets"] });
      toast.success("Cleaned dataset saved");
      nav({ to: "/app/d/$datasetId", params: { datasetId: saved.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (ds.isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  if (!ds.data) return <div className="p-8 text-sm text-destructive">Dataset not found</div>;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Brush className="h-6 w-6 text-primary" /> {t("clean.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("clean.sub")}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={reset} variant="outline" disabled={!rows}>
            <Undo2 className="mr-2 h-4 w-4" /> {t("clean.reset")}
          </Button>
          <Button onClick={saveCleaned} disabled={saving || !rows}>
            {saving ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {t("clean.save")}
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label={t("explorer.rows")} value={currentRows.length.toLocaleString()} />
        <Kpi label={t("explorer.cols")} value={currentStats.columnCount.toLocaleString()} />
        <Kpi
          label={t("explorer.missing")}
          value={currentStats.missingTotal.toLocaleString()}
          tone={currentStats.missingTotal > 0 ? "warning" : "good"}
        />
        <Kpi
          label={t("explorer.duplicates")}
          value={currentStats.duplicateRows.toLocaleString()}
          tone={currentStats.duplicateRows > 0 ? "warning" : "good"}
        />
      </div>

      <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold">{t("clean.issues")} ({issues.length})</h2>
          {issues.length === 0 ? (
            <p className="flex items-center gap-2 rounded-md bg-success/10 p-3 text-sm text-success">
              <CheckCircle2 className="h-4 w-4" /> {t("clean.allClean")}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {issues.map((iss, i) => (
                <IssueRow
                  key={i}
                  issue={iss}
                  onAction={(label, fn) => apply(label, fn)}
                  stats={currentStats}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold">{t("clean.bulk")}</h2>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => apply(t("clean.removeDuplicates"), removeDuplicates)}
          >
            {t("clean.removeDuplicates")}
          </Button>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => apply(t("clean.dropMissing"), (r) => dropRowsWithMissing(r))}
          >
            {t("clean.dropMissing")}
          </Button>

          <h3 className="pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("clean.history")}
          </h3>
          {history.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("clean.noHistory")}</p>
          ) : (
            <ol className="space-y-1 text-xs">
              {history.map((h, i) => (
                <li key={i} className="rounded-md bg-muted/50 px-2 py-1.5 font-mono">
                  {h}
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}

function IssueRow({
  issue,
  onAction,
  stats,
}: {
  issue: CleaningIssue;
  onAction: (label: string, fn: (r: Record<string, unknown>[]) => Record<string, unknown>[]) => void;
  stats: DatasetStats;
}) {
  const sevColor =
    issue.severity === "high"
      ? "text-destructive bg-destructive/10"
      : issue.severity === "medium"
      ? "text-warning bg-warning/10"
      : "text-muted-foreground bg-muted";

  const col = issue.column ? stats.columns.find((c) => c.name === issue.column) : undefined;

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className={"flex h-7 w-7 items-center justify-center rounded-full " + sevColor}>
        <AlertTriangle className="h-3.5 w-3.5" />
      </span>
      <div className="flex-1 min-w-[200px]">
        <p className="text-sm font-medium">{issue.label}</p>
        {issue.detail && <p className="text-xs text-muted-foreground">{issue.detail}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {issue.kind === "duplicate_rows" && (
          <Button size="sm" variant="outline" onClick={() => onAction("Remove duplicates", removeDuplicates)}>
            Remove
          </Button>
        )}
        {issue.kind === "missing_values" && col && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                onAction(`Drop NA in ${col.name}`, (r) => dropRowsWithMissing(r, [col.name]))
              }
            >
              Drop rows
            </Button>
            {col.type === "number" ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAction(`Impute mean ${col.name}`, (r) => imputeColumn(r, col, "mean"))}
                >
                  Mean
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAction(`Impute median ${col.name}`, (r) => imputeColumn(r, col, "median"))}
                >
                  Median
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onAction(`Impute mode ${col.name}`, (r) => imputeColumn(r, col, "mode"))}
              >
                Mode
              </Button>
            )}
          </>
        )}
        {issue.kind === "outliers" && col && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onAction(`Remove outliers ${col.name}`, (r) => removeOutliers(r, col.name))}
          >
            Remove outliers
          </Button>
        )}
        {issue.kind === "string_whitespace" && issue.column && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onAction(`Trim ${issue.column}`, (r) => trimStrings(r, issue.column!))}
          >
            Trim
          </Button>
        )}
        {issue.kind === "string_casing" && issue.column && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onAction(`Lowercase ${issue.column}`, (r) => normalizeCase(r, issue.column!, "lower"))}
            >
              lower
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onAction(`Title-case ${issue.column}`, (r) => normalizeCase(r, issue.column!, "title"))}
            >
              Title
            </Button>
          </>
        )}
        {(issue.kind === "mixed_types" || issue.kind === "date_inconsistent") && col && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onAction(`Coerce ${col.name}`, (r) => coerceTypes(r, col))}
          >
            Coerce
          </Button>
        )}
      </div>
    </li>
  );
}

function Kpi({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warning" | "good";
}) {
  const color =
    tone === "warning"
      ? "text-warning"
      : tone === "good"
      ? "text-success"
      : "text-foreground";
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={"mt-1 font-mono text-2xl font-semibold " + color}>{value}</p>
    </div>
  );
}