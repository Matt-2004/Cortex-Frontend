/**
 * API client for loading and saving an organization's chat widget settings.
 */
import { apiRequest } from "@/app/shared/utils/API/apiClient";
import { ApiError } from "@/app/shared/utils/errors/apiError";
import type { ChatbotSettings } from "../types/chatbot.types";
import { parseOrigins } from "../utils/chatbotSettings";

interface Widget {
  publicId: string;
  name: string;
  greeting: string;
  primaryColor: string;
  position: "left" | "right";
  allowedOrigins: string[];
  isEnabled: boolean;
  suggestedQuestions?: string[];
}

const path = (organizationId: string) =>
  `/api/organizations/${encodeURIComponent(organizationId)}/widget`;

export const widgetApi = {
  async get(organizationId: string, signal: AbortSignal) {
    try {
      return await apiRequest<Widget>(path(organizationId), { auth: true, signal });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },

  save(organizationId: string, settings: ChatbotSettings, exists: boolean) {
    return apiRequest<Widget>(path(organizationId), {
      method: exists ? "PUT" : "POST",
      auth: true,
      body: {
        name: settings.name,
        greeting: settings.welcomeMessage,
        primaryColor: settings.primaryColor,
        position: settings.position === "bottom-left" ? "left" : "right",
        allowedOrigins: parseOrigins(settings.allowedOrigins),
        isEnabled: settings.isEnabled,
      },
    });
  },
};

export const widgetSettings = (
  widget: Widget,
  suggestedQuestions: string[],
): ChatbotSettings => ({
  name: widget.name,
  welcomeMessage: widget.greeting,
  primaryColor: widget.primaryColor,
  position: widget.position === "left" ? "bottom-left" : "bottom-right",
  allowedOrigins: widget.allowedOrigins.join("\n"),
  isEnabled: widget.isEnabled,
  suggestedQuestions: widget.suggestedQuestions ?? suggestedQuestions,
});

export type { Widget };
