import type {
  Attributes,
  ConnectionRequest,
  Integration,
  ProductMapping,
  QueryParameters,
  Settings,
  VariantMapping,
} from "../types/catalog.types";

export type Pair = [string, string];
type WithRows<T> = Omit<T, "attributes"> & { attributes: Pair[] };

// The password input owns an unsaved secret. It never enters the draft, browser storage or URLs.
export type Draft = Omit<Settings, "authentication" | "mapping" | "queryParameters"> & {
  authentication: Omit<ConnectionRequest["authentication"], "value">;
  mapping: WithRows<Omit<ProductMapping, "variant">> & { variant: WithRows<VariantMapping> };
  queryParameters: WithRows<QueryParameters>;
};

const rows = (attributes?: Attributes | null): Pair[] => Object.entries(attributes ?? {});

const variantDefaults: VariantMapping = {
  externalId: "id",
  sku: "sku",
  price: "price",
  currency: "currency",
  stockQuantity: "stockQuantity",
  isAvailable: "isAvailable",
};

export function draftFrom(source?: Settings | Integration): Draft {
  const mapping = source?.mapping ?? {
    externalId: "id",
    name: "name",
    productUrl: "url",
    price: "price",
    currency: "currency",
  };
  const variant = mapping.variant ?? variantDefaults;
  const params = source?.queryParameters;
  return {
    name: source?.name ?? "",
    sourceType: source?.sourceType ?? "RestApi",
    baseUrl: source?.baseUrl ?? "",
    productsPath: source?.productsPath ?? "/products",
    productDetailPath: source?.productDetailPath ?? "",
    authentication: {
      type: source?.authentication.type ?? "None",
      headerName: source?.authentication.headerName ?? "X-API-Key",
    },
    pagination: {
      type: "None",
      firstPage: 1,
      pageParameter: "page",
      cursorParameter: "cursor",
      pageSizeParameter: "limit",
      ...source?.pagination,
      pageSize: source?.pagination.pageSize ?? 100,
    },
    queryParameters: { ...params, attributes: rows(params?.attributes) },
    mapping: {
      ...mapping,
      attributes: rows(mapping.attributes),
      variant: { ...variant, attributes: rows(variant.attributes) },
    },
    syncIntervalMinutes: source?.syncIntervalMinutes ?? 30,
    isEnabled: source?.isEnabled ?? true,
  };
}

export const validKey = /^[a-z][a-z\d_-]{0,63}$/i;
export const validPath =
  /^(?:[a-z\d_-]+(?:\[\d{1,5}\])*|\[\d{1,5}\])(?:\.[a-z\d_-]+(?:\[\d{1,5}\])*)*$/i;

export function pairError(entries: Pair[]) {
  const seen = new Set<string>();
  if (entries.length > 20) return "Use up to 20 attributes.";
  for (const [name, value] of entries) {
    const key = name.trim().toLowerCase();
    if (!validKey.test(key))
      return "Use a name starting with a letter, followed by letters, digits, underscores or hyphens.";
    if (seen.has(key)) return "Give each attribute a unique name.";
    if (!value.trim() || value.trim().length > 256)
      return "Enter a value of up to 256 characters for each attribute.";
    seen.add(key);
  }
}

export const pairsToRecord = (pairs: Pair[]): Attributes =>
  Object.fromEntries(pairs.map(([k, v]) => [k.trim(), v.trim()]));

function origin(value: string) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function canReuse(draft: Draft, saved?: Integration) {
  return Boolean(
    saved?.authentication.hasCredentials &&
    origin(draft.baseUrl) === origin(saved.baseUrl) &&
    saved.authentication.type === draft.authentication.type &&
    (draft.authentication.type !== "ApiKey" ||
      saved.authentication.headerName?.toLowerCase() ===
        draft.authentication.headerName?.trim().toLowerCase()),
  );
}

const optional = (value?: string | null) => value?.trim() || null;

