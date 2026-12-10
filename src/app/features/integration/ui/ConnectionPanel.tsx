/**
 * The Connection panel: whether the assistant is installed on the website,
 * and the button that checks it.
 */
"use client";

import { useId } from "react";
import { clsx } from "clsx";
import {
  Badge,
  Notice,
  Panel,
  PanelHeader,
  Spinner,
  buttonPrimary,
  mutedText,
  type BadgeTone,
} from "@/app/features/console/ui/consoleUi";
import type { ConnectionState } from "../types/integration.types";

/** One look per state; colours follow the console's meanings. */
const STATES: Record<
  ConnectionState,
  { label: string; tone: BadgeTone; message: string }
> = {
  not_installed: {
    label: "Not installed",
    tone: "neutral",
    message: "Cortex hasn't detected the assistant on your website.",
  },
  checking: {
    label: "Checking connection",
    tone: "warning",
    message: "Looking for the assistant on your website.",
  },
  connected: {
    label: "Connected",
    tone: "success",
    message: "The assistant is installed and reaching Cortex.",
  },
  error: {
    label: "Connection error",
    tone: "danger",
    message:
      "Cortex couldn't reach the assistant. Check that the code sits just before </body> and that the website is published.",
  },
};

export const ConnectionPanel = ({
  state,
  verificationAvailable,
  onVerify,
}: {
  state: ConnectionState;
  /** False until the backend can check installations: the button is off. */
  verificationAvailable: boolean;
  onVerify?: () => void;
}) => {
  const hintId = useId();
  const { label, tone, message } = STATES[state];
  const checking = state === "checking";

  return (
    // A narrow side card on wide screens, so the status stacks and the
    // button gets its own full-width row.
    <Panel className="overflow-hidden">
      <section aria-labelledby="connection-status">
        <PanelHeader id="connection-status" title="Connection" />

        {/* Announces changes, e.g. Checking → Connected. */}
        <div
          role="status"
          className="flex flex-col items-start gap-1.5 px-4 py-3 text-sm"
        >
          <span className={mutedText}>Status</span>
          <Badge tone={tone}>{label}</Badge>
          <p className={mutedText}>{message}</p>
        </div>

        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={onVerify}
            disabled={!verificationAvailable || checking}
            aria-describedby={verificationAvailable ? undefined : hintId}
            className={clsx(buttonPrimary, "w-full")}
          >
            {checking && <Spinner />}
            {checking ? "Checking…" : "Verify installation"}
          </button>
        </div>

        {!verificationAvailable && (
          <div className="border-t border-brand-ink/10 px-4 py-3">
            <Notice>
              <span id={hintId}>
                Installation checks aren&apos;t available yet, so this status
                won&apos;t change after you install the code.
              </span>
            </Notice>
          </div>
        )}
      </section>
    </Panel>
  );
};
