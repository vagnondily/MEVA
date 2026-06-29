import type { DatasetStats } from "./stats";
import { aggregateBy, pickChartCandidates } from "./stats";

export type ReportTemplate = "humanitarian" | "project_budget" | "impact_results";

interface TemplateTheme {
  name: string;
  primary: string;
  primarySoft: string;
  accent: string;
  ink: string;
  paper: string;
  badge: string;
  intro: string;
  pillarTitles: string[];
}

const THEMES: Record<ReportTemplate, TemplateTheme> = {
  humanitarian: {
    name: "Humanitarian Response",
    primary: "#0F766E",
    primarySoft: "#CCFBF1",
    accent: "#F59E0B",
    ink: "#0F172A",
    paper: "#FFFFFF",
    badge: "Sphere · IASC · OCHA",
    intro:
      "Programme humanitaire — analyse de couverture, qualité de l'assistance et redevabilité envers les populations affectées.",
    pillarTitles: ["Couverture & accès", "Qualité & protection", "Redevabilité (AAP)"],
  },
  project_budget: {
    name: "Project & Budget",
    primary: "#1E3A8A",
    primarySoft: "#DBEAFE",
    accent: "#F97316",
    ink: "#0B1220",
    paper: "#FFFFFF",
    badge: "OECD-DAC · RBM · IFRS",
    intro:
      "Performance projet & exécution budgétaire — efficience, taux d'absorption, écarts plan vs réel.",
    pillarTitles: ["Exécution budgétaire", "Résultats opérationnels", "Risques & contrôles"],
  },
  impact_results: {
    name: "Impact & Results",
    primary: "#6D28D9",
    primarySoft: "#EDE9FE",
    accent: "#10B981",
    ink: "#111827",
    paper: "#FFFFFF",
    badge: "SDG · ToC · UNEG",
    intro:
      "Cadre de résultats — atteinte des outcomes, contribution à l'impact, leçons apprises.",
    pillarTitles: ["Outputs livrés", "Outcomes atteints", "Vers l'impact"],
  },
};

export interface InfographicInput {
  template: ReportTemplate;
  datasetName: string;
  rowCount: number;
  columnCount: number;
  stats: DatasetStats;
  sample: Record<string, unknown>[];
  /** Pre-generated narrative markdown (executive summary, findings, recommendations). */
  narrativeMarkdown?: string;
  locale?: string;
  author?: string;
}

