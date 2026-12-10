/**
 * Pure helpers for chatbot settings: checking, tidying and comparing them.
 */
import type { ChatbotErrors, ChatbotSettings } from "../types/chatbot.types";
import { normalizeHex } from "./color";

/** Trimmed text and a normalized colour: what would be published. */
export const tidySettings = (settings: ChatbotSettings): ChatbotSettings => ({
  ...settings,
  name: settings.name.trim(),
  welcomeMessage: settings.welcomeMessage.trim(),
  primaryColor: normalizeHex(settings.primaryColor) ?? settings.primaryColor,
  suggestedQuestions: settings.suggestedQuestions.map((question) =>
    question.trim(),
  ),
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
    x.suggestedQuestions.length === y.suggestedQuestions.length &&
    x.suggestedQuestions.every(
      (question, i) => question === y.suggestedQuestions[i],
    )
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

export const hasErrors = (errors: ChatbotErrors) =>
  Object.keys(errors).length > 0;
