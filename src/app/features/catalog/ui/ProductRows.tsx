import { ChevronRight } from "lucide-react";
import { clsx } from "clsx";
import { Badge, rowLook, tableLook, thLook, tdLook } from "@/app/features/console/ui/consoleUi";
import type { Product, Variant, VerifyItem } from "../types/catalog.types";
import { attributes, inventory, productPrice } from "../utils/format";
import { FreshnessBadge, FreshnessNote } from "./CatalogDisplay";

export interface Choice extends VerifyItem {
  name: string;
  detail?: string;
}

export type Selection = {
  items: Choice[];
  toggle: (item: Choice) => void;
};

export function sameItem(a: VerifyItem, b: VerifyItem) {
  return a.productId === b.productId && (a.variantId ?? null) === (b.variantId ?? null);
}

export function SelectProduct({
  product,
  variant,
  selection,
}: {
  product: Product;
  variant?: Variant;
  selection: Selection;
}) {
  if (!product.id || (variant && !variant.id)) return null;
  const choice = {
    productId: product.id,
    variantId: variant?.id,
    name: product.name,
    detail: variant
      ? [variant.sku || variant.externalId, attributes(variant.attributes)]
          .filter(Boolean)
          .join(" · ")
      : undefined,
  };
  const selected = selection.items.some((item) => sameItem(item, choice));
  return (
    <input
      type="checkbox"
      className="size-4 shrink-0 align-middle accent-primary-700"
      aria-label={`Select ${product.name}${choice.detail ? " " + choice.detail : ""}`}
      checked={selected}
      disabled={!selected && selection.items.length >= 5}
      onChange={() => selection.toggle(choice)}
    />
  );
}

export function ProductRows({
  products,
  selection,
  open,
}: {
  products: Product[];
  selection?: Selection;
  open: (product: Product) => void;
}) {
  return (
    <table className={clsx(tableLook, "table-fixed wrap-anywhere")}>
      <thead>
        <tr>
          {selection && (
            <th scope="col" className={clsx(thLook, "w-10 pr-0!")}>
              <span className="sr-only">Select to verify</span>
            </th>
          )}
          <th scope="col" className={thLook}>
            Product
          </th>
          <th scope="col" className={clsx(thLook, "hidden w-40 @4xl:table-cell")}>
            Brand / category
          </th>
          <th scope="col" className={clsx(thLook, "hidden w-32 text-right @xl:table-cell")}>
            Price
          </th>
          <th scope="col" className={clsx(thLook, "hidden w-36 @3xl:table-cell")}>
            Inventory
          </th>
          <th scope="col" className={clsx(thLook, "hidden w-52 @xl:table-cell @4xl:w-60")}>
            Source
          </th>
          <th scope="col" className={clsx(thLook, "w-12")}>
            <span className="sr-only">Details</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {products.map((product, index) => {
          const { name, brand, category, externalId, variants, freshness } = product;
          const stock = freshness === "unavailable" ? "Unavailable" : inventory(product);
          return (
            <tr
              key={product.id ?? externalId + "-" + index}
              className={clsx(rowLook, "hover:bg-brand-mist/70")}
            >
              {selection && (
                <td className={clsx(tdLook, "w-8 pr-0!")}>
                  <SelectProduct product={product} selection={selection} />
                </td>
              )}
              <td className={clsx(tdLook, "py-3!")}>
                <button
                  type="button"
                  className="line-clamp-2 max-w-full text-left font-semibold text-brand-ink hover:text-primary-700 hover:underline"
                  title={name}
                  onClick={() => open(product)}
                >
                  {name}
                </button>
                <p className="mt-1 truncate text-xs text-brand-ink-muted">
                  <span className="font-receipt">{externalId}</span>
                  {variants.length > 0 &&
                    ` · ${variants.length} ${variants.length === 1 ? "variant" : "variants"}`}
                </p>
                {!product.id && <Badge className="mt-1">Not imported</Badge>}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs @xl:hidden">
                  <span className="font-medium">{productPrice(product)}</span>
                  <span>{stock}</span>
                  <FreshnessBadge value={freshness} />
                </div>
                <p className="mt-1 text-xs text-brand-ink-muted @xl:hidden">
                  <FreshnessNote product={product} />
                </p>
              </td>
              <td className={clsx(tdLook, "hidden @4xl:table-cell")}>
                <p className="truncate">{brand || "—"}</p>
                <p className="truncate text-xs text-brand-ink-muted">{category}</p>
              </td>
              <td className={clsx(tdLook, "hidden text-right tabular-nums @xl:table-cell")}>
                <span className="font-medium">{productPrice(product)}</span>
                <p className="text-xs text-brand-ink-muted @3xl:hidden">{stock}</p>
              </td>
              <td className={clsx(tdLook, "hidden @3xl:table-cell")}>{stock}</td>
              <td className={clsx(tdLook, "hidden @xl:table-cell")}>
                <FreshnessBadge value={freshness} />
                <p className="mt-1 text-xs text-brand-ink-muted">
                  <FreshnessNote product={product} />
                </p>
              </td>
              <td className={clsx(tdLook, "pl-0!")}>
                <button
                  className="flex size-8 items-center justify-center rounded-control text-brand-ink-muted hover:bg-brand-wash"
                  type="button"
                  aria-label={`View ${name}${variants.length ? " and variants" : ""}`}
                  onClick={() => open(product)}
                >
                  <ChevronRight aria-hidden size={16} />
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
