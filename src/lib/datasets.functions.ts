import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { generateText } from "ai";

const SaveInput = z.object({
  name: z.string().min(1).max(200),
  source_format: z.string().min(1).max(20),
  row_count: z.number().int().nonnegative(),
  column_count: z.number().int().nonnegative(),
  columns: z.array(z.any()),
  sample: z.array(z.record(z.string(), z.any())),
  stats: z.record(z.string(), z.any()),
});

export const saveDataset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SaveInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("datasets")
      .insert({ ...data, user_id: userId })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const listDatasets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("datasets")
      .select("id, name, source_format, row_count, column_count, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const getDataset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("datasets")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteDataset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("datasets").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const InsightsInput = z.object({
  datasetId: z.string().uuid(),
  locale: z.string().default("en"),
});

export const generateInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InsightsInput.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY missing");
    const { data: ds, error } = await context.supabase
      .from("datasets").select("*").eq("id", data.datasetId).single();
    if (error || !ds) throw new Error(error?.message || "Dataset not found");

    const lang = data.locale.startsWith("fr") ? "French" : "English";
    const prompt = `You are an M&E data analyst. Analyse this dataset and respond in ${lang} as markdown with EXACTLY these four sections:

## Executive summary
(2-3 sentences explaining what the dataset is about and the headline finding)

## Key findings
(3-5 concise bullets, grounded in the stats below)

## Data quality
(missing values, duplicates, outliers worth flagging)

## M&E recommendations
(3-4 concrete monitoring & evaluation actions)

Dataset name: ${ds.name}
Rows: ${ds.row_count}, columns: ${ds.column_count}
Statistics (JSON):
${JSON.stringify(ds.stats).slice(0, 6000)}

Sample rows (JSON):
${JSON.stringify(ds.sample).slice(0, 3000)}`;

    const gateway = createLovableAiGatewayProvider(apiKey);
    try {
      const { text } = await generateText({
        model: gateway("google/gemini-3-flash-preview"),
        prompt,
      });
      await context.supabase.from("datasets").update({ insights: { markdown: text, locale: data.locale } }).eq("id", data.datasetId);
      return { markdown: text };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new Error(`AI Gateway error: ${msg}`);
    }
  });