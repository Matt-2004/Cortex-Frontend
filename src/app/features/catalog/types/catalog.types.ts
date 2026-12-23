export type AuthenticationType = "None" | "ApiKey" | "Bearer";
export type Attributes = Record<string, string>;
export type QueryKey =
  "search" | "category" | "brand" | "minPrice" | "maxPrice" | "currency" | "inStock";

export type QueryParameters = Partial<Record<QueryKey, string | null>> & {
  attributes?: Attributes | null;
};

export interface Pagination {
  type: "None" | "Page" | "Cursor";
  pageParameter?: string;
  pageSizeParameter?: string | null;
  pageSize?: number | null;
  firstPage?: number;
  cursorParameter?: string;
  nextCursorPath?: string | null;
}

interface OfferMapping {
  externalId: string;
  price?: string | null;
  currency?: string | null;
  stockQuantity?: string | null;
  isAvailable?: string | null;
  attributes?: Attributes | null;
}

export interface VariantMapping extends OfferMapping {
  sku?: string | null;
}

export interface ProductMapping extends OfferMapping {
  itemsPath?: string | null;
  detailPath?: string | null;
  name: string;
  productUrl: string;
  defaultCurrency?: string | null;
  description?: string | null;
  category?: string | null;
  brand?: string | null;
  imageUrl?: string | null;
  variantsPath?: string | null;
  variant?: VariantMapping | null;
}

export interface ConnectionRequest {
  baseUrl: string;
  productsPath: string;
  authentication: {
    type: AuthenticationType;
    headerName?: string | null;
    value?: string;
  };
  pagination: Pagination;
}

export interface Settings extends ConnectionRequest {
  name: string;
  sourceType: "RestApi" | "JsonFeed";
  productDetailPath?: string | null;
  queryParameters: QueryParameters;
  mapping: ProductMapping;
  syncIntervalMinutes: number;
  isEnabled: boolean;
}

// Responses never contain authentication.value.
export interface Integration extends Omit<Settings, "authentication"> {
  authentication: {
    type: AuthenticationType;
    headerName: string | null;
    hasCredentials: boolean;
  };
  id: string;
  organizationId: string;
  lastSuccessfulSyncAt: string | null;
  nextSyncAt: string | null;
  createdAt: string;
  updatedAt: string;
  capabilities: { liveSearch: boolean; liveVerification: boolean };
}

export interface ConnectionTest {
  sample: unknown;
  fieldPaths: string[];
  truncated: boolean;
}

export interface MappingError {
  index: number;
  field: string;
  message: string;
}

export interface Preview {
  products: Product[];
  errors: MappingError[];
}

export interface SyncRun {
  id: string;
  trigger: "Initial" | "Scheduled" | "Manual";
  status: "Pending" | "Running" | "Completed" | "Partial" | "Failed";
  queuedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  imported: number;
  updated: number;
  deactivated: number;
  rejected: number;
  errorSummary: string | null;
}

export interface SyncState {
  isEnabled: boolean;
  lastSuccessfulSyncAt: string | null;
  nextSyncAt: string | null;
  latest: SyncRun | null;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export type Freshness = "synced" | "live" | "stale" | "unavailable";

export interface Offer {
  id: string | null;
  externalId: string;
  price: number | null;
  currency: string | null;
  isAvailable: boolean | null;
  stockQuantity: number | null;
  attributes: Attributes;
}

export interface Variant extends Offer {
  sku: string | null;
  price: number;
  currency: string;
}

export interface Product extends Offer {
  name: string;
  description: string | null;
  brand: string | null;
  category: string | null;
  productUrl: string;
  imageUrl: string | null;
  variants: Variant[];
  freshness: Freshness;
  lastSyncedAt: string | null;
  verifiedAt: string | null;
}

export interface VerifyItem {
  productId: string;
  variantId?: string | null;
}

export interface Verification extends VerifyItem {
  freshness: Freshness;
  product: Product | null;
  variant: Variant | null;
  error: string | null;
}

export interface LiveResults {
  items: Product[];
  errors: MappingError[];
  nextPage: number | null;
  nextCursor: string | null;
}
