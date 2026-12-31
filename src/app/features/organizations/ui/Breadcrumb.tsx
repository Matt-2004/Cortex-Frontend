/**
 * Breadcrumb trail for organization pages (Organizations > name > page).
 */
import Link from "next/link";
import { ChevronRight } from "lucide-react";

const linkLook =
  "text-brand-ink-subtle transition-colors hover:text-brand-ink";

/** Organizations > {organization} > {current}: every part but the last links. */
export const OrganizationBreadcrumb = ({
  trail = [],
  current,
}: {
  /** Parent pages after "Organizations", in order. */
  trail?: { label: string; href: string }[];
  current?: string;
}) => (
  <nav aria-label="Breadcrumb">
    <ol className="flex flex-wrap items-center gap-1 text-xs">
      <li>
        <Link href="/console/organizations" className={linkLook}>
          Organizations
        </Link>
      </li>
      {trail.map((step) => (
        <li key={step.href} className="flex items-center gap-1">
          <ChevronRight
            aria-hidden="true"
            className="h-3 w-3 shrink-0 text-brand-ink-faint"
          />
          <Link href={step.href} className={linkLook}>
            {step.label}
          </Link>
        </li>
      ))}
      {current && (
        <li className="flex min-w-0 items-center gap-1">
          <ChevronRight
            aria-hidden="true"
            className="h-3 w-3 shrink-0 text-brand-ink-faint"
          />
          <span
            aria-current="page"
            className="truncate font-medium text-brand-ink-muted"
          >
            {current}
          </span>
        </li>
      )}
    </ol>
  </nav>
);
