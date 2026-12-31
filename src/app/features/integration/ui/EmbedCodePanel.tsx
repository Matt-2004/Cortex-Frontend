/** Highlights the installation script and copies the original organization snippet. */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Panel, buttonPrimary } from "@/app/features/console/ui/consoleUi";
import { formatEmbedSnippet } from "../utils/formatEmbedSnippet";

type CopyResult = "idle" | "copied" | "failed";

// Format only the known embed shape. Other snippets stay visible as plain text.
function ScriptPreview({ snippet }: { snippet: string }) {
  const match = /^<script\s+async\s+src=("[^"]*")\s+data-widget-id=("[^"]*")\s*><\/script>$/.exec(snippet.trim());
  if (!match) return <>{snippet}</>;

  return (
    <>
      <span className="text-status-error-text">&lt;script</span>{" "}
      <span className="text-status-info-text">async</span>{"\n  "}
      <span className="text-status-info-text">src</span>=<span className="text-status-warning-text">{match[1]}</span>{"\n  "}
      <span className="text-status-info-text">data-widget-id</span>=<span className="text-status-warning-text">{match[2]}</span>{"\n"}
      <span className="text-status-error-text">&gt;&lt;/script&gt;</span>
    </>
  );
}

export const EmbedCodePanel = ({
  snippet,
  organizationName,
}: {
  snippet: string;
  organizationName: string;
}) => {
  const formatted = useMemo(() => formatEmbedSnippet(snippet), [snippet]);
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
    <Panel className="min-w-0 p-4 sm:p-5">
      <section aria-labelledby="embed-code">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-52">
            <h2 id="embed-code" className="text-base font-semibold text-brand-ink">
              Embed code
            </h2>
            <p className="mt-1 text-sm text-brand-ink-muted [overflow-wrap:anywhere]">
              Adds the Cortex assistant to {organizationName}&apos;s website.
            </p>
          </div>
          <button type="button" onClick={copy} className={buttonPrimary}>
            {result === "copied" ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            {result === "copied" ? "Copied" : "Copy code"}
          </button>
        </div>
        <pre
          ref={codeRef}
          aria-label="HTML embed code"
          translate="no"
          className="rounded-box border border-brand-ink/10 bg-brand-wash p-4 font-receipt text-[13px] leading-6 whitespace-pre-wrap text-brand-ink [overflow-wrap:anywhere] sm:text-sm"
        >
          <code><ScriptPreview snippet={formatted} /></code>
        </pre>
        <p role="status" className={result === "failed" ? "mt-3 text-sm text-brand-ink-muted" : "sr-only"}>
          {result === "copied" && "Embed code copied to the clipboard."}
          {result === "failed" && "Copying was blocked. Press Ctrl+C (Cmd+C on a Mac) to copy the selected code."}
        </p>
      </section>
    </Panel>
  );
};
