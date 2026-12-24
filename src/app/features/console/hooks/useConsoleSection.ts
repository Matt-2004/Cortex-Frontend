/**
 * Keeps console sections in the page URL so a reload or Resume last page
 * restores the same view without storing drafts or unrelated query values.
 */
"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

export const consoleSections = {
  "/console/settings": {
    general: "General",
    appearance: "Appearance",
    console: "Console",
    shortcuts: "Keyboard shortcuts",
    privacy: "Privacy & data",
    about: "About Cortex",
  },
  "/console/catalog": { products: "Products", history: "Sync history", connection: "Connection" },
  "/console/knowledge": { upload: "upload", url: "url", text: "text" },
  "/console/widget": { desktop: "desktop", mobile: "mobile" },
} as const;

export function isConsoleTab(path: string, tab: string) {
  return Object.hasOwn(consoleSections, path) &&
    Object.hasOwn(consoleSections[path as keyof typeof consoleSections], tab);
}

type SectionValue<T> = T extends object ? T[keyof T] : never;

export function useConsoleSection<Path extends keyof typeof consoleSections>(path: Path) {
  const params = useSearchParams();
  const choices = consoleSections[path];
  const entries = Object.entries(choices);
  type Value = SectionValue<typeof choices>;
  const [local, setLocal] = useState(entries[0][1]);
  const selected = params
    ? entries.find(([id]) => id === params.get("tab"))?.[1] ?? entries[0][1]
    : local;

  function select(value: Value) {
    const entry = entries.find(([, label]) => label === value);
    if (!entry) return;
    if (!params) {
      setLocal(entry[1]);
      return;
    }
    const url = new URL(window.location.href);
    if (entry === entries[0]) url.searchParams.delete("tab");
    else url.searchParams.set("tab", entry[0]);
    window.history.replaceState(null, "", url);
  }

  return [selected as Value, select] as const;
}
