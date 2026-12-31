/**
 * Organization-scoped Crawled Websites management table (`/console/knowledge?tab=url`).
 * Supports search & status filtering, responsive mobile layout, on-demand
 * sync details, plain-English processing explanations, inline re-crawl, and
 * Playground handoff once `capabilities.policy_question.ready` is true.
 */
"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import {
  AlertTriangle,
  ChevronDown,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import type { Organization } from "@/app/features/organizations/types/organization.types";
import {
  ConsoleDate,
  EmptyTableRow,
  FilterPills,
  Notice,
  SearchInput,
  SectionHeader,
  SkeletonRows,
  Spinner,
  StatusIndicator,
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  mutedText,
  rowLook,
  tableLook,
  tdLook,
  thLook,
  type BadgeTone,
} from "@/app/features/console/ui/consoleUi";
import type {
  CrawledWebsitesController,
  WebsiteDetailsState,
} from "../hooks/useCrawledWebsites";
import {
  deriveDomain,
  isActiveCrawlStatus,
  type CrawledWebsiteItem,
} from "../types/websiteHistory.types";

const WEBSITE_COLUMNS = ["", "hidden w-36 sm:table-cell", "w-28 sm:w-36"];

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  queued: "Queued",
  discovering: "Discovering",
  crawling: "Crawling",
  classifying: "Classifying",
  extracting: "Extracting",
  processing: "Processing",
  embedding: "Embedding",
  indexing: "Indexing",
  ready: "Ready",
  partially_ready: "Partially ready",
  failed: "Failed",
  cancelled: "Cancelled",
  unknown: "Unknown",
};

const STAGE_EXPLANATIONS: Record<string, string> = {
  pending: "Queued to begin crawling your site.",
  queued: "Waiting for an available crawler worker.",
  discovering: "Finding public pages and links across your website.",
  crawling: "Fetching public page content from your domain.",
  classifying: "Identifying policy pages, FAQs, and catalog listings.",
  extracting: "Extracting structured details and clean passages.",
  processing: "Preparing extracted content for indexing.",
  embedding: "Building semantic search vectors for accurate retrieval.",
  indexing: "Finalizing searchable passages in your organization's index.",
};

function statusTone(status: string): BadgeTone {
  const s = status.trim().toLowerCase();
  if (s === "ready") return "success";
  if (s === "partially_ready") return "warning";
  if (s === "failed") return "danger";
  if (s === "cancelled" || s === "unknown") return "neutral";
  return "info";
}

function formatStatusLabel(status: string): string {
  return (
    STATUS_LABELS[status.trim().toLowerCase()] ?? status.replace(/_/g, " ")
  );
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/\S+/i.test(url.trim());
}

type WebsiteFilter = "all" | "ready" | "active" | "attention";

