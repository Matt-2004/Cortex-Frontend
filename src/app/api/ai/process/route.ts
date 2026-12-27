/**
 * Server route that sends a unified chat turn (intent classification →
 * recommendation pipeline, policy RAG, or agentic) to the Cortex AI service's
 * `POST /api/v1/ai/process` endpoint.
 */
import {
  aiServiceFetch,
  relayJson,
  withAiService,
} from "@/app/features/ai/server/aiServiceClient";
import type {
  AIProcessContextTurn,
  AIProcessRequest,
} from "@/app/features/ai/types/ai.types";
import {
  backendApiFetch,
  badRequest,
  forwardCredentials,
  relay,
  withBackend,
} from "@/app/features/auth/server/backendClient";
import { segment } from "@/app/features/organizations/server/organizationsProxy";

const MAX_MESSAGE = 2000;
const MAX_TURNS = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/ai/process — checks organization membership first (same access
 * control as /api/ai/chat), then forwards to cortex-ai-infra's
 * `POST /api/v1/ai/process` with `X-Tenant-Id` and `X-Request-ID`.
 * Never sets `crawl: true` on chat turns.
 */
export async function POST(request: Request) {
  const body = (await request
    .json()
    .catch(() => null)) as Partial<AIProcessRequest> | null;

  const organizationId =
    typeof body?.organizationId === "string" ? body.organizationId.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";

  if (!UUID.test(organizationId)) {
    return badRequest("Choose an organization first.");
  }
  if (!message) {
    return badRequest("Type a question first.");
  }

  const websiteId =
    typeof body?.website_id === "string" && body.website_id.trim()
      ? body.website_id.trim().slice(0, 128)
      : null;

  const sessionId =
    typeof body?.sessionId === "string" && body.sessionId.trim()
      ? body.sessionId.trim().slice(0, 128)
      : null;

  const turns: AIProcessContextTurn[] = Array.isArray(body?.context?.turns)
    ? body.context.turns
        .filter(
          (t): t is AIProcessContextTurn =>
            Boolean(t) && typeof t.query === "string" && t.query.trim() !== "",
        )
        .slice(-MAX_TURNS)
        .map((t) => ({
          query: t.query.slice(0, MAX_MESSAGE),
          intent: typeof t.intent === "string" ? t.intent : null,
        }))
    : [];

  const requestId =
    request.headers.get("x-request-id")?.trim() || crypto.randomUUID();

  return withBackend(async () => {
    const membership = await backendApiFetch(
      `/organizations/${segment(organizationId)}`,
      { headers: forwardCredentials(request) },
    );
    if (!membership.ok) return relay(membership);

    return withAiService(async () => {
      // For website-specific retrieval, send organization identity via the
      // header and omit organization_id/organizationId from the JSON body.
      const payload: Record<string, unknown> = {
        message: message.slice(0, MAX_MESSAGE),
      };
      if (websiteId) {
        payload.website_id = websiteId;
      } else {
        payload.organizationId = organizationId;
      }
      if (sessionId) payload.sessionId = sessionId;
      if (turns.length > 0) payload.context = { turns };

      const upstream = await aiServiceFetch("/api/v1/ai/process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Tenant-Id": organizationId,
          "X-Request-ID": requestId,
        },
        body: JSON.stringify(payload),
        signal: request.signal,
      });

      return relayJson(upstream);
    });
  });
}
