import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AnalysisContext } from "@/lib/dataset-context";

const STORAGE_KEY = "meva.analysisContext";

const OPTIONS: { id: AnalysisContext; emoji: string; key: string }[] = [
  { id: "generic", emoji: "🌐", key: "context.generic" },
  { id: "humanitarian", emoji: "⛑️", key: "context.humanitarian" },
  { id: "development", emoji: "🌱", key: "context.development" },
  { id: "budget", emoji: "💰", key: "context.budget" },
  { id: "for_profit", emoji: "📈", key: "context.for_profit" },
  { id: "health", emoji: "🏥", key: "context.health" },
  { id: "education", emoji: "🎓", key: "context.education" },
];

export function AnalysisContextSelect({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const [value, setValue] = useState<AnalysisContext>("generic");
  useEffect(() => {
    const v = (typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY)) as
      | AnalysisContext
      | null;
    if (v) setValue(v);
  }, []);
  function update(v: AnalysisContext) {
    setValue(v);
    try {
      localStorage.setItem(STORAGE_KEY, v);
    } catch {
      /* ignore */
    }
  }
  return (
    <div className={"flex items-center gap-2 " + (compact ? "text-xs" : "text-sm")}>
      <span className="text-muted-foreground">{t("context.label")}</span>
      <select
        value={value}
        onChange={(e) => update(e.target.value as AnalysisContext)}
        className="rounded-md border border-border bg-background px-2 py-1 text-sm focus:border-primary focus:outline-none"
      >
        {OPTIONS.map((o) => (
          <option key={o.id} value={o.id}>
            {o.emoji}  {t(o.key)}
          </option>
        ))}
      </select>
    </div>
  );
}