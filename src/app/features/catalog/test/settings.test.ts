import type { Integration } from "../types/catalog.types";
import { importSettings } from "../utils/importSettings";
import { relativePaths, suggestMapping } from "../utils/sample";
import {
  canReuse,
  connectionErrors,
  connectionRequest,
  draftFrom,
  mappingErrors,
  pairError,
  settingsRequest,
  toggleRequest,
} from "../utils/settings";

const store = {
  ...settingsRequest(draftFrom(), ""),
  id: "test-store",
  organizationId: "test-org",
  name: "Athletics",
  baseUrl: "https://shop.example",
  capabilities: { liveSearch: false, liveVerification: true },
  productDetailPath: "/api/products/{id}",
  authentication: { type: "ApiKey", headerName: "X-API-Key", hasCredentials: true },
  lastSuccessfulSyncAt: null,
  nextSyncAt: null,
  createdAt: "",
  updatedAt: "",
} satisfies Integration;

test("a storefront path can replace a product URL field in saved settings", () => {
  const draft = draftFrom(store);
  draft.mapping.productUrl = "/courses/{id}";
  expect(mappingErrors(draft)).not.toHaveProperty("productUrl");
  expect(settingsRequest(draft, "").mapping.productUrl).toBe("/courses/{id}");
  draft.mapping.productUrl = "/courses";
  expect(mappingErrors(draft)).toHaveProperty("productUrl");
});

test("saved credentials survive a full edit or pause without reading a secret or writing response fields", () => {
  const draft = draftFrom(store);
  expect(canReuse(draft, store)).toBe(true);
  expect(connectionErrors(draft, "", true)).toEqual({});
  expect(connectionErrors(draft, "", false, true)).toHaveProperty("secret");
  const body = settingsRequest({ ...draft, isEnabled: false }, "");
  expect(body.authentication).toEqual({ type: "ApiKey", headerName: "X-API-Key" });
  expect(body.isEnabled).toBe(false);
  expect(body).not.toHaveProperty("capabilities");
  expect(body).not.toHaveProperty("organizationId");
  expect(body).not.toHaveProperty("id");
  expect(body.productDetailPath).toEqual(store.productDetailPath);
});

test("reuse is tied to origin, auth type and header", () => {
  const draft = draftFrom(store);
  expect(canReuse({ ...draft, baseUrl: store.baseUrl + "/" }, store)).toBe(true);
  expect(canReuse({ ...draft, baseUrl: "https://shop.example:9443" }, store)).toBe(false);
  expect(
    canReuse({ ...draft, authentication: { type: "ApiKey", headerName: "X-Shop-Key" } }, store),
  ).toBe(false);
  expect(canReuse({ ...draft, authentication: { type: "Bearer" } }, store)).toBe(false);
  expect(connectionErrors(draft, "with spaces", true)).toHaveProperty("secret");
});

test("pausing preserves even implicit variant rules and a fixed page size", () => {
  const integration: Integration = {
    ...store,
    mapping: { ...store.mapping, variantsPath: "choices", variant: null },
    pagination: { type: "Page", pageSize: 25, pageSizeParameter: null, firstPage: 0 },
  };
  const paused = toggleRequest(integration);
  expect(paused.isEnabled).toBe(false);
  expect(paused.mapping).toEqual(integration.mapping);
  expect(paused.pagination).toEqual(integration.pagination);
  expect(paused.authentication).toEqual({ type: "ApiKey", headerName: "X-API-Key" });
  expect(paused).not.toHaveProperty("capabilities");
});

test("credential parameters cannot be mapped as filters, while page tokens are allowed", () => {
  const draft = draftFrom(store);
  draft.pagination = {
    ...draft.pagination,
    type: "Cursor",
    cursorParameter: "next_page_token",
    nextCursorPath: "next",
  };
  draft.queryParameters.search = "api_key";
  expect(connectionErrors(draft, "", true)).toEqual({
    "query.search": expect.stringContaining("non-sensitive"),
  });
});

test("a probe sends only connection fields, never credentials for a public feed or API headers for bearer", () => {
  const draft = draftFrom(store);
  draft.authentication.type = "None";
  expect(connectionRequest(draft, "ignored")).toEqual({
    baseUrl: store.baseUrl,
    productsPath: "/products",
    authentication: { type: "None" },
    pagination: { type: "None" },
  });
  draft.authentication.type = "Bearer";
  expect(connectionRequest(draft, "read-only").authentication).toEqual({
    type: "Bearer",
    value: "read-only",
  });
});

test.each([
  "http://example.com",
  "https://store.example/path",
  "https://api.example?token=secret",
  "https://user@shop.example",
])("rejects a malformed origin %s before a request", (baseUrl) => {
  expect(connectionErrors({ ...draftFrom(store), baseUrl }, "", true)).toHaveProperty("baseUrl");
});

