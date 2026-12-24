/**
 * Shared catalog labels, product links, mapping feedback and pagination.
 */
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import {
  Badge,
  type BadgeTone,
  buttonSecondary,
  textLink,
} from "@/app/features/console/ui/consoleUi";
import type { Freshness, MappingError, Product } from "../types/catalog.types";
import { useConsoleDates } from "@/app/features/console/hooks/useConsoleDates";
import { externalUrl } from "../utils/format";
import { InlineError } from "./FormFields";

const labels: Record<Freshness, [string, BadgeTone]> = {
  synced: ["Synced", "neutral"],
  live: ["Live", "success"],
  stale: ["Stale", "warning"],
  unavailable: ["Unavailable", "danger"],
};

export function FreshnessBadge({ value }: { value: Freshness }) {
  const [title, tone] = labels[value];
  return <Badge tone={tone}>{title}</Badge>;
}

export function FreshnessNote({ product }: { product: Product }) {
  const { dateTime } = useConsoleDates();
  if (product.freshness === "unavailable") return <span>Unavailable</span>;
  if (product.freshness === "live") return <span>Verified {dateTime(product.verifiedAt)}</span>;
  return (
    <span>
      {product.freshness === "stale" && "Unverified · "}Synced {dateTime(product.lastSyncedAt)}
    </span>
  );
}

export function ProductLinks({ product }: { product: Product }) {
  const page = externalUrl(product.productUrl);
  const image = externalUrl(product.imageUrl);
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {page && (
        <a href={page} target="_blank" rel="noopener noreferrer" className={textLink}>
          View in store <ExternalLink aria-hidden className="inline" size={13} />
        </a>
      )}
      {image && (
        <a href={image} target="_blank" rel="noopener noreferrer" className={textLink}>
          View image <ExternalLink aria-hidden className="inline" size={13} />
        </a>
      )}
    </div>
  );
}

export function MappingIssues({ errors }: { errors: MappingError[] }) {
  if (!errors.length) return null;
  return (
    <InlineError>
      <h3 className="font-semibold">Check the field mapping</h3>
      <ul className="mt-1 list-inside list-disc">
        {errors.map(({ index, field, message }, i) => (
          <li key={i}>
            {index >= 0 && `Item ${index + 1} · `}
            <code>{field}</code> — {message}
          </li>
        ))}
      </ul>
    </InlineError>
  );
}

export function Pager({
  page,
  hasNext,
  onNext,
  onBack,
  label,
}: {
  page: number;
  hasNext: boolean;
  onNext: () => void;
  onBack: () => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-ink/10 px-4 py-3">
      <p className="text-sm text-brand-ink-muted" aria-live="polite">
        {label}
      </p>
      {(page > 1 || hasNext) && (
        <div className="flex items-center gap-2">
          <button type="button" className={buttonSecondary} disabled={page <= 1} onClick={onBack}>
            <ChevronLeft aria-hidden size={15} /> Previous
          </button>
          <button type="button" className={buttonSecondary} disabled={!hasNext} onClick={onNext}>
            Next <ChevronRight aria-hidden size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
