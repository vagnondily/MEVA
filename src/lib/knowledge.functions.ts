import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chunkText, embedText } from "./embeddings.server";

export const listKnowledgeDocs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("knowledge_documents")
      .select("id, title, source_type, chunk_count, status, error, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

const IngestInput = z.object({
  title: z.string().min(1).max(300),
  source_type: z.string().min(1).max(20),
  text: z.string().min(20).max(2_000_000),
});

export const ingestKnowledgeDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => IngestInput.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const { data: doc, error: docErr } = await context.supabase
      .from("knowledge_documents")
      .insert({
        user_id: context.userId,
        title: data.title,
        source_type: data.source_type,
        status: "indexing",
        chunk_count: 0,
      })
      .select()
      .single();
    if (docErr || !doc) throw new Error(docErr?.message || "Failed to create document");

    try {
      const chunks = chunkText(data.text).slice(0, 120); // hard cap for cost/safety
      if (chunks.length === 0) throw new Error("No content to index");

      // Embed sequentially (gateway rate-limit friendly).
      const rows: Array<{
        document_id: string;
        user_id: string;
        chunk_index: number;
        content: string;
        embedding: string;
      }> = [];
      for (let i = 0; i < chunks.length; i++) {
        const vec = await embedText(chunks[i], apiKey);
        rows.push({
          document_id: doc.id,
          user_id: context.userId,
          chunk_index: i,
          content: chunks[i],
          embedding: `[${vec.join(",")}]`,
        });
      }

      // Insert in batches of 50.
      for (let i = 0; i < rows.length; i += 50) {
        const slice = rows.slice(i, i + 50);
        const { error: insErr } = await context.supabase.from("knowledge_chunks").insert(slice);
        if (insErr) throw new Error(insErr.message);
      }

      await context.supabase
        .from("knowledge_documents")
        .update({ status: "ready", chunk_count: chunks.length, error: null })
        .eq("id", doc.id);

      return { id: doc.id, chunk_count: chunks.length };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await context.supabase
        .from("knowledge_documents")
        .update({ status: "error", error: msg })
        .eq("id", doc.id);
      throw new Error(msg);
    }
  });

export const deleteKnowledgeDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("knowledge_documents").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Server-only RAG retrieval used by /api/chat — searches the current user's chunks. */
export const retrieveRag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ query: z.string().min(1).max(2000), match_count: z.number().int().min(1).max(10).default(5) }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) return { passages: [] as Array<{ document_title: string; content: string; similarity: number }> };
    try {
      const vec = await embedText(data.query, apiKey);
      const { data: rows, error } = await context.supabase.rpc("match_knowledge_chunks", {
        query_embedding: `[${vec.join(",")}]` as unknown as string,
        match_count: data.match_count,
      });
      if (error || !rows) return { passages: [] };
      const passages = (rows as Array<{ document_title: string; content: string; similarity: number }>)
        .filter((p) => p.similarity > 0.25);
      return { passages };
    } catch {
      return { passages: [] };
    }
  });