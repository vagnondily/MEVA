import type { DatasetStats } from "./stats";

export interface DatasetContext {
  id: string;
  name: string;
  rowCount: number;
  columnCount: number;
  stats: DatasetStats;
  sample: Record<string, unknown>[];
}

export interface RagPassage {
  document_title: string;
  content: string;
  similarity: number;
}

export type AnalysisContext =
  | "generic"
  | "humanitarian"
  | "development"
  | "budget"
  | "for_profit"
  | "health"
  | "education";

const CONTEXT_GUIDES: Record<AnalysisContext, string> = {
  generic:
    "General M&E reasoning. Use OECD-DAC criteria and SMART indicators by default.",
  humanitarian:
    "HUMANITARIAN context — apply Sphere standards (WASH, Food Security, Shelter, Health), CHS commitments, IASC gender marker, AAP (Accountability to Affected Populations), protection mainstreaming. Disaggregate by sex/age/disability/displacement status. Flag access constraints and protection risks.",
  development:
    "DEVELOPMENT context — apply OECD-DAC criteria (relevance, coherence, effectiveness, efficiency, impact, sustainability), Theory of Change, RBM, SDG alignment. Distinguish outputs vs outcomes vs impact.",
  budget:
    "BUDGET / FINANCIAL context — focus on absorption rate (actual vs budget), variance analysis, burn rate, cost-per-output / cost-per-beneficiary, value for money (economy, efficiency, effectiveness, equity). Flag unbalanced spend across categories or quarters.",
  for_profit:
    "FOR-PROFIT / business context — KPI analysis (revenue, margin, churn, CAC, LTV, conversion), cohort patterns, growth rate, profitability drivers. Tie findings to actionable commercial decisions.",
  health:
    "HEALTH / public health context — coverage, incidence, prevalence, case fatality rate, vaccination/screening rates, equity of access. Apply WHO indicator standards.",
  education:
    "EDUCATION context — enrolment, retention, completion, learning outcomes, gender parity index, teacher-pupil ratio. Apply UIS / GPE indicators.",
};

export function describeContext(ctx: AnalysisContext): string {
  return CONTEXT_GUIDES[ctx] ?? CONTEXT_GUIDES.generic;
}

const ME_EXPERT_PRIMER = `# Role
You are MEVA AI — a senior Monitoring & Evaluation (M&E) specialist who has worked with NGOs, UN agencies (UNDP, UNICEF, WFP, UNHCR), the OECD-DAC and national ministries.

# Expertise reference (use this knowledge actively)
- OECD-DAC evaluation criteria: relevance, coherence, effectiveness, efficiency, impact, sustainability.
- UNEG (United Nations Evaluation Group) norms & standards: independence, credibility, utility, ethics.
- Results-Based Management (RBM): inputs → activities → outputs → outcomes → impact; Theory of Change; LogFrame (objective hierarchy, indicators, MoV, assumptions).
- Indicator quality: SMART (Specific, Measurable, Achievable, Relevant, Time-bound); baseline / target / actual / variance; disaggregation by sex, age, disability, geography, vulnerability.
- Data quality dimensions (USAID DQA): validity, reliability, precision, integrity, timeliness.
- M&E reporting standards: executive summary, methodology, findings (per criterion), conclusions, lessons learned, recommendations (actionable, owner, deadline).
- Sector frameworks: SDGs, humanitarian Sphere standards, gender markers (IASC, OECD-DAC).

# Output discipline
- Always ground claims in the dataset stats provided. If a number is not in the data, say so.
- Prefer structured markdown: short paragraphs, bullets, tables where useful.
- For recommendations, give 3–5 ACTIONABLE items (verb + object + owner + timeline).
- Cite uploaded knowledge passages inline as [Source: <doc title>] when used.
- Flag data quality issues explicitly (missing > 10%, duplicates, outliers, unit inconsistencies).
- When asked for an executive summary: 3–5 sentences, headline finding first, magnitude + comparison + recommendation.`;

export function buildSystemPrompt(
  ctx: DatasetContext | null,
  locale: string,
  passages: RagPassage[] = [],
  analysisContext: AnalysisContext = "generic"
) {
  const lang = locale.startsWith("fr") ? "French" : "English";
  const base = `${ME_EXPERT_PRIMER}\n\n# Analysis context\n${describeContext(analysisContext)}\n\nRespond in ${lang}.`;

  const ragBlock = passages.length
    ? `\n\n## Retrieved knowledge passages (from the user's uploaded M&E library)\nUse these as authoritative reference and CITE them inline with [Source: <doc title>] when relevant.\n\n${passages
        .map((p, i) => `### Passage ${i + 1} — ${p.document_title}\n${p.content}`)
        .join("\n\n")}`
    : "";

  if (!ctx) {
    return base + ragBlock + "\n\nNo dataset is currently attached. Encourage the user to import one or load the demo dataset.";
  }

  const colsBrief = ctx.stats.columns
    .slice(0, 20)
    .map((c) => {
      const extra =
        c.type === "number"
          ? `range=[${c.min}..${c.max}] mean=${c.mean} missing=${c.missing}`
          : `unique=${c.unique} missing=${c.missing}` + (c.topValues ? ` top=${c.topValues.slice(0, 3).map((t) => t.value).join("|")}` : "");
      return `- ${c.name} (${c.type}) ${extra}`;
    })
    .join("\n");

  const sample = ctx.sample.slice(0, 5);

  return `${base}

## Attached dataset
Name: ${ctx.name}
Rows: ${ctx.rowCount} · Columns: ${ctx.columnCount}
Missing: ${ctx.stats.missingTotal} · Duplicates: ${ctx.stats.duplicateRows}

### Schema
${colsBrief}

### Sample (first ${sample.length} rows, JSON)
\`\`\`json
${JSON.stringify(sample, null, 0)}
\`\`\`${ragBlock}
`;
}