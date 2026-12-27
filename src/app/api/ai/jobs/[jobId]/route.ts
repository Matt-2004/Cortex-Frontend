/**
 * Server route that polls one website crawl/ingestion job's status and live
 * progress counters from the Cortex AI service (`GET /api/v1/jobs/{jobId}`).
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

/** GET /api/ai/jobs/{jobId} — fetch current crawl job progress and result. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await params;
  const trimmed = jobId.trim();
  if (!trimmed) {
    return Response.json({ detail: "Missing jobId." }, { status: 400 });
  }

  return withAiService(async () =>
    relayJson(
      await aiServiceFetch(`/api/v1/jobs/${encodeURIComponent(trimmed)}`, {
        method: "GET",
        headers: {
          "X-Tenant-Id": resolveTenant(request),
        },
        signal: request.signal,
      }),
    ),
  );
}
