/**
 * Types for the Integration page (/console/integration).
 *
 * These are UI states, not backend values: the backend has no integration
 * endpoints yet. When it does, map its real status values onto these in one
 * place (the API layer) instead of changing the components.
 */

/** What the Connection panel can show. */
export type ConnectionState =
  "not_installed" | "checking" | "connected" | "error";