export function connectionRequest(draft: Draft, secret: string): ConnectionRequest {
  const { type, headerName } = draft.authentication;
  const p = draft.pagination;
  return {
    baseUrl: draft.baseUrl.trim(),
    productsPath: draft.productsPath.trim(),
    authentication: {
      type,
      ...(type === "ApiKey" && { headerName: headerName?.trim() }),
      ...(type !== "None" && secret && { value: secret }),
    },
    pagination:
      p.type === "None"
        ? { type: "None" }
        : {
            type: p.type,
            pageSize: p.pageSize,
            pageSizeParameter: optional(p.pageSizeParameter),
            ...(p.type === "Page"
              ? { pageParameter: p.pageParameter?.trim(), firstPage: p.firstPage }
              : {
                  cursorParameter: p.cursorParameter?.trim(),
                  nextCursorPath: optional(p.nextCursorPath),
                }),
          },
  };
}

function clean<T extends Record<string, string | null | undefined>>(fields: T) {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, optional(v)])) as T;
}

export function settingsRequest(draft: Draft, secret: string): Settings {
  const { variant, attributes, ...mapping } = draft.mapping;
  const { attributes: variantAttributes, ...variantFields } = variant;
  const { attributes: queryAttributes, ...params } = draft.queryParameters;
  return {
    ...connectionRequest(draft, secret),
    name: draft.name.trim(),
    sourceType: draft.sourceType,
    productDetailPath: optional(draft.productDetailPath),
    queryParameters: { ...clean(params), attributes: pairsToRecord(queryAttributes) },
    mapping: {
      ...clean(mapping),
      detailPath: draft.productDetailPath?.trim() ? optional(mapping.detailPath) : null,
      defaultCurrency: optional(mapping.defaultCurrency)?.toUpperCase() ?? null,
      attributes: pairsToRecord(attributes),
      variant: mapping.variantsPath?.trim()
        ? {
            ...clean(variantFields),
            attributes: pairsToRecord(variantAttributes),
          }
        : null,
    },
    syncIntervalMinutes: draft.syncIntervalMinutes,
    isEnabled: draft.isEnabled,
  };
}

/** Pausing changes only isEnabled. Preserve defaults and nullable fields exactly as saved. */
export function toggleRequest(saved: Integration): Settings {
  const {
    name,
    sourceType,
    baseUrl,
    productsPath,
    productDetailPath,
    authentication,
    pagination,
    queryParameters,
    mapping,
    syncIntervalMinutes,
  } = saved;
  return {
    name,
    sourceType,
    baseUrl,
    productsPath,
    productDetailPath,
    authentication: { type: authentication.type, headerName: authentication.headerName },
    pagination,
    queryParameters,
    mapping,
    syncIntervalMinutes,
    isEnabled: !saved.isEnabled,
  };
}

export type Errors = Record<string, string>;

function endpoint(value: string, detail = false) {
  const path = detail ? value.replace("{id}", "id") : value;
  return (
    (!detail || path !== value) &&
    value.length <= 1024 &&
    /^\/[a-z\d/._~-]*$/i.test(path) &&
    !path.includes("//") &&
    !path.split("/").some((part) => part === "." || part === "..")
  );
}

