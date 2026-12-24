/** Shares the landing page fonts and saved light or dark theme across authentication screens. */
import { PublicTheme } from "@/app/features/PublicTheme";
import type { ReactNode } from "react";
import { plexMono, roboto } from "@/app/features/landing/fonts";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <PublicTheme className={`${roboto.variable} ${plexMono.variable}`}>
      {children}
    </PublicTheme>
  );
}