function mdToHtml(md: string): string {
  // very light markdown → HTML for narrative blocks
  const lines = md.split(/\r?\n/);
  const html: string[] = [];
  let inList = false;
  const close = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^##\s+/.test(line)) {
      close();
      html.push(`<h3>${esc(line.replace(/^##\s+/, ""))}</h3>`);
    } else if (/^#\s+/.test(line)) {
      close();
      html.push(`<h2>${esc(line.replace(/^#\s+/, ""))}</h2>`);
    } else if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) {
        html.push('<ul class="bullets">');
        inList = true;
      }
      html.push(`<li>${esc(line.replace(/^\s*[-*]\s+/, ""))}</li>`);
    } else if (!line.trim()) {
      close();
      html.push("");
    } else {
      close();
      html.push(`<p>${esc(line)}</p>`);
    }
  }
  close();
  return html.join("\n");
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function svgBarChart(
  data: { name: string; value: number }[],
  color: string,
  width = 640,
  height = 240
): string {
  if (!data.length) return "";
  const max = Math.max(...data.map((d) => d.value), 1);
  const padL = 90, padR = 16, padT = 12, padB = 36;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const barH = innerH / data.length - 6;
  const bars = data
    .slice(0, 10)
    .map((d, i) => {
      const w = (d.value / max) * innerW;
      const y = padT + i * (barH + 6);
      return `
        <g>
          <rect x="${padL}" y="${y}" width="${w}" height="${barH}" rx="3" fill="${color}" opacity="0.9"/>
          <text x="${padL - 6}" y="${y + barH / 2 + 4}" text-anchor="end" font-size="11" fill="#475569">${esc(
        truncate(d.name, 18)
      )}</text>
          <text x="${padL + w + 4}" y="${y + barH / 2 + 4}" font-size="11" fill="#0f172a" font-weight="600">${fmtNum(d.value)}</text>
        </g>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" width="100%" height="${height}">${bars}</svg>`;
}

function svgDonut(
  data: { name: string; value: number }[],
  palette: string[],
  size = 220
): string {
  const total = data.reduce((a, b) => a + b.value, 0) || 1;
  const cx = size / 2, cy = size / 2, r = size / 2 - 8, ir = r * 0.55;
  let angle = -Math.PI / 2;
  const slices = data
    .slice(0, 6)
    .map((d, i) => {
      const a = (d.value / total) * Math.PI * 2;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      const x2 = cx + r * Math.cos(angle + a);
      const y2 = cy + r * Math.sin(angle + a);
      const xi2 = cx + ir * Math.cos(angle + a);
      const yi2 = cy + ir * Math.sin(angle + a);
      const xi1 = cx + ir * Math.cos(angle);
      const yi1 = cy + ir * Math.sin(angle);
      const large = a > Math.PI ? 1 : 0;
      const path = `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${xi2} ${yi2} A ${ir} ${ir} 0 ${large} 0 ${xi1} ${yi1} Z`;
      angle += a;
      return `<path d="${path}" fill="${palette[i % palette.length]}"/>`;
    })
    .join("");
  const legend = data
    .slice(0, 6)
    .map(
      (d, i) =>
        `<div class="lg-row"><span class="lg-dot" style="background:${palette[i % palette.length]}"></span><span class="lg-label">${esc(
          truncate(d.name, 22)
        )}</span><span class="lg-val">${fmtNum(d.value)}</span></div>`
    )
    .join("");
  return `<div class="donut-wrap">
    <svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${slices}<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="13" fill="#475569">Total</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="18" font-weight="700" fill="#0f172a">${fmtNum(total)}</text></svg>
    <div class="lg">${legend}</div>
  </div>`;
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (Math.abs(n) >= 1_000) return (n / 1_000).toFixed(1) + "k";
  return Math.round(n * 100) / 100 + "";
}
function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

/** Build a standalone, print-ready, infographic HTML document. */
export function buildInfographicHtml(input: InfographicInput): string {
  const theme = THEMES[input.template];
  const { categoricals, numerics } = pickChartCandidates(input.stats);

  const cat = categoricals[0];
  const num = numerics[0];
  const aggA = cat && num ? aggregateBy(input.sample, cat.name, num.name, "avg").slice(0, 10) : [];
  const aggB =
    cat && numerics[1]
      ? aggregateBy(input.sample, cat.name, numerics[1].name, "sum").slice(0, 8)
      : [];

  const palette = [theme.primary, theme.accent, "#3B82F6", "#EC4899", "#22C55E", "#A855F7"];

  const missingPct = input.stats.rowCount
    ? (input.stats.missingTotal / (input.stats.rowCount * Math.max(input.stats.columnCount, 1))) * 100
    : 0;

  const completeness = Math.max(0, 100 - missingPct);

  const indicatorRows = input.stats.columns
    .filter((c) => c.type === "number")
    .slice(0, 8)
    .map(
      (c) => `<tr>
        <td>${esc(c.name)}</td>
        <td>${c.missing}</td>
        <td>${fmtNum(c.min ?? 0)}</td>
        <td>${fmtNum(c.mean ?? 0)}</td>
        <td>${fmtNum(c.max ?? 0)}</td>
      </tr>`
    )
    .join("");

  const narrative = input.narrativeMarkdown ? mdToHtml(input.narrativeMarkdown) : "";
  const date = new Date().toLocaleDateString(input.locale === "fr" ? "fr-FR" : "en-GB", {
    day: "2-digit", month: "long", year: "numeric",
  });

  return `<!DOCTYPE html>
<html lang="${input.locale === "fr" ? "fr" : "en"}">
<head>
<meta charset="utf-8"/>
<title>${esc(input.datasetName)} — MEVA AI</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:'Inter',system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:${theme.ink};background:#F8FAFC;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .page{max-width:820px;margin:0 auto;padding:48px 56px;background:${theme.paper};box-shadow:0 1px 3px rgba(0,0,0,.06);}
  @media print { body{background:#fff} .page{box-shadow:none;margin:0;max-width:none} .pb{page-break-after:always} }
  .cover{position:relative;border-radius:18px;padding:42px 36px;color:#fff;background:linear-gradient(135deg, ${theme.primary} 0%, ${shade(theme.primary, -15)} 100%);overflow:hidden;margin-bottom:32px}
  .cover::before{content:'';position:absolute;right:-80px;top:-80px;width:260px;height:260px;border-radius:50%;background:${theme.accent};opacity:.18}
  .cover::after{content:'';position:absolute;right:60px;bottom:-40px;width:120px;height:120px;border-radius:50%;background:#fff;opacity:.08}
  .cover .eyebrow{font-size:11px;letter-spacing:.18em;text-transform:uppercase;opacity:.85}
  .cover h1{font-size:34px;line-height:1.15;margin:10px 0 14px;font-weight:700;letter-spacing:-0.02em}
  .cover p{margin:0;opacity:.92;max-width:560px;font-size:14px}
  .cover .meta{display:flex;gap:18px;margin-top:22px;font-size:12px;opacity:.9}
  .cover .meta b{font-weight:600;opacity:1}
  .badge{display:inline-block;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.18);font-size:11px;letter-spacing:.08em}
  h2.section{margin:36px 0 14px;font-size:18px;font-weight:700;letter-spacing:-0.01em;display:flex;align-items:center;gap:10px}
  h2.section::before{content:'';width:6px;height:18px;background:${theme.primary};border-radius:3px;display:inline-block}
  h3{margin:18px 0 6px;font-size:14px;color:${theme.primary};font-weight:600;text-transform:uppercase;letter-spacing:.05em}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0 8px}
  .kpi{padding:16px;border-radius:14px;background:${theme.primarySoft};border:1px solid ${shade(theme.primary, 35)}}
  .kpi .l{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:${shade(theme.ink, 30)}}
  .kpi .v{font-size:24px;font-weight:700;margin-top:4px;color:${theme.ink}}
  .kpi .s{font-size:11px;color:#64748B;margin-top:2px}
  .grid2{display:grid;grid-template-columns:1.4fr 1fr;gap:18px;margin-top:10px}
  .card{padding:18px;border:1px solid #E2E8F0;border-radius:14px;background:#fff}
  .pillars{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:10px 0}
  .pillar{padding:16px;border-radius:14px;border:1px solid #E2E8F0;background:#fff;position:relative;overflow:hidden}
  .pillar::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:${theme.primary}}
  .pillar h4{margin:0 0 4px;font-size:13px;font-weight:700;color:${theme.primary}}
  .pillar p{margin:0;font-size:12px;color:#475569;line-height:1.5}
  table{width:100%;border-collapse:collapse;font-size:12px;margin-top:6px}
  th{text-align:left;background:${theme.primarySoft};color:${shade(theme.primary, -10)};padding:8px;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.04em}
  td{padding:8px;border-bottom:1px solid #F1F5F9}
  .quote{margin:18px 0;padding:16px 18px;border-radius:12px;background:${theme.primarySoft};border-left:4px solid ${theme.primary};font-size:13px;color:${shade(theme.ink, 15)};font-style:italic}
  .donut-wrap{display:flex;align-items:center;gap:18px}
  .lg{flex:1}
  .lg-row{display:flex;align-items:center;gap:8px;padding:4px 0;font-size:12px;border-bottom:1px dashed #E2E8F0}
  .lg-dot{width:10px;height:10px;border-radius:3px;display:inline-block}
  .lg-label{flex:1;color:#334155}
  .lg-val{font-weight:600;color:${theme.ink}}
  .bullets{margin:6px 0;padding-left:18px}
  .bullets li{margin:3px 0;font-size:13px;color:#334155}
  .narrative h2{font-size:16px;margin:18px 0 6px;color:${theme.primary}}
  .narrative h3{text-transform:none;letter-spacing:0;font-size:14px;color:${theme.primary};margin-top:14px}
  .narrative p{font-size:13px;line-height:1.6;color:#334155;margin:6px 0}
  .footer{margin-top:42px;padding-top:18px;border-top:1px solid #E2E8F0;display:flex;justify-content:space-between;font-size:11px;color:#64748B}
  .footer .brand{font-weight:700;color:${theme.primary}}
  .pillgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:6px}
  .pill{padding:10px 12px;border-radius:10px;background:#F8FAFC;border:1px solid #E2E8F0;font-size:12px}
  .pill b{display:block;color:${theme.primary};font-size:11px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:2px}
</style>
</head>
<body>
<div class="page">

  <section class="cover">
    <span class="badge">${esc(theme.badge)}</span>
    <h1>${esc(input.datasetName)}</h1>
    <p>${esc(theme.intro)}</p>
    <div class="meta">
      <span><b>${input.rowCount.toLocaleString()}</b> observations</span>
      <span><b>${input.columnCount}</b> indicateurs</span>
      <span><b>${date}</b></span>
      <span>Auteur · <b>${esc(input.author || "MEVA AI")}</b></span>
    </div>
  </section>

  <h2 class="section">Tableau de bord exécutif</h2>
  <div class="kpis">
    <div class="kpi"><div class="l">Observations</div><div class="v">${input.rowCount.toLocaleString()}</div><div class="s">Lignes analysées</div></div>
    <div class="kpi"><div class="l">Indicateurs</div><div class="v">${input.columnCount}</div><div class="s">Colonnes</div></div>
    <div class="kpi"><div class="l">Complétude</div><div class="v">${completeness.toFixed(1)}%</div><div class="s">Qualité des données</div></div>
    <div class="kpi"><div class="l">Doublons</div><div class="v">${input.stats.duplicateRows}</div><div class="s">Lignes dupliquées</div></div>
  </div>

  <div class="pillars">
    ${theme.pillarTitles
      .map(
        (p, i) => `<div class="pillar">
      <h4>Pilier ${i + 1}</h4><p>${esc(p)}</p>
    </div>`
      )
      .join("")}
  </div>

  ${
    aggA.length
      ? `<h2 class="section">${esc(num?.name ?? "Indicateur")} par ${esc(cat?.name ?? "catégorie")}</h2>
    <div class="grid2">
      <div class="card">${svgBarChart(aggA, theme.primary)}</div>
      <div class="card">${aggB.length ? svgDonut(aggB, palette) : '<div style="color:#64748B;font-size:12px">Pas de second indicateur pertinent disponible.</div>'}</div>
    </div>`
      : ""
  }

  ${
    narrative
      ? `<h2 class="section">Analyse & recommandations</h2><div class="narrative">${narrative}</div>`
      : ""
  }

  <h2 class="section">Annexe — Synthèse des indicateurs</h2>
  <table>
    <thead><tr><th>Indicateur</th><th>Manquants</th><th>Min</th><th>Moyenne</th><th>Max</th></tr></thead>
    <tbody>${indicatorRows || '<tr><td colspan="5" style="color:#64748B">Aucun indicateur numérique.</td></tr>'}</tbody>
  </table>

  <div class="quote">"Les données ne valent que par les décisions qu'elles éclairent." — un rapport M&E n'est utile que s'il déclenche une action concrète et redevable.</div>

  <div class="footer">
    <span><span class="brand">MEVA AI</span> · M&E Copilot</span>
    <span>Généré le ${date}</span>
  </div>
</div>
</body>
</html>`;
}

/** Lighten/darken a hex color by percentage. */
function shade(hex: string, percent: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const adj = (c: number) =>
    Math.max(0, Math.min(255, Math.round(c + (percent / 100) * 255)));
  const out = [adj(r), adj(g), adj(b)]
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("");
  return "#" + out;
}