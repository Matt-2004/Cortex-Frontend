/**
 * Console integration page (/console/integration), where the assistant's
 * embed code and installation steps live.
 */
import type { Metadata } from "next";
import { IntegrationPage } from "@/app/features/integration/ui/IntegrationPage";

export const metadata: Metadata = {
  title: "Integration",
  description: "Add the Cortex assistant to your website.",
};

export default function Page() {
  return <IntegrationPage />;
}
