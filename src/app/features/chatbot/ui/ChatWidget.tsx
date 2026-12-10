/**
 * The chat widget as a visitor would see it on the organization's website:
 * the launcher button and the chat window. Used only by the live preview, so
 * replies are canned: nothing here calls the assistant.
 */
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { clsx } from "clsx";
import { ChevronDown, MessageCircle, SendHorizontal } from "lucide-react";
import type { WidgetPosition } from "../types/chatbot.types";

/** The settings as the preview paints them: already checked and resolved. */
export interface WidgetLook {
  name: string;
  welcomeMessage: string;
  /** A valid "#rrggbb". */
  color: string;
  /** Text colour that reads on `color`. */
  onColor: string;
  position: WidgetPosition;
  questions: string[];
  organizationName: string;
}

type Message = { from: "visitor" | "assistant"; text: string };

/** How long the preview "thinks" before its canned reply. */
const REPLY_DELAY_MS = 900;

/**
 * Launcher plus window. `layout` "corner" floats the window above the
 * launcher (desktop); "sheet" fills its container when open (phones).
 */
export const ChatWidget = ({
  look,
  layout,
  open,
  onOpenChange,
}: {
  look: WidgetLook;
  layout: "corner" | "sheet";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const left = look.position === "bottom-left";
  const sheetOpen = layout === "sheet" && open;

  return (
    <div
      className={clsx(
        "pointer-events-none absolute flex flex-col gap-3",
        sheetOpen ? "inset-0" : "inset-x-4 top-4 bottom-4 justify-end",
        left ? "items-start" : "items-end",
      )}
    >
      {open && (
        <ChatWindow
          look={look}
          layout={layout}
          onClose={() => onOpenChange(false)}
        />
      )}
      {!sheetOpen && (
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          aria-label={open ? "Close chat" : "Open chat"}
          className="pointer-events-auto inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-float transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 motion-reduce:hover:scale-100"
          style={{ backgroundColor: look.color, color: look.onColor }}
        >
          {open ? (
            <ChevronDown aria-hidden="true" className="h-5 w-5" />
          ) : (
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
          )}
        </button>
      )}
    </div>
  );
};

const ChatWindow = ({
  look,
  layout,
  onClose,
}: {
  look: WidgetLook;
  layout: "corner" | "sheet";
  onClose: () => void;
}) => (
  <div
    role="dialog"
    aria-label={`${look.name} chat preview`}
    className={clsx(
      "console-row-in pointer-events-auto flex min-h-0 flex-col overflow-hidden bg-white",
      layout === "sheet"
        ? "h-full w-full"
        : "max-h-[440px] w-full max-w-80 flex-1 rounded-card border border-brand-ink/10 shadow-float-raised",
    )}
  >
    <header
      className="flex shrink-0 items-center gap-2.5 px-3.5 py-3"
      style={{ backgroundColor: look.color, color: look.onColor }}
    >
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/25 text-sm font-semibold"
      >
        {look.name.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-tight font-semibold">
          {look.name}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs opacity-90">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-status-success ring-2 ring-white/70"
          />
          Online · replies instantly
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Minimize chat"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control transition-colors duration-150 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-current"
      >
        <ChevronDown aria-hidden="true" className="h-4 w-4" />
      </button>
    </header>

    {/* Editing the questions starts a fresh conversation. */}
    <Conversation key={look.questions.join("\n")} look={look} />
  </div>
);

const Conversation = ({ look }: { look: WidgetLook }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const timer = useRef<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  // Keep the newest message in view, as a real chat does.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, typing]);

  const send = (value: string) => {
    const question = value.trim();
    if (!question || typing) return;
    setMessages((current) => [...current, { from: "visitor", text: question }]);
    setText("");
    setTyping(true);
    timer.current = window.setTimeout(() => {
      setTyping(false);
      setMessages((current) => [
        ...current,
        {
          from: "assistant",
          text: `This is a preview. Once your chatbot is live, I'll answer from ${look.organizationName}'s documents and show the source.`,
        },
      ]);
    }, REPLY_DELAY_MS);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(text);
  };

  const started = messages.length > 0;

  return (
    <>
      <div
        ref={scroller}
        aria-live="polite"
        className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3.5 py-3.5"
      >
        <Bubble from="assistant">{look.welcomeMessage}</Bubble>

        {!started && look.questions.length > 0 && (
          <ul
            aria-label="Suggested questions"
            className="flex flex-col items-start gap-1.5"
          >
            {look.questions.map((question) => (
              <li key={question} className="max-w-full">
                <button
                  type="button"
                  onClick={() => send(question)}
                  className="max-w-full rounded-full border bg-white px-3 py-1.5 text-left text-xs text-brand-ink transition-colors duration-150 hover:bg-brand-mist focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary-700"
                  style={{ borderColor: look.color }}
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        )}

        {messages.map((message, index) => (
          <Bubble
            key={index}
            from={message.from}
            look={message.from === "visitor" ? look : undefined}
          >
            {message.text}
          </Bubble>
        ))}

        {typing && (
          <div
            role="status"
            aria-label={`${look.name} is typing`}
            className="flex gap-1 self-start rounded-box bg-brand-mist px-3 py-2.5"
          >
            {[0, 150, 300].map((delay) => (
              <span
                key={delay}
                aria-hidden="true"
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-ink-subtle motion-reduce:animate-none"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-brand-ink/10 px-3 pt-2.5 pb-2">
        <form onSubmit={submit} className="flex items-center gap-2">
          <input
            aria-label="Message"
            placeholder="Ask about products, shipping, returns…"
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoComplete="off"
            className="h-9 min-w-0 flex-1 rounded-control border border-brand-ink/15 bg-white px-3 text-sm text-brand-ink placeholder:text-brand-ink-faint focus:border-primary-700 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!text.trim() || typing}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 disabled:opacity-50"
            style={{ backgroundColor: look.color, color: look.onColor }}
          >
            <SendHorizontal aria-hidden="true" className="h-4 w-4" />
          </button>
        </form>
        <p className="mt-2 text-center text-xs leading-snug text-brand-ink-subtle">
          AI assistant. Answers come from {look.organizationName}&apos;s
          information.
          <br />
          Powered by Cortex
        </p>
      </div>
    </>
  );
};

/** One message. A visitor's is painted in the widget colour. */
const Bubble = ({
  from,
  look,
  children,
}: {
  from: Message["from"];
  look?: WidgetLook;
  children: string;
}) => (
  <p
    className={clsx(
      "max-w-[85%] rounded-box px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-line",
      from === "visitor"
        ? "self-end"
        : "self-start border border-brand-ink/10 bg-brand-mist text-brand-ink",
    )}
    style={
      from === "visitor" && look
        ? { backgroundColor: look.color, color: look.onColor }
        : undefined
    }
  >
    {children}
  </p>
);
