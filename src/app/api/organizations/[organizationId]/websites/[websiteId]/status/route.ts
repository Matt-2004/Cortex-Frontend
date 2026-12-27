/**
 * Authenticated on-demand website crawl status route:
 * GET /api/organizations/{organizationId}/websites/{websiteId}/status
 *
 * Calls the .NET backend first; if the proxy endpoint is not yet deployed
 * (404/405), verifies signed-in organization membership via .NET and forwards
 * to the AI service's `GET /api/v1/websites/{website_id}/status` with the
 * organization identity in the header.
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
  relay,
  withBackend,
} from "@/app/features/auth/server/backendClient";
import { segment } from "@/app/features/organizations/server/organizationsProxy";

type Context = {
  params: Promise<{ organizationId: string; websiteId: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: Context) {
  const { organizationId, websiteId } = await params;
  const orgId = organizationId.trim();
  const siteId = websiteId.trim();
  if (!UUID.test(orgId)) {
    return badRequest("Invalid organization id.");
  }
  if (!siteId) {
    return badRequest("Invalid website id.");
  }

  return withBackend(async () => {
    const credentials = forwardCredentials(request);

    // 1. Prefer the .NET backend proxy once deployed.
    const backendStatus = await backendApiFetch(
      `/organizations/${segment(orgId)}/websites/${segment(siteId)}/status`,
      { method: "GET", headers: credentials, signal: request.signal },
    );
    if (backendStatus.status !== 404 && backendStatus.status !== 405) {
      return relay(backendStatus);
    }

    // 2. Fallback: verify signed-in membership against .NET before querying AI status.
    const membership = await backendApiFetch(`/organizations/${segment(orgId)}`, {
      method: "GET",
      headers: credentials,
      signal: request.signal,
    });
    if (!membership.ok) return relay(membership);

    return withAiService(async () =>
      relayJson(
        await aiServiceFetch(
          `/api/v1/websites/${encodeURIComponent(siteId)}/status`,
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
