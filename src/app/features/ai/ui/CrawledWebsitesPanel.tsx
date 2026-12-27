/**
 * Crawled websites history table for an organization (`/console/knowledge?tab=url`).
 * Shows one row per website (latest crawl), loads detailed status on demand,
 * and launches website-scoped chat when `capabilities.policy_question.ready` is true.
 */
"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import {
  AlertTriangle,
  ChevronDown,
  ExternalLink,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import type { Organization } from "@/app/features/organizations/types/organization.types";
import {
  Badge,
  ConsoleDate,
  EmptyTableRow,
  Notice,
  Panel,
  PanelHeader,
  SkeletonRows,
  Spinner,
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

const WEBSITE_COLUMNS = ["", "w-36", "w-36"];

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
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

function statusTone(status: string): BadgeTone {
  if (status === "ready") return "success";
  if (status === "partially_ready") return "warning";
  if (status === "failed") return "danger";
  if (status === "cancelled" || status === "unknown") return "neutral";
  return "info";
}

function formatStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/\S+/i.test(url.trim());
}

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
  } = crawledWebsites;

  const [refreshing, setRefreshing] = useState(false);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  // Clear expanded rows immediately when switching organizations.
  useEffect(() => {
    setExpandedIds(new Set());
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

  return (
    <Panel className="overflow-hidden">
      <section aria-labelledby="crawled-websites-heading">
        <PanelHeader
          id="crawled-websites-heading"
          title="Crawled websites"
          count={listState.status === "ready" ? websites.length : null}
          description={`Latest crawl per website for ${organization.name}`}
          actions={
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing || listState.status === "loading"}
              className={buttonSecondary}
            >
              {refreshing ? (
                <Spinner />
              ) : (
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
              )}
              Refresh
            </button>
          }
        />

        {listState.status === "ready" && !catalogAvailable && (
          <div className="border-b border-brand-ink/10 px-4 py-3">
            <Notice tone="info">
              <p className="font-medium">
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

        <table className={clsx(tableLook, "table-fixed")}>
          <thead>
            <tr>
              <th scope="col" className={thLook}>
                Website
              </th>
              <th scope="col" className={clsx(thLook, "w-36")}>
                Status
              </th>
              <th scope="col" className={clsx(thLook, "w-36 text-right")}>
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
              websites.map((website) => {
                const expanded = expandedIds.has(website.website_id);
                return (
                  <WebsiteRow
                    key={website.website_id}
                    website={website}
                    expanded={expanded}
                    polling={pollingIds.has(website.website_id)}
                    detailsState={detailsById[website.website_id]}
                    onToggleDetails={() => toggleDetails(website.website_id)}
                    onRefreshDetails={() =>
                      void loadDetails(website.website_id, true)
                    }
                  />
                );
              })}
          </tbody>
        </table>
      </section>
    </Panel>
  );
};

const WebsiteRow = ({
  website,
  expanded,
  polling,
  detailsState,
  onToggleDetails,
  onRefreshDetails,
}: {
  website: CrawledWebsiteItem;
  expanded: boolean;
  polling: boolean;
  detailsState?: WebsiteDetailsState;
  onToggleDetails: () => void;
  onRefreshDetails: () => void;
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
  const detailsPanelId = `website-details-${website.website_id}`;

  return (
    <Fragment>
      <tr className={rowLook}>
        <td className={tdLook}>
          {isSafeHttpUrl(rootUrl) ? (
            <a
              href={rootUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 font-medium text-primary-700 hover:underline"
              title={rootUrl}
            >
              <span className="truncate">{domain}</span>
              <ExternalLink
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0"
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
        </td>

        <td className={tdLook}>
          <div className="inline-flex items-center gap-1.5">
            <Badge tone={statusTone(status)}>{formatStatusLabel(status)}</Badge>
            {isActive && <Spinner className="h-3.5 w-3.5 text-primary-700" />}
          </div>
        </td>

        <td className={clsx(tdLook, "text-right")}>
          <button
            type="button"
            onClick={onToggleDetails}
            aria-expanded={expanded}
            aria-controls={detailsPanelId}
            className={clsx(buttonGhost, "text-xs")}
          >
            {expanded ? "Hide details" : "View details"}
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
        <tr id={detailsPanelId} className={clsx(rowLook, "bg-brand-mist/60")}>
          <td colSpan={3} className="px-4 py-4">
            <WebsiteDetailsContent
              websiteId={website.website_id}
              status={status}
              polling={polling}
              detailsState={detailsState}
              onRefreshDetails={onRefreshDetails}
            />
          </td>
        </tr>
      )}
    </Fragment>
  );
};

const WebsiteDetailsContent = ({
  websiteId,
  status,
  polling,
  detailsState,
  onRefreshDetails,
}: {
  websiteId: string;
  status: string;
  polling: boolean;
  detailsState?: WebsiteDetailsState;
  onRefreshDetails: () => void;
}) => {
  if (!detailsState || detailsState.status === "loading") {
    return (
      <div className="flex items-center gap-2 py-2 text-xs text-brand-ink-muted">
        <Spinner className="h-3.5 w-3.5" />
        Loading website details…
      </div>
    );
  }

  if (detailsState.status === "error") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-box border border-status-error-border bg-status-error-bg px-3.5 py-2.5 text-xs text-status-error-text">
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

  const chatDisabledReason =
    details.status === "failed"
      ? "Crawl failed — no searchable passages are ready."
      : polling || isActiveCrawlStatus(status)
        ? "Available once indexing completes."
        : "Not ready for website chat yet.";

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-control border border-brand-ink/10 bg-white px-3 py-2">
          <dt className="text-[11px] text-brand-ink-subtle">Last updated</dt>
          <dd className="mt-0.5 text-xs font-medium text-brand-ink">
            {details.updated_at ? (
              <ConsoleDate iso={details.updated_at} />
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div className="rounded-control border border-brand-ink/10 bg-white px-3 py-2">
          <dt className="text-[11px] text-brand-ink-subtle">Pages crawled</dt>
          <dd className="mt-0.5 font-receipt text-sm font-semibold text-brand-ink tabular-nums">
            {pagesCrawled.toLocaleString()}
          </dd>
        </div>
        <div className="rounded-control border border-brand-ink/10 bg-white px-3 py-2">
          <dt className="text-[11px] text-brand-ink-subtle">Pages failed</dt>
          <dd
            className={clsx(
              "mt-0.5 font-receipt text-sm font-semibold tabular-nums",
              pagesFailed > 0 ? "text-status-warning-text" : "text-brand-ink",
            )}
          >
            {pagesFailed.toLocaleString()}
          </dd>
        </div>
        <div className="rounded-control border border-brand-ink/10 bg-white px-3 py-2">
          <dt className="text-[11px] text-brand-ink-subtle">
            Documents indexed
          </dt>
          <dd className="mt-0.5 font-receipt text-sm font-semibold text-brand-ink tabular-nums">
            {documentsIndexed.toLocaleString()}
          </dd>
        </div>
        <div className="rounded-control border border-brand-ink/10 bg-white px-3 py-2">
          <dt className="text-[11px] text-brand-ink-subtle">
            Searchable passages
          </dt>
          <dd className="mt-0.5 font-receipt text-sm font-semibold text-primary-700 tabular-nums">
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
          className="flex flex-col gap-1 rounded-box border border-status-error-border bg-status-error-bg px-3.5 py-2.5 text-xs text-status-error-text"
        >
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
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

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {policyReady ? (
            <Link
              href={`/console/chat?website_id=${encodeURIComponent(websiteId)}`}
              className={buttonPrimary}
            >
              <MessageSquare aria-hidden="true" className="h-4 w-4" />
              Chat with this website
            </Link>
          ) : (
            <>
              <button type="button" disabled className={buttonPrimary}>
                <MessageSquare aria-hidden="true" className="h-4 w-4" />
                Chat with this website
              </button>
              <span className="text-xs text-brand-ink-subtle">
                {chatDisabledReason}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onRefreshDetails}
          className={clsx(buttonGhost, "text-xs")}
        >
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          Refresh status
        </button>
      </div>
    </div>
  );
};
