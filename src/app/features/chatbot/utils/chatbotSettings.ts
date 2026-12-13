/**
 * Pure helpers for chatbot settings: checking, tidying and comparing them.
 */
import type { ChatbotErrors, ChatbotSettings } from "../types/chatbot.types";
import { normalizeHex } from "./color";

export const parseOrigins = (origins: string): string[] =>
  origins.split("\n").map((origin) => origin.trim()).filter(Boolean);

/** Trimmed text and a normalized colour for the widget API. */
export const tidySettings = (settings: ChatbotSettings): ChatbotSettings => ({
  ...settings,
  name: settings.name.trim(),
  welcomeMessage: settings.welcomeMessage.trim(),
  primaryColor: normalizeHex(settings.primaryColor) ?? settings.primaryColor,
  allowedOrigins: parseOrigins(settings.allowedOrigins).join("\n"),
});

/** True when publishing `a` and `b` would store the same thing. */
export const sameSettings = (a: ChatbotSettings, b: ChatbotSettings) => {
  const x = tidySettings(a);
  const y = tidySettings(b);
  return (
    x.name === y.name &&
    x.welcomeMessage === y.welcomeMessage &&
    x.primaryColor === y.primaryColor &&
    x.position === y.position &&
    x.allowedOrigins === y.allowedOrigins &&
    x.isEnabled === y.isEnabled
  );
};

/** Errors to show next to each field; empty when the settings are valid. */
export function validateSettings(settings: ChatbotSettings): ChatbotErrors {
  const errors: ChatbotErrors = {};
  if (!settings.name.trim()) errors.name = "Enter a name.";
  if (!settings.welcomeMessage.trim()) {
    errors.welcomeMessage = "Enter a welcome message.";
  }
  if (!normalizeHex(settings.primaryColor)) {
    errors.primaryColor = "Enter a hex color, like #00ab8f.";
  }

  const origins = parseOrigins(settings.allowedOrigins);
  if (origins.length === 0 || origins.length > 20) {
    errors.allowedOrigins = "Enter between 1 and 20 website origins.";
  }

  const seen = new Set<string>();
  const questions: Record<number, string> = {};
  settings.suggestedQuestions.forEach((question, index) => {
    const key = question.trim().toLowerCase();
    if (!key) questions[index] = "Enter a question, or remove it.";
    else if (seen.has(key))
      questions[index] = "This question is already listed.";
    seen.add(key);
  });
  if (Object.keys(questions).length > 0) errors.suggestedQuestions = questions;

  return errors;
}

export const hasWidgetErrors = (errors: ChatbotErrors) =>
  Boolean(errors.name || errors.welcomeMessage || errors.primaryColor || errors.allowedOrigins);
