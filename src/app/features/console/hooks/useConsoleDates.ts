/**
 * Formats dates, timestamps and chart weekdays in the selected console
 * language. Browser default keeps the device locale and local time zone.
 */
"use client";

import { useContext, useMemo } from "react";
import { PreferencesContext } from "./useConsoleSettings";

export function useConsoleDates() {
  const preference = useContext(PreferencesContext)?.settings.locale;
  const locale = preference === "default" ? undefined : preference;

  return useMemo(() => {
    const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
    const timestamp = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });

    function format(formatter: Intl.DateTimeFormat, iso: string | null, fallback = "—") {
      if (!iso) return fallback;
      const date = new Date(iso);
      return Number.isNaN(date.getTime()) ? fallback : formatter.format(date);
    }

    return {
      formatDate: (iso: string | null) => format(day, iso),
      dateTime: (iso: string | null, fallback?: string) => format(timestamp, iso, fallback),
      // Use a fixed Monday at local noon so labels stay aligned in every time zone.
      weekday: (index: number) => weekday.format(new Date(2024, 0, 1 + index, 12)),
    };
  }, [locale]);
}
