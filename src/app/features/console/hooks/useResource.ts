/**
 * Hook that loads data for a console screen, caches responses in memory by
 * `cacheKey` so tab/page switches are instant, and supports explicit reloads.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import {
  isAbortError,
  toApiError,
  type ApiError,
} from "@/app/shared/utils/errors/apiError";
import {
  DEFAULT_CACHE_TTL_MS,
  fetchCached,
  getCached,
  subscribeCache,
} from "../cache/consoleCache";

export type Resource<T> =
  | { status: "loading" }
  | { status: "error"; error: ApiError }
  | { status: "ready"; data: T };

export interface UseResourceOptions {
  /** Shared scope-qualified cache key (e.g. `org:${orgId}:documents`). */
  cacheKey?: string;
  /** How long a cached response stays fresh without re-fetching (default 60s). */
  ttlMs?: number;
}

/**
 * Loads data for a console screen and keeps it reloadable.
 *
 * - When `cacheKey` has a cached value, renders it immediately with zero
 *   loading skeleton; if fresh (< `ttlMs`), skips the redundant network call;
 *   if stale, refreshes silently in the background.
 * - When `cacheKey` has no cached value, shows `{ status: "loading" }` until
 *   the backend responds, then caches and reuses the result across tab switches.
 * - `reload()` always fetches fresh data from the backend and updates the cache.
 */
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  options?: UseResourceOptions,
) {
  const cacheKey = options?.cacheKey;
  const ttlMs = options?.ttlMs ?? DEFAULT_CACHE_TTL_MS;

  const [resource, setResource] = useState<Resource<T>>(() => {
    if (cacheKey) {
      const hit = getCached<T>(cacheKey);
      if (hit) return { status: "ready", data: hit.data };
    }
    return { status: "loading" };
  });

  const handleApiError = useApiErrorHandler();
  const handleApiErrorRef = useRef(handleApiError);
  useEffect(() => {
    handleApiErrorRef.current = handleApiError;
  }, [handleApiError]);

  const controller = useRef<AbortController | null>(null);
  const hasData = useRef(resource.status === "ready");
  const prevKeyRef = useRef<string | undefined>(cacheKey);

  const setReady = useCallback((data: T) => {
    hasData.current = true;
    setResource((prev) =>
      prev.status === "ready" && Object.is(prev.data, data)
        ? prev
        : { status: "ready", data },
    );
  }, []);

  const runFetch = useCallback(
    async (force: boolean): Promise<boolean> => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;

      try {
        const data = cacheKey
          ? await fetchCached<T>(cacheKey, (signal) => load(signal), {
              ttlMs,
              force,
            })
          : await load(current.signal);

        if (current.signal.aborted) return false;
        setReady(data);
        return true;
      } catch (error) {
        if (current.signal.aborted || isAbortError(error)) return false;
        const apiError = toApiError(error);
        if (apiError.sessionExpired || hasData.current) {
          handleApiErrorRef.current(apiError);
          return false;
        }
        setResource({ status: "error", error: apiError });
        return false;
      }
    },
    [cacheKey, ttlMs, load, setReady],
  );

  const reload = useCallback(() => runFetch(true), [runFetch]);

  useEffect(() => {
    const keyChanged = prevKeyRef.current !== cacheKey;
    prevKeyRef.current = cacheKey;

    if (cacheKey) {
      const hit = getCached<T>(cacheKey);
      if (hit) {
        setReady(hit.data);
        if (hit.fresh) {
          return () => controller.current?.abort();
        }
        // Stale-while-revalidate: keep data visible while refreshing quietly.
        void runFetch(true);
        return () => controller.current?.abort();
      }
    }

    if (keyChanged) {
      hasData.current = false;
      setResource({ status: "loading" });
    }

    void runFetch(false);
    return () => controller.current?.abort();
  }, [cacheKey, runFetch, setReady]);

  // Keep sibling views in sync whenever another screen updates the same key.
  useEffect(() => {
    if (!cacheKey) return;
    return subscribeCache(cacheKey, () => {
      const hit = getCached<T>(cacheKey);
      if (hit) setReady(hit.data);
    });
  }, [cacheKey, setReady]);

  /** Shows the loading state again, then forces a fresh reload ("Try again"). */
  const retry = useCallback(() => {
    hasData.current = false;
    setResource({ status: "loading" });
    void runFetch(true);
  }, [runFetch]);

  return { resource, reload, retry };
}
