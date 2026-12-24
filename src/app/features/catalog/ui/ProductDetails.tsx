/**
 * Shows stored product details and live verification results.
 */
import { useCallback, useState } from "react";
import { Radio } from "lucide-react";
import { useResource } from "@/app/features/console/hooks/useResource";
import {
  buttonPrimary,
  ErrorState,
  Modal,
  Notice,
  Spinner,
} from "@/app/features/console/ui/consoleUi";
import { catalogApi } from "../api/catalogApi";
import type { Product, Verification } from "../types/catalog.types";
import { useConsoleDates } from "@/app/features/console/hooks/useConsoleDates";
import { attributes, inventory, price, productPrice } from "../utils/format";
import { FreshnessBadge, FreshnessNote, ProductLinks } from "./CatalogDisplay";
import { SelectProduct, sameItem, type Choice, type Selection } from "./ProductRows";

function Checking() {
  return (
    <p className="flex items-center gap-2 text-sm text-brand-ink-muted" role="status">
      <Spinner />
      Checking with the store…
    </p>
  );
}

function OfferSummary({ product }: { product: Product }) {
  return (
    <div className="space-y-1 rounded-box bg-brand-mist p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FreshnessBadge value={product.freshness} />
        {product.freshness !== "unavailable" && (
          <p className="font-medium tabular-nums">
            {productPrice(product)} · {inventory(product)}
          </p>
        )}
      </div>
      <p className="text-xs text-brand-ink-muted">
        <FreshnessNote product={product} />
      </p>
    </div>
  );
}

