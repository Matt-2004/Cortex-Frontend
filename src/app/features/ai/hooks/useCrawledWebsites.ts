/**
 * Organization-scoped hook for Crawled Websites history:
 * - Loads the website catalog for the active organization
 * - Fetches per-website status details strictly on demand
 * - Immediately inserts/refreshes a pending row after HTTP 202 crawl submission
 *   and polls status until terminal, unmount, or organization change
 * - Clears state and cancels all in-flight requests/timers when switching orgs
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  isAbortError,
  toApiError,
  type ApiError,
} from "@/app/shared/utils/errors/apiError";
import { redirectToLoginOnUnauthorized } from "@/app/shared/utils/API/sessionRedirect";
import { websiteHistoryApi } from "../api/websiteHistoryApi";
import {
  deriveDomain,
  isActiveCrawlStatus,
  type CrawledWebsiteItem,
  type StartWebsiteCrawlResponse,
  type WebsiteStatusDetails,
} from "../types/websiteHistory.types";

/**
 * Progressive backoff for status polling so active crawls stay responsive
 * early on without hammering `/api/v1/websites/{id}/status` during long crawls.
 */
const MAX_POLL_ATTEMPTS = 35;

function getPollDelayMs(attempt: number): number {
  if (attempt < 4) return 3000;
  if (attempt < 10) return 5000;
  if (attempt < 20) return 8000;
  return 15000;
}

export type WebsiteDetailsState =
  | { status: "loading" }
  | { status: "ready"; data: WebsiteStatusDetails }
  | { status: "error"; error: ApiError };

export type WebsiteListState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; error: ApiError };

export interface CrawledWebsitesController {
  listState: WebsiteListState;
  catalogAvailable: boolean;
  websites: CrawledWebsiteItem[];
  detailsById: Record<string, WebsiteDetailsState>;
  pollingIds: ReadonlySet<string>;
  refresh: () => Promise<void>;
  loadDetails: (websiteId: string, force?: boolean) => Promise<void>;
  submitCrawl: (url: string) => Promise<StartWebsiteCrawlResponse>;
}

