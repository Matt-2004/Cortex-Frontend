/**
 * Embed code block: formats the organization's HTML script snippet onto
 * readable lines with VS Code default Dark+ syntax colors and a compact
 * top-right Copy code button.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import { Check, Copy } from "lucide-react";
import {
  formatEmbedSnippet,
  tokenizeHtmlSnippet,
  type HtmlTokenKind,
} from "../utils/formatEmbedSnippet";

type CopyResult = "idle" | "copied" | "failed";

/** Visual Studio Code default Dark+ HTML token palette. */
const VSCODE_TOKEN_COLOR: Record<HtmlTokenKind, string> = {
  punct: "#8a8a8a",
  tag: "#569cd6",
  attr: "#9cdcfe",
  operator: "#d4d4d4",
  string: "#ce9178",
  comment: "#6a9955",
  text: "#d4d4d4",
};

export const EmbedCodePanel = ({
  snippet,
}: {
  snippet: string;
  organizationName?: string;
  illustrative?: boolean;
}) => {
  const formatted = useMemo(() => formatEmbedSnippet(snippet), [snippet]);
  const tokens = useMemo(() => tokenizeHtmlSnippet(formatted), [formatted]);
  const [result, setResult] = useState<CopyResult>("idle");
  const codeRef = useRef<HTMLPreElement>(null);
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const copy = async () => {
    window.clearTimeout(resetTimer.current);
    try {
      await navigator.clipboard.writeText(formatted);
      setResult("copied");
      resetTimer.current = window.setTimeout(() => setResult("idle"), 2000);
    } catch {
      // Clipboard blocked: select the code so Ctrl+C / Cmd+C copies it.
      const code = codeRef.current;
      const selection = window.getSelection();
      if (code && selection) {
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setResult("failed");
    }
  };

  return (
    <div className="space-y-2">
      <div
        className="overflow-hidden rounded-box border border-brand-ink/15"
        style={{ backgroundColor: "#1e1e1e" }}
      >
        <div
          className="flex items-center justify-between gap-3 px-4 py-2"
          style={{
            backgroundColor: "#252526",
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <span
            className="font-receipt text-xs"
            style={{ color: "#969696" }}
          >
            HTML
          </span>
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-7 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
            style={
              result === "copied"
                ? {
                    backgroundColor: "rgba(45, 212, 191, 0.14)",
                    border: "1px solid rgba(45, 212, 191, 0.35)",
                    color: "#5eead4",
                  }
                : {
                    backgroundColor: "rgba(255, 255, 255, 0.06)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    color: "#d4d4d4",
                  }
            }
          >
            {result === "copied" ? (
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <Copy aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            {result === "copied" ? "Copied" : "Copy code"}
          </button>
        </div>

        <pre
          ref={codeRef}
          tabIndex={0}
          aria-label="Embed code"
          translate="no"
          className="overflow-x-auto px-4 py-3.5 font-receipt text-[13px] leading-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-teal/40"
          style={{ color: "#d4d4d4" }}
        >
          <code>
            {tokens.map((token, index) => (
              <span
                key={index}
                style={{ color: VSCODE_TOKEN_COLOR[token.kind] }}
              >
                {token.value}
              </span>
            ))}
          </code>
        </pre>
      </div>

      <p
        aria-live="polite"
        className={clsx(
          "text-xs",
          result === "copied"
            ? "font-medium text-primary-700"
            : result === "failed"
              ? "text-status-error-text"
              : "sr-only",
        )}
      >
        {result === "copied" && "Embed code copied to clipboard."}
        {result === "failed" &&
          "Clipboard access was blocked. The code is selected — press Ctrl+C (Cmd+C on Mac) to copy."}
      </p>
    </div>
  );
};