function Details({ product, selection }: { product: Product; selection?: Selection }) {
  const meta = [product.brand, product.category, attributes(product.attributes)]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="space-y-3 text-sm wrap-anywhere">
      <div>
        <h3 className="text-base font-semibold">{product.name}</h3>
        <p className="font-receipt text-xs text-brand-ink-muted">{product.externalId}</p>
      </div>
      {product.freshness === "stale" && (
        <Notice tone="warning">
          Prices and availability are unverified. Showing the last stored data.
        </Notice>
      )}
      <OfferSummary product={product} />
      {meta && <p className="text-brand-ink-muted">{meta}</p>}
      {product.description && (
        <p className="max-h-32 overflow-y-auto whitespace-pre-line">{product.description}</p>
      )}
      <ProductLinks product={product} />
      {product.variants.length > 0 && (
        <section className="border-t border-brand-ink/10 pt-3">
          <h3 className="font-semibold">Variants ({product.variants.length})</h3>
          {selection && (
            <p className="mt-1 text-xs text-brand-ink-muted">
              Select variants for a live check. {selection.items.length} of 5 selected.
            </p>
          )}
          <ul className="mt-2 divide-y divide-brand-ink/10">
            {product.variants.map((variant) => (
              <li key={variant.externalId} className="flex items-center gap-2.5 py-2">
                {selection && (
                  <SelectProduct product={product} variant={variant} selection={selection} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{variant.sku || variant.externalId}</p>
                  <p className="text-xs text-brand-ink-muted">{attributes(variant.attributes)}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium tabular-nums">{price(variant)}</p>
                  <p className="text-xs text-brand-ink-muted">{inventory(variant)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function LiveDetails({ org, stored }: { org: string; stored: Product }) {
  const load = useCallback(
    (signal: AbortSignal) => catalogApi.live(org, stored.id!, signal),
    [org, stored.id],
  );
  const { resource, retry } = useResource(load);
  if (resource.status === "loading") return <Checking />;
  if (resource.status === "error")
    return (
      <ErrorState
        title="Could not verify this product"
        message={resource.error.message}
        onRetry={retry}
      />
    );
  const product = resource.data;
  return (
    <>
      {product.freshness === "live" && (
        <div className="mb-3 text-sm">
          <p className="mb-1.5 font-medium text-brand-ink-muted">Stored offer</p>
          <OfferSummary product={stored} />
          <p className="mt-4 font-medium text-brand-ink-muted">Store response</p>
        </div>
      )}
      {product.freshness === "stale" && (
        <p className="mb-2 text-sm font-medium">The live check failed.</p>
      )}
      <Details product={product} />
      <button className={buttonPrimary + " mt-4"} type="button" onClick={retry}>
        Check again
      </button>
    </>
  );
}

export function ProductDetails({
  org,
  product,
  selection,
  close,
}: {
  org: string;
  product: Product;
  selection?: Selection;
  close: () => void;
}) {
  const [live, setLive] = useState(false);
  const load = useCallback(
    (signal: AbortSignal) =>
      product.freshness === "live" || !product.id
        ? Promise.resolve(product)
        : catalogApi.product(org, product.id, signal),
    [org, product],
  );
  const { resource, retry } = useResource(load);
  const stored = resource.status === "ready" && resource.data;
  return (
    <Modal open onClose={close} title={live ? "Live price and stock" : "Product details"}>
      {resource.status === "loading" && <p role="status">Loading product…</p>}
      {resource.status === "error" && (
        <ErrorState
          title="Could not load this product"
          message={resource.error.message}
          onRetry={retry}
        />
      )}
      {stored &&
        (live ? (
          <LiveDetails org={org} stored={stored} />
        ) : (
          <>
            {selection && stored.id && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <SelectProduct product={stored} selection={selection} /> Select product
                </label>
                <button type="button" className={buttonPrimary} onClick={() => setLive(true)}>
                  <Radio size={16} aria-hidden /> Check live
                </button>
              </div>
            )}
            <Details product={stored} selection={selection} />
          </>
        ))}
    </Modal>
  );
}

function CheckedItem({ choice, result }: { choice: Choice; result?: Verification }) {
  const { dateTime } = useConsoleDates();
  const matched = result && sameItem(choice, result);
  const offer = matched && (choice.variantId ? result.variant : result.product);
  const usable = !!offer && !!result.product && result.freshness !== "unavailable";
  return (
    <li className="space-y-1.5 py-3 text-sm wrap-anywhere">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{choice.name}</h3>
          {choice.detail && <p className="text-xs text-brand-ink-muted">{choice.detail}</p>}
        </div>
        <FreshnessBadge value={usable ? result.freshness : "unavailable"} />
      </div>
      {usable && (
        <>
          <p className="font-medium tabular-nums">
            {choice.variantId ? price(offer) : productPrice(result.product!)} · {inventory(offer)}
          </p>
          <p className="text-xs text-brand-ink-muted">
            {result.freshness === "live"
              ? `Verified ${dateTime(result.product?.verifiedAt ?? null)}`
              : `Unverified · Synced ${dateTime(result.product?.lastSyncedAt ?? null)}`}
          </p>
        </>
      )}
      {matched && result.error && (
        <p className="text-xs text-status-warning-text">{result.error}</p>
      )}
    </li>
  );
}

export function VerificationResults({
  org,
  items,
  close,
}: {
  org: string;
  items: Choice[];
  close: () => void;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      catalogApi.verify(
        org,
        items.map(({ productId, variantId }) => ({ productId, variantId })),
        signal,
      ),
    [org, items],
  );
  const { resource, retry } = useResource(load);
  return (
    <Modal
      open
      onClose={close}
      title="Live price and stock"
      description="A live check leaves the stored catalog unchanged. It does not reserve stock."
    >
      {resource.status === "loading" ? (
        <Checking />
      ) : resource.status === "error" ? (
        <ErrorState
          title="Could not verify your selection"
          message={resource.error.message}
          onRetry={retry}
        />
      ) : (
        <>
          <ul className="divide-y divide-brand-ink/10" aria-live="polite">
            {items.map((choice, index) => (
              <CheckedItem
                key={choice.productId + choice.variantId}
                choice={choice}
                result={resource.data[index]}
              />
            ))}
          </ul>
          <button type="button" className={buttonPrimary + " mt-4"} onClick={retry}>
            Check again
          </button>
        </>
      )}
    </Modal>
  );
}
