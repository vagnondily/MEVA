import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { getThread, persistMessage, renameThread } from "@/lib/threads.functions";
import { getDataset } from "@/lib/datasets.functions";
import logo from "@/assets/meva-logo.png";

export const Route = createFileRoute("/_authenticated/app/chat/$threadId")({
  component: ChatPage,
});

function ChatPage() {
  const { threadId } = Route.useParams();
  const getTh = useServerFn(getThread);
  const getDs = useServerFn(getDataset);

  const threadQuery = useQuery({
    queryKey: ["thread", threadId],
    queryFn: () => getTh({ data: { id: threadId } }),
  });

  const datasetId = threadQuery.data?.thread.dataset_id;
  const datasetQuery = useQuery({
    queryKey: ["dataset", datasetId],
    queryFn: () => getDs({ data: { id: datasetId! } }),
    enabled: !!datasetId,
  });

  // Wait for the thread (and dataset, if any) before mounting the chat runner,
  // otherwise useChat() seeds with empty initial messages and overrides the
  // persisted history on first paint.
  const datasetReady = !datasetId || datasetQuery.isSuccess;
  if (!threadQuery.isSuccess || !datasetReady) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading conversation…
      </div>
    );
  }

  return (
    <ChatRunner
      key={threadId}
      threadId={threadId}
      thread={threadQuery.data.thread}
      initialDbMessages={threadQuery.data.messages}
      dataset={datasetQuery.data ?? null}
    />
  );
}

type DbMessage = { id: string; role: string; parts: unknown };
type ThreadRow = { id: string; title: string; dataset_id: string | null };
type DatasetRow = {
  id: string;
  name: string;
  row_count: number;
  column_count: number;
  stats: unknown;
  sample: unknown;
} | null;

function ChatRunner({
  threadId,
  thread,
  initialDbMessages,
  dataset,
}: {
  threadId: string;
  thread: ThreadRow;
  initialDbMessages: DbMessage[];
  dataset: DatasetRow;
}) {
  const { t, i18n } = useTranslation();
  const persist = useServerFn(persistMessage);
  const rename = useServerFn(renameThread);

  const analysisContext =
    (typeof window !== "undefined" && (localStorage.getItem("meva.analysisContext") as
      | "generic" | "humanitarian" | "development" | "budget" | "for_profit" | "health" | "education"
      | null)) || "generic";

  const initialMessages = useMemo<UIMessage[]>(
    () =>
      initialDbMessages.map((m) => ({
        id: m.id,
        role: m.role as UIMessage["role"],
        parts: (m.parts as UIMessage["parts"]) ?? [{ type: "text", text: "" }],
      })),
    [initialDbMessages]
  );

  const datasetContext = useMemo(() => {
    if (!dataset) return null;
    return {
      id: dataset.id,
      name: dataset.name,
      rowCount: dataset.row_count,
      columnCount: dataset.column_count,
      stats: dataset.stats,
      sample: dataset.sample,
    };
  }, [dataset]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        fetch: async (input, init) => {
          const headers = new Headers(init?.headers);
          try {
            const { data } = await supabase.auth.getSession();
            const token = data.session?.access_token;
            if (token && !headers.has("authorization")) {
              headers.set("authorization", `Bearer ${token}`);
            }
          } catch {
            /* ignore */
          }
          return fetch(input, { ...init, headers });
        },
        prepareSendMessagesRequest: ({ messages, id, body }) => ({
          body: { id, messages, datasetContext, locale: i18n.language || "en", analysisContext, ...body },
        }),
      }),
    [datasetContext, i18n.language, analysisContext]
  );

  const { messages, sendMessage, status } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
    onError: (e) => {
      console.error("[chat] error", e);
      toast.error(e instanceof Error ? e.message : "Chat error");
    },
    onFinish: async ({ message }) => {
      try {
        await persist({
          data: { thread_id: threadId, role: "assistant", parts: message.parts as unknown[] },
        });
      } catch (e) {
        console.error(e);
      }
    },
  });

  const taRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    taRef.current?.focus();
  }, [status]);

  const titleSetRef = useRef(thread.title !== "New conversation");
  useEffect(() => {
    if (titleSetRef.current) return;
    const firstUser = messages.find((m) => m.role === "user");
    if (!firstUser) return;
    const text = firstUser.parts
      .filter((p) => p.type === "text")
      .map((p) => (p as { text: string }).text)
      .join(" ")
      .slice(0, 80);
    if (text) {
      titleSetRef.current = true;
      rename({ data: { id: threadId, title: text } }).catch(() => {});
    }
  }, [messages, rename, threadId]);

  async function send(text: string) {
    const value = text.trim();
    if (!value || status === "submitted" || status === "streaming") return;
    persist({
      data: { thread_id: threadId, role: "user", parts: [{ type: "text", text: value }] },
    }).catch(() => {});
    await sendMessage({ text: value });
  }

  async function onSubmit(
    message: { text?: string; files?: unknown[] },
    e?: React.FormEvent
  ) {
    e?.preventDefault?.();
    const value = (message?.text ?? taRef.current?.value ?? "").trim();
    await send(value);
  }

  const suggestions = t("chat.suggestions", { returnObjects: true }) as string[];
  const isLoading = status === "submitted" || status === "streaming";

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-border bg-card px-6 py-3">
        <h1 className="truncate font-semibold">{thread.title}</h1>
        {datasetContext && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            Attached dataset:{" "}
            <span className="font-medium text-foreground">{datasetContext.name}</span>
          </p>
        )}
      </header>

      <Conversation className="flex-1">
        <ConversationContent className="mx-auto w-full max-w-3xl">
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={<img src={logo} alt="" className="h-12 w-12 opacity-70" width={48} height={48} />}
              title={t("app.emptyChat")}
              description={t("app.emptyChatHint")}
            >
              <img src={logo} alt="" className="h-14 w-14 opacity-80" width={56} height={56} />
              <div className="mt-2 space-y-1 text-center">
                <h3 className="font-medium">{t("app.emptyChat")}</h3>
                <p className="text-sm text-muted-foreground">{t("app.emptyChatHint")}</p>
              </div>
              <div className="mt-4 grid w-full max-w-md gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => void send(s)}
                    className="rounded-lg border border-border bg-card px-3 py-2 text-left text-sm hover:border-primary hover:bg-primary/5"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </ConversationEmptyState>
          ) : (
            messages.map((m) => (
              <Message key={m.id} from={m.role}>
                <MessageContent>
                  {m.parts.map((part, i) => {
                    if (part.type === "text") {
                      return <MessageResponse key={i}>{part.text}</MessageResponse>;
                    }
                    return null;
                  })}
                </MessageContent>
              </Message>
            ))
          )}
          {status === "submitted" && (
            <Message from="assistant">
              <MessageContent>
                <Shimmer>{t("chat.thinking")}</Shimmer>
              </MessageContent>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t border-border bg-card p-4">
        <div className="mx-auto max-w-3xl">
          <PromptInput onSubmit={onSubmit}>
            <PromptInputTextarea ref={taRef} placeholder={t("chat.placeholder")} />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit status={status} disabled={isLoading} />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
    </div>
  );
}