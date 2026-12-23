import type { Attributes, Offer, Product } from "../types/catalog.types";

export function dateTime(iso: string | null, fallback = "—") {
  if (!iso) return fallback;
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? fallback
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" });
}

export function price(offer: Offer) {
  if (offer.price == null || !offer.currency) return "—";
  if (!/^[a-z]{3}$/i.test(offer.currency)) return "—";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: offer.currency,
    maximumFractionDigits: 4,
  }).format(offer.price);
}

export function productPrice(product: Product) {
  if (product.freshness === "unavailable") return "—";
  if (product.price != null || !product.variants.length) return price(product);
  const offers = product.variants;
  if (offers.some((item) => item.currency !== offers[0].currency)) return "Varies by variant";
  const cheapest = offers.reduce((a, b) => (a.price < b.price ? a : b));
  return offers.every((item) => item.price === cheapest.price)
    ? price(cheapest)
    : "From " + price(cheapest);
}

export function inventory(offer: Offer) {
  if (offer.isAvailable === false || offer.stockQuantity === 0) return "Out of stock";
  if (offer.isAvailable !== true) return "Stock unknown";
  return offer.stockQuantity == null
    ? "In stock"
    : `${offer.stockQuantity.toLocaleString()} in stock`;
}

export function attributes(values: Attributes) {
  return Object.entries(values)
    .map(([key, value]) => `${key} ${value}`)
    .join(" · ");
}

/** Only intentional navigation. No automatic requests to merchant-controlled image hosts. */
export function externalUrl(raw: string | null) {
  if (!raw || !/^https?:\/\//i.test(raw) || /[\u0000-\u001f\\]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    return url.username || url.password ? null : url.href;
  } catch {
    return null;
  }
}
