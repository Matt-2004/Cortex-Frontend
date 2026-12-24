/**
 * Live preview: the chat widget on a stand-in of the organization's website,
 * in a desktop browser or on a phone. It redraws on every keystroke because
 * it reads the draft settings directly; nothing is saved to show it.
 */
"use client";

import { useConsoleSection } from "@/app/features/console/hooks/useConsoleSection";
import { useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { Monitor, RotateCcw, Smartphone, type LucideIcon } from "lucide-react";
import {
  Panel,
  PanelHeader,
  buttonGhost,
} from "@/app/features/console/ui/consoleUi";
import { ChatWidget, type WidgetLook } from "./ChatWidget";

type Device = "desktop" | "mobile";

const DEVICES: { id: Device; label: string; icon: LucideIcon }[] = [
  { id: "desktop", label: "Desktop", icon: Monitor },
  { id: "mobile", label: "Mobile", icon: Smartphone },
];

/** A grey bar standing in for text or a picture on the sample website. */
const Block = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={clsx("block rounded-badge bg-brand-ink/[0.07]", className)}
  />
);

export const ChatbotPreview = ({ look }: { look: WidgetLook }) => {
  const [device, setDevice] = useConsoleSection("/console/widget");
  const [open, setOpen] = useState(true);
  // Bumped by "Restart chat" to remount the widget with an empty chat.
  const [run, setRun] = useState(0);

  const restart = () => {
    setRun((current) => current + 1);
    setOpen(true);
  };

  const widget = (
    <ChatWidget
      key={run}
      look={look}
      open={open}
      onOpenChange={setOpen}
    />
  );

  return (
    <Panel className="overflow-hidden">
      <section aria-labelledby="chatbot-preview">
        <PanelHeader
          id="chatbot-preview"
          title="Live preview"
          description="Try it: open the chat, click a question or send a message."
          actions={
            <>
              <button type="button" onClick={restart} className={buttonGhost}>
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                Restart chat
              </button>
              <div
                role="group"
                aria-label="Preview device"
                className="inline-flex rounded-control border border-brand-ink/15 bg-brand-mist p-0.5"
              >
                {DEVICES.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={device === id}
                    onClick={() => setDevice(id)}
                    className={clsx(
                      "inline-flex h-7 items-center gap-1.5 rounded-badge px-2.5 text-xs font-medium transition-colors duration-150",
                      device === id
                        ? "bg-white text-brand-ink shadow-float"
                        : "text-brand-ink-muted hover:text-brand-ink",
                    )}
                  >
                    <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </>
          }
        />

        <div className="bg-brand-mist p-3 sm:p-4">
          {device === "desktop" ? (
            <DesktopFrame organizationName={look.organizationName}>
              {widget}
            </DesktopFrame>
          ) : (
            <PhoneFrame organizationName={look.organizationName}>
              {widget}
            </PhoneFrame>
          )}
        </div>
      </section>
    </Panel>
  );
};

/** A browser window with a sample storefront. */
const DesktopFrame = ({
  organizationName,
  children,
}: {
  organizationName: string;
  children: ReactNode;
}) => (
  <div className="flex h-[704px] xl:h-[clamp(460px,calc(100dvh-16rem),704px)] xl:in-data-[compact=true]:h-[clamp(510px,calc(100dvh-11.5rem),704px)] flex-col overflow-hidden rounded-box border border-brand-ink/10 bg-white shadow-float">
    <div
      aria-hidden="true"
      className="flex h-9 shrink-0 items-center gap-3 border-b border-brand-ink/10 bg-brand-wash px-3"
    >
      <span className="flex gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-brand-ink/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-brand-ink/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-brand-ink/15" />
      </span>
      <span className="flex h-6 max-w-64 flex-1 items-center truncate rounded-control border border-brand-ink/10 bg-white px-2.5 text-xs text-brand-ink-subtle">
        Your website
      </span>
    </div>

    {/* The page, then the widget floating over its corner. */}
    <div className="relative min-h-0 flex-1">
      <div aria-hidden="true" className="h-full overflow-hidden">
        <div className="flex h-12 items-center justify-between gap-4 border-b border-brand-ink/10 px-5">
          <span className="truncate text-sm font-semibold text-brand-ink">
            {organizationName}
          </span>
          <span className="hidden gap-4 sm:flex">
            <Block className="h-2 w-10" />
            <Block className="h-2 w-12" />
            <Block className="h-2 w-10" />
          </span>
        </div>
        <div className="flex flex-col gap-2.5 bg-brand-wash px-5 py-8">
          <Block className="h-4 w-48 max-w-full" />
          <Block className="h-2.5 w-64 max-w-full" />
          <Block className="mt-2 h-7 w-24" />
        </div>
        <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className={clsx(
                "flex flex-col gap-2",
                index === 2 && "hidden sm:flex",
              )}
            >
              <Block className="aspect-[4/3] w-full rounded-box" />
              <Block className="h-2.5 w-3/4" />
              <Block className="h-2 w-1/3" />
            </div>
          ))}
        </div>
      </div>
      {children}
    </div>
  </div>
);

/** A phone with the same sample site; the open chat fills its screen. */
const PhoneFrame = ({
  organizationName,
  children,
}: {
  organizationName: string;
  children: ReactNode;
}) => (
  <div className="mx-auto flex h-[560px] xl:h-[clamp(360px,calc(100dvh-16rem),560px)] xl:in-data-[compact=true]:h-[clamp(360px,calc(100dvh-11.5rem),560px)] w-full max-w-[390px] flex-col overflow-hidden rounded-card border-[6px] border-brand-ink/15 bg-white shadow-float">
    <div
      aria-hidden="true"
      className="flex h-7 shrink-0 items-center justify-between px-4 font-receipt text-[10px] text-brand-ink-muted"
    >
      <span>9:41</span>
      <span className="flex gap-1">
        <span className="h-1.5 w-3 rounded-badge bg-brand-ink/30" />
        <span className="h-1.5 w-4 rounded-badge bg-brand-ink/30" />
      </span>
    </div>
    <div className="relative min-h-0 flex-1">
      <div aria-hidden="true" className="h-full overflow-hidden">
        <div className="flex h-11 items-center justify-between border-y border-brand-ink/10 px-4">
          <span className="truncate text-sm font-semibold text-brand-ink">
            {organizationName}
          </span>
          <span className="flex flex-col gap-1">
            <Block className="h-0.5 w-4" />
            <Block className="h-0.5 w-4" />
            <Block className="h-0.5 w-4" />
          </span>
        </div>
        <div className="flex flex-col gap-2 bg-brand-wash px-4 py-6">
          <Block className="h-3.5 w-36" />
          <Block className="h-2 w-44" />
        </div>
        <div className="flex flex-col gap-4 p-4">
          {[0, 1].map((index) => (
            <div key={index} className="flex flex-col gap-2">
              <Block className="aspect-[16/10] w-full rounded-box" />
              <Block className="h-2.5 w-2/3" />
            </div>
          ))}
        </div>
      </div>
      {children}
    </div>
  </div>
);
