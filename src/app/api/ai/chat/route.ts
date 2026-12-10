/**
 * Server route that sends a chat question to the AI service and streams the
 * answer back to the browser.
 */
import {
  aiServiceFetch,
  relayJson,
  withAiService,
} from "@/app/features/ai/server/aiServiceClient";
import type {
  ChatRequestBody,
  ChatTurn,
} from "@/app/features/ai/types/ai.types";
import {
  backendApiFetch,
  badRequest,
  forwardCredentials,
  relay,
  withBackend,
} from "@/app/features/auth/server/backendClient";
import { segment } from "@/app/features/organizations/server/organizationsProxy";

// Limits of cortex-ai-infra's PolicyQuestion; longer input gets a 422 there.
const MAX_QUESTION = 1000;
const MAX_HISTORY = 20;
const MAX_TURN = 4000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/ai/chat — body `{ organizationId, question, history }`. The
 * answer is streamed back as Server-Sent Events, passed straight through
 * from the AI service's POST /policy/stream:
 *   sources → token… → done   (or error)
 *
 * The AI service does not check who is asking (it ignores its API key for
 * now), so this route is the access check: the caller's session must belong
 * to the organization, as the backend's GET /api/organizations/{id} decides.
 */
export async function POST(request: Request) {
  const body = (await request
    .json()
    .catch(() => null)) as Partial<ChatRequestBody> | null;
  const organizationId =
    typeof body?.organizationId === "string" ? body.organizationId.trim() : "";
  const question =
    typeof body?.question === "string" ? body.question.trim() : "";
  if (!UUID.test(organizationId)) {
    return badRequest("Choose an organization first.");
  }
  if (!question) return badRequest("Type a question first.");

  const history: ChatTurn[] = Array.isArray(body?.history)
    ? body.history
        .filter(
          (t): t is ChatTurn =>
            (t?.role === "user" || t?.role === "assistant") &&
            typeof t.content === "string" &&
            t.content.trim() !== "",
        )
        .slice(-MAX_HISTORY)
        .map((t) => ({ role: t.role, content: t.content.slice(0, MAX_TURN) }))
    : [];

  return withBackend(async () => {
    // 200 for any member; 404 when not a member, 401 without a session.
    const membership = await backendApiFetch(
      `/organizations/${segment(organizationId)}`,
      { headers: forwardCredentials(request) },
    );
    if (!membership.ok) return relay(membership);

    return withAiService(async () => {
      const upstream = await aiServiceFetch("/policy/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          organizationId,
          question: question.slice(0, MAX_QUESTION),
          history,
        }),
        // Stop generating on the AI side if the visitor cancels.
        signal: request.signal,
      });

      if (!upstream.ok || !upstream.body) return relayJson(upstream);

      return new Response(upstream.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    });
  });
}
