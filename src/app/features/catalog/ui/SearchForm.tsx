import { useState } from "react";
import { Search as SearchIcon, SlidersHorizontal } from "lucide-react";
import {
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  inputLook,
} from "@/app/features/console/ui/consoleUi";
import type { Integration, QueryKey } from "../types/catalog.types";
import { blankSearch, filterError, type Search } from "../utils/search";
import { InlineError, InputField, Pairs, SelectField } from "./FormFields";

const filters: [Exclude<QueryKey, "search" | "inStock">, string][] = [
  ["category", "Category"],
  ["brand", "Brand"],
  ["currency", "Currency"],
  ["minPrice", "Minimum price"],
  ["maxPrice", "Maximum price"],
];

export function SearchForm({
  integration,
  live,
  apply,
}: {
  integration?: Integration;
  live: boolean;
  apply: (search: Search | null) => void;
}) {
  const [draft, setDraft] = useState(blankSearch);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const mapped = live ? integration?.queryParameters : undefined;
  const names = live
    ? Object.keys(mapped?.attributes ?? {})
    : [
        ...new Set([
          ...Object.keys(integration?.mapping.attributes ?? {}),
          ...Object.keys(integration?.mapping.variant?.attributes ?? {}),
        ]),
      ];
  const supported = filters.filter(([key]) => !live || mapped?.[key]);
  const stock = !live || mapped?.inStock;
  const canFilter = !!(supported.length || stock || names.length);
  const { attributes, search, ...extra } = draft;
  const count = attributes.length + Object.values(extra).filter((value) => value?.trim()).length;
  const change = (patch: Partial<Search>) => {
    setDraft({ ...draft, ...patch });
    setError("");
  };

  return (
    <form
      className="space-y-3 border-y border-brand-ink/10 py-4"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const issue = filterError(draft, mapped);
        if (issue) {
          setExpanded(true);
          setError(issue);
          return;
        }
        apply(draft);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full @lg:w-auto @lg:flex-1">
          <SearchIcon
            aria-hidden
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-brand-ink-subtle"
          />
          <input
            type="search"
            maxLength={256}
            aria-label={live ? "Search store" : "Search products"}
            placeholder={live ? "Search the store directly" : "Search by product, ID or SKU"}
            value={search ?? ""}
            onChange={(e) => change({ search: e.target.value })}
            className={inputLook + " pl-9"}
          />
        </div>
        {canFilter && (
          <button
            type="button"
            className={buttonSecondary}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal aria-hidden size={15} /> Filters {count > 0 && `(${count})`}
          </button>
        )}
        <button type="submit" className={buttonPrimary}>
          {live ? "Search live" : "Search"}
        </button>
        {(search || count > 0) && (
          <button
            type="button"
            className={buttonGhost}
            onClick={() => {
              setDraft(blankSearch);
              setError("");
              apply(live ? null : blankSearch);
            }}
          >
            Clear
          </button>
        )}
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 border-t border-brand-ink/10 pt-4 @sm:grid-cols-2 @2xl:grid-cols-3">
          {supported.map(([key, label]) => {
            const amount = key === "minPrice" || key === "maxPrice";
            return (
              <InputField
                key={key}
                label={label}
                type={amount ? "number" : "text"}
                min={amount ? 0 : undefined}
                step={amount ? "0.0001" : undefined}
                maxLength={key === "currency" ? 3 : 256}
                placeholder={key === "currency" ? "USD" : undefined}
                value={draft[key] ?? ""}
                onChange={(e) => change({ [key]: e.target.value })}
              />
            );
          })}
          {stock && (
            <SelectField
              label="Availability"
              value={draft.inStock ?? ""}
              onChange={(e) => change({ inStock: e.target.value })}
            >
              <option value="">Any availability</option>
              <option value="true">In stock</option>
              <option value="false">Out of stock</option>
            </SelectField>
          )}
          {(!live || !!names.length) && (
            <div className="col-span-full max-w-xl">
              <Pairs
                label="Attributes"
                valueLabel="Value"
                pairs={attributes}
                names={names}
                onChange={(attributes) => change({ attributes })}
              />
              {!!names.length && (
                <p className="text-xs wrap-anywhere text-brand-ink-muted">
                  {live ? "Live filters" : "Mapped fields"} · {names.join(", ")}
                </p>
              )}
            </div>
          )}
          {!live && (
            <p className="col-span-full text-xs text-brand-ink-muted">
              Price, stock and attribute filters must match the same variant. Choose a currency to
              compare prices in one currency.
            </p>
          )}
        </div>
      )}
      {error && <InlineError>{error}</InlineError>}
    </form>
  );
}
