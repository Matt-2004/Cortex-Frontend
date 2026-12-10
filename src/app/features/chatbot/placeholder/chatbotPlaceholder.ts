/**
 * Everything on the Widget page that stands in for backend data.
 *
 * The backend can't store chatbot settings yet: Cortex.Api has no chatbot
 * endpoint and OrganizationDto has no such fields. So the page starts from
 * defaults and can't publish. When an endpoint exists, add a chatbotApi
 * module (via an /api/organizations/… route handler), set
 * `publishChatbotSettings` to its save call and load the saved settings
 * instead of `defaultChatbotSettings`: the page keys off this file only.
 */
import type { ChatbotSettings } from "../types/chatbot.types";

/** What a new organization's chatbot starts with. */
export const defaultChatbotSettings = (
  organizationName: string,
): ChatbotSettings => ({
  name: "Assistant",
  welcomeMessage:
    `Hi, I'm ${organizationName}'s assistant. Ask me about our products, shipping or returns.`.slice(
      0,
      200,
    ),
  primaryColor: "#00ab8f",
  position: "bottom-right",
  suggestedQuestions: [
    "How long does shipping take?",
    "What is your return policy?",
  ],
});

/**
 * Saves and publishes the settings, resolving with what the server stored.
 * Null until the backend has an endpoint: the page disables publishing.
 */
export const publishChatbotSettings:
  | ((
      organizationId: string,
      settings: ChatbotSettings,
    ) => Promise<ChatbotSettings>)
  | null = null;
