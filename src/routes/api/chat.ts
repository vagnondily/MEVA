import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { buildSystemPrompt, type DatasetContext, type RagPassage, type AnalysisContext } from "@/lib/dataset-context";
import { embedText } from "@/lib/embeddings.server";
import { createClient } from "@supabase/supabase-js";

type Body = {
  messages?: UIMessage[];
  datasetContext?: DatasetContext | null;
  locale?: string;
  analysisContext?: AnalysisContext;
};

function lastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "user") continue;
    const t = m.parts
      .filter((p) => p.type === "text")
      .map((p) => (p as { text: string }).text)
      .join(" ")
      .trim();
    if (t) return t.slice(0, 1500);
  }
  return "";
}

async function retrievePassagesForRequest(request: Request, query: string): Promise<RagPassage[]> {
  if (!query) return [];
  const apiKey = process.env.LOVABLE_API_KEY;
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_PUBLISHABLE_KEY;
  const bearer = request.headers.get("authorization") ?? "";
  if (!apiKey || !url || !anon || !bearer.startsWith("Bearer ")) return [];
  try {
    const supabase = createClient(url, anon, {
      global: { headers: { Authorization: bearer } },
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    });
    const vec = await embedText(query, apiKey);
    const { data, error } = await supabase.rpc("match_knowledge_chunks", {
      query_embedding: `[${vec.join(",")}]` as unknown as string,
      match_count: 5,
    });
    if (error || !data) return [];
    return (data as RagPassage[]).filter((p) => p.similarity > 0.25);
  } catch {
    return [];
  }
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        const messages = body.messages;
        if (!Array.isArray(messages)) {
          return new Response("messages required", { status: 400 });
        }

        const apiKey = process.env.LOVABLE_API_KEY;
        if (!apiKey) {
          return new Response("Missing LOVABLE_API_KEY", { status: 500 });
        }

        const query = lastUserText(messages);
        const passages = await retrievePassagesForRequest(request, query);
        const system = buildSystemPrompt(
          body.datasetContext ?? null,
          body.locale ?? "en",
          passages,
          body.analysisContext ?? "generic",
        );
        const gateway = createLovableAiGatewayProvider(apiKey);

        try {
          const result = streamText({
            model: gateway("google/gemini-3-flash-preview"),
            system,
            messages: await convertToModelMessages(messages),
            onError: ({ error }) => {
              console.error("[chat] streamText error", error);
            },
          });
          return result.toUIMessageStreamResponse({
            originalMessages: messages,
            onError: (error) => {
              const msg = error instanceof Error ? error.message : String(error);
              console.error("[chat] stream response error", msg);
              if (msg.includes("429")) return "Rate limit reached — please wait a moment and retry.";
              if (msg.includes("402")) return "AI credits exhausted on this workspace.";
              return `AI Gateway error: ${msg.slice(0, 200)}`;
            },
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          console.error("[chat] handler crash", msg);
          return new Response(`AI Gateway error: ${msg.slice(0, 300)}`, { status: 500 });
        }
      },
    },
  },
});