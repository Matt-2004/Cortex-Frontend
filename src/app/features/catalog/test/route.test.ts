import {
  GET,
  POST,
  PUT,
  DELETE,
} from "@/app/api/organizations/[organizationId]/catalog/[...path]/route";

jest.mock("server-only", () => ({}));

const org = "00000000-0000-0000-0000-000000000123";
const product = "00000000-0000-0000-0000-000000000456";
const upstream = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const originalFetch = global.fetch;

beforeAll(() => {
  global.fetch = upstream;
});
afterAll(() => {
  global.fetch = originalFetch;
});

function request(method: string, path: string, init: RequestInit = {}, organizationId = org) {
  const headers = new Headers(init.headers);
  headers.set("cookie", "cortex_access_token=fixture; unrelated=private");
  headers.set("authorization", "Bearer fixture");
  const url = `https://console.example/api/organizations/${organizationId}/catalog/${path}`;
  const handler = { GET, POST, PUT, DELETE }[method]!;
  return handler(new Request(url, { ...init, method, headers }), {
    params: Promise.resolve({ organizationId, path: path.split("?")[0].split("/") }),
  });
}

test.each([
  ["POST", "integration/test"],
  ["POST", "integration/preview"],
  ["POST", "integration"],
  ["GET", "integration"],
  ["PUT", "integration"],
  ["DELETE", "integration"],
  ["POST", "sync"],
  ["GET", "sync/status"],
  ["GET", "sync/history?page=2&pageSize=10"],
  ["GET", "products?attributes%5Bcolor%5D=red&maxPrice=25"],
  ["GET", "products/" + product],
  ["GET", "products/" + product + "/live"],
  ["POST", "products/verify"],
  ["GET", "products/live-search?cursor=a%2B%2F"],
])("forwards only the session and correct catalog path for %s %s", async (method, path) => {
  const body =
    method === "PUT" || (method === "POST" && path !== "sync")
      ? JSON.stringify({ items: [] })
      : undefined;
  upstream.mockResolvedValueOnce(
    method === "DELETE"
      ? new Response(null, { status: 204 })
      : Response.json({ ok: true }, { status: path === "sync" ? 202 : 200 }),
  );
  const response = await request(method, path, {
    body,
    headers: { "Content-Type": "application/json", "X-API-Key": "ignored" },
  });
  expect(response.status).toBe(method === "DELETE" ? 204 : path === "sync" ? 202 : 200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  const [url, init] = upstream.mock.calls[0];
  expect(String(url)).toMatch(/\/api\/organizations\//);
  expect(String(url).endsWith(`/api/organizations/${org}/catalog/${path}`)).toBe(true);
  expect(init).toMatchObject({ method, cache: "no-store", redirect: "error" });
  expect(init?.body).toBe(body);
  const h = new Headers(init?.headers);
  expect(h.get("cookie")).toBe("cortex_access_token=fixture");
  expect(h.get("authorization")).toBe("Bearer fixture");
  expect(h.has("X-API-Key")).toBe(false);
});

test("preserves a sanitized problem response, but never forwards non-JSON backend traces", async () => {
  const error = {
    title: "Rate limited",
    detail: "Try again later.",
    code: "merchant_rate_limited",
  };
  upstream.mockResolvedValueOnce(
    Response.json(error, { status: 429, headers: { "content-type": "application/problem+json" } }),
  );
  const result = await request("GET", "products/live-search");
  expect(result.status).toBe(429);
  expect(await result.json()).toEqual(error);
  upstream.mockResolvedValueOnce(new Response("private debug trace", { status: 502 }));
  expect(await (await request("GET", "products")).text()).not.toContain("private");
});

test("unsupported endpoints, mutations from other sites and invalid JSON never hit the backend", async () => {
  expect((await request("GET", "products/merchant-id")).status).toBe(404);
  expect((await request("DELETE", "products/" + product)).status).toBe(405);
  expect((await request("GET", "integration", {}, "not-an-org")).status).toBe(400);
  expect(
    (await request("POST", "sync", { headers: { "sec-fetch-site": "cross-site" } })).status,
  ).toBe(403);
  expect((await request("POST", "integration", { body: "{}" })).status).toBe(400);
  expect(
    (
      await request("PUT", "integration", {
        body: "null",
        headers: { "content-type": "application/json" },
      })
    ).status,
  ).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
