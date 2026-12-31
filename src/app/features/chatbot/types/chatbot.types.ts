/**
 * Types for the Widget page (/console/widget): how an organization's
 * assistant looks and greets visitors on its website.
 *
 */

/** The corner of the website the widget sits in. */
export type WidgetPosition = "bottom-left" | "bottom-right";

export const WIDGET_POSITIONS: { value: WidgetPosition; label: string }[] = [
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-right", label: "Bottom right" },
];

/** Everything an organization can change about its chatbot. */
export interface ChatbotSettings {
  /** Shown in the chat header. */
  name: string;
  /** The first message a visitor sees when the chat opens. */
  welcomeMessage: string;
  /**
   * The colour the user typed, kept as typed (it may be half-written).
   * Read it through `normalizeHex` before using it.
   */
  primaryColor: string;
  position: WidgetPosition;
  allowedOrigins: string;
  isEnabled: boolean;
  /** Quick buttons used in the preview. */
  suggestedQuestions: string[];
}

export const CHATBOT_LIMITS = {
  nameMax: 100,
  welcomeMessageMax: 1000,
  questionMax: 80,
  questionsMax: 4,
} as const;

/**
 * Starting colours for the widget. These are the organization's website
 * colours, not Cortex UI colours, so they live here as data: they are only
 * ever painted inside the preview.
 */
export const COLOR_PRESETS: { label: string; value: string }[] = [
  { label: "Cortex Teal", value: "#006d5b" },
  { label: "Blue", value: "#2563eb" },
  { label: "Green", value: "#15803d" },
  { label: "Rust", value: "#c2410c" },
  { label: "Plum", value: "#7e22ce" },
  { label: "Black", value: "#12172a" },
];

/** Field errors, keyed like the settings; questions by index. */
export interface ChatbotErrors {
  name?: string;
  welcomeMessage?: string;
  primaryColor?: string;
  allowedOrigins?: string;
  suggestedQuestions?: Record<number, string>;
}
