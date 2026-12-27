/**
 * Server route that fetches a crawled website's final status, statistics, and
 * capability readiness (`GET /api/v1/websites/{websiteId}/status`).
 */
import {
  aiServiceFetch,
  relayJson,
  withAiService,
} from "@/app/features/ai/server/aiServiceClient";

const resolveTenant = (request: Request): string =>
  request.headers.get("x-tenant-id")?.trim() ||
  process.env.CORTEX_AI_TENANT_ID?.trim() ||
  "default";

/** GET /api/ai/websites/{websiteId}/status — read website capability readiness. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ websiteId: string }> },
) {
  const { websiteId } = await params;
  const trimmed = websiteId.trim();
  if (!trimmed) {
    return Response.json({ detail: "Missing websiteId." }, { status: 400 });
  }

  return withAiService(async () =>
    relayJson(
      await aiServiceFetch(
        `/api/v1/websites/${encodeURIComponent(trimmed)}/status`,
        {
          method: "GET",
          headers: {
            "X-Tenant-Id": resolveTenant(request),
          },
          signal: request.signal,
        },
      ),
    ),
  );
}
