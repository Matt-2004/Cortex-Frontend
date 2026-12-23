import type { Draft, Pair } from "./settings";
import type { ConnectionTest } from "../types/catalog.types";

/** Samples use the first array element. Product and variant fields are relative to that element. */
export function relativePaths(paths: string[], collection?: string | null) {
  const prefix = (collection?.trim() ?? "") + "[0].";
  return paths.filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
}

function match(paths: string[], ...aliases: string[]) {
  for (const name of aliases) {
    const found = paths.find((path) => path.toLowerCase() === name.toLowerCase());
    if (found) return found;
  }
  return "";
}

function suggestOffer(paths: string[]) {
  const attributes: Pair[] = [];
  for (const key of ["color", "size", "material"]) {
    const path = match(paths, key, "attributes." + key, ...(key === "color" ? ["colour"] : []));
    if (path) attributes.push([key, path]);
  }
  return {
    externalId: match(paths, "id", "_id", "externalId", "external_id", "product_id", "sku"),
    price: match(paths, "pricing.amount", "price.amount", "price", "amount", "unit_price"),
    currency: match(paths, "currency", "pricing.currency", "price.currency", "currency_code"),
    stockQuantity: match(
      paths,
      "stockQuantity",
      "stock_quantity",
      "inventory.quantity",
      "stock",
      "quantity",
    ),
    isAvailable: match(
      paths,
      "isAvailable",
      "available",
      "inventory.available",
      "inStock",
      "in_stock",
    ),
    attributes,
  };
}

export function suggestMapping(test: ConnectionTest): Draft["mapping"] | null {
  const arrays = test.fieldPaths
    .filter((path) => path.endsWith("[0]"))
    .map((path) => path.slice(0, -3));
  const itemsPath = arrays.includes("")
    ? ""
    : match(arrays, "products", "data.products", "items", "data.items", "results", "data") ||
      arrays[0];
  if (itemsPath == null) return null;
  const paths = relativePaths(test.fieldPaths, itemsPath);
  if (!paths.length) return null;
  const variantsPath = match(paths, "variants", "options.variants", "variations");
  const variant = variantsPath ? relativePaths(paths, variantsPath) : [];
  return {
    ...suggestOffer(paths),
    itemsPath,
    name: match(paths, "name", "title", "productName"),
    productUrl: match(paths, "productUrl", "product_url", "url", "link", "permalink"),
    description: match(paths, "description", "summary"),
    category: match(paths, "category.name", "category"),
    brand: match(paths, "brand.name", "brand"),
    imageUrl: match(
      paths,
      "imageUrl",
      "image_url",
      "thumbnail",
      "images[0].url",
      "image.url",
      "image",
      "images[0]",
    ),
    variantsPath,
    variant: {
      ...suggestOffer(variant),
      externalId: match(variant, "id", "variantId", "variant_id", "sku") || "id",
      sku: match(variant, "sku") || "sku",
    },
  };
}
