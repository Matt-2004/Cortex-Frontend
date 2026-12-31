/**
 * Lists catalog sync runs and the results of each import.
 */
import { useCallback, useState } from "react";
import { clsx } from "clsx";
import { useResource } from "@/app/features/console/hooks/useResource";
import {
  Badge,
  ErrorState,
  SectionHeader,
  Skeleton,
  type BadgeTone,
} from "@/app/features/console/ui/consoleUi";
import { catalogApi } from "../api/catalogApi";
import type { SyncRun } from "../types/catalog.types";
import { inProgress } from "../hooks/useCatalogSync";
import { useConsoleDates } from "@/app/features/console/hooks/useConsoleDates";
import { Pager } from "./CatalogDisplay";

const statusTone: Record<SyncRun["status"], BadgeTone> = {
  Pending: "info",
  Running: "info",
  Completed: "success",
  Partial: "warning",
  Failed: "danger",
};

export function RunStatus({ run }: { run: SyncRun }) {
  return <Badge tone={statusTone[run.status]}>{run.status}</Badge>;
}

const counts = ["imported", "updated", "deactivated", "rejected"] as const;

export function SyncHistory({ org, version }: { org: string; version: string }) {
  const [page, setPage] = useState(1);
  return <HistoryPage key={page + version} org={org} page={page} go={setPage} />;
}

function HistoryPage({ org, page, go }: { org: string; page: number; go: (p: number) => void }) {
  const { dateTime } = useConsoleDates();
  const load = useCallback(
    (signal: AbortSignal) => catalogApi.history(org, page, signal),
    [org, page],
  );
  const { resource, retry } = useResource(load);
  if (resource.status === "loading") return <Skeleton className="h-48 rounded-box" />;
  if (resource.status === "error")
    return (
      <ErrorState
        title="Could not load sync history"
        message={resource.error.message}
        onRetry={retry}
      />
    );
  const { items, total, pageSize } = resource.data;
  return (
    <section className="@container max-w-4xl">
      <SectionHeader
        title="Sync history"
        count={total}
        description="Newest first. All times are local."
      />
      {!items.length ? (
        <p className="border-t border-brand-ink/10 py-10 text-center text-sm text-brand-ink-muted">
          No syncs recorded yet.
        </p>
      ) : (
        <ol className="divide-y divide-brand-ink/10 border-t border-brand-ink/10">
          {items.map((run) => (
            <li key={run.id} className="py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-brand-ink">{run.trigger} sync</h3>
                    <RunStatus run={run} />
                  </div>
                  <p className="mt-1 text-xs text-brand-ink-muted">
                    {run.completedAt ? "Finished" : run.startedAt ? "Started" : "Queued"}{" "}
                    {dateTime(run.completedAt || run.startedAt || run.queuedAt)}
                  </p>
                </div>
                {!inProgress(run) && (
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-2 @sm:grid-cols-4 @sm:text-right">
                    {counts.map((field) => (
                      <div key={field}>
                        <dt className="text-xs text-brand-ink-muted capitalize">{field}</dt>
                        <dd
                          className={clsx(
                            "font-medium tabular-nums",
                            field === "rejected" && run.rejected > 0 && "text-status-warning-text",
                          )}
                        >
                          {run[field].toLocaleString()}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
              {run.errorSummary && (
                <p className="mt-2 text-sm wrap-anywhere text-status-warning-text">
                  {run.errorSummary}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      <Pager
        page={page}
        label={`Page ${page} of ${Math.max(1, Math.ceil(total / pageSize))}`}
        hasNext={page * pageSize < total}
        onNext={() => go(page + 1)}
        onBack={() => go(page - 1)}
      />
    </section>
  );
}
