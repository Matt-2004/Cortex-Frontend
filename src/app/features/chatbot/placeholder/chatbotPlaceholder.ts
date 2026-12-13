import { CHATBOT_LIMITS, type ChatbotSettings } from "../types/chatbot.types";

export const defaultChatbotSettings = (
  organizationName: string,
): ChatbotSettings => ({
  name: "Assistant",
  welcomeMessage:
    `Hi, I'm ${organizationName}'s assistant. Ask me about our products, shipping or returns.`.slice(
      0,
      CHATBOT_LIMITS.welcomeMessageMax,
    ),
  primaryColor: "#00ab8f",
  position: "bottom-right",
  allowedOrigins: "",
  isEnabled: true,
  suggestedQuestions: [
    "How long does shipping take?",
    "What is your return policy?",
  ],
});
