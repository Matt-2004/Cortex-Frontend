import {
  backendApiFetch,
  badRequest,
  forwardCredentials,
  problem,
  readJson,
  relay,
  withBackend,
} from "@/app/features/auth/server/backendClient";

type Context = { params: Promise<{ organizationId: string; path: string[] }> };

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const routes = new Map<string, string[]>([
  ["integration", ["GET", "POST", "PUT", "DELETE"]],
  ["integration/test", ["POST"]],
  ["integration/preview", ["POST"]],
  ["sync", ["POST"]],
  ["sync/status", ["GET"]],
  ["sync/history", ["GET"]],
  ["products", ["GET"]],
  ["products/live-search", ["GET"]],
  ["products/verify", ["POST"]],
]);

/** Only the catalog contract is reachable. The Cortex API owns role checks and merchant calls. */
async function catalog(request: Request, { params }: Context) {
  const { organizationId, path } = await params;
  if (!uuid.test(organizationId) || path.some((part) => part.includes("/"))) {
    return badRequest("Invalid catalog path.");
  }

  const route = path.join("/");
  const product =
    path[0] === "products" &&
    uuid.test(path[1]) &&
    (path.length === 2 || (path.length === 3 && path[2] === "live"));
  const methods = product ? ["GET"] : routes.get(route);
  if (!methods) return problem(404, "Unknown catalog endpoint.");
  if (!methods.includes(request.method)) return problem(405, "Method not allowed.");

  const site = request.headers.get("sec-fetch-site");
  if (request.method !== "GET" && site && site !== "same-origin" && site !== "none") {
    return problem(403, "Use the Cortex console to manage the catalog.");
  }

  return withBackend(async () => {
    const headers = forwardCredentials(request);
    let body: string | undefined;
    if (request.method === "PUT" || (request.method === "POST" && route !== "sync")) {
      if (
        request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
        "application/json"
      ) {
        return badRequest("A JSON body is required.");
      }
      const json = await readJson(request);
      if (!json) return badRequest("A JSON object is required.");
      body = JSON.stringify(json);
      headers.set("Content-Type", "application/json");
    }

    const query = ["sync/history", "products", "products/live-search"].includes(route)
      ? new URL(request.url).search
      : "";
    const upstream = await backendApiFetch(
      `/organizations/${organizationId}/catalog/${route}${query}`,
      { method: request.method, headers, body, redirect: "error", signal: request.signal },
    );
    // Never relay or log upstream debug HTML or stack traces on credential requests.
    if (upstream.status !== 204 && !upstream.headers.get("content-type")?.includes("json")) {
      return problem(
        upstream.ok ? 502 : upstream.status,
        "The catalog API returned an unexpected response.",
      );
    }
    const response = await relay(upstream);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}

export { catalog as GET, catalog as POST, catalog as PUT, catalog as DELETE };
