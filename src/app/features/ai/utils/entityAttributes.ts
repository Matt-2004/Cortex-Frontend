/**
 * Domain-agnostic formatting helpers for recommended entity attributes
 * (products, courses, memberships, hotel rooms, services, coworking spaces…).
 */

export interface FormattedAttribute {
  key: string;
  label: string;
  value: string;
}

export function humanizeKey(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

export function formatMoneyAmount(
  amount: number,
  currency?: string | null,
  isFree?: boolean,
): string {
  if (isFree || amount === 0) return "Free";
  const code = (currency || "USD").toUpperCase();
  const isWhole = Number.isInteger(amount);
  const formattedNumber = isWhole
    ? amount.toLocaleString(undefined, { maximumFractionDigits: 0 })
    : amount.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

  if (code === "USD") return `$${formattedNumber} USD`;
  if (code === "EUR") return `€${formattedNumber} EUR`;
  if (code === "GBP") return `£${formattedNumber} GBP`;
  if (code === "THB") return `฿${formattedNumber} THB`;
  return `${formattedNumber} ${code}`;
}

function formatAttributeValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || null;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value.toLocaleString() : null;
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (Array.isArray(value)) {
    const items = value
      .map((item) => formatAttributeValue(item))
      .filter((item): item is string => Boolean(item));
    return items.length > 0 ? items.join(", ") : null;
  }
  if (typeof value === "object") {
    const rec = value as Record<string, unknown>;
    if (typeof rec.amount === "number" && Number.isFinite(rec.amount)) {
      return formatMoneyAmount(
        rec.amount,
        typeof rec.currency === "string" ? rec.currency : null,
        rec.is_free === true,
      );
    }
    const entries = Object.entries(rec)
      .map(([k, v]) => {
        const formatted = formatAttributeValue(v);
        return formatted ? `${humanizeKey(k)}: ${formatted}` : null;
      })
      .filter((entry): entry is string => Boolean(entry));
    return entries.length > 0 ? entries.join(" · ") : null;
  }
  return null;
}

export function extractEntityPrice(
  attrs?: Record<string, unknown> | null,
  explicitPrice?: {
    amount: number;
    currency: string | null;
    is_free: boolean;
  } | null,
): string | null {
  if (explicitPrice) {
    return formatMoneyAmount(
      explicitPrice.amount,
      explicitPrice.currency,
      explicitPrice.is_free,
    );
  }
  if (!attrs) return null;
  const rawPrice = attrs.price;
  if (typeof rawPrice === "number" && Number.isFinite(rawPrice)) {
    const currency =
      typeof attrs.currency === "string" ? attrs.currency : null;
    return formatMoneyAmount(rawPrice, currency, attrs.is_free === true);
  }
  if (rawPrice && typeof rawPrice === "object") {
    const rec = rawPrice as Record<string, unknown>;
    if (typeof rec.amount === "number" && Number.isFinite(rec.amount)) {
      return formatMoneyAmount(
        rec.amount,
        typeof rec.currency === "string" ? rec.currency : null,
        rec.is_free === true,
      );
    }
  }
  return null;
}

export function formatDynamicAttributes(
  attrs?: Record<string, unknown> | null,
  excludeKeys: readonly string[] = [],
): FormattedAttribute[] {
  if (!attrs || typeof attrs !== "object") return [];
  const excluded = new Set(excludeKeys.map((k) => k.toLowerCase()));
  const result: FormattedAttribute[] = [];

  for (const [key, rawValue] of Object.entries(attrs)) {
    if (excluded.has(key.toLowerCase())) continue;
    if (
      key.toLowerCase() === "currency" &&
      typeof attrs.price === "number" &&
      !excluded.has("price")
    ) {
      continue;
    }

    const formatted =
      key.toLowerCase() === "price" && typeof rawValue === "number"
        ? formatMoneyAmount(
            rawValue,
            typeof attrs.currency === "string" ? attrs.currency : null,
            attrs.is_free === true,
          )
        : formatAttributeValue(rawValue);

    if (formatted) {
      result.push({ key, label: humanizeKey(key), value: formatted });
    }
  }

  return result;
}
