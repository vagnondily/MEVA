import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Upload, FileSpreadsheet, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { computeStats } from "@/lib/stats";
import { saveDataset } from "@/lib/datasets.functions";
import { generateDemoDataset } from "@/lib/sample-dataset";

function detectFormat(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "csv") return "csv";
  if (ext === "xlsx" || ext === "xls") return "excel";
  if (ext === "json") return "json";
  if (ext === "sav") return "spss";
  return ext;
}

async function parseFile(file: File): Promise<Record<string, unknown>[]> {
  const fmt = detectFormat(file.name);
  if (fmt === "csv") {
    return new Promise((resolve, reject) => {
      Papa.parse<Record<string, unknown>>(file, {
        header: true, dynamicTyping: true, skipEmptyLines: true,
        complete: (res) => resolve(res.data),
        error: reject,
      });
    });
  }
  if (fmt === "excel") {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { defval: null }) as Record<string, unknown>[];
  }
  if (fmt === "json") {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed;
    throw new Error("JSON must be an array of objects");
  }
  if (fmt === "spss") {
    throw new Error("SPSS (.sav) is not yet supported — please export as CSV or Excel");
  }
  throw new Error(`Unsupported format: ${fmt}`);
}

export function DatasetUploader() {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const save = useServerFn(saveDataset);
  const qc = useQueryClient();
  const nav = useNavigate();

  async function handleRows(name: string, format: string, rows: Record<string, unknown>[]) {
    if (rows.length === 0) throw new Error("Empty file");
    const stats = computeStats(rows);
    const sample = rows.slice(0, 50);
    const saved = await save({
      data: {
        name, source_format: format,
        row_count: stats.rowCount,
        column_count: stats.columnCount,
        columns: stats.columns,
        sample,
        stats,
      },
    });
    qc.invalidateQueries({ queryKey: ["datasets"] });
    toast.success(`Imported ${stats.rowCount} rows · ${stats.columnCount} columns`);
    nav({ to: "/app/d/$datasetId", params: { datasetId: saved.id } });
  }

  async function onFile(file: File) {
    setLoading(true);
    try {
      const rows = await parseFile(file);
      await handleRows(file.name.replace(/\.[^.]+$/, ""), detectFormat(file.name), rows);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  async function onDemo() {
    setLoading(true);
    try {
      const rows = generateDemoDataset();
      await handleRows("Demo M&E dataset", "demo", rows);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault(); setDragOver(false);
          const f = e.dataTransfer.files[0];
          if (f) void onFile(f);
        }}
        className={
          "cursor-pointer rounded-xl border-2 border-dashed p-12 text-center transition-colors " +
          (dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40")
        }
      >
        <Upload className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="mt-4 text-sm font-medium">{loading ? t("upload.importing") : t("upload.drop")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("upload.accepted")}</p>
        <p className="mt-3 text-xs text-muted-foreground">{t("upload.spssNote")}</p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
            e.target.value = "";
          }}
        />
      </div>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">OR</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <Button onClick={onDemo} disabled={loading} variant="outline" className="w-full">
        <FileSpreadsheet className="mr-2 h-4 w-4" />
        {t("upload.loadDemo")}
        <Sparkles className="ml-auto h-4 w-4 text-primary" />
      </Button>
    </div>
  );
}