test.each(["//products", "/products?a=b", "/product", "/{id}/{id}", "/../{id}"])(
  "rejects an invalid detail path %s",
  (productDetailPath) => {
    expect(connectionErrors({ ...draftFrom(store), productDetailPath }, "", true)).toHaveProperty(
      "productDetailPath",
    );
  },
);

test("page and cursor configuration omit unused fields and keep fixed page sizes", () => {
  const draft = draftFrom(store);
  draft.pagination = {
    ...draft.pagination,
    type: "Page",
    pageSizeParameter: "",
    firstPage: 0,
    pageSize: 25,
  };
  expect(connectionRequest(draft, "").pagination).toEqual({
    type: "Page",
    pageParameter: "page",
    firstPage: 0,
    pageSize: 25,
    pageSizeParameter: null,
  });
  draft.pagination.type = "Cursor";
  expect(connectionErrors(draft, "", true)).toHaveProperty("nextCursorPath");
  draft.pagination.nextCursorPath = "data.next";
  expect(connectionRequest(draft, "").pagination).toEqual({
    type: "Cursor",
    cursorParameter: "cursor",
    nextCursorPath: "data.next",
    pageSize: 25,
    pageSizeParameter: null,
  });
  draft.queryParameters.search = "CURSOR";
  expect(connectionErrors(draft, "", true)["query.search"]).toBeDefined();
});

test("removing a detail endpoint ignores its hidden mapping for validation and save", () => {
  const draft = draftFrom(store);
  draft.mapping.detailPath = "item[";
  expect(mappingErrors(draft)).toHaveProperty("detailPath");
  draft.productDetailPath = "";
  expect(mappingErrors(draft)).toEqual({});
  expect(settingsRequest(draft, "").mapping.detailPath).toBeNull();
});

test("variant-only offers and attributes survive round trips without leaving a hidden variant mapping", () => {
  const draft = draftFrom(store);
  draft.mapping.price = "";
  draft.mapping.currency = "";
  expect(mappingErrors(draft)).toHaveProperty("price");
  expect(mappingErrors(draft)).toHaveProperty("currency");
  draft.mapping.variantsPath = "offers";
  draft.mapping.variant.attributes = [["size", "options.size"]];
  expect(mappingErrors(draft)).toEqual({});
  const body = settingsRequest(draft, "");
  expect(body.mapping.variant?.attributes).toEqual({ size: "options.size" });
  expect(body.mapping.price).toBeNull();
  expect(settingsRequest(draftFrom(body), "")).toEqual(body);
  draft.mapping.variantsPath = "";
  expect(settingsRequest(draft, "").mapping.variant).toBeNull();
  expect(
    pairError([
      ["Color", "color"],
      ["color", "other"],
    ]),
  ).toMatch(/unique/);
});

test("mapping suggestions and dropdowns use relative, case-sensitive paths from a masked sample", () => {
  const paths = [
    "data.items",
    "data.items[0]",
    ...[
      "sku",
      "title",
      "link",
      "pricing.amount",
      "pricing.currency",
      "images[0].url",
      "inventory.available",
      "variants",
      "variants[0]",
      "variants[0].ID",
      "variants[0].sku",
      "variants[0].Color",
      "variants[0].size",
    ].map((p) => "data.items[0]." + p),
  ];
  const mapping = suggestMapping({ sample: {}, truncated: true, fieldPaths: paths });
  expect(mapping).toMatchObject({
    itemsPath: "data.items",
    externalId: "sku",
    name: "title",
    productUrl: "link",
    price: "pricing.amount",
    currency: "pricing.currency",
    imageUrl: "images[0].url",
    isAvailable: "inventory.available",
    variantsPath: "variants",
    variant: {
      externalId: "ID",
      sku: "sku",
      attributes: [
        ["color", "Color"],
        ["size", "size"],
      ],
    },
  });
  expect(relativePaths(["[0].sku", "other"], "")).toEqual(["sku"]);
  expect(suggestMapping({ sample: [], fieldPaths: [], truncated: false })).toBeNull();
});

test("import accepts Cortex JSON defaults, strips unknown fields and keeps credentials out of draft state", () => {
  const input = JSON.stringify({
    name: "Store",
    baseUrl: store.baseUrl,
    productsPath: "/feed.json",
    sourceType: "JsonFeed",
    authentication: { type: "Bearer", value: "only-in-input" },
    mapping: { price: "amount", defaultCurrency: "USD" },
    unknown: "ignored",
  });
  const settings = importSettings(input)!;
  expect(settings).toMatchObject({
    sourceType: "JsonFeed",
    pagination: { type: "None" },
    isEnabled: true,
    syncIntervalMinutes: 30,
  });
  expect(settings).not.toHaveProperty("unknown");
  expect(JSON.stringify(draftFrom(settings))).not.toContain("only-in-input");
  expect(importSettings("{bad json")).toBeNull();
  expect(importSettings(input.replace('"amount"', "[1]"))).toBeNull();
});
