/**
 * Sets the page title and renders the personal settings screen at /console/settings.
 */
import type { Metadata } from "next";
import { ConsoleSettings } from "@/app/features/console/ui/ConsoleSettings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return <ConsoleSettings />;
}
