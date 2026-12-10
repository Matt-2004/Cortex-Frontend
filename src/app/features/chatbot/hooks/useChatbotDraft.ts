/**
 * Hook behind the Widget page: the last saved settings, the edits on top of
 * them, and whether the two differ.
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChatbotSettings } from "../types/chatbot.types";
import { sameSettings } from "../utils/chatbotSettings";

/**
 * Two copies of the settings: `saved` (what is live) and `draft` (what the
 * form and the preview show). Discard copies saved over draft; a successful
 * publish replaces both with what the server stored, so the page never
 * claims a publish it didn't get.
 */
export function useChatbotDraft(initial: ChatbotSettings) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const dirty = !sameSettings(saved, draft);

  const update = useCallback(
    <K extends keyof ChatbotSettings>(key: K, value: ChatbotSettings[K]) =>
      setDraft((current) => ({ ...current, [key]: value })),
    [],
  );

  const discard = useCallback(() => setDraft(saved), [saved]);

  const markPublished = useCallback((stored: ChatbotSettings) => {
    setSaved(stored);
    setDraft(stored);
  }, []);

  // A reload or closed tab would lose the edits: let the browser ask first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return { saved, draft, dirty, update, discard, markPublished };
}
