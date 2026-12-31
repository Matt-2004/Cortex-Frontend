/**
 * Types for the organization-scoped Crawled Websites history view
 * (`/console/knowledge?tab=url`).
 */

import {
  isActiveCrawlStatus,
  isTerminalCrawlStatus,
  type WebsiteCrawlStatus,
} from "./ai.types";

export { isActiveCrawlStatus, isTerminalCrawlStatus, type WebsiteCrawlStatus };

/** One website row in the organization's crawl catalog (latest crawl per site). */
export interface CrawledWebsiteItem {
  website_id: string;
  root_url: string;
  domain?: string | null;
  status: WebsiteCrawlStatus | string;
  updated_at?: string | null;
}

/** Raw response shape from GET /documents?organization_id=<uuid> (or .NET proxy). */
export interface WebsiteCatalogRawResponse {
  sources?: Array<{
    website_id?: string | null;
    root_url?: string | null;
    url?: string | null;
    status?: string | null;
    [key: string]: unknown;
  }>;
  websites?: CrawledWebsiteItem[];
  known_website_ids?: Array<string | CrawledWebsiteItem>;
}

/** Normalized catalog result distinguishing explicit empty vs unavailable catalog. */
export interface WebsiteCatalogResult {
  /** False when the deployment omits `websites` from the catalog response. */
  catalogAvailable: boolean;
  websites: CrawledWebsiteItem[];
}

/** Response from POST /api/organizations/{id}/websites (HTTP 202 Accepted). */
export interface StartWebsiteCrawlResponse {
  website_id: string;
  job_id: string;
  status: WebsiteCrawlStatus | string;
}

/** Detailed status from GET /api/v1/websites/{website_id}/status (on demand). */
export interface WebsiteStatusDetails {
  website_id: string;
  domain?: string | null;
  root_url?: string | null;
  status: WebsiteCrawlStatus | string;
  latest_job_id?: string | null;
  updated_at?: string | null;
  statistics?: {
    pages_discovered?: number;
    pages_crawled?: number;
    pages_failed?: number;
    entities_indexed?: number;
    documents_indexed?: number;
    chunks_indexed?: number;
  };
  capabilities?: {
    recommendation?: {
      ready: boolean;
      entities?: number;
      index_version?: number;
      reason?: string | null;
    };
    policy_question?: {
      ready: boolean;
      documents?: number;
      chunks?: number;
      index_version?: number;
      reason?: string | null;
    };
    agentic?: {
      ready: boolean;
      reason?: string | null;
    };
  };
  warnings?: string[];
  errors?: string[];
}

export function deriveDomain(
  domain?: string | null,
  rootUrl?: string | null,
  fallbackId?: string,
): string {
  if (domain && domain.trim()) return domain.trim();
  if (rootUrl && rootUrl.trim()) {
    try {
      return new URL(rootUrl.trim()).hostname || rootUrl.trim();
    } catch {
      return rootUrl.trim();
    }
  }
  return fallbackId || "Unknown website";
}
