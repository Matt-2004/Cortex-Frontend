import { z } from "zod";
import type { Settings } from "../types/catalog.types";

const path = z.string().max(256).nullish();
const attributes = z.record(z.string(), z.string()).nullish();
const offer = {
  externalId: z.string().default("id"),
  price: path,
  currency: path,
  stockQuantity: path,
  isAvailable: path,
  attributes,
};

// Accept the same JSON as the backend's integration examples. Never merge an
// arbitrary object into the form, or display the file or its values on failure.
const schema = z.object({
  name: z.string().max(120),
  sourceType: z.enum(["RestApi", "JsonFeed"]).default("RestApi"),
  baseUrl: z.string().max(512),
  productsPath: z.string().max(1024),
  productDetailPath: z.string().max(1024).nullish(),
  authentication: z
    .object({
      type: z.enum(["None", "ApiKey", "Bearer"]),
      headerName: z.string().max(64).nullish(),
      value: z
        .string()
        .regex(/^[!-~]{1,4096}$/)
        .optional(),
    })
    .default({ type: "None" }),
  pagination: z
    .object({
      type: z.enum(["None", "Page", "Cursor"]),
      pageParameter: z.string().optional(),
      pageSizeParameter: path,
      pageSize: z.number().int().nullish(),
      firstPage: z.union([z.literal(0), z.literal(1)]).optional(),
      cursorParameter: z.string().optional(),
      nextCursorPath: path,
    })
    .default({ type: "None" }),
  queryParameters: z
    .object({
      search: path,
      category: path,
      brand: path,
      currency: path,
      inStock: path,
      minPrice: path,
      maxPrice: path,
      attributes,
    })
    .default({}),
  mapping: z.object({
    ...offer,
    name: z.string().default("name"),
    productUrl: z.string().default("url"),
    itemsPath: path,
    detailPath: path,
    defaultCurrency: path,
    description: path,
    imageUrl: path,
    brand: path,
    category: path,
    variantsPath: path,
    variant: z.object({ ...offer, sku: path }).nullish(),
  }),
  syncIntervalMinutes: z.number().int().default(30),
  isEnabled: z.boolean().default(true),
});

export function importSettings(text: string): Settings | null {
  try {
    const result = schema.safeParse(JSON.parse(text.replace(/^\uFEFF/, "")));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
