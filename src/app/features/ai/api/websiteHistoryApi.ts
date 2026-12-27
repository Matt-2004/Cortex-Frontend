/**
 * Authenticated browser client for organization-scoped crawled website history.
 * Uses the project's shared `apiRequest` (`auth: true`) through our
 * `/api/organizations/{organizationId}/websites*` routes.
 */

import { apiRequest } from "@/app/shared/utils/API/apiClient";
import {
  deriveDomain,
  type CrawledWebsiteItem,
  type StartWebsiteCrawlResponse,
  type WebsiteCatalogRawResponse,
  type WebsiteCatalogResult,
  type WebsiteStatusDetails,
} from "../types/websiteHistory.types";

const base = (organizationId: string) =>
  `/api/organizations/${encodeURIComponent(organizationId)}/websites`;

function normalizeItem(raw: Partial<CrawledWebsiteItem>): CrawledWebsiteItem | null {
  const id = typeof raw.website_id === "string" ? raw.website_id.trim() : "";
  if (!id) return null;
  const rootUrl = typeof raw.root_url === "string" ? raw.root_url.trim() : "";
  const status =
    typeof raw.status === "string" && raw.status.trim()
      ? raw.status.trim()
      : "unknown";
  return {
    website_id: id,
    root_url: rootUrl,
    domain: deriveDomain(raw.domain, rootUrl, id),
    status,
  };
}

function dedupeWebsites(items: CrawledWebsiteItem[]): CrawledWebsiteItem[] {
  const map = new Map<string, CrawledWebsiteItem>();
  for (const item of items) {
    const prev = map.get(item.website_id);
    if (!prev) {
      map.set(item.website_id, item);
    } else {
      map.set(item.website_id, {
        website_id: item.website_id,
        root_url: item.root_url || prev.root_url,
        domain: item.domain || prev.domain,
        status: item.status !== "unknown" ? item.status : prev.status,
      });
    }
  }
  return [...map.values()];
}

function extractKnownFallbackWebsites(
  raw: WebsiteCatalogRawResponse,
): CrawledWebsiteItem[] {
  const found: CrawledWebsiteItem[] = [];

  if (Array.isArray(raw.known_website_ids)) {
    for (const entry of raw.known_website_ids) {
      if (typeof entry === "string" && entry.trim()) {
        const id = entry.trim();
        found.push({
          website_id: id,
          root_url: "",
          domain: id,
          status: "unknown",
        });
      } else if (entry && typeof entry === "object") {
        const normalized = normalizeItem(entry);
        if (normalized) found.push(normalized);
      }
    }
  }

  if (Array.isArray(raw.sources)) {
    for (const source of raw.sources) {
      if (typeof source?.website_id !== "string" || !source.website_id.trim()) {
        continue;
      }
      const rootUrl =
        typeof source.root_url === "string"
          ? source.root_url
          : typeof source.url === "string"
            ? source.url
            : "";
      const normalized = normalizeItem({
        website_id: source.website_id,
        root_url: rootUrl,
        status: typeof source.status === "string" ? source.status : "unknown",
      });
      if (normalized) found.push(normalized);
    }
  }

  return dedupeWebsites(found);
}

export function parseWebsiteCatalog(
  raw: WebsiteCatalogRawResponse | null | undefined,
): WebsiteCatalogResult {
  if (!raw || typeof raw !== "object") {
    return { catalogAvailable: false, websites: [] };
  }

  if (Array.isArray(raw.websites)) {
    const websites = dedupeWebsites(
      raw.websites
        .map((entry) => normalizeItem(entry))
        .filter((entry): entry is CrawledWebsiteItem => entry !== null),
    );
    return { catalogAvailable: true, websites };
  }

  // Missing `websites` field means full catalog is unavailable on this deployment.
  return {
    catalogAvailable: false,
    websites: extractKnownFallbackWebsites(raw),
  };
}

export const websiteHistoryApi = {
  async list(
    organizationId: string,
    signal?: AbortSignal,
  ): Promise<WebsiteCatalogResult> {
    const raw = await apiRequest<WebsiteCatalogRawResponse>(
      base(organizationId),
      { auth: true, signal },
    );
    return parseWebsiteCatalog(raw);
  },

  startCrawl(
    organizationId: string,
    url: string,
    signal?: AbortSignal,
  ): Promise<StartWebsiteCrawlResponse> {
    return apiRequest<StartWebsiteCrawlResponse>(base(organizationId), {
      method: "POST",
      body: { url },
      auth: true,
      signal,
    });
  },

  getStatus(
    organizationId: string,
    websiteId: string,
    signal?: AbortSignal,
  ): Promise<WebsiteStatusDetails> {
    return apiRequest<WebsiteStatusDetails>(
      `${base(organizationId)}/${encodeURIComponent(websiteId)}/status`,
      { auth: true, signal },
    );
  },
};
