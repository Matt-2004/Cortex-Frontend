/**
 * Browser client for our same-origin /api/* routes.
 *
 * - Always sends cookies (`credentials: "include"`); the session lives in
 *   HttpOnly cookies, never in JS.
 * - Every failure is thrown as an `ApiError` (see errors/apiError.ts).
 * - Protected calls (`auth: true`) that get 401 refresh the session once and
 *   retry. If `/api/auth/refresh` or `/api/auth/me` (or the retried call)
 *   returns 401, the session is marked ended (preventing 429 retry storms) and
 *   protected pages immediately redirect to `/auth/login?session=ended`.
 */

import {
  ApiError,
  apiErrorFromResponse,
  asSessionExpired,
  isAbortError,
  NETWORK_ERROR_STATUS,
  fallbackMessage,
} from "@/app/shared/utils/errors/apiError";
import {
  redirectToLoginOnUnauthorized,
  resetLoginRedirectGuard,
} from "./sessionRedirect";

const ME_PATH = "/api/auth/me";
const REFRESH_PATH = "/api/auth/refresh";
const REFRESH_LOCK_NAME = "cortex-auth-refresh";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRequestOptions {
  method?: Method;
  /** Sent as JSON. Omit for no body. */
  body?: unknown;
  signal?: AbortSignal;
  /** Protected call: on 401, refresh the session once and retry. */
  auth?: boolean;
  /**
   * Immediately redirect to `/auth/login?session=ended` if refresh or retry
   * returns 401 on a protected route. Defaults to `true` when `auth: true`.
   * Set to `false` on public pages that check auth optionally (e.g. invitations).
   */
  redirectOnUnauthorized?: boolean;
}

// Once /api/auth/refresh fails with 401, stop further protected calls in this
// tab from hammering /api/auth/refresh (which would otherwise trigger 429).
let sessionTerminated = false;

export function resetSessionState(): void {
  sessionTerminated = false;
  resetLoginRedirectGuard();
}

function handleUnauthorized(
  error: ApiError,
  redirectOnUnauthorized: boolean,
): never {
  sessionTerminated = true;
  if (redirectOnUnauthorized) {
    redirectToLoginOnUnauthorized();
  }
  throw asSessionExpired(error);
}

// Deduplicate concurrent GET /api/auth/me requests (e.g. React Strict Mode
// double-mount or parallel session checks) to avoid hitting backend rate limits.
let inFlightMe: Promise<unknown> | null = null;

function withSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () =>
      reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const shouldRedirect = options.redirectOnUnauthorized !== false;

  if (options.auth && sessionTerminated) {
    handleUnauthorized(
      new ApiError({
        status: 401,
        message: fallbackMessage(401),
        sessionExpired: true,
      }),
      shouldRedirect,
    );
  }

  // Deduplicate concurrent GET /api/auth/me calls across components/Strict Mode.
  const isMeGet =
    path === ME_PATH &&
    (options.method === undefined || options.method === "GET") &&
    options.body === undefined;

  if (isMeGet) {
    if (!inFlightMe) {
      inFlightMe = executeRequest<T>(path, {
        ...options,
        signal: undefined,
      }).finally(() => {
        inFlightMe = null;
      });
    }
    try {
      return await withSignal(inFlightMe as Promise<T>, options.signal);
    } catch (error) {
      if (
        shouldRedirect &&
        error instanceof ApiError &&
        (error.status === 401 || error.sessionExpired)
      ) {
        redirectToLoginOnUnauthorized();
      }
      throw error;
    }
  }

  return executeRequest<T>(path, options);
}

async function executeRequest<T>(
  path: string,
  options: ApiRequestOptions,
): Promise<T> {
  const shouldRedirect = options.redirectOnUnauthorized !== false;
  const response = await send(path, options);

  if (response.status === 401 && options.auth) {
    try {
      await refreshSession({ redirectOnUnauthorized: shouldRedirect });
    } catch (error) {
      // Refresh rejected (401) → session is gone: immediately fall back to login.
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized(error, shouldRedirect);
      }
      throw error;
    }

    const retried = await send(path, options);
    if (retried.status === 401) {
      handleUnauthorized(await apiErrorFromResponse(retried), shouldRedirect);
    }
    return parse<T>(retried);
  }

  return parse<T>(response);
}

async function send(path: string, options: ApiRequestOptions): Promise<Response> {
  const hasBody = options.body !== undefined;
  try {
    return await fetch(path, {
      method: options.method ?? (hasBody ? "POST" : "GET"),
      credentials: "include",
      cache: "no-store",
      headers: hasBody
        ? { "Content-Type": "application/json", Accept: "application/json" }
        : { Accept: "application/json" },
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError({
      status: NETWORK_ERROR_STATUS,
      message: fallbackMessage(NETWORK_ERROR_STATUS),
    });
  }
}

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) throw await apiErrorFromResponse(response);
  if (response.status === 204) return undefined as T;

  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError({ status: 502, message: fallbackMessage(502) });
  }
}

// ─── Session refresh ─────────────────────────────────────────────────
// Each refresh token works ONCE; reusing an old one revokes the session.
// So only one refresh may be in flight: shared by concurrent calls in this
// tab (`inFlight`) and serialised across tabs (Web Locks). A tab that waits
// on the lock refreshes with the already-rotated cookie, so no reuse.

let inFlight: Promise<void> | null = null;

/**
 * Refreshes the session cookies. Rejects with the backend's ApiError
 * (401 "Invalid or expired refresh token." when the session is gone) and
 * immediately redirects to `/auth/login?session=ended` on protected pages.
 */
export function refreshSession(options?: {
  redirectOnUnauthorized?: boolean;
}): Promise<void> {
  const shouldRedirect = options?.redirectOnUnauthorized !== false;

  if (sessionTerminated) {
    if (shouldRedirect) redirectToLoginOnUnauthorized();
    return Promise.reject(
      new ApiError({
        status: 401,
        message: fallbackMessage(401),
        sessionExpired: true,
      }),
    );
  }

  inFlight ??= withCrossTabLock(doRefresh).finally(() => {
    inFlight = null;
  });

  return inFlight.catch((error) => {
    if (error instanceof ApiError && error.status === 401) {
      sessionTerminated = true;
      if (shouldRedirect) redirectToLoginOnUnauthorized();
    }
    throw error;
  });
}

async function doRefresh(): Promise<void> {
  const response = await send(REFRESH_PATH, { method: "POST" });
  if (!response.ok) throw await apiErrorFromResponse(response);
  sessionTerminated = false;
}

function withCrossTabLock(fn: () => Promise<void>): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    // Settles with fn's result; the DOM typings wrap it in an extra Promise.
    return navigator.locks.request(REFRESH_LOCK_NAME, fn) as unknown as Promise<void>;
  }
  return fn();
}
