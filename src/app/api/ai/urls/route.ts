/**
 * Server route that starts crawling a website via the Cortex AI service's
 * `POST /api/v1/websites/ingest` endpoint (returns 202 Accepted with
 * `website_id`, `job_id`, and `status`).
 */
import {
  aiServiceFetch,
  relayJson,
  withAiService,
} from "@/app/features/ai/server/aiServiceClient";

const resolveTenant = (request: Request, organizationId?: unknown): string => {
  if (typeof organizationId === "string" && organizationId.trim()) {
    return organizationId.trim();
  }
  const header = request.headers.get("x-tenant-id")?.trim();
  if (header) return header;
  return process.env.CORTEX_AI_TENANT_ID?.trim() || "default";
};

/** POST /api/ai/urls — start async website crawl ({ url, organizationId? }). */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    url?: unknown;
    organizationId?: unknown;
  } | null;

  const url = typeof body?.url === "string" ? body.url.trim() : "";
  if (!/^https?:\/\/\S+/i.test(url)) {
    return Response.json(
      { detail: "Enter a valid website URL starting with https:// or http://." },
      { status: 400 },
    );
  }

  const tenantId = resolveTenant(request, body?.organizationId);

  return withAiService(async () =>
    relayJson(
      await aiServiceFetch("/api/v1/websites/ingest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Tenant-Id": tenantId,
        },
        body: JSON.stringify({ url }),
        signal: request.signal,
      }),
    ),
  );
}
