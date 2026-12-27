/**
 * Server route that returns the public list of pricing plans.
 *
 * Caches successful backend responses in memory with in-flight deduplication so
 * repeated landing/billing loads do not trigger upstream 429 rate limits.
 */
import {
  backendApiFetch,
  relay,
  withBackend,
} from "@/app/features/auth/server/backendClient";

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const CACHE_CONTROL = "public, max-age=60, stale-while-revalidate=300";

interface PlansCache {
  body: string;
  contentType: string;
  expiresAt: number;
}

let cachedPlans: PlansCache | null = null;
let inFlightFetch: Promise<Response> | null = null;

function cachedResponse(entry: PlansCache): Response {
  return new Response(entry.body, {
    status: 200,
    headers: {
      "Content-Type": entry.contentType,
      "Cache-Control": CACHE_CONTROL,
    },
  });
}

async function fetchPlansFromBackend(): Promise<Response> {
  const upstream = await backendApiFetch("/plans");
  if (upstream.ok) {
    const contentType =
      upstream.headers.get("content-type") || "application/json";
    const body = await upstream.text();
    cachedPlans = {
      body,
      contentType,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    return cachedResponse(cachedPlans);
  }

  // If upstream rate-limits (429) or transiently fails (5xx), serve stale
  // cached plans when available instead of breaking the UI.
  if (cachedPlans && (upstream.status === 429 || upstream.status >= 500)) {
    return cachedResponse(cachedPlans);
  }

  return relay(upstream);
}

/**
 * GET /api/plans — the plan catalog, in display order. Public on the
 * backend, so no session is forwarded.
 */
export async function GET() {
  if (cachedPlans && Date.now() < cachedPlans.expiresAt) {
    return cachedResponse(cachedPlans);
  }

  return withBackend(async () => {
    if (!inFlightFetch) {
      inFlightFetch = fetchPlansFromBackend().finally(() => {
        inFlightFetch = null;
      });
    }
    const response = await inFlightFetch;
    return response.clone();
  });
}
