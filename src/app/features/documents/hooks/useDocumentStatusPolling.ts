/**
 * Hook that keeps re-reading an organization's document list while any
 * document is still being processed, so its status moves on screen without a
 * page reload.
 */
"use client";

import { useEffect } from "react";
import type { Resource } from "@/app/features/console/hooks/useResource";
import type {
  DocumentStatus,
  OrganizationDocument,
} from "../types/document.types";

export const DOCUMENT_POLL_INTERVAL_MS = 2000;

// Statuses the backend moves on by itself. AwaitingUpload is left out: it
// waits on the browser's own upload, which refreshes the list when it settles.
const IN_PROGRESS: ReadonlySet<DocumentStatus> = new Set([
  "Pending",
  "Processing",
]);

/**
 * Short polling, one request at a time: each list that arrives schedules the
 * next read 2s later, and only while something is Pending or Processing.
 *
 * - The effect depends on the list itself (`data`), which changes only when
 *   `useResource` stores a new answer, never on a plain re-render. So there
 *   is at most one timer, and it is never armed while a read is in flight.
 * - A failed read leaves `data` as it was (`useResource` keeps the rows and
 *   shows one toast), so polling stops instead of toasting every 2s. The next
 *   manual Refresh or upload starts it again.
 * - Unmounting (leaving the page, switching organization) clears the timer,
 *   and `useResource` aborts a read in flight.
 *
 * `reload` must be stable, as `useResource`'s is.
 */
export function useDocumentStatusPolling(
  resource: Resource<OrganizationDocument[]>,
  reload: () => Promise<boolean>,
) {
  const data = resource.status === "ready" ? resource.data : null;

  useEffect(() => {
    if (!data?.some((document) => IN_PROGRESS.has(document.status))) return;
    const timer = setTimeout(() => void reload(), DOCUMENT_POLL_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [data, reload]);
}
