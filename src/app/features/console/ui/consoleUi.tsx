/**
 * Shared console design system primitives: typography helpers, buttons, inputs,
 * status indicators, tabs, breadcrumbs, metric strips, panels, tables, dialogs,
 * empty states, error states, and skeleton loaders.
 */
"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useConsoleDates } from "@/app/features/console/hooks/useConsoleDates";
import { clsx } from "clsx";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Info,
  Loader2,
  Search,
  X,
} from "lucide-react";
import {
  ADMIN,
  OWNER,
  roleLabel,
  type OrganizationRole,
} from "@/app/features/organizations/types/organization.types";

/* ────────────────────────────────────────────────────────────
 * Console Design System (`/console/*`)
 *
 * Minimal enterprise visual language:
 *   - Neutral canvas (#fff light / #0c111b dark), subtle #fafafa secondary
 *   - Hairline borders (`border-brand-ink/10`) over heavy drop shadows
 *   - Restrained Deep Cortex Teal (`--console-primary`) for primary actions
 *   - Semantic dot status indicators for state clarity
 *   - Compact 34–36px controls, Inter sans-serif hierarchy, tabular numbers
 * ──────────────────────────────────────────────────────────── */

export const mutedText = "text-brand-ink-muted";

const interactiveBase =
  "transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50";

/** High-contrast primary CTA (Deep Cortex Teal in light mode, crisp teal in dark mode). */
export const buttonPrimary = `console-btn-primary inline-flex h-9 items-center justify-center gap-1.5 rounded-control px-3.5 text-[13px] font-medium whitespace-nowrap ${interactiveBase}`;

export const buttonSecondary = `inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-brand-ink/15 bg-white px-3.5 text-[13px] font-medium text-brand-ink whitespace-nowrap shadow-[0_1px_1px_rgba(15,23,42,0.03)] hover:border-brand-ink/28 hover:bg-brand-mist ${interactiveBase}`;

export const buttonDanger = `inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-status-error-border bg-white px-3.5 text-[13px] font-medium text-status-error-text whitespace-nowrap hover:bg-status-error-bg ${interactiveBase}`;

/** Borderless quiet action button for table rows and toolbars. */
export const buttonGhost = `inline-flex h-8 items-center justify-center gap-1.5 rounded-control px-2.5 text-[13px] font-medium text-brand-ink-muted whitespace-nowrap hover:bg-brand-mist hover:text-brand-ink ${interactiveBase}`;

const inputBase =
  "rounded-control border border-brand-ink/15 bg-white text-brand-ink placeholder:text-brand-ink-faint transition-[border-color,box-shadow,background-color] duration-150 hover:border-brand-ink/28 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700/15 disabled:cursor-not-allowed disabled:bg-brand-mist/80 disabled:text-brand-ink-subtle aria-[invalid=true]:border-status-error aria-[invalid=true]:focus:border-status-error aria-[invalid=true]:focus:ring-status-error/15";

export const inputLook = `h-9 w-full px-3 text-[13px] ${inputBase}`;

export const textareaLook = `min-h-[88px] w-full resize-y px-3 py-2 text-[13px] leading-relaxed ${inputBase}`;

/** Compact 32px control for table toolbars (matches SearchInput height). */
export const inputCompact = `h-8 px-2.5 text-xs ${inputBase}`;

export const selectLook = `console-select ${inputLook} pr-9`;

/** Spinner shown inside a button or inline status indicator while work runs. */
export const Spinner = ({ className }: { className?: string }) => (
  <Loader2
    aria-hidden="true"
    className={clsx("h-3.5 w-3.5 animate-spin", className)}
  />
);

/* ─── Typography & Structural Layout ─────────────────────────────── */

/** Breadcrumb trail for consistent hierarchical navigation in PageHeader. */
export const Breadcrumb = ({
  items,
}: {
  items: { label: string; href?: string }[];
}) => (
  <nav aria-label="Breadcrumb">
    <ol className="flex flex-wrap items-center gap-1 text-xs text-brand-ink-subtle">
      {items.map((item, idx) => {
        const last = idx === items.length - 1;
        return (
          <li key={`${item.label}-${idx}`} className="flex min-w-0 items-center gap-1">
            {idx > 0 && (
              <ChevronRight
                aria-hidden="true"
                className="h-3 w-3 shrink-0 text-brand-ink-faint"
              />
            )}
            {item.href && !last ? (
              <Link
                href={item.href}
                className="truncate transition-colors hover:text-brand-ink"
              >
                {item.label}
              </Link>
            ) : (
              <span
                aria-current={last ? "page" : undefined}
                className={clsx(
                  "truncate",
                  last && "font-medium text-brand-ink-muted",
                )}
              >
                {item.label}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

/** Clean typographic section header (no mandatory card wrapper). */
export const SectionHeader = ({
  id,
  title,
  count,
  description,
  actions,
  className,
}: {
  id?: string;
  title: string;
  count?: number | null;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) => (
  <div
    className={clsx(
      "flex flex-wrap items-end justify-between gap-x-4 gap-y-2 pb-4",
      className,
    )}
  >
    <div className="min-w-0">
      <h2
        id={id}
        className="flex items-center gap-2 text-lg leading-snug font-semibold tracking-[-0.015em] text-brand-ink"
      >
        <span>{title}</span>
        {count !== undefined && count !== null && (
          <span className="text-sm font-normal text-brand-ink-subtle tabular-nums">
            {count.toLocaleString()}
          </span>
        )}
      </h2>
      {description && (
        <p className={clsx("mt-1 text-[13px] leading-relaxed", mutedText)}>
          {description}
        </p>
      )}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    )}
  </div>
);

/** Open horizontal KPI strip separated by hairlines (no stat card boxes). */
export interface MetricItem {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  href?: string;
}

export const MetricStrip = ({
  items,
  className,
}: {
  items: MetricItem[];
  className?: string;
}) => (
  <dl
    className={clsx(
      "grid grid-cols-2 gap-y-6 border-y border-brand-ink/10 py-5 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-brand-ink/10",
      className,
    )}
  >
    {items.map((item, index) => {
      const inner = (
        <>
          <dt className="text-xs font-medium text-brand-ink-subtle">
            {item.label}
          </dt>
          <dd className="mt-2 flex min-h-7 items-center text-[20px] leading-none font-semibold tracking-[-0.02em] text-brand-ink tabular-nums">
            {item.value}
          </dd>
          {item.detail && (
            <dd className="mt-1.5 truncate text-xs text-brand-ink-muted">
              {item.detail}
            </dd>
          )}
        </>
      );
      return (
        <div
          key={item.label}
          className={clsx(
            "min-w-0 pr-4 sm:px-5",
            index === 0 && "sm:pl-0",
            index === items.length - 1 && "sm:pr-0",
          )}
        >
          {item.href ? (
            <Link
              href={item.href}
              className="group block rounded-control transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-700"
            >
              {inner}
            </Link>
          ) : (
            inner
          )}
        </div>
      );
    })}
  </dl>
);

/* ─── Forms & Controls ───────────────────────────────────────────── */

/** A label, its control, and a hint or an error underneath. */
export const Field = ({
  label,
  htmlFor,
  hint,
  error,
  required,
  optional,
  meta,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  optional?: boolean;
  meta?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <div className={clsx("flex min-w-0 flex-col gap-1.5", className)}>
    <div className="flex items-baseline justify-between gap-2">
      <div className="flex items-baseline">
        <label
          htmlFor={htmlFor}
          className="text-[13px] leading-5 font-medium text-brand-ink"
        >
          {label}
        </label>
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-[13px] leading-5 text-status-error">
            *
          </span>
        )}
        {optional && (
          <span className="ml-1.5 text-xs font-normal text-brand-ink-subtle">
            optional
          </span>
        )}
      </div>
      {meta && <span className="shrink-0 text-xs text-brand-ink-subtle">{meta}</span>}
    </div>
    {children}
    {error ? (
      <p
        id={`${htmlFor}-error`}
        role="alert"
        className="text-xs leading-relaxed text-status-error-text"
      >
        {error}
      </p>
    ) : (
      hint && (
        <p
          id={`${htmlFor}-hint`}
          className="text-xs leading-relaxed text-brand-ink-subtle"
        >
          {hint}
        </p>
      )
    )}
  </div>
);

/**
 * Flat structural form section (no surrounding card). Uses typography,
 * whitespace, and hairline dividers for hierarchy.
 * - `stacked`: focused single-column workflow section
 * - `split`: two-column settings layout (heading left, controls right)
 */
export const FormSection = ({
  id,
  title,
  description,
  layout = "stacked",
  divided = false,
  actions,
  className,
  children,
}: {
  id?: string;
  title: string;
  description?: ReactNode;
  layout?: "stacked" | "split";
  divided?: boolean;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) => {
  const autoId = useId();
  const headingId = id ?? autoId;

  if (layout === "split") {
    return (
      <section
        aria-labelledby={headingId}
        className={clsx(
          "grid gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]",
          divided && "border-t border-brand-ink/10 pt-7",
          className,
        )}
      >
        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-lg leading-snug font-semibold tracking-[-0.015em] text-brand-ink"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-[13px] leading-relaxed text-brand-ink-muted">
              {description}
            </p>
          )}
          {actions && <div className="mt-3">{actions}</div>}
        </div>
        <div className="min-w-0">{children}</div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      className={clsx(
        divided && "border-t border-brand-ink/10 pt-8",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-lg leading-snug font-semibold tracking-[-0.015em] text-brand-ink"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-[13px] leading-relaxed text-brand-ink-muted">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
};

/** Clean flat footer row separating form actions from form fields. */
export const FormActions = ({
  leading,
  children,
  className,
}: {
  leading?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={clsx(
      "flex flex-wrap items-center justify-between gap-3 border-t border-brand-ink/10 pt-5",
      className,
    )}
  >
    <div className="flex flex-wrap items-center gap-2">{leading}</div>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </div>
);

export interface StepperStep {
  label: string;
  hasError?: boolean;
  completed?: boolean;
}

/**
 * Lightweight multi-step progress indicator with thin connecting lines,
 * completed checkmarks, primary highlight for the current step, and muted
 * upcoming steps. Replaces heavy boxed step bars.
 */
export const Stepper = ({
  steps,
  current,
  onSelect,
  ariaLabel,
  className,
}: {
  steps: readonly (string | StepperStep)[];
  current: number;
  onSelect?: (index: number) => void;
  ariaLabel: string;
  className?: string;
}) => {
  const normalized: StepperStep[] = steps.map((s) =>
    typeof s === "string" ? { label: s } : s,
  );

  return (
    <nav aria-label={ariaLabel} className={className}>
      <ol className="flex items-center">
        {normalized.map((step, index) => {
          const isCurrent = index === current;
          const isDone =
            !isCurrent &&
            !step.hasError &&
            (step.completed ?? index < current);
          const isLast = index === normalized.length - 1;
          const lineDone = index < current;

          const circle = (
            <span
              aria-hidden="true"
              className={clsx(
                "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums transition-colors duration-150",
                step.hasError
                  ? "border border-status-error bg-status-error-bg text-status-error-text"
                  : isCurrent
                    ? "console-btn-primary"
                    : isDone
                      ? "bg-primary-700/12 text-primary-700"
                      : "border border-brand-ink/18 bg-white text-brand-ink-subtle",
              )}
            >
              {isDone ? (
                <Check className="h-3.5 w-3.5 stroke-[2.25]" />
              ) : (
                index + 1
              )}
            </span>
          );

          const label = (
            <span
              className={clsx(
                "text-[13px] whitespace-nowrap transition-colors duration-150",
                step.hasError
                  ? "font-medium text-status-error-text"
                  : isCurrent
                    ? "font-medium text-brand-ink"
                    : isDone
                      ? "font-medium text-brand-ink-muted group-hover:text-brand-ink"
                      : "text-brand-ink-subtle group-hover:text-brand-ink-muted",
              )}
            >
              {step.label}
            </span>
          );

          return (
            <li
              key={step.label}
              className={clsx("flex min-w-0 items-center", !isLast && "flex-1")}
            >
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(index)}
                  aria-current={isCurrent ? "step" : undefined}
                  className="group inline-flex items-center gap-2 rounded-control py-1 pr-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700"
                >
                  {circle}
                  {label}
                </button>
              ) : (
                <div
                  aria-current={isCurrent ? "step" : undefined}
                  className="inline-flex items-center gap-2 py-1 pr-1"
                >
                  {circle}
                  {label}
                </div>
              )}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={clsx(
                    "mx-2 h-px min-w-4 flex-1 transition-colors duration-150 sm:mx-3",
                    lineDone ? "bg-primary-700/35" : "bg-brand-ink/12",
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

/** Search input for filtering tables and lists in place, with one-click clear. */
export const SearchInput = ({
  label,
  placeholder,
  value,
  onChange,
  className,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) => (
  <div className={clsx("relative w-full sm:w-64", className)}>
    <Search
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-brand-ink-subtle"
    />
    <input
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={clsx(inputCompact, "w-full pl-8", value && "pr-7")}
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange("")}
        aria-label={`Clear ${label.toLowerCase()}`}
        className="absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-badge text-brand-ink-subtle hover:bg-brand-mist hover:text-brand-ink"
      >
        <X aria-hidden="true" className="h-3 w-3" />
      </button>
    )}
  </div>
);

/** Unified accessible underline tab bar with arrow-key navigation. */
export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number | null;
  disabled?: boolean;
}

export function Tabs<T extends string>({
  items,
  active,
  onChange,
  ariaLabel,
  idPrefix,
  className,
}: {
  items: readonly TabItem<T>[];
  active: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  idPrefix?: string;
  className?: string;
}) {
  const autoId = useId();
  const prefix = idPrefix ?? autoId;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={clsx("flex flex-wrap items-center gap-x-1", className)}
    >
      {items.map((item) => {
        const selected = item.id === active;
        return (
          <button
            key={item.id}
            id={`${prefix}-tab-${item.id}`}
            role="tab"
            type="button"
            disabled={item.disabled}
            aria-selected={selected}
            aria-controls={`${prefix}-panel-${item.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              const enabled = items.filter((t) => !t.disabled);
              const idx = enabled.findIndex((t) => t.id === active);
              if (idx === -1) return;
              const next =
                enabled[
                  (idx + (e.key === "ArrowRight" ? 1 : enabled.length - 1)) %
                    enabled.length
                ];
              onChange(next.id);
              document.getElementById(`${prefix}-tab-${next.id}`)?.focus();
            }}
            className={clsx(
              "relative -mb-px inline-flex items-center gap-1.5 border-b-2 px-2.5 pb-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
              selected
                ? "border-primary-700 text-brand-ink"
                : "border-transparent text-brand-ink-muted hover:border-brand-ink/15 hover:text-brand-ink",
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && item.count !== null && (
              <span
                className={clsx(
                  "rounded-badge px-1.5 py-0.5 text-[11px] tabular-nums",
                  selected
                    ? "bg-brand-ink/[0.06] text-brand-ink"
                    : "bg-brand-ink/[0.04] text-brand-ink-subtle",
                )}
              >
                {item.count.toLocaleString()}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Compact segmented filter pill bar for status filtering above tables. */
export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap items-center gap-1 rounded-control border border-brand-ink/10 bg-brand-mist/70 p-0.5"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={clsx(
              "inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
              active
                ? "bg-white text-brand-ink shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                : "text-brand-ink-muted hover:text-brand-ink",
            )}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className="text-[11px] text-brand-ink-subtle tabular-nums">
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ─── Avatars, Badges & Status Indicators ────────────────────────── */

const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters =
    words.length === 1
      ? words[0].slice(0, 2)
      : `${words[0][0]}${words[words.length - 1][0]}`;
  return letters.toUpperCase();
};

/**
 * A person (round) or an organization (rounded square). Shows the image when
 * there is one and it loads; otherwise clean initials on a neutral surface.
 */
export const Avatar = ({
  name,
  src,
  shape = "round",
  className = "h-8 w-8 text-[11px]",
}: {
  name: string;
  src?: string | null;
  shape?: "round" | "square";
  className?: string;
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <span
      aria-hidden="true"
      className={clsx(
        "inline-flex shrink-0 items-center justify-center overflow-hidden border border-brand-ink/10 bg-brand-mist font-semibold text-brand-ink-muted",
        shape === "round" ? "rounded-full" : "rounded-control",
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src ?? undefined}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
};

export type BadgeTone =
  | "neutral"
  | "accent"
  | "info"
  | "success"
  | "warning"
  | "danger";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "border-brand-ink/12 bg-brand-mist/70 text-brand-ink-muted",
  accent: "border-brand-teal/30 bg-brand-teal/10 text-primary-700",
  info: "border-status-info-border bg-status-info-bg text-status-info-text",
  success:
    "border-status-success-border bg-status-success-bg text-status-success-text",
  warning:
    "border-status-warning-border bg-status-warning-bg text-status-warning-text",
  danger:
    "border-status-error-border bg-status-error-bg text-status-error-text",
};

/** Compact label badge; restrained borders and surfaces. */
export const Badge = ({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) => (
  <span
    className={clsx(
      "inline-flex h-5 items-center rounded-badge border px-1.5 text-[11px] font-medium whitespace-nowrap",
      BADGE_TONES[tone],
      className,
    )}
  >
    {children}
  </span>
);

const DOT_TONES: Record<BadgeTone, string> = {
  neutral: "bg-brand-ink-faint",
  accent: "bg-brand-teal",
  info: "bg-status-info",
  success: "bg-status-success",
  warning: "bg-status-warning",
  danger: "bg-status-error",
};

const TEXT_TONES: Record<BadgeTone, string> = {
  neutral: "text-brand-ink-muted",
  accent: "text-primary-700",
  info: "text-status-info-text",
  success: "text-status-success-text",
  warning: "text-status-warning-text",
  danger: "text-status-error-text",
};

/**
 * Minimal dot + label status indicator (Linear / Vercel style).
 * Replaces visually noisy solid status boxes in tables and strips.
 */
export const StatusIndicator = ({
  tone = "neutral",
  label,
  pulse = false,
  title,
  className,
}: {
  tone?: BadgeTone;
  label: string;
  pulse?: boolean;
  title?: string;
  className?: string;
}) => (
  <span
    title={title}
    className={clsx(
      "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap",
      TEXT_TONES[tone],
      className,
    )}
  >
    <span
      aria-hidden="true"
      className={clsx(
        "h-1.5 w-1.5 shrink-0 rounded-full",
        DOT_TONES[tone],
        pulse && "animate-pulse",
      )}
    />
    <span>{label}</span>
  </span>
);

/** Owner in the brand teal, Admin in blue, Member in grey. */
export const roleTone = (role: OrganizationRole): BadgeTone =>
  role === OWNER ? "accent" : role === ADMIN ? "info" : "neutral";

export const RoleBadge = ({ role }: { role: OrganizationRole }) => (
  <Badge tone={roleTone(role)}>{roleLabel(role)}</Badge>
);

const NOTICE_TONES = {
  info: "border-brand-ink/12 bg-brand-mist/80 text-brand-ink-muted",
  success:
    "border-status-success-border bg-status-success-bg/70 text-status-success-text",
  warning:
    "border-status-warning-border bg-status-warning-bg/70 text-status-warning-text",
} as const;

const NOTICE_ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
};

/** Inline alert/note strip for status explanations and read-only context. */
export const Notice = ({
  tone = "info",
  children,
}: {
  tone?: keyof typeof NOTICE_TONES;
  children: ReactNode;
}) => {
  const Icon = NOTICE_ICONS[tone];
  return (
    <div
      className={clsx(
        "flex items-start gap-2.5 rounded-control border px-3.5 py-2.5 text-[13px] leading-relaxed",
        NOTICE_TONES[tone],
      )}
    >
      <Icon
        aria-hidden="true"
        className={clsx(
          "mt-0.5 h-4 w-4 shrink-0",
          tone === "info" && "text-brand-ink-subtle",
        )}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
};

/* ─── Tables ─────────────────────────────────────────────────────── */

export const tableLook = "w-full border-collapse text-left text-sm";
export const thLook =
  "h-9 border-b border-brand-ink/10 px-3 text-[11px] font-medium tracking-[0.04em] whitespace-nowrap text-brand-ink-subtle uppercase first:pl-0 last:pr-0";
export const tdLook = "px-3 py-3 align-middle first:pl-0 last:pr-0";
export const rowLook =
  "border-b border-brand-ink/8 last:border-b-0 transition-colors duration-150 hover:bg-brand-mist/50";

/** The single row of an empty table: the headers stay, so the shape is clear. */
export const EmptyTableRow = ({
  colSpan,
  title,
  children,
}: {
  colSpan: number;
  title: string;
  children?: ReactNode;
}) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-12 text-center">
      <p className="text-sm font-medium text-brand-ink">{title}</p>
      {children && (
        <div className={clsx("mx-auto mt-1 max-w-sm text-xs leading-relaxed", mutedText)}>
          {children}
        </div>
      )}
    </td>
  </tr>
);

/** Placeholder rows that keep the table's columns while data loads. */
export const SkeletonRows = ({
  columns,
  rows = 3,
}: {
  columns: string[];
  rows?: number;
}) => (
  <>
    {Array.from({ length: rows }, (_, row) => (
      <tr key={row} aria-hidden="true" className="border-b border-brand-ink/8 last:border-b-0">
        {columns.map((cell, index) => (
          <td key={index} className={clsx(tdLook, cell)}>
            <Skeleton
              className={index === 0 ? "h-4 w-44 max-w-full" : "h-4 w-16"}
            />
          </td>
        ))}
      </tr>
    ))}
  </>
);

/* ─── Panels, Empty States, Error States & Dialogs ───────────────── */

/** Crisp hairline-bordered container for tables, forms, and structured blocks. */
export const Panel = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={clsx(
      "console-surface rounded-box border border-brand-ink/10 bg-white",
      className,
    )}
  >
    {children}
  </div>
);

/** The title bar of a Panel: title (and count) left, actions right. */
export const PanelHeader = ({
  title,
  count,
  description,
  actions,
  id,
}: {
  title: string;
  count?: number | null;
  description?: ReactNode;
  actions?: ReactNode;
  /** For aria-labelledby on the section the header names. */
  id?: string;
}) => (
  <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-brand-ink/10 px-4 py-2.5">
    <div className="min-w-0">
      <h2 id={id} className="flex items-center gap-2 text-sm font-semibold text-brand-ink">
        <span>{title}</span>
        {count !== undefined && count !== null && (
          <span className="rounded-badge bg-brand-mist px-1.5 py-0.5 text-xs font-medium text-brand-ink-muted tabular-nums">
            {count.toLocaleString()}
          </span>
        )}
      </h2>
      {description && (
        <p className={clsx("mt-0.5 text-xs", mutedText)}>{description}</p>
      )}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    )}
  </div>
);

/** Label-left, value-right rows for read-only facts (IDs, dates). */
export const DetailList = ({ children }: { children: ReactNode }) => (
  <dl className="divide-y divide-brand-ink/8 text-sm">{children}</dl>
);

export const DetailRow = ({
  label,
  flush = false,
  children,
}: {
  label: string;
  flush?: boolean;
  children: ReactNode;
}) => (
  <div
    className={clsx(
      "grid gap-1 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center sm:gap-4",
      !flush && "px-4",
    )}
  >
    <dt className={clsx("text-xs font-medium", mutedText)}>{label}</dt>
    <dd className="min-w-0 text-sm text-brand-ink">{children}</dd>
  </div>
);

/** A monospace value (an ID) with a button that copies it. */
export const CopyValue = ({
  value,
  label,
}: {
  value: string;
  label: string;
}) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked: value stays selectable on screen.
    }
  };

  return (
    <span className="flex min-w-0 items-center gap-1">
      <span
        translate="no"
        className="min-w-0 truncate font-receipt text-[13px]"
        title={value}
      >
        {value}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy ${label}`}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-brand-ink-muted transition-colors duration-150 hover:bg-brand-mist hover:text-brand-ink"
      >
        {copied ? (
          <Check aria-hidden="true" className="h-3.5 w-3.5 text-primary-700" />
        ) : (
          <Copy aria-hidden="true" className="h-3.5 w-3.5" />
        )}
      </button>
    </span>
  );
};

/** Supporting secondary block placed beside a primary workspace panel. */
export const SideNote = ({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) => {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="console-surface rounded-box border border-brand-ink/10 bg-white px-4 pt-3.5 pb-2"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2
          id={titleId}
          className="text-sm font-semibold tracking-[-0.01em] text-brand-ink"
        >
          {title}
        </h2>
        {meta}
      </div>
      {children}
    </section>
  );
};

/** Clean inline text link: no resting underline, crisp hover underline. */
export const textLink =
  "font-medium text-primary-700 transition-colors duration-150 hover:text-primary-800 hover:underline underline-offset-4";

export const Skeleton = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={clsx(
      "block animate-pulse rounded-badge bg-brand-ink/[0.06] motion-reduce:animate-none",
      className,
    )}
  />
);

/** Clean standalone empty state for sections with no data yet (no dashed box). */
export const EmptyState = ({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) => (
  <div
    className={clsx(
      "border-t border-brand-ink/10 py-12 text-center",
      className,
    )}
  >
    <p className="text-sm font-medium text-brand-ink">{title}</p>
    {description && (
      <p className={clsx("mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed", mutedText)}>
        {description}
      </p>
    )}
    {action && (
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {action}
      </div>
    )}
  </div>
);

/** For pages a member's role doesn't open. */
export const NoAccess = ({
  title,
  message,
  backHref,
  backLabel,
}: {
  title: string;
  message: string;
  backHref: string;
  backLabel: string;
}) => (
  <ErrorState title={title} message={message}>
    <a href={backHref} className={buttonSecondary}>
      {backLabel}
    </a>
  </ErrorState>
);

/** Shown when a screen's data could not be loaded. */
export const ErrorState = ({
  title,
  message,
  onRetry,
  children,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
  children?: ReactNode;
}) => (
  <div className="border-t border-brand-ink/10 py-12 text-center">
    <h2 className="text-sm font-semibold text-brand-ink">{title}</h2>
    <p className={clsx("mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed", mutedText)}>
      {message}
    </p>
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {onRetry && (
        <button type="button" onClick={onRetry} className={buttonSecondary}>
          Try again
        </button>
      )}
      {children}
    </div>
  </div>
);

/**
 * A modal dialog on the native <dialog>: the browser handles the focus trap,
 * Escape and the inert page behind it.
 */
export const Modal = ({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="console-surface m-auto w-[min(100%-2rem,440px)] rounded-box border border-brand-ink/12 bg-white p-0 text-brand-ink shadow-[0_20px_48px_-20px_rgba(15,23,42,0.35)] overscroll-contain backdrop:bg-black/40"
    >
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="text-base leading-tight font-semibold">
                {title}
              </h2>
              {description && (
                <p className={clsx("mt-1.5 text-sm", mutedText)}>
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mt-1 -mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-brand-ink-muted transition-colors hover:bg-brand-mist hover:text-brand-ink"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-5">{children}</div>
        </div>
      )}
    </dialog>
  );
};

/** Date cells follow the current console preference. */
export function ConsoleDate({ iso }: { iso: string | null }) {
  const { formatDate } = useConsoleDates();
  return <>{formatDate(iso)}</>;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

/** "12 Nov 2026" in the visitor's locale; "—" when missing or unreadable. */
export const formatDate = (iso: string | null) => {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
};
