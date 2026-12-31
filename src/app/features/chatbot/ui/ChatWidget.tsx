/**
 * The chat widget as a visitor would see it on the organization's website:
 * the launcher button and the chat window. Used only by the live preview, so
 * replies are canned: nothing here calls the assistant.
 */
"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import "./ChatWidget.css";
import { clsx } from "clsx";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  History,
  MessageSquare,
  Plus,
  Trash2,
} from "lucide-react";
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
        className={clsx(
          "cortex-preview-widget",
          look.position === "bottom-left" && "cortex-preview-left",
        )}
        style={
          {
            "--accent": look.color,
            "--on-accent": look.onColor,
          } as CSSProperties
        }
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
            <ChevronDown aria-hidden="true" />
          ) : (
            <MessageSquare aria-hidden="true" />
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
          text: `This is a preview. Once your chatbot is live, I'll answer from ${look.organizationName}'s knowledge base and cite the source.`,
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
        <section
          role="dialog"
          aria-label={look.name + " chat preview"}
          className="cortex-preview-panel"
        >
          <header className="cortex-preview-header">
            <span className="cortex-preview-avatar" aria-hidden="true">
              {look.name.charAt(0).toUpperCase()}
            </span>
            <div className="cortex-preview-title">
              <h2>{look.name}</h2>
              <small>AI assistant</small>
            </div>
            <div className="cortex-preview-header-actions">
              <button
                type="button"
                aria-label={toggleHistory}
                title={toggleHistory}
                onClick={() => setBrowsing(!browsing)}
              >
                {browsing ? (
                  <ArrowLeft aria-hidden="true" />
                ) : (
                  <History aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                aria-label="New chat"
                title="New chat"
                onClick={() => switchChat()}
              >
                <Plus aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Minimize chat"
                title="Minimize"
                onClick={() => onOpenChange(false)}
              >
                <ChevronDown aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="cortex-preview-thread">
            {browsing ? (
              <div className="cortex-preview-archive">
                <div className="cortex-preview-archive-head">
                  <div>
                    <h3>Conversations</h3>
                    <small>Preview conversations only.</small>
                  </div>
                  <button
                    type="button"
                    className="cortex-preview-new-btn"
                    onClick={() => switchChat()}
                  >
                    New chat
                  </button>
                </div>
                {chats.length === 0 ? (
                  <p className="cortex-preview-archive-empty">
                    No conversations yet.
                  </p>
                ) : (
                  <ul className="cortex-preview-archive-list">
                    {chats.map((chat, index) => (
                      <li key={index} className="cortex-preview-entry">
                        <button
                          type="button"
                          className="cortex-preview-entry-open"
                          onClick={() => {
                            if (chat === messages) setBrowsing(false);
                            else switchChat(history.indexOf(chat));
                          }}
                        >
                          {chat[0].text}
                        </button>
                        <button
                          type="button"
                          className="cortex-preview-entry-delete"
                          aria-label={`Delete conversation: ${chat[0].text}`}
                          title="Delete conversation"
                          onClick={() => deleteChat(chat)}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <Conversation
                look={look}
                messages={messages}
                typing={typing}
                scroller={scroller}
                send={send}
              />
            )}
          </div>

          {!browsing && (
            <div className="cortex-preview-composer-wrap">
              <form onSubmit={submit} className="cortex-preview-composer">
                <textarea
                  aria-label="Message"
                  placeholder="Ask a question…"
                  rows={1}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      send(text);
                    }
                  }}
                  autoComplete="off"
                  style={{ fieldSizing: "content", height: "auto", minHeight: 28 }}
                />
                <button
                  type="submit"
                  className="cortex-preview-send"
                  aria-label="Send"
                  disabled={!text.trim() || typing}
                >
                  <ArrowUp aria-hidden="true" />
                </button>
              </form>
            </div>
          )}

          <footer className="cortex-preview-footer">
            Powered by <strong>Cortex</strong>
          </footer>
        </section>
      )}
    </>
  );
};

const Conversation = ({
  look,
  messages,
  typing,
  scroller,
  send,
}: {
  look: WidgetLook;
  messages: Message[];
  typing: boolean;
  send: (question: string) => void;
  scroller: React.RefObject<HTMLDivElement | null>;
}) => {
  const started = messages.length > 0;

  return (
    <div ref={scroller} aria-live="polite" className="cortex-preview-log">
      <div className="cortex-preview-messages">
        <p className="cortex-preview-bubble cortex-preview-assistant">
          {look.welcomeMessage}
        </p>

        {!started && look.questions.length > 0 && (
          <div className="cortex-preview-questions-group">
            <span className="cortex-preview-questions-label">Suggested</span>
            <ul
              aria-label="Suggested questions"
              className="cortex-preview-questions"
            >
              {look.questions.map((question) => (
                <li key={question}>
                  <button type="button" onClick={() => send(question)}>
                    <span>{question}</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="cortex-preview-arrow"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((message, index) => (
          <p
            key={index}
            className={clsx(
              "cortex-preview-bubble",
              message.from === "visitor"
                ? "cortex-preview-visitor"
                : "cortex-preview-assistant",
            )}
          >
            {message.text}
          </p>
        ))}
        {typing && (
          <p
            role="status"
            aria-label={look.name + " is typing"}
            className="cortex-preview-bubble cortex-preview-assistant cortex-preview-typing"
          >
            <span />
            <span />
            <span />
          </p>
        )}
      </div>
    </div>
  );
};
