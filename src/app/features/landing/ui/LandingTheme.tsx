/** Applies the shared browser theme to public pages and supplies the landing header toggle. */
"use client";

import { Moon, Sun } from "lucide-react";
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { readTheme, themeKey, type Theme } from "../../theme";

const ThemeContext = createContext({ dark: false, toggle: () => {} });

function landingTheme(): Theme {
  const shared = readTheme();
  if (shared) return shared;

  // Older consoles saved the theme per profile. Never guess between accounts.
  const profiles = Object.keys(localStorage).filter(
    key => key.startsWith("cortex.preferences.v1.") && !key.endsWith(".last"),
  );
  if (profiles.length !== 1) return "Light";
  const saved = JSON.parse(localStorage.getItem(profiles[0]) ?? "null");
  return saved?.theme === "Dark" ? "Dark" : "Light";
}

export function LandingTheme({ className, children }: { className: string; children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("Light");

  useLayoutEffect(() => {
    function sync() {
      try {
        setTheme(landingTheme());
      } catch {
        // The toggle still works for this visit when browser storage is blocked.
      }
    }
    function onStorage(event: StorageEvent) {
      if (!event.key || event.key === themeKey) sync();
    }
    sync();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  function toggle() {
    const next = theme === "Dark" ? "Light" : "Dark";
    setTheme(next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      // Keep the selected theme in memory.
    }
  }

  return (
    <ThemeContext.Provider value={{ dark: theme === "Dark", toggle }}>
      <div className={className} data-theme={theme} suppressHydrationWarning>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function ThemeToggle() {
  const { dark, toggle } = useContext(ThemeContext);
  const Icon = dark ? Sun : Moon;
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" aria-label={label} title={label} onClick={toggle}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-control hover:bg-brand-wash focus-visible:outline-2 focus-visible:outline-primary-700">
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
