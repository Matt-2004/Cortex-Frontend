/**
 * Validates and saves preferences for each user in this browser and optionally restores their last page.
 */
"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { readTheme, themeKey } from "../../theme";
import { isConsoleTab } from "./useConsoleSection";

export const destinations = {
  "/console": "Overview",
  "/console/knowledge": "Knowledge base",
  "/console/catalog": "Product catalog",
  "/console/chat": "AI Playground",
  "/console/widget": "Widget",
  "/console/integration": "Integration",
  "/console/organizations": "Organizations",
  "/console/settings": "Settings",
};

const schema = z.strictObject({
  name: z.string().max(60),
  photo: z.string().max(700000).regex(/^(?:data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*)?$/),
  // Migrate retired clock formats without discarding other saved preferences.
  locale: z.union([
    z.enum(["default", "en-US", "en-GB", "th-TH", "zh-CN"]),
    z.enum(["my-MM", "fr-FR", "de-DE", "ja-JP"]).transform(() => "default" as const),
  ]),
  theme: z.enum(["Light", "Dark"]),
  size: z.enum(["Small", "Default", "Large"]).default("Default"),
  compact: z.boolean().default(false),
  collapse: z.boolean(),
  resume: z.boolean(),
  clock: z.enum(["Off", "12-hour", "24-hour"]),
  analytics: z.boolean(),
  shortcuts: z.boolean(),
  modifier: z.enum(["Alt + Shift", "Ctrl + Alt"]).default("Alt + Shift"),
  keys: z.array(z.string().regex(/^[a-z0-9]$/)).length(Object.keys(destinations).length)
    .refine((keys) => new Set(keys).size === keys.length),
});

export type Settings = z.infer<typeof schema>;
export const defaults: Settings = {
  name: "", photo: "", locale: "default",
  theme: "Light", size: "Default", compact: false, collapse: false, resume: false,
  clock: "Off", analytics: false, shortcuts: true, modifier: "Alt + Shift",
  keys: ["1", "2", "3", "4", "5", "6", "7", "s"],
};

export function parseSettings(raw: string) {
  const saved = JSON.parse(raw);
  // Ignore retired preferences in older local settings and exported backups.
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const key of ["start", "accent", "motion", "glass"]) delete saved[key];
    if (saved.theme === "System") {
      saved.theme = window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "Dark" : "Light";
    }
  }
  return schema.parse(saved);
}

/** Local overrides are for display only. Keep the account and membership records intact. */
export function consoleProfile(
  account: { name: string; email: string; avatarUrl: string | null },
  settings: Settings,
) {
  return {
    name: settings.name.trim() || account.name.trim() || account.email,
    avatarUrl: settings.photo || account.avatarUrl,
  };
}

const storageKey = (id: string) => "cortex.preferences.v1." + id;

