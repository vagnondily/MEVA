import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateText } from "ai";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const Input = z.object({
  datasetId: z.string().uuid(),
  locale: z.string().default("en"),
});

export const generateReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");
    const { data: ds, error } = await context.supabase
      .from("datasets").select("*").eq("id", data.datasetId).single();
    if (error || !ds) throw new Error(error?.message || "Dataset not found");

    const lang = data.locale.startsWith("fr") ? "French" : "English";
    const prompt = `You are a senior M&E specialist writing a formal evaluation report in ${lang}.
Produce a complete report in MARKDOWN with EXACTLY the following sections (use ## headings):

## Cover
(Project name, period, author = "MEVA AI", date — one short paragraph)

## Executive summary
(5–7 sentences: scope, headline findings with magnitudes, headline recommendation)

## Methodology
(Data sources, sample size, variables analysed, limitations — grounded in the dataset)

## Key findings
(Use bullet lists and small markdown tables. Organise per OECD-DAC criterion when relevant: relevance, effectiveness, efficiency, impact, sustainability)

## Data quality assessment
(Missing values, duplicates, outliers, disaggregation gaps — concrete numbers)

## Recommendations
(4–6 actionable items, each with: action verb, owner suggestion, suggested deadline)

## Annex: indicator summary
(Markdown table: indicator | n | mean | min | max | missing %)

Ground every claim in the dataset statistics below. Do not invent numbers.

Dataset name: ${ds.name}
Rows: ${ds.row_count} · Columns: ${ds.column_count}
Stats JSON:
${JSON.stringify(ds.stats).slice(0, 8000)}

Sample rows JSON:
${JSON.stringify(ds.sample).slice(0, 4000)}`;

    const gateway = createLovableAiGatewayProvider(apiKey);
    try {
      const { text } = await generateText({
        model: gateway("google/gemini-3-flash-preview"),
        prompt,
      });
      return { markdown: text, dataset: { name: ds.name, row_count: ds.row_count, column_count: ds.column_count } };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new Error(`AI Gateway error: ${msg}`);
    }
  });