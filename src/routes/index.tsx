import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { initI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LangSwitcher } from "@/components/lang-switcher";
import logo from "@/assets/meva-logo.png";
import { ArrowRight, Database, MessageSquare, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MEVA AI — Your M&E Copilot for project monitoring & evaluation" },
      { name: "description", content: "Upload project data (CSV, Excel, JSON), get AI insights, chat with an M&E copilot. Built for NGOs, UN agencies and ministries." },
      { property: "og:title", content: "MEVA AI — Your M&E Copilot" },
      { property: "og:description", content: "Turn raw project data into M&E decisions with an AI copilot." },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => { initI18n(); }, []);
  const { t } = useTranslation();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setSignedIn(!!data.user));
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <img src={logo} alt="MEVA AI" width={32} height={32} className="h-8 w-8" />
            <span className="font-semibold tracking-tight">MEVA <span className="text-primary">AI</span></span>
          </div>
          <div className="flex items-center gap-3">
            <LangSwitcher />
            {signedIn ? (
              <Button asChild size="sm"><Link to="/app">{t("nav.dashboard")}</Link></Button>
            ) : (
              <>
                <Button asChild size="sm" variant="ghost"><Link to="/auth">{t("nav.signIn")}</Link></Button>
                <Button asChild size="sm"><Link to="/auth">{t("nav.getStarted")}</Link></Button>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-success" /> {t("brand.tagline")}
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">
            {t("landing.hero1")}{" "}
            <span className="text-primary">{t("landing.hero2")}</span>
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-muted-foreground">{t("landing.sub")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/auth">{t("landing.cta")} <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/auth">{t("landing.ctaDemo")}</Link></Button>
          </div>
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-3">
          {[
            { icon: Database, key: "f1" },
            { icon: Sparkles, key: "f2" },
            { icon: MessageSquare, key: "f3" },
          ].map(({ icon: Icon, key }) => (
            <div key={key} className="rounded-xl border border-border bg-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold">{t(`landing.${key}Title`)}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t(`landing.${key}Body`)}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} MEVA AI — built for M&E professionals.
        </div>
      </footer>
    </div>
  );
}
