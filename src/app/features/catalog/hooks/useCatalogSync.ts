import { useEffect, useState } from "react";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import { toApiError } from "@/app/shared/utils/errors/apiError";
import { catalogApi } from "../api/catalogApi";
import type { Integration, SyncRun, SyncState } from "../types/catalog.types";

export const inProgress = (run?: SyncRun | null) =>
  run?.status === "Pending" || run?.status === "Running";

/** Poll only the status endpoint. A new completion refreshes stored results, never a live search. */
export function useCatalogSync(integration: Integration, reload: () => void) {
  const { organizationId, isEnabled } = integration;
  const [state, setState] = useState<SyncState | null>(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [revision, setRevision] = useState(0);
  const handleError = useApiErrorHandler();

  useEffect(() => {
    if (starting) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number;
    async function poll() {
      try {
        const next = await catalogApi.status(organizationId, signal);
        if (signal.aborted) return;
        if (next.isEnabled !== isEnabled) {
          reload();
          return;
        }
        setState(next);
        setError("");
        if (next.isEnabled) {
          const untilScheduled = Date.parse(next.nextSyncAt ?? "") - Date.now();
          const delay = inProgress(next.latest)
            ? 2000
            : Number.isFinite(untilScheduled)
              ? Math.min(60000, Math.max(10000, untilScheduled))
              : 60000;
          timer = window.setTimeout(poll, delay);
        }
      } catch (reason) {
        if (signal.aborted) return;
        const api = toApiError(reason);
        if (api.status === 404 || api.status === 403) reload();
        else if (api.sessionExpired) handleError(api);
        else setError(api.message);
      }
    }
    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [organizationId, isEnabled, revision, starting, handleError, reload]);

  const busy = starting || inProgress(state?.latest);
  const sync = async () => {
    if (busy || !isEnabled) return;
    setStarting(true);
    try {
      const run = await catalogApi.sync(organizationId);
      setState((previous) => ({
        isEnabled,
        lastSuccessfulSyncAt: (previous ?? integration).lastSuccessfulSyncAt,
        nextSyncAt: (previous ?? integration).nextSyncAt,
        latest: run,
      }));
      setError("");
    } catch (reason) {
      handleError(reason);
    } finally {
      setStarting(false);
    }
  };

  return { state, busy, sync, error, retry: () => setRevision((v) => v + 1) };
}