export function usePreferences() {
  const [settings, setSettings] = useState(defaults);
  const [error, setError] = useState("");
  const [id, setId] = useState("");
  const latest = useRef(defaults);
  const snapshot = useRef<string | null>(null);
  const fileRequest = useRef(0);

  const apply = useCallback((next: Settings) => {
    latest.current = next;
    setSettings(next);
  }, []);

  const load = useCallback((userId: string) => {
    setId(userId);
    try {
      const raw = localStorage.getItem(storageKey(userId));
      snapshot.current = raw;
      const stored = raw ? parseSettings(raw) : defaults;
      const theme = readTheme();
      if (!theme && stored.theme === "Dark") localStorage.setItem(themeKey, stored.theme);
      apply({ ...stored, theme: theme ?? stored.theme });
      setError("");
    } catch {
      apply(defaults);
      setError("Could not read local settings. Using defaults.");
    }
  }, [apply]);

  useEffect(() => {
    if (!id) return;
    const key = storageKey(id);
    function sync(event: StorageEvent) {
      if (event.key !== null && event.key !== key && event.key !== themeKey) return;
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      // A reset in another tab also cancels pending uploads and imports.
      if (event.key !== themeKey && event.newValue === null) fileRequest.current++;
      // Events can arrive out of order. Always read the current stored value.
      load(id);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [id, load]);

  function update(change: Partial<Settings>, requireSave = false) {
    let next = { ...latest.current, ...change };
    try {
      const key = storageKey(id);
      const raw = localStorage.getItem(key);
      // Another tab may have saved or cleared before its storage event arrived.
      if (raw !== snapshot.current) {
        const stored = raw ? parseSettings(raw) : defaults;
        next = { ...stored, ...change };
      }
      next.theme = change.theme ?? readTheme() ?? next.theme;
      const encoded = JSON.stringify(next);
      localStorage.setItem(key, encoded);
      if (change.theme) localStorage.setItem(themeKey, change.theme);
      snapshot.current = encoded;
      if (!next.resume) localStorage.removeItem(key + ".last");
      setError("");
    } catch {
      if (requireSave) {
        setError("Import failed. Check that browser storage is enabled and has enough space.");
        return false;
      }
      setError("Browser storage unavailable or full. Changes may only last until reload.");
    }
    apply(next);
    return true;
  }

  /** Clear this account’s preferences and reset the shared browser theme. */
  function clearSettings() {
    const key = storageKey(id);
    fileRequest.current++;
    try {
      localStorage.removeItem(key + ".last");
      localStorage.removeItem(key);
      localStorage.setItem(themeKey, defaults.theme);
    } catch {
      setError("Could not clear all settings. Check browser storage access and try again.");
      return false;
    }
    snapshot.current = null;
    apply(defaults);
    setError("");
    return true;
  }

  return { settings, load, update, clearSettings, fileRequest, error };
}


export const PreferencesContext = createContext<ReturnType<typeof usePreferences> | null>(null);
export function useConsoleSettings() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("Console settings require ConsoleShell");
  return value;
}

/** Only restore known console routes. Never replay checkout flags or arbitrary URLs. */
const organizationRoute = /^\/console\/organizations\/[\w-]+(?:\/members\/[\w-]+)?$/;
const organizationTabs = ["members", "invitations", "settings", "billing"];

function resumePath(pathname: string, tab: string | null) {
  if (tab && isConsoleTab(pathname, tab)) return pathname + "?tab=" + tab;
  if (Object.hasOwn(destinations, pathname)) return pathname;
  if (!organizationRoute.test(pathname)) return null;
  if (pathname.includes("/members/") || !tab || !organizationTabs.includes(tab)) {
    return pathname;
  }
  return pathname + "?tab=" + tab;
}

function savedPage(value: string | null) {
  if (!value) return null;
  const [path, query] = value.split("?");
  const page = resumePath(path, new URLSearchParams(query).get("tab"));
  return page === value ? page : null;
}

export function useConsoleNavigation(
  id: string,
  pathname: string,
  tab: string | null,
  go: (path: string) => void,
) {
  const { settings } = useConsoleSettings();
  const startup = useRef<"initial" | "redirecting" | "ready">("initial");

  useEffect(() => {
    const key = storageKey(id) + ".last";

    // Only the first visit to the console root should redirect. Later visits
    // via the Overview link must be able to replace the remembered page.
    if (startup.current === "initial" && pathname === "/console" && settings.resume) {
      let target: string | null = null;
      try {
        target = savedPage(localStorage.getItem(key));
      } catch {
        // Stay on Overview if storage is unavailable.
      }
      if (target && target !== pathname) {
        startup.current = "redirecting";
        go(target);
        return;
      }
    }

    // An effect replay while the router is navigating must not save Overview.
    if (startup.current === "redirecting" && pathname === "/console") return;
    startup.current = "ready";
    const page = resumePath(pathname, tab);
    if (!settings.resume || !page) return;
    const remember = () => {
      if (document.hidden) return;
      try {
        localStorage.setItem(key, page);
      } catch {
        // Storage is optional. Keep navigation available if writing fails.
      }
    };
    remember();
    document.addEventListener("visibilitychange", remember);
    window.addEventListener("focus", remember);
    return () => {
      document.removeEventListener("visibilitychange", remember);
      window.removeEventListener("focus", remember);
    };
  }, [id, pathname, tab, settings.resume, go]);
}