/** Validate the fields relevant to this action. A connection probe needs no mapping or store name. */
export function connectionErrors(draft: Draft, secret: string, reuse: boolean, probe = false) {
  const errors: Errors = {};
  const {
    baseUrl,
    productsPath,
    authentication: auth,
    pagination: p,
  } = connectionRequest(draft, secret);
  if (!/^https:\/\/[^/\\@?#%\s]+\/?$/i.test(baseUrl) || !origin(baseUrl) || baseUrl.length > 512)
    errors.baseUrl = "Enter the HTTPS origin only, for example https://shop.example.";
  if (!endpoint(productsPath))
    errors.productsPath = "Use a path such as /api/products without query parameters.";
  if (
    auth.type === "ApiKey" &&
    !/^(?:api-?key|x-(?:[a-z\d]+-)*(?:key|token|apikey|auth|secret))$/i.test(auth.headerName ?? "")
  )
    errors.headerName = "Use an API key header such as X-API-Key.";
  if (auth.type !== "None" && (!reuse || secret) && !/^[!-~]{1,4096}$/.test(secret))
    errors.secret = "Enter a read-only credential without spaces or a Bearer prefix.";
  if (
    p.type !== "None" &&
    (!Number.isInteger(p.pageSize) || !p.pageSize || p.pageSize < 1 || p.pageSize > 1000)
  )
    errors.pageSize = "Use a page size from 1 to 1,000.";
  if (p.type === "Cursor" && !validPath.test(p.nextCursorPath ?? ""))
    errors.nextCursorPath = "Enter the JSON path to the next cursor.";

  const seen = new Set<string>();
  function parameter(key: string, value?: string | null) {
    const name = value?.trim().toLowerCase() ?? "";
    const sensitive =
      /auth|api[_-]?key|secret|token|password|cookie|method|redirect|callback|^key$/.test(name);
    const token = /^(?:page|next|next[_-]?page|continuation|cursor)[_-]?token$/.test(name);
    if (sensitive && !token)
      errors[key] = "Use a non-sensitive parameter name. Credentials belong in Authentication.";
    else if (!validKey.test(name) || seen.has(name))
      errors[key] = "Use a unique parameter name starting with a letter.";
    seen.add(name);
  }
  if (p.type === "Page") parameter("pageParameter", p.pageParameter);
  if (p.type === "Cursor") parameter("cursorParameter", p.cursorParameter);
  if (p.pageSizeParameter) parameter("pageSizeParameter", p.pageSizeParameter);
  if (!probe) {
    if (!draft.name.trim() || draft.name.trim().length > 120)
      errors.name = "Enter a name of up to 120 characters.";
    const detail = optional(draft.productDetailPath);
    if (detail && !endpoint(detail, true))
      errors.productDetailPath = "Include {id} once, for example /products/{id}.";
    const { attributes, ...params } = draft.queryParameters;
    for (const [key, value] of Object.entries(params))
      if (value?.trim()) parameter("query." + key, value);
    for (const [, value] of attributes) parameter("query.attributes", value);
    const error = pairError(attributes);
    if (error) errors["query.attributes"] = error;
  }
  return errors;
}

export function mappingErrors(draft: Draft) {
  const errors: Errors = {};
  const { variant, attributes, defaultCurrency, detailPath, productUrl, ...fields } = draft.mapping;
  const variants = fields.variantsPath?.trim();
  const validatePaths = (
    paths: Record<string, string | null | undefined>,
    prefix: string,
    pairs: Pair[],
  ) => {
    for (const [k, v] of Object.entries(paths)) {
      if (v?.trim() && (v.trim().length > 256 || !validPath.test(v.trim())))
        errors[prefix + k] = "Use a path such as price.amount or images[0].url.";
    }
    const issue =
      pairError(pairs) ??
      (pairs.some(([, v]) => !validPath.test(v.trim()))
        ? "Use a valid JSON path for each attribute."
        : null);
    if (issue) errors[prefix + "attributes"] = issue;
  };
  validatePaths(
    { ...fields, detailPath: draft.productDetailPath?.trim() ? detailPath : null },
    "",
    attributes,
  );
  if (variants) {
    const { attributes: rows, ...paths } = variant;
    validatePaths(paths, "variant.", rows);
    if (!variant.externalId.trim()) errors["variant.externalId"] = "Map a stable variant ID.";
  }
  if (!fields.name.trim()) errors.name = "Map the product name.";
  const link = productUrl.trim();
  if (!(link.length <= 256 && validPath.test(link)) && !endpoint(link, true))
    errors.productUrl = "Enter a URL field name or a storefront path such as /products/{id}.";
  if (!fields.externalId.trim()) errors.externalId = "Map a stable product ID.";
  if (!fields.price?.trim() && !(variants && variant.price?.trim()))
    errors.price = "Map a product or variant price.";
  if (
    !fields.currency?.trim() &&
    !defaultCurrency?.trim() &&
    !(variants && variant.currency?.trim())
  )
    errors.currency = "Map a currency or set a default currency.";
  if (defaultCurrency?.trim() && !/^[a-z]{3}$/i.test(defaultCurrency.trim()))
    errors.defaultCurrency = "Use a three-letter code such as USD.";
  return errors;
}
