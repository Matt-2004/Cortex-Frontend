/**
 * In-memory client-side cache for console API responses.
 * Scoped by explicit keys (e.g. `org:{id}:documents`, `user:{id}:organizations`),
 * supports fresh TTL reuse, stale-while-revalidate, StrictMode-safe in-flight
 * deduplication, reactive subscriber updates, and full clearing on sign-out / 401.
 */

export const DEFAULT_CACHE_TTL_MS = 60_000; // 60s fresh (no loading, no refetch)
const MAX_STALE_MS = 5 * 60_000; // 5m stale-while-revalidate

interface CacheEntry<T = unknown> {
  data: T;
  updatedAt: number;
  ttlMs: number;
}

const store = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();
const inFlightControllers = new Set<AbortController>();
const listeners = new Map<string, Set<() => void>>();

let testOverride: boolean | null = null;

/** Test-only hook to enable the cache inside Jest (`NODE_ENV === "test"`). */
export function setConsoleCacheEnabledForTest(enabled: boolean | null): void {
  testOverride = enabled;
}

const isCacheEnabled = () => {
  if (typeof window === "undefined") return false;
  if (testOverride !== null) return testOverride;
  return process.env.NODE_ENV !== "test";
};

function notify(key: string) {
  const subs = listeners.get(key);
  if (!subs) return;
  for (const fn of subs) fn();
}

export function getCached<T>(
  key: string,
): { data: T; fresh: boolean; updatedAt: number } | null {
  if (!isCacheEnabled() || !key) return null;
  const entry = store.get(key);
  if (!entry) return null;

  const age = Date.now() - entry.updatedAt;
  if (age > MAX_STALE_MS) {
    store.delete(key);
    return null;
  }

  return {
    data: entry.data as T,
    fresh: age < entry.ttlMs,
    updatedAt: entry.updatedAt,
  };
}

export function setCached<T>(
  key: string,
  data: T,
  ttlMs = DEFAULT_CACHE_TTL_MS,
): void {
  if (!isCacheEnabled() || !key) return;
  store.set(key, {
    data,
    updatedAt: Date.now(),
    ttlMs,
  });
  notify(key);
}

/**
 * Loads `key` through the cache with StrictMode-safe in-flight deduplication:
 * - If `force` is false and a fresh entry exists, returns it immediately.
 * - If another caller (or React StrictMode's first effect) is already fetching
 *   `key`, awaits the same promise backed by a cache-owned AbortController so
 *   unmounting one caller never aborts another caller's awaited request.
 * - Writes the resolved value back into the cache and notifies subscribers.
 */
export async function fetchCached<T>(
  key: string,
  loader: (signal: AbortSignal) => Promise<T>,
  options?: { ttlMs?: number; force?: boolean; signal?: AbortSignal },
): Promise<T> {
  const ttlMs = options?.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  const force = options?.force ?? false;

  if (!isCacheEnabled() || !key) {
    const fallback = options?.signal ?? new AbortController().signal;
    return loader(fallback);
  }

  if (!force) {
    const cached = getCached<T>(key);
    if (cached?.fresh) return cached.data;

    const existing = inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;
  }

  // Own the AbortController for cache-managed fetches so a single component
  // unmount (or React StrictMode double-effect cleanup) cannot poison a shared
  // in-flight promise awaited by another mount.
  const ownedController = new AbortController();
  inFlightControllers.add(ownedController);

  const promise = (async () => {
    const data = await loader(ownedController.signal);
    setCached(key, data, ttlMs);
    return data;
  })();

  inFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    inFlightControllers.delete(ownedController);
    if (inFlight.get(key) === promise) {
      inFlight.delete(key);
    }
  }
}

/** Invalidates an exact key or all keys starting with `keyOrPrefix`. */
export function invalidateCache(keyOrPrefix: string): void {
  if (!keyOrPrefix) return;
  for (const key of [...store.keys()]) {
    if (key === keyOrPrefix || key.startsWith(keyOrPrefix)) {
      store.delete(key);
      notify(key);
    }
  }
}

/** Clears every cached console response and aborts shared in-flight requests. */
export function clearConsoleCache(): void {
  store.clear();
  inFlight.clear();
  for (const controller of inFlightControllers) {
    controller.abort();
  }
  inFlightControllers.clear();
}

export function subscribeCache(key: string, listener: () => void): () => void {
  if (!key) return () => {};
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);
  return () => {
    const current = listeners.get(key);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) listeners.delete(key);
  };
}
