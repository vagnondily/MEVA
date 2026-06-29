import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Plus, Database, MessageSquare, Trash2, LogOut, Menu, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listDatasets, deleteDataset } from "@/lib/datasets.functions";
import { listThreads, createThread, deleteThread } from "@/lib/threads.functions";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { LangSwitcher } from "@/components/lang-switcher";
import logo from "@/assets/meva-logo.png";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);

  const listDs = useServerFn(listDatasets);
  const listTh = useServerFn(listThreads);
  const delDs = useServerFn(deleteDataset);
  const delTh = useServerFn(deleteThread);
  const createTh = useServerFn(createThread);

  const datasets = useQuery({ queryKey: ["datasets"], queryFn: () => listDs() });
  const threads = useQuery({ queryKey: ["threads"], queryFn: () => listTh() });

  const activeDatasetId = useParams({ strict: false }).datasetId as string | undefined;
  const activeThreadId = useParams({ strict: false }).threadId as string | undefined;

  async function onNewChat() {
    try {
      const th = await createTh({ data: { dataset_id: activeDatasetId ?? null } });
      qc.invalidateQueries({ queryKey: ["threads"] });
      nav({ to: "/app/chat/$threadId", params: { threadId: th.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create conversation");
    }
  }

  async function onDeleteDs(id: string) {
    if (!confirm("Delete this dataset?")) return;
    await delDs({ data: { id } });
    qc.invalidateQueries({ queryKey: ["datasets"] });
    if (activeDatasetId === id) nav({ to: "/app/new" });
  }
  async function onDeleteTh(id: string) {
    if (!confirm("Delete this conversation?")) return;
    await delTh({ data: { id } });
    qc.invalidateQueries({ queryKey: ["threads"] });
    if (activeThreadId === id) nav({ to: "/app" });
  }

  async function onSignOut() {
    await supabase.auth.signOut();
    qc.clear();
    nav({ to: "/" });
  }

  return (
    <div className="flex h-screen w-full bg-background">
      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform md:static md:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full md:translate-x-0",
      )}>
        <div className="flex items-center gap-2 border-b border-sidebar-border px-4 py-4">
          <img src={logo} alt="" className="h-7 w-7" width={28} height={28} />
          <Link to="/" className="font-semibold tracking-tight">MEVA <span className="text-primary">AI</span></Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <nav className="mb-4 space-y-1">
            <Link
              to="/app/knowledge"
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent",
                pathname.startsWith("/app/knowledge") && "bg-sidebar-accent font-medium"
              )}
            >
              <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>{t("nav.knowledge")}</span>
            </Link>
          </nav>

          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between px-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("app.datasets")}</h3>
              <Button asChild size="icon-sm" variant="ghost" aria-label={t("app.newDataset")}>
                <Link to="/app/new"><Plus className="h-4 w-4" /></Link>
              </Button>
            </div>
            <ul className="space-y-1">
              {datasets.data?.map((d) => (
                <li key={d.id} className="group relative">
                  <Link
                    to="/app/d/$datasetId"
                    params={{ datasetId: d.id }}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent",
                      activeDatasetId === d.id && "bg-sidebar-accent font-medium"
                    )}
                  >
                    <Database className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{d.name}</span>
                  </Link>
                  <button
                    onClick={() => onDeleteDs(d.id)}
                    className="absolute right-1 top-1.5 hidden rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive group-hover:block"
                    aria-label="Delete dataset"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
              {datasets.data && datasets.data.length === 0 && (
                <li className="px-2 py-1 text-xs text-muted-foreground">{t("app.noDatasets")}</li>
              )}
            </ul>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between px-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("app.conversations")}</h3>
              <Button onClick={onNewChat} size="icon-sm" variant="ghost" aria-label={t("app.newChat")}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <ul className="space-y-1">
              {threads.data?.map((th) => (
                <li key={th.id} className="group relative">
                  <Link
                    to="/app/chat/$threadId"
                    params={{ threadId: th.id }}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent",
                      activeThreadId === th.id && "bg-sidebar-accent font-medium"
                    )}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{th.title}</span>
                  </Link>
                  <button
                    onClick={() => onDeleteTh(th.id)}
                    className="absolute right-1 top-1.5 hidden rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive group-hover:block"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-sidebar-border px-3 py-3">
          <LangSwitcher />
          <Button onClick={onSignOut} size="sm" variant="ghost">
            <LogOut className="mr-1 h-4 w-4" /> {t("nav.signOut")}
          </Button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2 md:hidden">
          <Button size="icon-sm" variant="ghost" onClick={() => setOpen((v) => !v)}>
            <Menu className="h-4 w-4" />
          </Button>
          <span className="font-semibold">MEVA AI</span>
        </div>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}