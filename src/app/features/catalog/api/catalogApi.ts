import { apiRequest } from "@/app/shared/utils/API/apiClient";
import { ApiError } from "@/app/shared/utils/errors/apiError";
import type {
  ConnectionRequest,
  ConnectionTest,
  Integration,
  LiveResults,
  Page,
  Preview,
  Product,
  Settings,
  SyncRun,
  SyncState,
  Verification,
  VerifyItem,
} from "../types/catalog.types";

const base = (org: string) => `/api/organizations/${encodeURIComponent(org)}/catalog`;

const read = <T>(org: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(`${base(org)}/${path}`, { auth: true, signal });

const write = <T>(
  org: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  method: "POST" | "PUT" | "DELETE" = "POST",
) => apiRequest<T>(`${base(org)}/${path}`, { auth: true, method, signal, body });

/** A missing catalog is the initial setup state. A missing organization is an access error. */
export const notConnected = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 404 &&
  error.message === "Catalog integration not found.";

export const catalogApi = {
  async integration(org: string, signal: AbortSignal) {
    try {
      return await read<Integration>(org, "integration", signal);
    } catch (error) {
      if (notConnected(error)) return null;
      throw error;
    }
  },
  test: (org: string, body: ConnectionRequest, signal: AbortSignal) =>
    write<ConnectionTest>(org, "integration/test", body, signal),
  preview: (org: string, body: Settings, signal: AbortSignal) =>
    write<Preview>(org, "integration/preview", body, signal),
  save: (org: string, body: Settings, updating: boolean) =>
    write<Integration>(org, "integration", body, undefined, updating ? "PUT" : "POST"),
  disconnect: (org: string) => write<void>(org, "integration", undefined, undefined, "DELETE"),
  sync: (org: string) => write<SyncRun>(org, "sync"),
  status: (org: string, signal: AbortSignal) => read<SyncState>(org, "sync/status", signal),
  history: (org: string, page: number, signal: AbortSignal) =>
    read<Page<SyncRun>>(org, `sync/history?page=${page}&pageSize=10`, signal),
  products: (org: string, query: URLSearchParams, signal: AbortSignal) =>
    read<Page<Product>>(org, `products?${query}`, signal),
  liveSearch: (org: string, query: URLSearchParams, signal: AbortSignal) =>
    read<LiveResults>(org, `products/live-search?${query}`, signal),
  product: (org: string, id: string, signal: AbortSignal) =>
    read<Product>(org, `products/${encodeURIComponent(id)}`, signal),
  live: (org: string, id: string, signal: AbortSignal) =>
    read<Product>(org, `products/${encodeURIComponent(id)}/live`, signal),
  verify: (org: string, items: VerifyItem[], signal: AbortSignal) =>
    write<Verification[]>(org, "products/verify", { items }, signal),
};
