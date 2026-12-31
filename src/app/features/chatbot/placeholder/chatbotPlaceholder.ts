/**
 * Default chatbot settings used when an organization creates its widget for
 * the first time. Suggested questions start empty until explicitly configured.
 */
import { CHATBOT_LIMITS, type ChatbotSettings } from "../types/chatbot.types";

export const defaultChatbotSettings = (
  organizationName: string,
): ChatbotSettings => ({
  name: "Assistant",
  welcomeMessage:
    `Hi, I'm ${organizationName}'s assistant. How can I help you today?`.slice(
      0,
      CHATBOT_LIMITS.welcomeMessageMax,
    ),
  primaryColor: "#006d5b",
  position: "bottom-right",
  allowedOrigins: "",
  isEnabled: true,
  suggestedQuestions: [],
});
