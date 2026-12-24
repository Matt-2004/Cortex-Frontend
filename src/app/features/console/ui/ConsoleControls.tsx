/**
 * Handles console navigation shortcuts and shows the optional sidebar clock.
 */
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { destinations, useConsoleNavigation, useConsoleSettings } from "../hooks/useConsoleSettings";

/** Shift turns the number row into symbols. Use its physical digits, but
 * respect the keyboard layout for letters when a printable key is available.
 */
function shortcutKey(event: KeyboardEvent) {
  if (/^(Digit|Numpad)[0-9]$/.test(event.code)) return event.code.slice(-1);
  if (/^[a-z0-9]$/i.test(event.key)) return event.key.toLowerCase();
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(-1).toLowerCase();
  return "";
}

export function ConsoleControls({ id, onNavigate }: { id: string; onNavigate: () => void }) {
  const router = useRouter();
  const { settings } = useConsoleSettings();
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  useConsoleNavigation(id, pathname, tab, router.replace);

  useEffect(() => {
    if (!settings.shortcuts) return;
    const paths = Object.keys(destinations);
    const control = settings.modifier === "Ctrl + Alt";

    function navigate(event: KeyboardEvent) {
      if (
        !event.altKey || event.ctrlKey !== control || event.shiftKey !== !control ||
        event.metaKey ||
        event.repeat || event.defaultPrevented || event.isComposing ||
        event.key === "Dead" || event.getModifierState("AltGraph")
      ) return;

      const key = shortcutKey(event);
      const path = paths[settings.keys.indexOf(key)];
      if (!path) return;

      // Native dialogs do not need a role attribute. Leave their controls
      // and editors (including the widget preview) in charge of the keyboard.
      if (document.querySelector("dialog[open]")) return;
      if (event.target instanceof Element && event.target.closest(
        "input, textarea, select, [contenteditable], [role=textbox], [role=combobox], [role=dialog], [role=alertdialog]",
      )) return;

      event.preventDefault();
      onNavigate();
      if (path !== pathname) router.push(path);
    }

    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [onNavigate, pathname, router, settings.keys, settings.modifier, settings.shortcuts]);

  return null;
}

export function ConsoleClock() {
  const { settings } = useConsoleSettings();
  if (settings.clock === "Off") return null;
  return (
    <LocalClock
      locale={settings.locale === "default" ? undefined : settings.locale}
      hour12={settings.clock === "12-hour"}
    />
  );
}

/** Mount only while enabled and refresh at the next local minute boundary. */
function LocalClock({ locale, hour12 }: { locale?: string; hour12: boolean }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const current = new Date();
      setNow(current);
      timer = window.setTimeout(refresh, 60_000 - current.getTime() % 60_000);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  const date = now.toLocaleDateString(locale, { dateStyle: "medium" });
  const parts = new Intl.DateTimeFormat(locale, {
    hour: hour12 ? "numeric" : "2-digit",
    minute: "2-digit",
    hourCycle: hour12 ? "h12" : "h23",
  }).formatToParts(now);
  const time = parts.map((part) => part.value).join("");

  return (
    <time
      className="console-clock mb-3 flex flex-wrap items-center justify-between gap-x-2 px-2 text-xs text-brand-ink-muted tabular-nums"
      dateTime={now.toISOString()}
      title={date + " · " + time}
    >
      <span className="console-clock-date">{date}</span>
      <span className="font-medium whitespace-nowrap text-brand-ink">
        {parts.map(({ type, value }, index) =>
          type === "dayPeriod" ? (
            <span className="console-clock-period" key={index}>{value}</span>
          ) : type === "literal" && !value.trim() ? (
            <span className="console-clock-space" key={index}>{value}</span>
          ) : value,
        )}
      </span>
    </time>
  );
}
