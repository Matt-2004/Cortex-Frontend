/**
 * Searchable, filterable browser for stored catalog products and direct live
 * store queries.
 */
import { useCallback, useState } from "react";
import { clsx } from "clsx";
import { Radio, X } from "lucide-react";
import { useResource } from "@/app/features/console/hooks/useResource";
import {
  ErrorState,
  Notice,
  SectionHeader,
  Spinner,
  buttonGhost,
  buttonPrimary,
  textLink,
} from "@/app/features/console/ui/consoleUi";
import { catalogApi, notConnected } from "../api/catalogApi";
import type { Integration, LiveResults, Page, Product } from "../types/catalog.types";
import { blankSearch, searchQuery, type Position, type Search } from "../utils/search";
import { MappingIssues, Pager } from "./CatalogDisplay";
import { SearchForm } from "./SearchForm";
import { ProductRows, sameItem, type Choice, type Selection } from "./ProductRows";
import { ProductDetails, VerificationResults } from "./ProductDetails";

interface BrowserProps {
  org: string;
  integration?: Integration;
  syncing?: boolean;
  version?: string;
}

export function ProductBrowser(props: BrowserProps) {
  const [live, setLive] = useState(false);
  const canSearch = props.integration?.capabilities.liveSearch;
  return (
    <section className="@container min-w-0">
      <SectionHeader
        title={live ? "Live search" : "Stored products"}
        description={
          live
            ? "Results come directly from the store. Search again to refresh them."
            : props.integration?.capabilities.liveVerification
              ? "Open a product to check its current offer, or select up to five products or variants."
              : "Prices and inventory reflect the most recent import."
        }
        actions={
          canSearch && (
            <div
              role="group"
              aria-label="Product source"
              className="inline-flex rounded-control border border-brand-ink/12 bg-brand-mist/70 p-0.5"
            >
              {["Stored", "Live search"].map((name, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={live === !!i}
                  className={clsx(
                    "inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium transition-colors",
                    live === !!i
                      ? "bg-white text-brand-ink shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                      : "text-brand-ink-muted hover:text-brand-ink",
                  )}
                  onClick={() => setLive(!!i)}
                >
                  {i === 1 && <Radio size={14} aria-hidden />}
                  {name}
                </button>
              ))}
            </div>
          )
        }
      />
      <SearchView key={live ? "live" : "stored"} {...props} live={live} />
    </section>
  );
}

