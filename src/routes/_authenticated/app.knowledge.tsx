import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { BookOpen, Trash2, Upload, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  listKnowledgeDocs,
  ingestKnowledgeDoc,
  deleteKnowledgeDoc,
} from "@/lib/knowledge.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/knowledge")({
  component: KnowledgePage,
});

async function fileToText(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "txt" || ext === "md") return await file.text();
  if (ext === "docx") {
    const mod = (await import(/* @vite-ignore */ "mammoth/mammoth.browser" as string)) as unknown as {
      extractRawText: (i: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
    const buf = await file.arrayBuffer();
    const res = await mod.extractRawText({ arrayBuffer: buf });
    return res.value;
  }
  if (ext === "pdf") {
    const pdfjs = (await import("pdfjs-dist")) as unknown as {
      getDocument: (src: { data: ArrayBuffer; disableWorker?: boolean }) => {
        promise: Promise<{
          numPages: number;
          getPage: (n: number) => Promise<{
            getTextContent: () => Promise<{ items: Array<{ str: string }> }>;
          }>;
        }>;
      };
      GlobalWorkerOptions: { workerSrc: string };
    };
    pdfjs.GlobalWorkerOptions.workerSrc = "";
    const buf = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: buf, disableWorker: true }).promise;
    let out = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      out += content.items.map((it) => it.str).join(" ") + "\n\n";
    }
    return out;
  }
  throw new Error(`Unsupported file type: .${ext} (use PDF, DOCX or TXT)`);
}

function KnowledgePage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const list = useServerFn(listKnowledgeDocs);
  const ingest = useServerFn(ingestKnowledgeDoc);
  const del = useServerFn(deleteKnowledgeDoc);
  const docs = useQuery({ queryKey: ["knowledge"], queryFn: () => list() });
  const inputRef = useRef<HTMLInputElement>(null);

  const m = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 5 * 1024 * 1024) throw new Error("File too large (max 5 MB)");
      const text = await fileToText(file);
      if (text.length < 50) throw new Error("Document looks empty after extraction.");
      return ingest({
        data: {
          title: file.name.replace(/\.[^.]+$/, ""),
          source_type: file.name.split(".").pop() ?? "txt",
          text: text.slice(0, 2_000_000),
        },
      });
    },
    onSuccess: () => {
      toast.success("Document indexed");
      qc.invalidateQueries({ queryKey: ["knowledge"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Indexing failed"),
  });

  const [drag, setDrag] = useState(false);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-8">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <BookOpen className="h-6 w-6 text-primary" /> {t("knowledge.title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("knowledge.sub")}</p>
      </header>

      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault(); setDrag(false);
          const f = e.dataTransfer.files[0];
          if (f) m.mutate(f);
        }}
        className={
          "cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors " +
          (drag ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40")
        }
      >
        <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
        <p className="mt-3 text-sm font-medium">
          {m.isPending ? t("knowledge.ingesting") : t("knowledge.drop")}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) m.mutate(f);
            e.target.value = "";
          }}
        />
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        {docs.data && docs.data.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("knowledge.empty")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {docs.data?.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-2 py-3">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.source_type.toUpperCase()} · {d.chunk_count} {t("knowledge.chunks")} ·{" "}
                    <span className={d.status === "ready" ? "text-success" : d.status === "error" ? "text-destructive" : ""}>
                      {d.status}
                    </span>
                    {d.error ? ` — ${d.error}` : ""}
                  </p>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!confirm("Delete this document?")) return;
                    await del({ data: { id: d.id } });
                    qc.invalidateQueries({ queryKey: ["knowledge"] });
                  }}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}