/**
 * Server route that cancels an active website crawl/ingestion job on the
 * Cortex AI service (`POST /api/v1/jobs/{jobId}/cancel`).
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

/** POST /api/ai/jobs/{jobId}/cancel — cancel an in-progress crawl job. */
export async function POST(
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
      await aiServiceFetch(
        `/api/v1/jobs/${encodeURIComponent(trimmed)}/cancel`,
        {
          method: "POST",
          headers: {
            "X-Tenant-Id": resolveTenant(request),
          },
          signal: request.signal,
        },
      ),
    ),
  );
}