function SearchView({
  org,
  integration,
  syncing,
  version,
  live,
}: BrowserProps & { live: boolean }) {
  const [search, setSearch] = useState<Search | null>(live ? null : blankSearch);
  const [positions, setPositions] = useState<Position[]>([{}]);
  const [revision, setRevision] = useState(0);
  const [product, setProduct] = useState<Product | null>(null);
  const [items, setItems] = useState<Choice[]>([]);
  const [verifying, setVerifying] = useState(false);
  const choose = (item: Choice) =>
    setItems((current) => {
      if (current.some((row) => sameItem(row, item)))
        return current.filter((row) => !sameItem(row, item));
      return current.length >= 5 ? current : [...current, item];
    });
  const selection =
    !live && integration?.capabilities.liveVerification ? { items, toggle: choose } : undefined;
  const apply = (next: Search | null) => {
    setSearch(next);
    setPositions([{}]);
    setRevision((i) => i + 1);
  };
  const resultsKey = [revision, positions.length, live ? "" : version].join("-");

  return (
    <>
      <SearchForm integration={integration} live={live} apply={apply} />
      {items.length > 0 && (
        <div className="space-y-2 border-b border-brand-ink/10 bg-primary-50 px-4 py-3 @xl:sticky @xl:top-0 @xl:z-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-sm font-medium">{items.length} of 5 selected</span>
            <button className={buttonGhost} type="button" onClick={() => setItems([])}>
              Clear selection
            </button>
            <button className={buttonPrimary} type="button" onClick={() => setVerifying(true)}>
              <Radio size={15} aria-hidden /> Verify live
            </button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {items.map((item) => (
              <li key={item.productId + item.variantId} className="max-w-full">
                <button
                  type="button"
                  className="inline-flex max-w-full items-center gap-2 rounded-control border border-brand-ink/15 bg-white px-2 py-1 text-xs"
                  onClick={() => choose(item)}
                  aria-label={`Remove ${item.name} ${item.detail ?? ""}`}
                >
                  <span className="truncate">
                    {[item.name, item.detail].filter(Boolean).join(" · ")}
                  </span>
                  <X aria-hidden size={14} className="shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {search === null ? (
        <p className="p-8 text-center text-sm text-brand-ink-muted">
          Enter a search or apply filters to request current prices and inventory.
        </p>
      ) : (
        <Results
          key={resultsKey}
          org={org}
          live={live ? integration : undefined}
          selection={selection}
          search={search}
          positions={positions}
          go={setPositions}
          syncing={syncing}
          open={setProduct}
        />
      )}
      {product && (
        <ProductDetails
          org={org}
          product={product}
          selection={selection}
          close={() => setProduct(null)}
        />
      )}
      {verifying && (
        <VerificationResults org={org} items={items} close={() => setVerifying(false)} />
      )}
    </>
  );
}

function Results({
  org,
  live,
  selection,
  search,
  positions,
  go,
  syncing,
  open,
}: {
  org: string;
  live?: Integration;
  selection?: Selection;
  search: Search;
  positions: Position[];
  go: (positions: Position[]) => void;
  syncing?: boolean;
  open: (product: Product) => void;
}) {
  const position = positions[positions.length - 1];
  const load = useCallback(
    (signal: AbortSignal) => {
      const query = searchQuery(search, position, live);
      return live
        ? catalogApi.liveSearch(org, query, signal)
        : catalogApi.products(org, query, signal);
    },
    [search, position, org, live],
  );
  const { resource, retry } = useResource<LiveResults | Page<Product>>(load);
  const back = () => go(positions.slice(0, -1));
  if (resource.status === "loading")
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-2 p-10 text-sm text-brand-ink-muted"
      >
        <Spinner /> {live ? "Searching the store…" : "Loading products…"}
      </p>
    );
  if (resource.status === "error") {
    if (notConnected(resource.error))
      return (
        <div className="p-6">
          <Notice>
            This organization has no connected store. An owner or admin can connect its product
            catalog.
          </Notice>
        </div>
      );
    return (
      <div className="p-4">
        <ErrorState
          title={live ? "Live search failed" : "Could not load products"}
          message={resource.error.message}
          onRetry={retry}
        >
          {positions.length > 1 && (
            <button type="button" className={textLink} onClick={back}>
              Previous page
            </button>
          )}
        </ErrorState>
      </div>
    );
  }
  const data = resource.data;
  const page = positions.length;
  const next =
    "total" in data
      ? data.page * data.pageSize < data.total
        ? { page: data.page + 1 }
        : null
      : data.nextCursor
        ? { cursor: data.nextCursor }
        : data.nextPage
          ? { page: data.nextPage }
          : null;
  const repeated =
    !!next &&
    positions.some((p) =>
      "cursor" in next ? p.cursor === next.cursor : (p.page ?? 1) === next.page,
    );
  const label =
    "total" in data
      ? `${data.total.toLocaleString()} ${data.total === 1 ? "product" : "products"} · Page ${page}`
      : `${data.items.length} on page ${page}`;

  return (
    <>
      {"errors" in data && data.errors.length > 0 && (
        <div className="p-4">
          <MappingIssues errors={data.errors} />
        </div>
      )}
      {repeated && (
        <div className="p-4">
          <Notice tone="warning">
            The store returned the same page again. Check the pagination settings.
          </Notice>
        </div>
      )}
      {data.items.length ? (
        <ProductRows products={data.items} open={open} selection={selection} />
      ) : (
        <p className="p-10 text-center text-sm text-brand-ink-muted">
          {!live && syncing ? "Importing products…" : "No products found."}
        </p>
      )}
      <Pager
        label={label}
        page={page}
        hasNext={!!next && !repeated}
        onBack={back}
        onNext={() => next && go([...positions, next])}
      />
    </>
  );
}
