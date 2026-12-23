import type { Integration, QueryKey, QueryParameters } from "../types/catalog.types";
import { pairError, type Pair } from "./settings";

export type Search = Partial<Record<QueryKey, string>> & { attributes: Pair[] };
export type Position = { page?: number; cursor?: string };

export const blankSearch: Search = { attributes: [] };

export function filterError(search: Search, live?: QueryParameters) {
  const { minPrice, maxPrice, currency, attributes } = search;
  if (currency?.trim() && !/^[a-z]{3}$/i.test(currency.trim()))
    return "Use a three-letter currency code.";
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice))
    return "Maximum price must be at least the minimum.";
  if (attributes.length) {
    const issue = pairError(attributes);
    if (issue) return issue;
    if (live) {
      const names = Object.keys(live.attributes ?? {}).map((name) => name.toLowerCase());
      if (attributes.some(([key]) => !names.includes(key.trim().toLowerCase())))
        return "Use only the live attributes configured for this store.";
    }
  }
}

export function searchQuery(
  search: Search,
  position: Position,
  live?: Pick<Integration, "pagination" | "queryParameters">,
) {
  const query = new URLSearchParams();
  const { attributes, ...filters } = search;
  for (const [name, raw] of Object.entries(filters)) {
    const value = raw.trim();
    if (!value || (live && !live.queryParameters[name as QueryKey])) continue;
    query.set(name, name === "currency" ? value.toUpperCase() : value);
  }
  // Explicit dictionary syntax also supports custom attribute names like "page" or "brand".
  for (const [key, value] of attributes) query.set(`attributes[${key.trim()}]`, value.trim());
  query.set("page", String(position.page ?? 1));
  if (position.cursor) query.set("cursor", position.cursor);
  query.set("pageSize", String(live ? Math.min(100, live.pagination.pageSize ?? 20) : 20));
  return query;
}