export function useCrawledWebsites(
  organizationId: string | null,
  enabled = true,
): CrawledWebsitesController {
  const [listState, setListState] = useState<WebsiteListState>({
    status: "loading",
  });
  const [catalogAvailable, setCatalogAvailable] = useState(true);
  const [websites, setWebsites] = useState<CrawledWebsiteItem[]>([]);
  const [detailsById, setDetailsById] = useState<
    Record<string, WebsiteDetailsState>
  >({});
  const [pollingIds, setPollingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  // Guard every async write against stale organization responses and duplicate calls.
  const activeOrgRef = useRef<string | null>(organizationId);
  const loadedOrgRef = useRef<string | null>(null);
  const detailsByIdRef = useRef<Record<string, WebsiteDetailsState>>({});
  const listAbortRef = useRef<AbortController | null>(null);
  const detailsAbortRef = useRef<Map<string, AbortController>>(new Map());
  const inFlightDetailsRef = useRef<Map<string, Promise<void>>>(new Map());
  const pollTimersRef = useRef<Map<string, number>>(new Map());
  const pollAbortsRef = useRef<Map<string, AbortController>>(new Map());
  const pollAttemptsRef = useRef<Map<string, number>>(new Map());
  const pausedPollsRef = useRef<Map<string, string>>(new Map());

  const updateDetailsState = useCallback(
    (websiteId: string, nextState: WebsiteDetailsState) => {
      detailsByIdRef.current = {
        ...detailsByIdRef.current,
        [websiteId]: nextState,
      };
      setDetailsById(detailsByIdRef.current);
    },
    [],
  );

  const deleteDetailsState = useCallback((websiteId: string) => {
    if (!(websiteId in detailsByIdRef.current)) return;
    const next = { ...detailsByIdRef.current };
    delete next[websiteId];
    detailsByIdRef.current = next;
    setDetailsById(next);
  }, []);

  const stopPollingWebsite = useCallback((websiteId: string) => {
    const timer = pollTimersRef.current.get(websiteId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      pollTimersRef.current.delete(websiteId);
    }
    const abort = pollAbortsRef.current.get(websiteId);
    if (abort) {
      abort.abort();
      pollAbortsRef.current.delete(websiteId);
    }
    pollAttemptsRef.current.delete(websiteId);
    pausedPollsRef.current.delete(websiteId);
    setPollingIds((prev) => {
      if (!prev.has(websiteId)) return prev;
      const next = new Set(prev);
      next.delete(websiteId);
      return next;
    });
  }, []);

  const stopAllWork = useCallback(() => {
    listAbortRef.current?.abort();
    listAbortRef.current = null;

    for (const controller of detailsAbortRef.current.values()) {
      controller.abort();
    }
    detailsAbortRef.current.clear();
    inFlightDetailsRef.current.clear();

    for (const timer of pollTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    pollTimersRef.current.clear();

    for (const controller of pollAbortsRef.current.values()) {
      controller.abort();
    }
    pollAbortsRef.current.clear();
    pollAttemptsRef.current.clear();
    pausedPollsRef.current.clear();
  }, []);

  const upsertWebsite = useCallback((entry: CrawledWebsiteItem) => {
    setWebsites((prev) => {
      const idx = prev.findIndex((w) => w.website_id === entry.website_id);
      if (idx === -1) return [entry, ...prev];
      const existing = prev[idx];
      const updated: CrawledWebsiteItem = {
        website_id: entry.website_id,
        root_url: entry.root_url || existing.root_url,
        domain: deriveDomain(
          entry.domain || existing.domain,
          entry.root_url || existing.root_url,
          entry.website_id,
        ),
        status: entry.status,
      };
      const copy = [...prev];
      copy[idx] = updated;
      return copy;
    });
  }, []);

  const startPollingWebsite = useCallback(
    (orgId: string, websiteId: string, restart = false) => {
      if (activeOrgRef.current !== orgId) return;

      // Avoid resetting backoff or spawning overlapping pollers for the same site.
      if (
        !restart &&
        (pollTimersRef.current.has(websiteId) ||
          pollAbortsRef.current.has(websiteId) ||
          pausedPollsRef.current.has(websiteId))
      ) {
        return;
      }

      stopPollingWebsite(websiteId);
      pollAttemptsRef.current.set(websiteId, 0);
      setPollingIds((prev) => {
        if (prev.has(websiteId)) return prev;
        return new Set(prev).add(websiteId);
      });

      const scheduleNext = (delayMs: number) => {
        if (activeOrgRef.current !== orgId) {
          stopPollingWebsite(websiteId);
          return;
        }
        const existingTimer = pollTimersRef.current.get(websiteId);
        if (existingTimer !== undefined) {
          window.clearTimeout(existingTimer);
        }
        const timer = window.setTimeout(() => {
          pollTimersRef.current.delete(websiteId);
          void pollOnce();
        }, delayMs);
        pollTimersRef.current.set(websiteId, timer);
      };

      const pollOnce = async () => {
        if (activeOrgRef.current !== orgId) {
          stopPollingWebsite(websiteId);
          return;
        }

        // Pause background polling while tab is hidden; visibilitychange resumes it.
        if (
          typeof document !== "undefined" &&
          document.visibilityState === "hidden"
        ) {
          pausedPollsRef.current.set(websiteId, orgId);
          return;
        }

        const attempt = pollAttemptsRef.current.get(websiteId) ?? 0;
        if (attempt >= MAX_POLL_ATTEMPTS) {
          stopPollingWebsite(websiteId);
          return;
        }
        pollAttemptsRef.current.set(websiteId, attempt + 1);

        // If a manual detail request is already in flight, wait for the next slot.
        if (inFlightDetailsRef.current.has(websiteId)) {
          scheduleNext(getPollDelayMs(attempt + 1));
          return;
        }

        const controller = new AbortController();
        pollAbortsRef.current.set(websiteId, controller);

        try {
          const details = await websiteHistoryApi.getStatus(
            orgId,
            websiteId,
            controller.signal,
          );
          if (pollAbortsRef.current.get(websiteId) === controller) {
            pollAbortsRef.current.delete(websiteId);
          }
          if (activeOrgRef.current !== orgId || controller.signal.aborted) {
            return;
          }

          upsertWebsite({
            website_id: websiteId,
            root_url: details.root_url || "",
            domain: deriveDomain(details.domain, details.root_url, websiteId),
            status: details.status,
          });
          updateDetailsState(websiteId, { status: "ready", data: details });

          // Allowlist check: stop immediately unless status is genuinely in-progress.
          if (!isActiveCrawlStatus(details.status)) {
            stopPollingWebsite(websiteId);
            return;
          }

          scheduleNext(getPollDelayMs(attempt + 1));
        } catch (caught) {
          if (pollAbortsRef.current.get(websiteId) === controller) {
            pollAbortsRef.current.delete(websiteId);
          }
          if (
            activeOrgRef.current !== orgId ||
            isAbortError(caught) ||
            controller.signal.aborted
          ) {
            return;
          }
          const apiError = toApiError(caught);
          if (apiError.sessionExpired || apiError.status === 401) {
            stopAllWork();
            redirectToLoginOnUnauthorized();
            return;
          }
          updateDetailsState(websiteId, { status: "error", error: apiError });
          stopPollingWebsite(websiteId);
        }
      };

      // Always defer the first poll instead of firing an immediate 0ms repeat request.
      scheduleNext(getPollDelayMs(0));
    },
    [stopAllWork, stopPollingWebsite, updateDetailsState, upsertWebsite],
  );

  // Resume any polls paused while the browser tab was in the background.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const toResume = [...pausedPollsRef.current.entries()];
      pausedPollsRef.current.clear();
      for (const [websiteId, orgId] of toResume) {
        if (activeOrgRef.current === orgId) {
          startPollingWebsite(orgId, websiteId, true);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [startPollingWebsite]);

  const fetchList = useCallback(
    async (orgId: string, keepExistingOnReload: boolean) => {
      listAbortRef.current?.abort();
      const controller = new AbortController();
      listAbortRef.current = controller;

      if (!keepExistingOnReload) {
        setListState({ status: "loading" });
      }

      try {
        const result = await websiteHistoryApi.list(orgId, controller.signal);
        if (activeOrgRef.current !== orgId || controller.signal.aborted) return;

        loadedOrgRef.current = orgId;
        setCatalogAvailable(result.catalogAvailable);
        setWebsites((prev) => {
          // Merge any active polling rows so an in-flight crawl isn't lost on refresh.
          const activeIds = new Set<string>([
            ...pollTimersRef.current.keys(),
            ...pollAbortsRef.current.keys(),
            ...pausedPollsRef.current.keys(),
          ]);
          const merged = new Map<string, CrawledWebsiteItem>();
          for (const item of result.websites) {
            merged.set(item.website_id, item);
          }
          if (keepExistingOnReload) {
            for (const item of prev) {
              if (!merged.has(item.website_id) && activeIds.has(item.website_id)) {
                merged.set(item.website_id, item);
              }
            }
          }
          return [...merged.values()];
        });
        setListState({ status: "ready" });
      } catch (caught) {
        if (
          activeOrgRef.current !== orgId ||
          isAbortError(caught) ||
          controller.signal.aborted
        ) {
          return;
        }
        const apiError = toApiError(caught);
        if (apiError.sessionExpired || apiError.status === 401) {
          stopAllWork();
          redirectToLoginOnUnauthorized();
          return;
        }
        setListState({ status: "error", error: apiError });
      }
    },
    [stopAllWork],
  );

  // Immediately clear and abort everything when organization changes or on unmount.
  useEffect(() => {
    activeOrgRef.current = organizationId;
    loadedOrgRef.current = null;
    stopAllWork();
    setWebsites([]);
    detailsByIdRef.current = {};
    setDetailsById({});
    setPollingIds(new Set());
    setCatalogAvailable(true);

    if (!organizationId) {
      setListState({ status: "ready" });
      return;
    }

    setListState({ status: "loading" });

    return () => {
      stopAllWork();
    };
  }, [organizationId, stopAllWork]);

  // Fetch the organization's crawled website catalog when the Website tab is active.
  useEffect(() => {
    if (!enabled || !organizationId) return;
    if (loadedOrgRef.current === organizationId) return;
    void fetchList(organizationId, false);
  }, [enabled, organizationId, fetchList]);

  const refresh = useCallback(async () => {
    const orgId = activeOrgRef.current;
    if (!orgId) return;
    await fetchList(orgId, true);
  }, [fetchList]);

  const loadDetails = useCallback(
    async (websiteId: string, force = false) => {
      const orgId = activeOrgRef.current;
      if (!orgId) return;

      // Coalesce concurrent requests for the same website (e.g. StrictMode / rapid clicks).
      const inFlight = inFlightDetailsRef.current.get(websiteId);
      if (inFlight) {
        return inFlight;
      }

      if (!force) {
        // If an active poll request is already in flight, let it populate details.
        if (pollAbortsRef.current.has(websiteId)) {
          return;
        }
        const existing = detailsByIdRef.current[websiteId];
        if (existing?.status === "loading" || existing?.status === "ready") {
          return;
        }
      }

      detailsAbortRef.current.get(websiteId)?.abort();
      const controller = new AbortController();
      detailsAbortRef.current.set(websiteId, controller);

      updateDetailsState(websiteId, { status: "loading" });

      const task = (async () => {
        try {
          const details = await websiteHistoryApi.getStatus(
            orgId,
            websiteId,
            controller.signal,
          );
          if (activeOrgRef.current !== orgId || controller.signal.aborted) {
            return;
          }

          upsertWebsite({
            website_id: websiteId,
            root_url: details.root_url || "",
            domain: deriveDomain(details.domain, details.root_url, websiteId),
            status: details.status,
          });
          updateDetailsState(websiteId, { status: "ready", data: details });

          if (isActiveCrawlStatus(details.status)) {
            startPollingWebsite(orgId, websiteId, false);
          } else {
            stopPollingWebsite(websiteId);
          }
        } catch (caught) {
          if (
            activeOrgRef.current !== orgId ||
            isAbortError(caught) ||
            controller.signal.aborted
          ) {
            return;
          }
          const apiError = toApiError(caught);
          if (apiError.sessionExpired || apiError.status === 401) {
            stopAllWork();
            redirectToLoginOnUnauthorized();
            return;
          }
          updateDetailsState(websiteId, { status: "error", error: apiError });
        } finally {
          if (detailsAbortRef.current.get(websiteId) === controller) {
            detailsAbortRef.current.delete(websiteId);
          }
          inFlightDetailsRef.current.delete(websiteId);
        }
      })();

      inFlightDetailsRef.current.set(websiteId, task);
      return task;
    },
    [
      startPollingWebsite,
      stopAllWork,
      stopPollingWebsite,
      updateDetailsState,
      upsertWebsite,
    ],
  );

  const submitCrawl = useCallback(
    async (url: string): Promise<StartWebsiteCrawlResponse> => {
      const orgId = activeOrgRef.current;
      if (!orgId) {
        throw new Error("Choose an organization first.");
      }

      const accepted = await websiteHistoryApi.startCrawl(orgId, url);
      if (activeOrgRef.current !== orgId) return accepted;

      const initialStatus = accepted.status || "pending";
      upsertWebsite({
        website_id: accepted.website_id,
        root_url: url,
        domain: deriveDomain(null, url, accepted.website_id),
        status: initialStatus,
      });

      // Clear stale details for a re-crawled site until fresh status arrives.
      deleteDetailsState(accepted.website_id);

      if (isActiveCrawlStatus(initialStatus)) {
        startPollingWebsite(orgId, accepted.website_id, true);
      }

      return accepted;
    },
    [deleteDetailsState, startPollingWebsite, upsertWebsite],
  );

  return {
    listState,
    catalogAvailable,
    websites,
    detailsById,
    pollingIds,
    refresh,
    loadDetails,
    submitCrawl,
  };
}
