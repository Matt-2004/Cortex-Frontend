/** Applies the browser theme before the landing and authentication pages are painted. */
import type { ReactNode } from "react";
import { themeKey } from "./theme";
import { LandingTheme } from "./landing/ui/LandingTheme";

// Apply the saved palette before the server-rendered page becomes visible.
const initialTheme = `try {
  if (localStorage.getItem("${themeKey}") === "Dark") {
    document.currentScript.parentElement.dataset.theme = "Dark";
  }
} catch {}`;

export function PublicTheme({ className, children }: { className: string; children: ReactNode }) {
  return (
    <LandingTheme className={`cortex-theme bg-white text-brand-ink ${className}`}>
      <script dangerouslySetInnerHTML={{ __html: initialTheme }} />
      {children}
    </LandingTheme>
  );
}
