import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chat_threads")
      .select("id, title, dataset_id, created_at, updated_at")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

const CreateInput = z.object({
  dataset_id: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(200).optional(),
});

export const createThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("chat_threads")
      .insert({
        user_id: context.userId,
        dataset_id: data.dataset_id ?? null,
        title: data.title ?? "New conversation",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const getThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: thread, error } = await context.supabase
      .from("chat_threads").select("*").eq("id", data.id).single();
    if (error) throw new Error(error.message);
    const { data: messages, error: mErr } = await context.supabase
      .from("chat_messages").select("*").eq("thread_id", data.id).order("created_at", { ascending: true });
    if (mErr) throw new Error(mErr.message);
    return { thread, messages };
  });

export const deleteThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("chat_threads").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const PersistInput = z.object({
  thread_id: z.string().uuid(),
  role: z.enum(["user", "assistant", "system"]),
  parts: z.array(z.any()),
});

export const persistMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PersistInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("chat_messages").insert({
      thread_id: data.thread_id,
      role: data.role,
      parts: data.parts,
    });
    if (error) throw new Error(error.message);
    await context.supabase.from("chat_threads").update({ updated_at: new Date().toISOString() }).eq("id", data.thread_id);
    return { ok: true };
  });

const RenameInput = z.object({ id: z.string().uuid(), title: z.string().min(1).max(200) });
export const renameThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RenameInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("chat_threads").update({ title: data.title }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });