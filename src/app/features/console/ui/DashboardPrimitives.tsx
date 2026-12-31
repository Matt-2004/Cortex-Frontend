/**
 * Reusable visual communication and data-visualization primitives for the
 * Overview dashboard, following UX Pilot's dashboard design principles:
 * F-pattern hierarchy, decision-first KPIs, matched chart types (donut ring,
 * segmented & category bar charts), WCAG AA contrast with shape+color status
 * indicators, and progressive disclosure.
 */
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Clock,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { mutedText, type BadgeTone } from "./consoleUi";

const DOT_COLOR: Record<BadgeTone, string> = {
  neutral: "bg-brand-ink-faint",
  accent: "bg-primary-700",
  info: "bg-status-warning",
  success: "bg-status-success",
  warning: "bg-status-warning",
  danger: "bg-status-error",
};

/**
 * Color-blind-safe semantic status indicator pairing a distinct icon shape
 * with WCAG AA text contrast (≥4.5:1) so state never relies on color alone.
 */
export const SemanticStatus = ({
  tone,
  label,
  pulse = false,
  className,
}: {
  tone: BadgeTone;
  label: string;
  pulse?: boolean;
  className?: string;
}) => {
  const Icon =
    tone === "success" || tone === "accent"
      ? CheckCircle2
      : tone === "danger"
        ? XCircle
        : tone === "warning"
          ? AlertTriangle
          : tone === "info"
            ? Clock
            : CircleDashed;

  const colorClass =
    tone === "success"
      ? "text-status-success-text"
      : tone === "accent"
        ? "text-primary-700"
        : tone === "danger"
          ? "text-status-error-text"
          : tone === "warning" || tone === "info"
            ? "text-status-warning-text"
            : "text-brand-ink-muted";

  const iconColorClass =
    tone === "success"
      ? "text-status-success"
      : tone === "accent"
        ? "text-primary-700"
        : tone === "danger"
          ? "text-status-error"
          : tone === "warning" || tone === "info"
            ? "text-status-warning"
            : "text-brand-ink-subtle";

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap",
        colorClass,
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={clsx(
          "h-3.5 w-3.5 shrink-0",
          iconColorClass,
          pulse && "animate-pulse",
        )}
      />
      <span>{label}</span>
    </span>
  );
};

/**
 * Consistent dashboard section header: quiet outline icon, 18px semibold title,
 * supporting description, and a right-aligned action locked to the heading
 * baseline across all breakpoints.
 */
export const DashboardSectionHeader = ({
  id,
  icon: Icon,
  title,
  count,
  description,
  action,
  className,
}: {
  id: string;
  icon?: LucideIcon;
  title: string;
  count?: number | null;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) => (
  <div className={clsx("pb-4", className)}>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
      <h2
        id={id}
        className="flex min-w-0 items-center gap-2 text-lg leading-snug font-semibold tracking-[-0.015em] text-brand-ink"
      >
        {Icon && (
          <Icon
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-brand-ink-subtle"
          />
        )}
        <span className="inline-flex flex-wrap items-baseline gap-x-2">
          <span>{title}</span>
          {count !== undefined && count !== null && (
            <span className="text-sm font-normal text-brand-ink-subtle tabular-nums">
              {count.toLocaleString()}
            </span>
          )}
        </span>
      </h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    {description && (
      <p className={clsx("mt-1 text-[13px] leading-relaxed", mutedText)}>
        {description}
      </p>
    )}
  </div>
);

/**
 * Flat decision-first KPI metric cell: outline icon + label, prominent tabular
 * value, optional thin progress meter, and supporting context. Linked metrics
 * show a subtle hover affordance indicating drill-down navigation.
 */
export const KpiMetric = ({
  icon: Icon,
  label,
  value,
  context,
  href,
  barPercent,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  context: string;
  href?: string;
  barPercent?: number | null;
}) => {
  const clamped =
    barPercent !== undefined && barPercent !== null
      ? Math.max(0, Math.min(100, barPercent))
      : null;

  const content = (
    <>
      <dt className="flex items-center justify-between gap-2 text-xs font-medium text-brand-ink-subtle">
        <span className="flex min-w-0 items-center gap-2">
          <Icon
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-brand-ink-subtle sm:h-5 sm:w-5"
          />
          <span className="leading-snug">{label}</span>
        </span>
        {href && (
          <ArrowUpRight
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-brand-ink-faint opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        )}
      </dt>
      <dd className="mt-2.5 flex min-h-8 items-center text-2xl leading-none font-semibold tracking-[-0.03em] text-brand-ink tabular-nums sm:text-3xl">
        {value}
      </dd>
      {clamped !== null && (
        <dd
          aria-hidden="true"
          className="mt-2.5 h-1 max-w-36 overflow-hidden rounded-full bg-brand-ink/[0.08]"
        >
          <span
            className={clsx(
              "block h-full rounded-full transition-[width] duration-300",
              clamped >= 100
                ? "bg-status-error"
                : clamped >= 80
                  ? "bg-status-warning"
                  : "bg-primary-700",
            )}
            style={{ width: `${clamped}%` }}
          />
        </dd>
      )}
      <dd
        className="mt-2 truncate text-xs text-brand-ink-muted"
        title={context}
      >
        {context}
      </dd>
    </>
  );

  return (
    <div className="min-w-0">
      {href ? (
        <Link
          href={href}
          className="group block rounded-control transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-700"
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
};

/**
 * Compact SVG donut ring visualizing a real 0–100% proportion (such as peak
 * plan utilization or knowledge readiness rate) with centered tabular figure.
 */
export const DonutRing = ({
  percent,
  label,
  sublabel,
  tone = "accent",
}: {
  percent: number;
  label: string;
  sublabel?: string;
  tone?: "accent" | "success" | "warning" | "danger";
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    tone === "danger"
      ? "var(--status-error)"
      : tone === "warning"
        ? "var(--status-warning)"
        : tone === "success"
          ? "var(--status-success)"
          : "var(--console-primary)";

  return (
    <div className="flex items-center gap-4">
      <div
        role="img"
        aria-label={`${label}: ${clamped}%`}
        className="relative h-20 w-20 shrink-0"
      >
        <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            className="text-brand-ink/[0.08]"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-base font-semibold text-brand-ink tabular-nums">
          {clamped}%
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-brand-ink">{label}</p>
        {sublabel && (
          <p className={clsx("mt-0.5 text-xs leading-relaxed", mutedText)}>
            {sublabel}
          </p>
        )}
      </div>
    </div>
  );
};

export interface CategoryBarItem {
  id: string;
  label: string;
  value: number;
  detail?: string;
  colorClass: string;
  icon?: LucideIcon;
}

/**
 * Horizontal comparative bar chart matching UX Pilot's "bar charts for category
 * comparisons" principle—shows exact counts and proportions side by side.
 */
export const CategoryBarChart = ({
  items,
  ariaLabel,
}: {
  items: CategoryBarItem[];
  ariaLabel: string;
}) => {
  const max = Math.max(1, ...items.map((item) => item.value));
  const total = items.reduce((sum, item) => sum + item.value, 0);

  return (
    <div role="list" aria-label={ariaLabel} className="space-y-3.5">
      {items.map((item) => {
        const widthPct = item.value > 0 ? Math.max(4, (item.value / max) * 100) : 0;
        const sharePct = total > 0 ? Math.round((item.value / total) * 100) : 0;
        const Icon = item.icon;
        return (
          <div key={item.id} role="listitem" className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 font-medium text-brand-ink">
                {Icon && (
                  <Icon
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-brand-ink-subtle"
                  />
                )}
                <span className="truncate">{item.label}</span>
                {item.detail && (
                  <span className="truncate font-normal text-brand-ink-subtle">
                    · {item.detail}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-medium text-brand-ink tabular-nums">
                {item.value.toLocaleString()}
                {total > 0 && (
                  <span className="ml-1 font-normal text-brand-ink-subtle">
                    ({sharePct}%)
                  </span>
                )}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-brand-ink/[0.06]">
              {widthPct > 0 && (
                <div
                  className={clsx(
                    "h-full rounded-full transition-[width] duration-300",
                    item.colorClass,
                  )}
                  style={{ width: `${widthPct}%` }}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface DistributionSegment {
  id: string;
  label: string;
  count: number;
  colorClass: string;
  icon?: LucideIcon;
}

/**
 * Clean segmented horizontal distribution bar + compact legend showing
 * proportional breakdown across real workspace counts.
 */
export const SegmentedBar = ({
  segments,
  summaryLabel,
  ariaLabel,
}: {
  segments: DistributionSegment[];
  summaryLabel: string;
  ariaLabel: string;
}) => {
  const total = segments.reduce((sum, seg) => sum + seg.count, 0);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-brand-ink">{summaryLabel}</span>
        {total > 0 && (
          <span className="text-brand-ink-subtle tabular-nums">
            {total.toLocaleString()} total
          </span>
        )}
      </div>

      <div
        role="img"
        aria-label={ariaLabel}
        className="flex h-2 w-full overflow-hidden rounded-full bg-brand-ink/[0.06]"
      >
        {total > 0 &&
          segments
            .filter((seg) => seg.count > 0)
            .map((seg, idx, active) => (
              <span
                key={seg.id}
                style={{ width: `${(seg.count / total) * 100}%` }}
                className={clsx(
                  "h-full transition-[width] duration-300",
                  seg.colorClass,
                  idx < active.length - 1 && "border-r border-white/80",
                )}
              />
            ))}
      </div>

      <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-brand-ink-muted">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
          const Icon = seg.icon;
          return (
            <li key={seg.id} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={clsx("h-2 w-2 shrink-0 rounded-full", seg.colorClass)}
              />
              {Icon && (
                <Icon
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-brand-ink-subtle"
                />
              )}
              <span>{seg.label}</span>
              <span className="font-medium text-brand-ink tabular-nums">
                {seg.count.toLocaleString()}
              </span>
              {total > 0 && (
                <span className="text-brand-ink-subtle tabular-nums">
                  ({pct}%)
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/**
 * Resource consumption meter with consumed/limit figures, percentage,
 * thin progress bar, and remaining allowance context.
 */
export const UsageProgressRow = ({
  icon: Icon,
  label,
  used,
  limit,
  format,
  remainingLabel,
}: {
  icon: LucideIcon;
  label: string;
  used: number;
  limit: number;
  format: (value: number) => string;
  remainingLabel?: string;
}) => {
  const ratio = limit > 0 ? Math.min(used / limit, 1) : 0;
  const percent = limit > 0 ? Math.round(ratio * 100) : 0;
  const remaining = limit > 0 ? Math.max(limit - used, 0) : 0;
  const toneClass =
    percent >= 100
      ? "bg-status-error"
      : percent >= 80
        ? "bg-status-warning"
        : "bg-primary-700";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <dt className="flex items-center gap-2 text-[13px] font-medium text-brand-ink">
          <Icon
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-brand-ink-subtle"
          />
          <span>{label}</span>
        </dt>
        <dd className="text-xs text-brand-ink-muted tabular-nums">
          {limit > 0 ? (
            <>
              <span className="font-medium text-brand-ink">{format(used)}</span>
              {" / "}
              {format(limit)}
            </>
          ) : (
            "Not included"
          )}
        </dd>
      </div>

      {limit > 0 && (
        <>
          <div
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 overflow-hidden rounded-full bg-brand-ink/[0.08]"
          >
            <div
              className={clsx(
                "h-full rounded-full transition-[width] duration-300",
                toneClass,
              )}
              style={{ width: `${ratio * 100}%` }}
            />
          </div>
          <div className="flex items-baseline justify-between gap-2 text-xs text-brand-ink-subtle tabular-nums">
            <span>
              {format(remaining)} {remainingLabel ?? "remaining"}
            </span>
            <span>{percent}% used</span>
          </div>
        </>
      )}
    </div>
  );
};

export interface TimelineEvent {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  tone: BadgeTone;
  icon: LucideIcon;
  href?: string;
}

/**
 * Chronological workspace event timeline backed strictly by real timestamps,
 * with progressive disclosure beyond the initial compact count.
 */
export const ActivityTimeline = ({
  events,
  formatDate,
  initialCount = 4,
}: {
  events: TimelineEvent[];
  formatDate: (iso: string | null) => string;
  initialCount?: number;
}) => {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? events : events.slice(0, initialCount);
  const hiddenCount = events.length - initialCount;

  return (
    <div className="space-y-3">
      <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-2 before:w-px before:bg-brand-ink/10">
        {visible.map((event) => {
          const Icon = event.icon;
          const body = (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Icon
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-brand-ink-subtle"
                />
                <p className="truncate text-[13px] font-medium text-brand-ink">
                  {event.title}
                </p>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-brand-ink-muted">
                <span className="truncate">{event.detail}</span>
                <span aria-hidden="true" className="text-brand-ink-faint">
                  ·
                </span>
                <span className="shrink-0 text-brand-ink-subtle tabular-nums">
                  {formatDate(event.timestamp)}
                </span>
              </p>
            </div>
          );

          return (
            <li key={event.id} className="relative flex items-start gap-3 pl-6">
              <span
                aria-hidden="true"
                className={clsx(
                  "absolute top-1.5 left-1 h-2 w-2 rounded-full ring-2 ring-white",
                  DOT_COLOR[event.tone],
                )}
              />
              {event.href ? (
                <Link
                  href={event.href}
                  className="block min-w-0 flex-1 rounded-control transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700"
                >
                  {body}
                </Link>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ol>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-ink-muted transition-colors hover:text-brand-ink"
        >
          {expanded ? (
            <>
              <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
              Show fewer events
            </>
          ) : (
            <>
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
              Show {hiddenCount} more event{hiddenCount === 1 ? "" : "s"}
            </>
          )}
        </button>
      )}
    </div>
  );
};

/**
 * Compact inline empty state: small relevant outline icon, concise heading,
 * brief description, and a single contextual action.
 */
export const CompactEmptyState = ({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-4 py-5">
    <div className="flex min-w-0 items-start gap-3">
      <Icon
        aria-hidden="true"
        className="mt-0.5 h-5 w-5 shrink-0 text-brand-ink-subtle"
      />
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium text-brand-ink">{title}</p>
        <p className={clsx("mt-0.5 text-xs leading-relaxed", mutedText)}>
          {description}
        </p>
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
