/**
 * Types for the Widget page (/console/widget): how an organization's
 * assistant looks and greets visitors on its website.
 *
 * The backend has no chatbot settings yet (no endpoint, no fields on
 * OrganizationDto). When it does, map its response onto `ChatbotSettings`
 * in one API module instead of changing the components.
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
  /** Quick buttons shown when a chat opens. */
  suggestedQuestions: string[];
}

export const CHATBOT_LIMITS = {
  nameMax: 40,
  welcomeMessageMax: 200,
  questionMax: 80,
  questionsMax: 4,
} as const;

/**
 * Starting colours for the widget. These are the organization's website
 * colours, not Cortex UI colours, so they live here as data: they are only
 * ever painted inside the preview.
 */
export const COLOR_PRESETS: { label: string; value: string }[] = [
  { label: "Teal", value: "#00ab8f" },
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
  suggestedQuestions?: Record<number, string>;
}
