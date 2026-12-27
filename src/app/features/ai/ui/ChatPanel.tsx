/**
 * Console chat screen where you ask the assistant questions and see its
 * streamed, cited answers.
 */
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { clsx } from "clsx";
import {
  ArrowUp,
  BookOpen,
  Globe,
  Loader2,
  SquarePen,
  Square,
  X,
} from "lucide-react";
import { PageHeader, SignedIn, useConsoleUser } from "@/app/features/console/ui/ConsoleShell";
import { Badge, Skeleton, buttonSecondary } from "@/app/features/console/ui/consoleUi";
import { documentsApi } from "@/app/features/documents/api/documentsApi";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import type { OrganizationDocument } from "@/app/features/documents/types/document.types";
import { isAbortError } from "@/app/shared/utils/errors/apiError";
import { AiApiError, processChat, streamChat } from "../api/aiApi";
import { markChatTried } from "../utils/chatTried";
import {
  isPolicyPipelineData,
  isRecommendationPipelineData,
  type AIProcessContextTurn,
  type AIProcessResponse,
  type ChatTurn,
} from "../types/ai.types";
import { ChatMessage, type UiMessage } from "./ChatMessage";

const newId = () =>
  `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const MAX_CONTEXT_TURNS = 10;

const WebsiteParamReader = ({
  onWebsiteId,
}: {
  onWebsiteId: (id: string) => void;
}) => {
  const params = useSearchParams();
  const value = params.get("website_id")?.trim() ?? "";
  const callbackRef = useRef(onWebsiteId);
  useEffect(() => {
    callbackRef.current = onWebsiteId;
  }, [onWebsiteId]);

  useEffect(() => {
    callbackRef.current(value);
  }, [value]);

  return null;
};

function summarizeUnifiedResponse(response: AIProcessResponse): string {
  if (
    response.pipeline.pipeline === "policy_rag_pipeline" &&
    isPolicyPipelineData(response.pipeline.data)
  ) {
    return response.pipeline.data.answer;
  }
  if (
    response.pipeline.pipeline === "recommendation_pipeline" &&
    isRecommendationPipelineData(response.pipeline.data)
  ) {
    return (
      response.pipeline.data.message ||
      `Returned ${response.pipeline.data.recommendations.length} recommendations.`
    );
  }
  return response.pipeline.message || response.intent.message || "";
}

function buildContextTurns(messages: UiMessage[]): AIProcessContextTurn[] {
  const turns: AIProcessContextTurn[] = [];
  for (let i = 0; i < messages.length; i += 1) {
    const current = messages[i];
    if (current.role !== "user" || !current.content.trim()) continue;
    const next = messages[i + 1];
    if (next && next.role === "assistant" && next.status === "done") {
      turns.push({
        query: current.content,
        intent: next.unified?.intent.canonical_intent ?? null,
      });
    }
  }
  return turns.slice(-MAX_CONTEXT_TURNS);
}

/** /console/chat — try the assistant on your own knowledge base. */
export const ChatPanel = () => (
  <SignedIn
    fallback={
      <div className="flex min-h-0 flex-1 flex-col">
        <PageHeader title="Chat" />
        <div className="mx-auto w-full max-w-4xl flex-1 px-5 py-8 sm:px-8">
          <Skeleton className="h-24 w-full rounded-card" />
        </div>
      </div>
    }
  >
    <Chat />
  </SignedIn>
);

/**
 * What a good answer looks like, shown before the first question: a short
 * reply with a numbered citation and the document it came from. It is set
 * slightly askew, like a note pinned to the page — a sample, not a message.
 */
const AnswerSpecimen = ({ source }: { source: string | null }) => (
  <figure
    aria-label="Example of an answer with its source"
    className="mb-2 w-[min(100%,320px)] -rotate-[1.5deg] rounded-box border border-brand-ink/10 bg-white p-4 text-left shadow-[0_14px_28px_-22px_rgba(18,23,42,0.5)] motion-reduce:rotate-0"
  >
    <p className="text-[13px] leading-relaxed text-brand-ink">
      Answers quote your documents
      <span className="mx-1 inline-flex h-4 min-w-4 -translate-y-px items-center justify-center rounded-badge bg-primary-100 px-1 align-middle text-[10px] font-semibold text-primary-800">
        1
      </span>
      and say so when something isn&rsquo;t covered.
    </p>
    <figcaption className="mt-3 flex items-center gap-2 border-t border-dashed border-brand-ink/20 pt-2.5 font-receipt text-[11px] text-brand-ink-muted">
      <span className="font-semibold text-primary-800">1</span>
      <span className="truncate">{source ?? "your-returns-policy.pdf"}</span>
    </figcaption>
  </figure>
);

const Chat = () => {
  const organizations = useOrganizationPicker();
  const router = useRouter();
  const pathname = usePathname();
  // Preserve a conversation during a membership refresh, never across organizations.
  const id = organizations.resource.status === "loading"
    ? organizations.chosenId
    : organizations.selected?.id;

  const prevOrgRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (prevOrgRef.current && id && prevOrgRef.current !== id) {
      router.replace(pathname, { scroll: false });
    }
    if (id) prevOrgRef.current = id;
  }, [id, pathname, router]);

  return <OrganizationChat key={id} organizations={organizations} />;
};

const OrganizationChat = ({
  organizations,
}: {
  organizations: ReturnType<typeof useOrganizationPicker>;
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [websiteId, setWebsiteId] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottomRef = useRef(true);

  const user = useConsoleUser();
  const organizationId = organizations.selected?.id ?? null;
  const [documents, setDocuments] = useState<OrganizationDocument[] | null>(
    null,
  );

  // Know whether there's anything to answer from (for the empty state). Only
  // Ready documents have been ingested by the backend's worker.
  useEffect(() => {
    if (!organizationId) return;
    const controller = new AbortController();
    documentsApi
      .list(organizationId, controller.signal)
      .then((all) => setDocuments(all.filter((d) => d.status === "Ready")))
      .catch((error) => {
        if (!isAbortError(error)) setDocuments([]);
      });
    return () => controller.abort();
  }, [organizationId]);

  // Keep the newest text in view, unless the user scrolled up to read.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // Stop any in-flight answer when leaving the page.
  useEffect(() => () => abortRef.current?.abort(), []);

  const updateMessage = (
    id: string,
    patch: (m: UiMessage) => Partial<UiMessage>,
  ) =>
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch(m) } : m)),
    );

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || streaming || !organizationId) return;

    // Conversation so far (only finished turns) gives the assistant context.
    const history: ChatTurn[] = messages
      .filter((m) => m.status === "done" && m.content)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg: UiMessage = {
      id: newId(),
      role: "user",
      content: question,
      status: "done",
    };
    const botId = newId();
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: botId, role: "assistant", content: "", status: "streaming" },
    ]);
    setInput("");
    setStreaming(true);
    setAnnouncement("Assistant is answering…");
    stickToBottomRef.current = true;

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (websiteId) {
        const turns = buildContextTurns(messages);
        if (!sessionIdRef.current) {
          sessionIdRef.current =
            typeof crypto !== "undefined" &&
            typeof crypto.randomUUID === "function"
              ? crypto.randomUUID()
              : newId();
        }
        const response = await processChat(
          {
            message: question.slice(0, 2000),
            organizationId,
            website_id: websiteId,
            sessionId: sessionIdRef.current,
            context: turns.length > 0 ? { turns } : null,
          },
          controller.signal,
        );
        updateMessage(botId, () => ({
          status: "done",
          content: summarizeUnifiedResponse(response),
          unified: response,
        }));
      } else {
        await streamChat(
          { organizationId, question, history },
          {
            onSources: (s) => updateMessage(botId, () => ({ sources: s })),
            onToken: (t) =>
              updateMessage(botId, (m) => ({ content: m.content + t })),
            onRecommendations: (r) =>
              updateMessage(botId, () => ({ recommendations: r })),
            onDone: ({ grounded }) =>
              updateMessage(botId, () => ({ grounded })),
          },
          controller.signal,
        );
        updateMessage(botId, (m) => ({
          status: "done",
          content: m.content.trim(),
        }));
      }
      markChatTried(user.id, organizationId);
      setAnnouncement("Answer ready.");
    } catch (error) {
      if ((error as Error).name === "AbortError") {
        updateMessage(botId, (m) => ({
          status: "done",
          content: m.content ? `${m.content.trim()} …` : "Stopped.",
        }));
        setAnnouncement("Stopped.");
      } else {
        const message =
          error instanceof AiApiError
            ? error.message
            : "The assistant couldn't answer. Please try again.";
        updateMessage(botId, () => ({ status: "error", error: message }));
        setAnnouncement(message);
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
      inputRef.current?.focus();
    }
  };

  const suggestions = websiteId
    ? [
        "What is your return policy?",
        "What products do you recommend?",
        "Tell me about shipping options.",
      ]
    : (documents ?? [])
        .slice(0, 2)
        .map((d) => `What does “${d.fileName}” cover?`)
        .concat("What is your refund policy?");

  const noDocuments = !websiteId && documents !== null && documents.length === 0;
  // Nothing to answer for: organizations failed to load or there are none.
  const noOrganization =
    organizations.resource.status === "error" ||
    (organizations.resource.status === "ready" && !organizationId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Suspense fallback={null}>
        <WebsiteParamReader onWebsiteId={setWebsiteId} />
      </Suspense>
      <PageHeader
        title="Chat"
        description={
          websiteId ? (
            <>
              Chatting with crawled website{" "}
              <span className="font-receipt font-medium text-brand-ink">
                {websiteId}
              </span>
              .{" "}
              <Link
                href="/console/knowledge?tab=url"
                className="font-medium text-primary-700 underline decoration-current/30 underline-offset-4 hover:decoration-current"
              >
                Manage crawled websites
              </Link>
            </>
          ) : (
            <>
              Test your assistant with answers from your{" "}
              <Link
                href="/console/knowledge"
                className="font-medium text-primary-700 underline decoration-current/30 underline-offset-4 hover:decoration-current"
              >
                knowledge base
              </Link>
              {documents
                ? ` (${documents.length} document${documents.length === 1 ? "" : "s"})`
                : ""}
              .
            </>
          )
        }
        actions={
          <>
            {websiteId && (
              <Badge tone="accent" className="h-9 gap-1.5 px-2.5 font-receipt">
                <Globe aria-hidden="true" className="h-3.5 w-3.5" />
                {websiteId}
                <button
                  type="button"
                  aria-label="Clear website scope"
                  onClick={() => {
                    abortRef.current?.abort();
                    sessionIdRef.current = null;
                    setWebsiteId("");
                    setMessages([]);
                    router.replace(pathname, { scroll: false });
                  }}
                  className="ml-0.5 rounded-badge p-0.5 hover:bg-black/5"
                >
                  <X aria-hidden="true" className="h-3 w-3" />
                </button>
              </Badge>
            )}
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                sessionIdRef.current = null;
                setMessages([]);
                setAnnouncement("Conversation cleared.");
              }}
              disabled={messages.length === 0}
              className={buttonSecondary}
            >
              <SquarePen aria-hidden="true" className="h-3.5 w-3.5" />
              New chat
            </button>
          </>
        }
      />

      <div className="console-chat-surface relative flex min-h-0 w-full flex-1 flex-col bg-white">
        {/* Conversation */}
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stickToBottomRef.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          // `relative`: the messages' sr-only labels are absolutely
          // positioned; without a positioned scroller they escape its
          // clipping and stretch the whole page, which then scrolls too.
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain py-6 [scrollbar-gutter:stable_both-edges] [scrollbar-width:thin] sm:py-8"
        >
          {messages.length === 0 ? (
            <div className="flex min-h-full flex-col items-center justify-center gap-4 px-4 text-center">
              <AnswerSpecimen source={documents?.[0]?.fileName ?? null} />
              {organizations.resource.status === "error" ? (
                <>
                  <p className="max-w-sm text-sm text-brand-ink-muted">
                    {organizations.resource.error.message}
                  </p>
                  <button
                    type="button"
                    onClick={organizations.retry}
                    className={buttonSecondary}
                  >
                    Try again
                  </button>
                </>
              ) : noOrganization ? (
                <>
                  <p className="max-w-sm text-sm text-brand-ink-muted">
                    The assistant answers from an organization&rsquo;s
                    documents. Create one to start chatting.
                  </p>
                  <Link
                    href="/console/organizations"
                    className="inline-flex items-center gap-2 rounded-control bg-brand-teal px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-primary-400"
                  >
                    Go to organizations
                  </Link>
                </>
              ) : documents === null ? (
                <p className="flex items-center gap-2 text-sm text-brand-ink-muted">
                  <Loader2
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />{" "}
                  Loading…
                </p>
              ) : noDocuments ? (
                <>
                  <p className="max-w-sm text-sm text-brand-ink-muted">
                    Your knowledge base is empty, so the assistant has nothing
                    to answer from yet.
                  </p>
                  <Link
                    href="/console/knowledge"
                    className="inline-flex items-center gap-2 rounded-control bg-brand-teal px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-primary-400"
                  >
                    <BookOpen aria-hidden="true" className="h-4 w-4" />
                    Add documents
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-sm text-brand-ink-muted">
                    Ask anything your documents cover.
                  </p>
                  <ul className="flex max-w-xl flex-wrap justify-center gap-2">
                    {suggestions.map((s) => (
                      <li key={s} className="max-w-full">
                        <button
                          type="button"
                          onClick={() => void send(s)}
                          className="wrap-anywhere rounded-full border border-brand-ink/15 px-3 py-1.5 text-xs text-brand-ink-muted transition-colors hover:border-primary-700/50 hover:text-brand-ink"
                        >
                          {s}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          ) : (
            <div
              role="log"
              aria-label="Conversation"
              className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 sm:px-8"
            >
              {messages.map((m) => (
                <ChatMessage
                  key={m.id}
                  message={m}
                  onSuggestionClick={(text) => void send(text)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Screen-reader updates without reading every streamed token */}
        <p role="status" className="sr-only">
          {announcement}
        </p>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="mx-auto w-full max-w-4xl shrink-0 px-4 pt-2 pb-4 sm:px-8"
        >
          <div
            className={clsx(
              "console-glass-panel flex items-end gap-2 rounded-2xl border bg-white p-2 shadow-[0_3px_16px_rgba(18,23,42,0.07)] transition-shadow",
              "border-brand-ink/20 focus-within:border-primary-700 focus-within:ring-2 focus-within:ring-brand-teal/15",
            )}
          >
            <label htmlFor="chat-input" className="sr-only">
              Ask a question
            </label>
            <textarea
              id="chat-input"
              ref={inputRef}
              value={input}
              rows={1}
              // The AI service's limit for one question.
              maxLength={1000}
              placeholder={
                noOrganization
                  ? "Choose an organization first"
                  : noDocuments
                    ? "Add documents first to start chatting"
                    : "Ask a question…"
              }
              onChange={(e) => {
                setInput(e.target.value);
                // Grow with the text, up to ~6 lines.
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              className="max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-base leading-6 text-brand-ink placeholder:text-brand-ink-subtle focus:outline-none focus-visible:outline-none"
            />
            {streaming ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                aria-label="Stop answering"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-mist text-brand-ink hover:bg-brand-ink/10"
              >
                <Square aria-hidden="true" className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                aria-label="Send"
                disabled={!input.trim() || !organizationId}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-700 text-white transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:bg-brand-wash disabled:text-brand-ink-muted"
              >
                <ArrowUp aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="mt-2 text-center text-[11px] text-brand-ink-subtle">
            <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line · </span>AI can make mistakes. Please
            check the cited sources.
          </p>
        </form>
      </div>
    </div>
  );
};