export const CrawledWebsitesPanel = ({
  organization,
  crawledWebsites,
}: {
  organization: Organization;
  crawledWebsites: CrawledWebsitesController;
}) => {
  const {
    listState,
    catalogAvailable,
    websites,
    detailsById,
    pollingIds,
    refresh,
    loadDetails,
    submitCrawl,
  } = crawledWebsites;

  const [refreshing, setRefreshing] = useState(false);
  const [recrawlingId, setRecrawlingId] = useState<string | null>(null);
  const [recrawlError, setRecrawlError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<WebsiteFilter>("all");
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  // Clear local UI state immediately when switching organizations.
  useEffect(() => {
    setExpandedIds(new Set());
    setQuery("");
    setFilter("all");
    setRecrawlError(null);
  }, [organization.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const toggleDetails = (websiteId: string) => {
    const willExpand = !expandedIds.has(websiteId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(websiteId)) {
        next.delete(websiteId);
      } else {
        next.add(websiteId);
      }
      return next;
    });
    if (willExpand) {
      void loadDetails(websiteId);
    }
  };

  const handleRecrawl = async (websiteId: string, rootUrl: string) => {
    if (!isSafeHttpUrl(rootUrl)) return;
    setRecrawlingId(websiteId);
    setRecrawlError(null);
    try {
      await submitCrawl(rootUrl);
    } catch (err) {
      setRecrawlError(
        err instanceof Error ? err.message : "Could not start re-crawl.",
      );
    } finally {
      setRecrawlingId(null);
    }
  };

  const counts = useMemo(() => {
    let ready = 0;
    let active = 0;
    let attention = 0;
    for (const w of websites) {
      const status = (
        detailsById[w.website_id]?.status === "ready"
          ? detailsById[w.website_id].status === "ready"
            ? (detailsById[w.website_id] as { status: "ready"; data: { status: string } }).data.status
            : w.status
          : w.status
      )
        .trim()
        .toLowerCase();
      if (status === "ready") ready += 1;
      else if (isActiveCrawlStatus(status) || pollingIds.has(w.website_id)) {
        active += 1;
      } else if (status === "failed" || status === "partially_ready") {
        attention += 1;
      }
    }
    return { all: websites.length, ready, active, attention };
  }, [websites, detailsById, pollingIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return websites.filter((w) => {
      const details = detailsById[w.website_id];
      const effectiveStatus = (
        details?.status === "ready" ? details.data.status : w.status
      )
        .trim()
        .toLowerCase();

      if (filter === "ready" && effectiveStatus !== "ready") return false;
      if (
        filter === "active" &&
        !isActiveCrawlStatus(effectiveStatus) &&
        !pollingIds.has(w.website_id)
      ) {
        return false;
      }
      if (
        filter === "attention" &&
        effectiveStatus !== "failed" &&
        effectiveStatus !== "partially_ready"
      ) {
        return false;
      }

      if (q) {
        const domain = deriveDomain(w.domain, w.root_url, w.website_id);
        const match =
          domain.toLowerCase().includes(q) ||
          w.website_id.toLowerCase().includes(q) ||
          w.root_url.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [websites, detailsById, pollingIds, filter, query]);

  return (
    <section aria-labelledby="crawled-websites-heading">
      <SectionHeader
        id="crawled-websites-heading"
        title="Crawled websites"
        count={listState.status === "ready" ? websites.length : null}
        description={`Latest crawl per domain for ${organization.name.replace(/\.+$/, "")}. Open any row to view sync metrics or launch AI Playground.`}
        actions={
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing || listState.status === "loading"}
            className={clsx(buttonSecondary, "h-8 px-2.5 text-xs")}
          >
            {refreshing ? (
              <Spinner />
            ) : (
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            Refresh
          </button>
        }
      />

      {listState.status === "ready" && !catalogAvailable && (
        <div className="mb-3">
          <Notice tone="info">
            <p className="text-xs font-medium">
              Full crawl history is unavailable on this deployment.
            </p>
            <p className="mt-0.5 text-xs">
              {websites.length > 0
                ? "Showing website IDs currently retained by the backend. Open details on any website to check its latest crawl status."
                : "This deployment does not return the full website catalog yet. Any website you crawl above will appear here with live status."}
            </p>
          </Notice>
        </div>
      )}

      {recrawlError && (
        <div className="mb-3">
          <Notice tone="warning">{recrawlError}</Notice>
        </div>
      )}

      {listState.status === "ready" && websites.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
          <FilterPills
            ariaLabel="Filter crawled websites by status"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: counts.all },
              { value: "ready", label: "Ready", count: counts.ready },
              { value: "active", label: "Syncing", count: counts.active },
              {
                value: "attention",
                label: "Needs attention",
                count: counts.attention,
              },
            ]}
          />
          <SearchInput
            label="Search crawled websites"
            placeholder="Filter by domain or ID…"
            value={query}
            onChange={setQuery}
          />
        </div>
      )}

      <div className="overflow-x-auto border-t border-brand-ink/10">
        <table className={clsx(tableLook, "table-fixed")}>
          <thead>
            <tr>
              <th scope="col" className={thLook}>
                Website
              </th>
              <th
                scope="col"
                className={clsx(thLook, "hidden w-36 sm:table-cell")}
              >
                Status
              </th>
              <th
                scope="col"
                className={clsx(thLook, "w-28 text-right sm:w-36")}
              >
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody aria-busy={listState.status === "loading"}>
            {listState.status === "loading" && (
              <SkeletonRows columns={WEBSITE_COLUMNS} />
            )}

            {listState.status === "error" && (
              <EmptyTableRow
                colSpan={3}
                title={
                  listState.error.status === 403 ||
                  listState.error.status === 404
                    ? "Crawled websites are not available to you"
                    : "Crawled websites could not be loaded"
                }
              >
                <p>{listState.error.message}</p>
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  className={clsx(buttonSecondary, "mt-3")}
                >
                  Try again
                </button>
              </EmptyTableRow>
            )}

            {listState.status === "ready" && websites.length === 0 && (
              <EmptyTableRow
                colSpan={3}
                title={
                  catalogAvailable
                    ? "No crawled websites yet"
                    : "No known websites for this organization"
                }
              >
                {catalogAvailable
                  ? "Enter a website URL above to crawl and index its pages for your assistant."
                  : "Full crawl history is unavailable on this deployment. Submit a website URL above to crawl it and track its status here."}
              </EmptyTableRow>
            )}

            {listState.status === "ready" &&
              websites.length > 0 &&
              filtered.length === 0 && (
                <EmptyTableRow colSpan={3} title="No matching websites">
                  Try clearing your search query or switching the status filter.
                </EmptyTableRow>
              )}

            {listState.status === "ready" &&
              filtered.map((website) => {
                const expanded = expandedIds.has(website.website_id);
                return (
                  <WebsiteRow
                    key={website.website_id}
                    website={website}
                    expanded={expanded}
                    polling={pollingIds.has(website.website_id)}
                    recrawling={recrawlingId === website.website_id}
                    detailsState={detailsById[website.website_id]}
                    onToggleDetails={() => toggleDetails(website.website_id)}
                    onRefreshDetails={() =>
                      void loadDetails(website.website_id, true)
                    }
                    onRecrawl={(rootUrl) =>
                      void handleRecrawl(website.website_id, rootUrl)
                    }
                  />
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const WebsiteRow = ({
  website,
  expanded,
  polling,
  recrawling,
  detailsState,
  onToggleDetails,
  onRefreshDetails,
  onRecrawl,
}: {
  website: CrawledWebsiteItem;
  expanded: boolean;
  polling: boolean;
  recrawling: boolean;
  detailsState?: WebsiteDetailsState;
  onToggleDetails: () => void;
  onRefreshDetails: () => void;
  onRecrawl: (rootUrl: string) => void;
}) => {
  const details = detailsState?.status === "ready" ? detailsState.data : null;
  const rootUrl = details?.root_url || website.root_url;
  const domain = deriveDomain(
    details?.domain || website.domain,
    rootUrl,
    website.website_id,
  );
  const status = details?.status || website.status;
  const isActive = polling || isActiveCrawlStatus(status);
  const stageHint = STAGE_EXPLANATIONS[status.trim().toLowerCase()];
  const detailsPanelId = `website-details-${website.website_id}`;

  return (
    <Fragment>
      <tr className={rowLook}>
        <td className={tdLook}>
          <div className="min-w-0">
            {isSafeHttpUrl(rootUrl) ? (
              <a
                href={rootUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 font-medium text-brand-ink hover:text-primary-700 hover:underline"
                title={rootUrl}
              >
                <span className="truncate">{domain}</span>
                <ExternalLink
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 text-brand-ink-subtle"
                />
              </a>
            ) : (
              <span
                className="block truncate font-medium text-brand-ink"
                title={website.website_id}
              >
                {domain}
              </span>
            )}
            <p
              className={clsx(
                "mt-0.5 truncate font-receipt text-[11px]",
                mutedText,
              )}
              title={website.website_id}
            >
              {website.website_id}
            </p>
            {/* Mobile-only inline status row so the domain column never gets crushed */}
            <div className="mt-1.5 flex items-center gap-2 sm:hidden">
              <StatusIndicator
                tone={statusTone(status)}
                label={formatStatusLabel(status)}
                pulse={isActive}
              />
              {isActive && <Spinner className="h-3 w-3 text-primary-700" />}
            </div>
            {isActive && stageHint && (
              <p className="mt-1 text-[11px] text-brand-ink-subtle">
                {stageHint}
              </p>
            )}
          </div>
        </td>

        <td className={clsx(tdLook, "hidden sm:table-cell")}>
          <div className="inline-flex items-center gap-1.5">
            <StatusIndicator
              tone={statusTone(status)}
              label={formatStatusLabel(status)}
              pulse={isActive}
            />
            {isActive && <Spinner className="h-3 w-3 text-primary-700" />}
          </div>
        </td>

        <td className={clsx(tdLook, "text-right")}>
          <button
            type="button"
            onClick={onToggleDetails}
            aria-expanded={expanded}
            aria-controls={detailsPanelId}
            className={clsx(buttonGhost, "h-8 px-2 text-xs")}
          >
            <span className="hidden sm:inline">
              {expanded ? "Hide details" : "View details"}
            </span>
            <span className="sm:hidden">{expanded ? "Hide" : "Details"}</span>
            <ChevronDown
              aria-hidden="true"
              className={clsx(
                "h-3.5 w-3.5 transition-transform",
                expanded && "rotate-180",
              )}
            />
          </button>
        </td>
      </tr>

      {expanded && (
        <tr
          id={detailsPanelId}
          className="border-b border-brand-ink/8 bg-brand-mist/50 last:border-b-0"
        >
          <td colSpan={3} className="px-4 py-4">
            <WebsiteDetailsContent
              websiteId={website.website_id}
              rootUrl={rootUrl}
              status={status}
              polling={polling}
              recrawling={recrawling}
              detailsState={detailsState}
              onRefreshDetails={onRefreshDetails}
              onRecrawl={() => onRecrawl(rootUrl)}
            />
          </td>
        </tr>
      )}
    </Fragment>
  );
};

const WebsiteDetailsContent = ({
  websiteId,
  rootUrl,
  status,
  polling,
  recrawling,
  detailsState,
  onRefreshDetails,
  onRecrawl,
}: {
  websiteId: string;
  rootUrl: string;
  status: string;
  polling: boolean;
  recrawling: boolean;
  detailsState?: WebsiteDetailsState;
  onRefreshDetails: () => void;
  onRecrawl: () => void;
}) => {
  if (!detailsState || detailsState.status === "loading") {
    return (
      <div className="flex items-center gap-2 py-2 text-xs text-brand-ink-muted">
        <Spinner className="h-3.5 w-3.5" />
        Loading website synchronization details…
      </div>
    );
  }

  if (detailsState.status === "error") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-status-error-border bg-status-error-bg/80 px-3.5 py-2.5 text-xs text-status-error-text">
        <span className="flex items-center gap-2">
          <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
          {detailsState.error.message}
        </span>
        <button
          type="button"
          onClick={onRefreshDetails}
          className={clsx(buttonSecondary, "h-8 px-2.5 text-xs")}
        >
          Try again
        </button>
      </div>
    );
  }

  const details = detailsState.data;
  const stats = details.statistics;
  const pagesCrawled = stats?.pages_crawled ?? 0;
  const pagesFailed = stats?.pages_failed ?? 0;
  const documentsIndexed = stats?.documents_indexed ?? 0;
  const chunksIndexed = stats?.chunks_indexed ?? 0;
  const policyReady = details.capabilities?.policy_question?.ready === true;
  const warnings = details.warnings ?? [];
  const errors = details.errors ?? [];
  const canRecrawl = isSafeHttpUrl(rootUrl) && !polling && !isActiveCrawlStatus(status);

  const chatDisabledReason =
    details.status === "failed"
      ? "Crawl failed — no searchable passages are ready."
      : polling || isActiveCrawlStatus(status)
        ? "Available once indexing completes."
        : "Not ready for website chat yet.";

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-brand-ink/8 pb-3 sm:grid-cols-5">
        <div>
          <dt className="text-[11px] font-medium text-brand-ink-subtle">Last updated</dt>
          <dd className="mt-0.5 text-xs font-medium text-brand-ink">
            {details.updated_at ? <ConsoleDate iso={details.updated_at} /> : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-brand-ink-subtle">Pages crawled</dt>
          <dd className="mt-0.5 font-receipt text-sm font-semibold text-brand-ink tabular-nums">
            {pagesCrawled.toLocaleString()}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-brand-ink-subtle">Pages failed</dt>
          <dd
            className={clsx(
              "mt-0.5 font-receipt text-sm font-semibold tabular-nums",
              pagesFailed > 0 ? "text-status-warning-text" : "text-brand-ink",
            )}
          >
            {pagesFailed.toLocaleString()}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-brand-ink-subtle">
            Documents indexed
          </dt>
          <dd className="mt-0.5 font-receipt text-sm font-semibold text-brand-ink tabular-nums">
            {documentsIndexed.toLocaleString()}
          </dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-[11px] font-medium text-brand-ink-subtle">
            Searchable passages
          </dt>
          <dd className="mt-0.5 font-receipt text-sm font-semibold text-brand-ink tabular-nums">
            {chunksIndexed.toLocaleString()}
          </dd>
        </div>
      </dl>

      {(details.status === "partially_ready" ||
        pagesFailed > 0 ||
        warnings.length > 0) && (
        <Notice tone="warning">
          {pagesFailed > 0 && (
            <p className="text-xs font-medium">
              {pagesFailed} page{pagesFailed === 1 ? "" : "s"} failed during the
              latest crawl.
            </p>
          )}
          {warnings.length > 0 && (
            <ul className="mt-1 list-disc pl-4 text-xs">
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </Notice>
      )}

      {(details.status === "failed" || errors.length > 0) && (
        <div
          role="alert"
          className="flex flex-col gap-1 rounded-control border border-status-error-border bg-status-error-bg/80 px-3.5 py-2.5 text-xs text-status-error-text"
        >
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            Crawl failed
          </p>
          {errors.length > 0 ? (
            <ul className="list-disc pl-5">
              {errors.map((errText, i) => (
                <li key={i}>{errText}</li>
              ))}
            </ul>
          ) : (
            <p>The crawl did not complete successfully.</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {policyReady ? (
            <Link
              href={`/console/chat?website_id=${encodeURIComponent(websiteId)}`}
              className={clsx(buttonPrimary, "h-8 px-3 text-xs")}
            >
              <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
              Chat with this website
            </Link>
          ) : (
            <>
              <button
                type="button"
                disabled
                className={clsx(buttonPrimary, "h-8 px-3 text-xs")}
              >
                <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                Chat with this website
              </button>
              <span className="text-xs text-brand-ink-subtle">
                {chatDisabledReason}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canRecrawl && (
            <button
              type="button"
              onClick={onRecrawl}
              disabled={recrawling}
              className={clsx(buttonSecondary, "h-8 px-2.5 text-xs")}
            >
              {recrawling ? (
                <Spinner />
              ) : (
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {details.status === "failed" ? "Retry crawl" : "Re-crawl"}
            </button>
          )}
          <button
            type="button"
            onClick={onRefreshDetails}
            className={clsx(buttonGhost, "h-8 px-2.5 text-xs")}
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            Refresh status
          </button>
        </div>
      </div>
    </div>
  );
};
