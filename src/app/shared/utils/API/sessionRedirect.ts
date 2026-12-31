/**
 * Shared client-side redirect helper for ended/unauthorized sessions.
 * Uses a hard `window.location.replace` to `/auth/login?session=ended&returnTo=...`
 * so mounted console screens immediately stop firing further API requests.
 */

import { clearConsoleCache } from "@/app/features/console/cache/consoleCache";
import { safeReturnTo, withReturnTo } from "@/app/shared/utils/returnTo";

export const SIGN_IN_PATH = "/auth/login";

const PUBLIC_PREFIXES = ["/auth", "/invitations"];

let redirecting = false;

export const isPublicAuthPath = (pathname: string): boolean =>
  pathname === "/" ||
  PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

/**
 * Sign-in URL for a session that just failed, returning to the current page.
 * `session=ended` tells the proxy to show the form even if stale cookies
 * remain; otherwise it would send the user straight back here, in a loop.
 */
export const sessionEndedSignInPath = (): string => {
  const path = `${SIGN_IN_PATH}?session=ended`;
  if (typeof window === "undefined") return path;
  const returnTo = safeReturnTo(
    `${window.location.pathname}${window.location.search}`,
  );
  return returnTo ? withReturnTo(path, returnTo) : path;
};

/**
 * Immediately redirects the browser to `/auth/login?session=ended&returnTo=...`
 * when on a protected route. Safe to call from concurrent 401 failures: only
 * triggers once.
 */
export function redirectToLoginOnUnauthorized(): boolean {
  if (typeof window === "undefined") return false;
  if (process.env.NODE_ENV === "test") return false;
  if (isPublicAuthPath(window.location.pathname)) return false;
  if (redirecting) return true;

  redirecting = true;
  clearConsoleCache();
  window.location.replace(sessionEndedSignInPath());
  return true;
}

export function resetLoginRedirectGuard(): void {
  redirecting = false;
}
