/**
 * Authenticated browser client for organization-scoped crawled website history.
 * Normalizes both snake_case (FastAPI AI service) and camelCase (.NET backend
 * proxy) response shapes cleanly so neither deployment format drops rows.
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

type AnyRecord = Record<string, unknown>;

function readString(obj: AnyRecord, ...keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function readNumber(obj: AnyRecord | undefined, ...keys: string[]): number | undefined {
  if (!obj) return undefined;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
  }
  return undefined;
}

function readBool(obj: AnyRecord | undefined, ...keys: string[]): boolean | undefined {
  if (!obj) return undefined;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "boolean") return val;
  }
  return undefined;
}

function normalizeItem(raw: unknown): CrawledWebsiteItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as AnyRecord;
  const id = readString(obj, "website_id", "websiteId", "id");
  if (!id) return null;
  const rootUrl = readString(obj, "root_url", "rootUrl", "url");
  const domain = readString(obj, "domain") || undefined;
  const status = readString(obj, "status") || "unknown";
  return {
    website_id: id,
    root_url: rootUrl,
    domain: deriveDomain(domain, rootUrl, id),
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

function extractKnownFallbackWebsites(raw: AnyRecord): CrawledWebsiteItem[] {
  const found: CrawledWebsiteItem[] = [];

  const known = raw.known_website_ids ?? raw.knownWebsiteIds;
  if (Array.isArray(known)) {
    for (const entry of known) {
      if (typeof entry === "string" && entry.trim()) {
        const id = entry.trim();
        found.push({
          website_id: id,
          root_url: "",
          domain: id,
          status: "unknown",
        });
      } else {
        const normalized = normalizeItem(entry);
        if (normalized) found.push(normalized);
      }
    }
  }

  if (Array.isArray(raw.sources)) {
    for (const entry of raw.sources) {
      if (!entry || typeof entry !== "object") continue;
      const source = entry as AnyRecord;
      const id = readString(source, "website_id", "websiteId");
      if (!id) continue;
      const rootUrl = readString(source, "root_url", "rootUrl", "url");
      const status = readString(source, "status") || "unknown";
      found.push({
        website_id: id,
        root_url: rootUrl,
        domain: deriveDomain(readString(source, "domain"), rootUrl, id),
        status,
      });
    }
  }

  return dedupeWebsites(found);
}

export function parseWebsiteCatalog(
  raw: WebsiteCatalogRawResponse | CrawledWebsiteItem[] | null | undefined,
): WebsiteCatalogResult {
  if (!raw || typeof raw !== "object") {
    return { catalogAvailable: false, websites: [] };
  }

  if (Array.isArray(raw)) {
    return {
      catalogAvailable: true,
      websites: dedupeWebsites(
        raw
          .map((entry) => normalizeItem(entry))
          .filter((entry): entry is CrawledWebsiteItem => entry !== null),
      ),
    };
  }

  const obj = raw as AnyRecord;
  const unwrapped =
    obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)
      ? (obj.data as AnyRecord)
      : obj;

  const list = unwrapped.websites ?? unwrapped.items;
  if (Array.isArray(list)) {
    const websites = dedupeWebsites(
      list
        .map((entry) => normalizeItem(entry))
        .filter((entry): entry is CrawledWebsiteItem => entry !== null),
    );
    return { catalogAvailable: true, websites };
  }

  // Missing `websites` field means full catalog is unavailable on this deployment.
  return {
    catalogAvailable: false,
    websites: extractKnownFallbackWebsites(unwrapped),
  };
}

function normalizeStartResponse(raw: unknown): StartWebsiteCrawlResponse {
  const obj = (raw && typeof raw === "object" ? raw : {}) as AnyRecord;
  return {
    website_id: readString(obj, "website_id", "websiteId", "id"),
    job_id: readString(obj, "job_id", "jobId"),
    status: readString(obj, "status") || "pending",
  };
}

function normalizeStatusDetails(
  raw: unknown,
  fallbackWebsiteId: string,
): WebsiteStatusDetails {
  const obj = (raw && typeof raw === "object" ? raw : {}) as AnyRecord;
  const stats = (
    obj.statistics && typeof obj.statistics === "object"
      ? obj.statistics
      : undefined
  ) as AnyRecord | undefined;
  const caps = (
    obj.capabilities && typeof obj.capabilities === "object"
      ? obj.capabilities
      : undefined
  ) as AnyRecord | undefined;
  const policyCap = (caps?.policy_question ?? caps?.policyQuestion) as
    | AnyRecord
    | undefined;
  const recCap = caps?.recommendation as AnyRecord | undefined;
  const agentCap = caps?.agentic as AnyRecord | undefined;

  return {
    website_id:
      readString(obj, "website_id", "websiteId", "id") || fallbackWebsiteId,
    domain: readString(obj, "domain") || null,
    root_url: readString(obj, "root_url", "rootUrl", "url") || null,
    status: readString(obj, "status") || "unknown",
    latest_job_id: readString(obj, "latest_job_id", "latestJobId") || null,
    updated_at: readString(obj, "updated_at", "updatedAt") || null,
    statistics: stats
      ? {
          pages_discovered: readNumber(stats, "pages_discovered", "pagesDiscovered"),
          pages_crawled: readNumber(stats, "pages_crawled", "pagesCrawled"),
          pages_failed: readNumber(stats, "pages_failed", "pagesFailed"),
          entities_indexed: readNumber(stats, "entities_indexed", "entitiesIndexed"),
          documents_indexed: readNumber(stats, "documents_indexed", "documentsIndexed"),
          chunks_indexed: readNumber(stats, "chunks_indexed", "chunksIndexed"),
        }
      : undefined,
    capabilities: caps
      ? {
          policy_question: policyCap
            ? {
                ready: readBool(policyCap, "ready") ?? false,
                documents: readNumber(policyCap, "documents"),
                chunks: readNumber(policyCap, "chunks"),
                index_version: readNumber(policyCap, "index_version", "indexVersion"),
                reason: readString(policyCap, "reason") || null,
              }
            : undefined,
          recommendation: recCap
            ? {
                ready: readBool(recCap, "ready") ?? false,
                entities: readNumber(recCap, "entities"),
                index_version: readNumber(recCap, "index_version", "indexVersion"),
                reason: readString(recCap, "reason") || null,
              }
            : undefined,
          agentic: agentCap
            ? {
                ready: readBool(agentCap, "ready") ?? false,
                reason: readString(agentCap, "reason") || null,
              }
            : undefined,
        }
      : undefined,
    warnings: Array.isArray(obj.warnings)
      ? obj.warnings.filter((w): w is string => typeof w === "string")
      : [],
    errors: Array.isArray(obj.errors)
      ? obj.errors.filter((e): e is string => typeof e === "string")
      : [],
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

  async startCrawl(
    organizationId: string,
    url: string,
    signal?: AbortSignal,
  ): Promise<StartWebsiteCrawlResponse> {
    const raw = await apiRequest<StartWebsiteCrawlResponse>(
      base(organizationId),
      {
        method: "POST",
        body: { url },
        auth: true,
        signal,
      },
    );
    return normalizeStartResponse(raw);
  },

  async getStatus(
    organizationId: string,
    websiteId: string,
    signal?: AbortSignal,
  ): Promise<WebsiteStatusDetails> {
    const raw = await apiRequest<WebsiteStatusDetails>(
      `${base(organizationId)}/${encodeURIComponent(websiteId)}/status`,
      { auth: true, signal },
    );
    return normalizeStatusDetails(raw, websiteId);
  },
};
