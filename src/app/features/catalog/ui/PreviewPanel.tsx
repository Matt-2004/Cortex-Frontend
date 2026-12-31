/**
 * Shows sample catalog products, mapping issues, and the raw JSON response
 * beside the catalog connection wizard without outer card boxes.
 */
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Badge, Notice } from "@/app/features/console/ui/consoleUi";
import type { ConnectionTest, Preview, Product } from "../types/catalog.types";
import { attributes, inventory, price, productPrice } from "../utils/format";
import { MappingIssues, ProductLinks } from "./CatalogDisplay";

function PreviewItem({ product }: { product: Product }) {
  const summary = [product.brand, product.category, attributes(product.attributes)]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="space-y-2 py-4 text-sm wrap-anywhere">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold text-brand-ink">{product.name}</h4>
          <p className="text-xs text-brand-ink-muted">ID {product.externalId}</p>
        </div>
        <div className="sm:text-right">
          <p className="font-medium tabular-nums">{productPrice(product)}</p>
          <p className="text-xs text-brand-ink-muted">{inventory(product)}</p>
        </div>
      </div>
      {summary && <p className="text-[13px] text-brand-ink-muted">{summary}</p>}
      {product.description && (
        <p className="line-clamp-3 text-[13px] text-brand-ink-muted">{product.description}</p>
      )}
      {!!product.variants.length && (
        <details>
          <summary className="cursor-pointer text-[13px] font-medium">
            {product.variants.length} variants
          </summary>
          <ul className="mt-1 divide-y divide-brand-ink/10">
            {product.variants.map((v) => (
              <li key={v.externalId} className="py-2 text-xs">
                <p>
                  {[v.sku || v.externalId, attributes(v.attributes)].filter(Boolean).join(" · ")}
                </p>
                <p className="text-brand-ink-muted">
                  {price(v)} · {inventory(v)}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
      <ProductLinks product={product} />
    </li>
  );
}

export function PreviewPanel({ preview }: { preview: Preview }) {
  return (
    <section className="min-w-0 space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-ink">
          <span>Product preview</span>
          <span className="font-normal text-brand-ink-subtle tabular-nums">
            {preview.products.length}
          </span>
        </h3>
        <p className="mt-0.5 text-xs text-brand-ink-muted">
          Up to five items from the first response.
        </p>
      </div>
      {preview.errors.length > 0 && <MappingIssues errors={preview.errors} />}
      {!preview.products.length && !preview.errors.length && (
        <Notice tone="warning">
          This response contained no products. A complete empty import will remove all products
          from the active catalog.
        </Notice>
      )}
      <ul className="divide-y divide-brand-ink/10 border-t border-brand-ink/10">
        {preview.products.map((p, i) => (
          <PreviewItem product={p} key={p.externalId + i} />
        ))}
      </ul>
    </section>
  );
}

export function SamplePanel({
  sample,
  suggested,
}: {
  sample: ConnectionTest | null;
  suggested: boolean;
}) {
  if (sample)
    return (
      <section className="min-w-0 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-brand-ink">API response</h3>
            <Badge tone="success">
              <CheckCircle2 aria-hidden size={13} className="mr-1" /> Test passed
            </Badge>
          </div>
          <p className="text-xs leading-relaxed text-brand-ink-muted">
            {suggested
              ? "We filled in matching fields. Check the paths before you import."
              : "Choose a suggested path or enter your own."}
          </p>
        </div>
        <pre
          className="max-h-80 overflow-auto rounded-box border border-brand-ink/15 bg-[#1e1e1e] px-4 py-3 font-receipt text-xs leading-5 text-[#d4d4d4]"
          tabIndex={0}
          aria-label="Masked response sample"
        >
          {JSON.stringify(sample.sample, null, 2)}
        </pre>
        <p className="text-xs text-brand-ink-subtle">
          Values are masked.{sample.truncated && " Only part of the response is shown."}
        </p>
      </section>
    );

  return (
    <div className="divide-y divide-brand-ink/10">
      <div className="pb-5">
        <h3 className="text-sm font-semibold text-brand-ink">Start with a product list</h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-brand-ink-muted">
          Your store needs an HTTPS API or a JSON feed. Test the connection to inspect a masked
          response and auto-suggest field paths.
        </p>
        <div className="mt-4 space-y-1.5 rounded-box border border-brand-ink/10 bg-brand-mist/70 px-3.5 py-2.5 text-xs">
          <p className="font-medium text-brand-ink-subtle">Example request</p>
          <code className="block font-receipt wrap-anywhere text-brand-ink">
            <span className="font-medium text-primary-700">GET </span>
            https://shop.example/products
          </code>
        </div>
      </div>
      <div className="flex items-start gap-2.5 pt-4 text-[13px] leading-relaxed text-brand-ink-muted">
        <ShieldCheck aria-hidden className="mt-0.5 shrink-0 text-brand-ink-subtle" size={16} />
        <p>
          Use a read-only key or token. Cortex only reads your store and cannot check what
          permissions your key grants.
        </p>
      </div>
    </div>
  );
}
