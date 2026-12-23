/**
 * The chat widget as a visitor would see it on the organization's website:
 * the launcher button and the chat window. Used only by the live preview, so
 * replies are canned: nothing here calls the assistant.
 */
"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import "./ChatWidget.css";
import { clsx } from "clsx";
import { ArrowLeft, ArrowUp, ChevronDown, History, Plus, Sparkles, Trash2 } from "lucide-react";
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

type WidgetProps = {
  look: WidgetLook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const ChatWidget = (props: WidgetProps) => {
  const { look, open, onOpenChange } = props;
  return (
    <div className="cortex-preview-viewport">
      <div
        className={clsx("cortex-preview-widget", look.position === "bottom-left" && "cortex-preview-left")}
        style={{ "--accent": look.color, "--on-accent": look.onColor } as CSSProperties}
      >
        <ChatWindow {...props} />
        <button
          type="button"
          className="cortex-preview-launcher"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          aria-label={open ? "Close chat" : "Open chat"}
        >
          {open ? (
            <ChevronDown />
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 11.5a9 9 0 0 1-13.3 8L3 21l1.5-4.7A9 9 0 1 1 21 11.5zM8 12q4 4 8 0" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
};

const ChatWindow = ({ look, open, onOpenChange }: WidgetProps) => {
  const [history, setHistory] = useState<Message[][]>([]);
  const [browsing, setBrowsing] = useState(false);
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
    if (element) element.scrollTop = messages.length ? element.scrollHeight : 0;
  }, [messages, typing, open, browsing]);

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

  const resetComposer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    setTyping(false);
    setText("");
  };

  const deleteChat = (chat: Message[]) => {
    if (chat === messages) {
      resetComposer();
      setMessages([]);
    } else {
      setHistory((current) => current.filter((entry) => entry !== chat));
    }
  };

  const switchChat = (index?: number) => {
    resetComposer();
    setHistory([
      ...(messages.length ? [messages] : []),
      ...history.filter((_, i) => i !== index),
    ]);
    setMessages(index === undefined ? [] : history[index]);
    setBrowsing(false);
  };

  const chats = messages.length ? [messages, ...history] : history;
  const toggleHistory = browsing ? "Back to chat" : "Conversation history";

  return (
    <>
      {open && (
        <section role="dialog" aria-label={look.name + " chat preview"}>
          <header>
            <span className="cortex-preview-avatar" aria-hidden="true">
              {look.name.charAt(0).toUpperCase()}
            </span>
            <div className="cortex-preview-title">
              <h2>{look.name}</h2>
              <small><Sparkles /> AI assistant</small>
            </div>
            <button type="button" aria-label={toggleHistory} title={toggleHistory}
              onClick={() => setBrowsing(!browsing)}>
              {browsing ? <ArrowLeft /> : <History />}
            </button>
            <button type="button" aria-label="New chat" title="New chat" onClick={() => switchChat()}>
              <Plus />
            </button>
            <button type="button" aria-label="Minimize chat" onClick={() => onOpenChange(false)}>
              <ChevronDown />
            </button>
          </header>
          <div className="cortex-preview-thread">
            {browsing ? (
              <div className="cortex-preview-archive">
                <h3>Conversations</h3>
                <small>Only chats from this preview are shown.</small>
                <button type="button" className="cortex-preview-action" onClick={() => switchChat()}>
                  + New chat
                </button>
                {chats.map((chat, index) => (
                  <div key={index} className="cortex-preview-entry">
                    <button type="button" onClick={() => {
                      if (chat === messages) setBrowsing(false);
                      else switchChat(history.indexOf(chat));
                    }}>
                      {chat[0].text}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete conversation: ${chat[0].text}`}
                      title="Delete conversation"
                      onClick={() => deleteChat(chat)}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <Conversation look={look} messages={messages} typing={typing} scroller={scroller} send={send} />
            )}
          </div>
          {!browsing && (
            <form onSubmit={submit}>
              <textarea
                aria-label="Message"
                placeholder="Ask a question…"
                rows={1}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    send(text);
                  }
                }}
                autoComplete="off"
                style={{ fieldSizing: "content", height: "auto", minHeight: 38 }}
              />
              <button type="submit" aria-label="Send" disabled={!text.trim() || typing}>
                <ArrowUp />
              </button>
            </form>
          )}
          <footer>Powered by <strong>Cortex</strong></footer>
        </section>
      )}
    </>
  );
};

const Conversation = ({
  look, messages, typing, scroller, send,
}: {
  look: WidgetLook;
  messages: Message[];
  typing: boolean;
  send: (question: string) => void;
  scroller: React.RefObject<HTMLDivElement | null>;
}) => (
  <div ref={scroller} aria-live="polite" className="cortex-preview-log">
    <p>{look.welcomeMessage}</p>
    {!messages.length && look.questions.length > 0 && (
      <ul aria-label="Suggested questions" className="cortex-preview-questions">
        {look.questions.map((question) => (
          <li key={question}>
            <button type="button" onClick={() => send(question)}>
              {question}
            </button>
          </li>
        ))}
      </ul>
    )}
    {messages.map((message, index) => (
      <p key={index} className={message.from === "visitor" ? "cortex-preview-visitor" : undefined}>
        {message.text}
      </p>
    ))}
    {typing && (
      <p role="status" aria-label={look.name + " is typing"} className="cortex-preview-typing">
        <span /><span /><span />
      </p>
    )}
  </div>
);
