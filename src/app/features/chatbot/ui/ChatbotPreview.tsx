/**
 * Integrated live preview for the Widget console page: renders the interactive
 * chat widget on a calm neutral canvas in desktop or mobile proportions,
 * updating immediately as configuration fields change.
 */
"use client";

import { useConsoleSection } from "@/app/features/console/hooks/useConsoleSection";
import { useState } from "react";
import { clsx } from "clsx";
import { Monitor, RotateCcw, Smartphone, type LucideIcon } from "lucide-react";
import { buttonGhost } from "@/app/features/console/ui/consoleUi";
import { ChatWidget, type WidgetLook } from "./ChatWidget";

type Device = "desktop" | "mobile";

const DEVICES: { id: Device; label: string; icon: LucideIcon }[] = [
  { id: "desktop", label: "Desktop", icon: Monitor },
  { id: "mobile", label: "Mobile", icon: Smartphone },
];

export const ChatbotPreview = ({ look }: { look: WidgetLook }) => {
  const [device, setDevice] = useConsoleSection("/console/widget");
  const [open, setOpen] = useState(true);
  // Bumped by "Restart" to remount the widget with a fresh conversation.
  const [run, setRun] = useState(0);

  const restart = () => {
    setRun((current) => current + 1);
    setOpen(true);
  };

  return (
    <section aria-labelledby="chatbot-preview" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="chatbot-preview"
          className="text-sm font-semibold tracking-[-0.01em] text-brand-ink"
        >
          Live preview
        </h2>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={restart}
            className={clsx(buttonGhost, "h-7.5 px-2 text-xs")}
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            Restart
          </button>

          <div
            role="group"
            aria-label="Preview device"
            className="inline-flex rounded-control border border-brand-ink/10 bg-brand-mist/80 p-0.5"
          >
            {DEVICES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={device === id}
                onClick={() => setDevice(id)}
                className={clsx(
                  "inline-flex h-6.5 items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium transition-colors duration-150",
                  device === id
                    ? "bg-white text-brand-ink shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                    : "text-brand-ink-muted hover:text-brand-ink",
                )}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-box border border-brand-ink/10 bg-brand-mist/70 p-2 sm:p-3">
        <div
          className={clsx(
            "cortex-preview-stage",
            device === "desktop"
              ? "cortex-preview-stage-desktop"
              : "cortex-preview-stage-mobile",
          )}
        >
          <ChatWidget
            key={run}
            look={look}
            open={open}
            onOpenChange={setOpen}
          />
        </div>
      </div>
    </section>
  );
};
