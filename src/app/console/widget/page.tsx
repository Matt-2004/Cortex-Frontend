/**
 * Console widget page (/console/widget), where an organization customizes
 * how its assistant looks and greets visitors.
 */
import type { Metadata } from "next";
import { ChatbotPage } from "@/app/features/chatbot/ui/ChatbotPage";

export const metadata: Metadata = {
  title: "Widget",
  description: "Customize how your chat widget looks and greets visitors.",
};

export default function Page() {
  return <ChatbotPage />;
}
