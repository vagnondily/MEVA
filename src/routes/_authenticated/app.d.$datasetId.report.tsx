import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { FileText, FileDown, RefreshCw, Sparkles, FileCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateReport } from "@/lib/reports.functions";
import { getDataset } from "@/lib/datasets.functions";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  downloadPdfFromMarkdown,
  downloadDocxFromMarkdown,
  downloadHtmlFile,
  downloadPdfFromElement,
} from "@/lib/file-export";
import { buildInfographicHtml, type ReportTemplate } from "@/lib/infographic-report";
import type { DatasetStats } from "@/lib/stats";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/d/$datasetId/report")({
  component: ReportPage,
});

function ReportPage() {
  const { datasetId } = Route.useParams();
  const { t, i18n } = useTranslation();
  const getDs = useServerFn(getDataset);
  const gen = useServerFn(generateReport);
  const ds = useQuery({ queryKey: ["dataset", datasetId], queryFn: () => getDs({ data: { id: datasetId } }) });
  const [md, setMd] = useState<string>("");
  const [template, setTemplate] = useState<ReportTemplate>("project_budget");
  const [mode, setMode] = useState<"infographic" | "narrative">("infographic");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [iframeHeight, setIframeHeight] = useState(1100);

  const m = useMutation({
    mutationFn: () => gen({ data: { datasetId, locale: i18n.language || "en" } }),
    onSuccess: (res) => setMd(res.markdown),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const title = ds.data?.name ? `MEVA AI — ${ds.data.name}` : "MEVA AI report";

  const infographicHtml = ds.data
    ? buildInfographicHtml({
        template,
        datasetName: ds.data.name,
        rowCount: ds.data.row_count,
        columnCount: ds.data.column_count,
        stats: ds.data.stats as unknown as DatasetStats,
        sample: (ds.data.sample ?? []) as Record<string, unknown>[],
        narrativeMarkdown: md || undefined,
        locale: i18n.language || "en",
      })
    : "";

  useEffect(() => {
    const f = iframeRef.current;
    if (!f || !infographicHtml) return;
    f.srcdoc = infographicHtml;
    const onLoad = () => {
      try {
        const doc = f.contentDocument;
        if (doc?.body) setIframeHeight(doc.body.scrollHeight + 40);
      } catch {
        /* ignore */
      }
    };
    f.addEventListener("load", onLoad);
    return () => f.removeEventListener("load", onLoad);
  }, [infographicHtml]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <FileText className="h-6 w-6 text-primary" /> {t("report.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("report.sub")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === "narrative" && md ? (
            <>
              <Button onClick={() => m.mutate()} variant="ghost" disabled={m.isPending}>
                <RefreshCw className={"mr-2 h-4 w-4 " + (m.isPending ? "animate-spin" : "")} />
                {t("report.regenerate")}
              </Button>
              <Button onClick={() => downloadPdfFromMarkdown(title, md, `${title}.pdf`)} variant="outline">
                <FileDown className="mr-2 h-4 w-4" /> {t("report.downloadPdf")}
              </Button>
              <Button onClick={() => void downloadDocxFromMarkdown(title, md, `${title}.docx`)}>
                <FileDown className="mr-2 h-4 w-4" /> {t("report.downloadDocx")}
              </Button>
            </>
          ) : mode === "infographic" ? (
            <>
              <Button onClick={() => m.mutate()} variant="ghost" disabled={m.isPending}>
                <Sparkles className={"mr-2 h-4 w-4 " + (m.isPending ? "animate-spin" : "")} />
                {md ? t("report.regenerateAi") : t("report.enrichWithAi")}
              </Button>
              <Button
                variant="outline"
                onClick={() => downloadHtmlFile(`${title}.html`, infographicHtml)}
              >
                <FileCode className="mr-2 h-4 w-4" /> HTML
              </Button>
              <Button
                onClick={async () => {
                  const node = iframeRef.current?.contentDocument?.body;
                  if (!node) {
                    toast.error("Preview not ready yet");
                    return;
                  }
                  try {
                    await downloadPdfFromElement(node as unknown as HTMLElement, `${title}.pdf`);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "PDF export failed");
                  }
                }}
              >
                <FileDown className="mr-2 h-4 w-4" /> PDF
              </Button>
            </>
          ) : (
            <Button onClick={() => m.mutate()} disabled={m.isPending}>
              <Sparkles className="mr-2 h-4 w-4" /> {t("report.generate")}
            </Button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1 text-sm">
          <button
            onClick={() => setMode("infographic")}
            className={"rounded-md px-3 py-1 " + (mode === "infographic" ? "bg-background shadow-sm font-medium" : "text-muted-foreground")}
          >
            {t("report.infographic")}
          </button>
          <button
            onClick={() => setMode("narrative")}
            className={"rounded-md px-3 py-1 " + (mode === "narrative" ? "bg-background shadow-sm font-medium" : "text-muted-foreground")}
          >
            {t("report.narrative")}
          </button>
        </div>
        {mode === "infographic" && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("report.template")}</span>
            {([
              ["humanitarian", "Humanitarian"],
              ["project_budget", "Projet / Budget"],
              ["impact_results", "Impact / Résultats"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTemplate(id)}
                className={
                  "rounded-md border px-2.5 py-1 " +
                  (template === id ? "border-primary bg-primary/10 text-primary font-medium" : "border-border text-muted-foreground hover:border-primary/50")
                }
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="rounded-xl border border-border bg-card p-6">
        {m.isPending && mode === "narrative" ? (
          <Shimmer>{t("report.loading")}</Shimmer>
        ) : mode === "narrative" && md ? (
          <article className="prose prose-sm max-w-none dark:prose-invert prose-headings:font-semibold prose-h2:mt-6 prose-h2:text-base prose-h2:text-primary">
            <ReactMarkdown>{md}</ReactMarkdown>
          </article>
        ) : mode === "infographic" && ds.data ? (
          <div className="overflow-auto rounded-lg bg-slate-100 p-4">
            <iframe
              ref={iframeRef}
              title="Infographic preview"
              className="mx-auto block rounded-md bg-white shadow"
              style={{ width: 820, height: iframeHeight, border: 0 }}
            />
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Click "{t("report.generate")}" to draft a complete M&E report from this dataset.
          </p>
        )}
      </section>
    </div>
  );
}