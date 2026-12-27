/**
 * Authenticated organization website crawl history routes:
 * - GET  /api/organizations/{organizationId}/websites
 * - POST /api/organizations/{organizationId}/websites
 *
 * Calls the .NET backend first (deriving authorization from the signed-in
 * user's session). If the .NET proxy endpoint is not yet deployed (404/405),
 * verifies organization membership via the .NET backend and forwards to the
 * configured AI service with the verified organization identity.
 */
import {
  aiServiceFetch,
  relayJson,
  withAiService,
} from "@/app/features/ai/server/aiServiceClient";
import {
  backendApiFetch,
  badRequest,
  forwardCredentials,
  readJson,
  relay,
  withBackend,
} from "@/app/features/auth/server/backendClient";
import { segment } from "@/app/features/organizations/server/organizationsProxy";

type Context = { params: Promise<{ organizationId: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/organizations/{organizationId}/websites — list crawled websites for the org. */
export async function GET(request: Request, { params }: Context) {
  const { organizationId } = await params;
  const orgId = organizationId.trim();
  if (!UUID.test(orgId)) {
    return badRequest("Invalid organization id.");
  }

  return withBackend(async () => {
    const credentials = forwardCredentials(request);

    // 1. Prefer the .NET backend proxy once deployed.
    const backendList = await backendApiFetch(
      `/organizations/${segment(orgId)}/websites`,
      { method: "GET", headers: credentials, signal: request.signal },
    );
    if (backendList.status !== 404 && backendList.status !== 405) {
      return relay(backendList);
    }

    // 2. Fallback: verify signed-in membership against .NET before reading AI catalog.
    const membership = await backendApiFetch(`/organizations/${segment(orgId)}`, {
      method: "GET",
      headers: credentials,
      signal: request.signal,
    });
    if (!membership.ok) return relay(membership);

    return withAiService(async () =>
      relayJson(
        await aiServiceFetch(
          `/documents?organization_id=${encodeURIComponent(orgId)}`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
              "X-Tenant-Id": orgId,
            },
            signal: request.signal,
          },
        ),
      ),
    );
  });
}

/** POST /api/organizations/{organizationId}/websites — start crawling a URL (HTTP 202). */
export async function POST(request: Request, { params }: Context) {
  const { organizationId } = await params;
  const orgId = organizationId.trim();
  if (!UUID.test(orgId)) {
    return badRequest("Invalid organization id.");
  }

  const body = await readJson(request);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  if (!/^https?:\/\/\S+/i.test(url)) {
    return badRequest("Enter a valid website URL starting with https:// or http://.");
  }

  return withBackend(async () => {
    const credentials = forwardCredentials(request);
    const jsonHeaders = new Headers(credentials);
    jsonHeaders.set("Content-Type", "application/json");

    // 1. Prefer the .NET backend proxy once deployed.
    const backendCrawl = await backendApiFetch(
      `/organizations/${segment(orgId)}/websites`,
      {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ url }),
        signal: request.signal,
      },
    );
    if (backendCrawl.status !== 404 && backendCrawl.status !== 405) {
      return relay(backendCrawl);
    }

    // 2. Fallback: verify signed-in membership against .NET before starting crawl.
    const membership = await backendApiFetch(`/organizations/${segment(orgId)}`, {
      method: "GET",
      headers: credentials,
      signal: request.signal,
    });
    if (!membership.ok) return relay(membership);

    return withAiService(async () =>
      relayJson(
        await aiServiceFetch("/api/v1/websites/ingest", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Tenant-Id": orgId,
          },
          body: JSON.stringify({ url }),
          signal: request.signal,
        }),
      ),
    );
  });
}
