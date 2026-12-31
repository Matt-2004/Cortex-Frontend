/**
 * Types for the Integration page (/console/integration).
 *
 * Verification states are typed cleanly so real backend verification can plug
 * in without changing the UI components.
 */

/** What the Connection panel can show. */
export type ConnectionState =
  | "not_installed"
  | "checking"
  | "connected"
  | "error";

/** Real backend installation verification lifecycle states. */
export type VerificationState = "idle" | "pending" | "verified" | "failed";
