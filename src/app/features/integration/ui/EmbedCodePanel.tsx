/**
 * The Embed code panel: the snippet a website pastes in, with a Copy button.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { Check, Copy } from "lucide-react";
import {
  Badge,
  Notice,
  Panel,
  PanelHeader,
  buttonSecondary,
  mutedText,
} from "@/app/features/console/ui/consoleUi";

type CopyResult = "idle" | "copied" | "failed";

export const EmbedCodePanel = ({
  snippet,
  organizationName,
  illustrative,
}: {
  snippet: string;
  organizationName: string;
  /** True while the snippet is an example, not this organization's code. */
  illustrative: boolean;
}) => {
  const [result, setResult] = useState<CopyResult>("idle");
  const codeRef = useRef<HTMLPreElement>(null);
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const copy = async () => {
    window.clearTimeout(resetTimer.current);
    try {
      await navigator.clipboard.writeText(snippet);
      setResult("copied");
      resetTimer.current = window.setTimeout(() => setResult("idle"), 2000);
    } catch {
      // Clipboard blocked (permissions, insecure origin). Select the code so
      // Ctrl+C / Cmd+C copies it, and say so.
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
    <Panel className="overflow-hidden">
      <section aria-labelledby="embed-code">
        <PanelHeader
          id="embed-code"
          title="Embed code"
          description={`Adds the Cortex assistant to ${organizationName}'s website.`}
          actions={
            <button type="button" onClick={copy} className={buttonSecondary}>
              {result === "copied" ? (
                <Check
                  aria-hidden="true"
                  className="h-4 w-4 text-primary-700"
                />
              ) : (
                <Copy aria-hidden="true" className="h-4 w-4" />
              )}
              {result === "copied" ? "Copied" : "Copy code"}
            </button>
          }
        />

        <div className="flex flex-col gap-3 px-4 py-4">
          {illustrative && (
            <Notice>
              This is an example. Your organization&apos;s own code will appear
              here once Cortex can generate it, and the example won&apos;t work
              on a website.
            </Notice>
          )}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className={clsx("text-xs", mutedText)}>HTML</span>
              {illustrative && <Badge tone="warning">Example</Badge>}
            </div>
            <pre
              ref={codeRef}
              // Focusable so keyboard users can scroll long lines.
              tabIndex={0}
              aria-label="Embed code"
              translate="no"
              className="overflow-x-auto rounded-box border border-brand-ink/10 bg-brand-mist px-3.5 py-3 font-receipt text-[13px] leading-relaxed text-brand-ink focus:outline-none focus-visible:ring-3 focus-visible:ring-brand-teal/25"
            >
              <code>{snippet}</code>
            </pre>
          </div>

          <p aria-live="polite" className={clsx("min-h-5 text-xs", mutedText)}>
            {result === "copied" && "Embed code copied to the clipboard."}
            {result === "failed" &&
              "Your browser blocked copying. The code is selected: press Ctrl+C (Cmd+C on a Mac) to copy it."}
          </p>
        </div>
      </section>
    </Panel>
  );
};
