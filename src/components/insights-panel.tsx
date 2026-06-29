import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { Sparkles, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateInsights } from "@/lib/datasets.functions";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { toast } from "sonner";

export function InsightsPanel({ datasetId, initialMarkdown }: { datasetId: string; initialMarkdown?: string | null }) {
  const { t, i18n } = useTranslation();
  const [markdown, setMarkdown] = useState<string | null>(initialMarkdown ?? null);
  const gen = useServerFn(generateInsights);
  const m = useMutation({
    mutationFn: () => gen({ data: { datasetId, locale: i18n.language || "en" } }),
    onSuccess: (res) => setMarkdown(res.markdown),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to generate insights"),
  });

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="font-semibold">{t("explorer.insights")}</h2>
        </div>
        {markdown && (
          <Button size="sm" variant="ghost" disabled={m.isPending} onClick={() => m.mutate()}>
            <RefreshCw className={"mr-1 h-3.5 w-3.5 " + (m.isPending ? "animate-spin" : "")} />
            Regenerate
          </Button>
        )}
      </div>

      {m.isPending ? (
        <Shimmer>{t("app.loadingInsights")}</Shimmer>
      ) : markdown ? (
        <div className="prose prose-sm max-w-none dark:prose-invert prose-headings:font-semibold prose-h2:mt-4 prose-h2:text-base">
          <ReactMarkdown>{markdown}</ReactMarkdown>
        </div>
      ) : (
        <div>
          <p className="text-sm text-muted-foreground">Get an AI-generated executive summary, key findings, data quality flags and M&amp;E recommendations.</p>
          <Button onClick={() => m.mutate()} className="mt-4" disabled={m.isPending}>
            <Sparkles className="mr-2 h-4 w-4" /> Generate insights
          </Button>
        </div>
      )}
    </section>
  );
}