const EMBED_MODEL = "openai/text-embedding-3-small";

export async function embedText(input: string, apiKey: string): Promise<number[]> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "vercel-ai-sdk",
    },
    body: JSON.stringify({ model: EMBED_MODEL, input, dimensions: 1536 }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Embedding request failed (${res.status}): ${body.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: Array<{ embedding: number[] }> };
  const emb = json.data?.[0]?.embedding;
  if (!emb) throw new Error("Embedding response missing data[0].embedding");
  return emb;
}

export function chunkText(text: string, target = 900, overlap = 150): string[] {
  const clean = text.replace(/\r\n/g, "\n").replace(/\u0000/g, "").trim();
  if (clean.length <= target) return clean ? [clean] : [];
  // Split on paragraphs first, then accumulate up to target chars.
  const paragraphs = clean.split(/\n{2,}/).flatMap((p) => p.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/));
  const chunks: string[] = [];
  let current = "";
  for (const piece of paragraphs) {
    const trimmed = piece.trim();
    if (!trimmed) continue;
    if ((current + " " + trimmed).length > target && current) {
      chunks.push(current.trim());
      // overlap: keep tail of previous chunk for context
      const tail = current.slice(Math.max(0, current.length - overlap));
      current = tail + " " + trimmed;
    } else {
      current = current ? current + " " + trimmed : trimmed;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}