/**
 * Console Overview dashboard (/console) structured using UX Pilot's dashboard
 * design principles (F-pattern scanning, decision-first KPIs, matched visual
 * charts, smart widget-level filtering, WCAG color-blind-safe statuses, and
 * progressive disclosure) backed strictly by real organization data.
 */
"use client";

import { useCallback, useId, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileText,
  Gauge,
  Globe,
  HardDrive,
  MessageSquare,
  Plus,
  Rocket,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import { clsx } from "clsx";
import { websiteHistoryApi } from "@/app/features/ai/api/websiteHistoryApi";
import { isActiveCrawlStatus } from "@/app/features/ai/types/websiteHistory.types";
import { catalogApi } from "@/app/features/catalog/api/catalogApi";
import { widgetApi } from "@/app/features/chatbot/api/widgetApi";
import { useOrganizationDocuments } from "@/app/features/documents/hooks/useOrganizationDocuments";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { DocumentStatusBadge } from "@/app/features/documents/ui/DocumentStatusBadge";
import {
  canManage,
  type Organization,
} from "@/app/features/organizations/types/organization.types";
import type { SubscriptionDto } from "@/app/features/organizations/types/subscription.types";
import { formatBytes } from "@/app/features/organizations/utils/planFormat";
import { useConsoleDates } from "../hooks/useConsoleDates";
import { useConsoleSettings } from "../hooks/useConsoleSettings";
import { useResource } from "../hooks/useResource";
import { PageHeader, SignedIn } from "./ConsoleShell";
import {
  ConsoleDate,
  EmptyState,
  ErrorState,
  FilterPills,
  Skeleton,
  Tabs,
  buttonPrimary,
  buttonSecondary,
  mutedText,
  textLink,
  type BadgeTone,
  type TabItem,
} from "./consoleUi";
import {
  ActivityTimeline,
  CategoryBarChart,
  CompactEmptyState,
  DashboardSectionHeader,
  DonutRing,
  KpiMetric,
  SemanticStatus,
  UsageProgressRow,
  type TimelineEvent,
} from "./DashboardPrimitives";
import { AnalyticsDemo } from "./AnalyticsDemo";

const DESCRIPTION =
  "Operational summary of your assistant, knowledge coverage, and plan usage.";

const DashboardShell = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto w-full max-w-7xl px-5 py-8 pb-16 sm:px-8">
    {children}
  </div>
);

const loadingBlock = (
  <div role="status" aria-label="Loading overview" className="space-y-9">
    <div className="grid grid-cols-2 gap-8 border-b border-brand-ink/10 pb-8 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-2.5">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3 w-36" />
        </div>
      ))}
    </div>
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-8 lg:col-span-7">
        <Skeleton className="h-44 w-full rounded-box" />
        <Skeleton className="h-56 w-full rounded-box" />
      </div>
      <div className="space-y-8 lg:col-span-5">
        <Skeleton className="h-52 w-full rounded-box" />
        <Skeleton className="h-44 w-full rounded-box" />
      </div>
    </div>
  </div>
);

export const Overview = () => (
  <SignedIn
    fallback={
      <>
        <PageHeader
          title="Overview"
          description={DESCRIPTION}
          containerClassName="max-w-7xl"
        />
        <DashboardShell>{loadingBlock}</DashboardShell>
      </>
    }
  >
    <OverviewContent />
  </SignedIn>
);

const OverviewContent = () => {
  const { settings } = useConsoleSettings();
  const { resource, selected, retry } = useOrganizationPicker();

  return (
    <>
      <PageHeader
        title="Overview"
        containerClassName="max-w-7xl"
        description={
          selected
            ? `Workspace health, knowledge coverage, and usage for ${selected.name.replace(/\.+$/, "")}.`
            : DESCRIPTION
        }
        actions={
          selected ? (
            <>
              <Link href="/console/chat" className={buttonSecondary}>
                AI Playground
              </Link>
              {canManage(selected.role) && (
                <Link href="/console/knowledge" className={buttonPrimary}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add content
                </Link>
              )}
            </>
          ) : undefined
        }
      />

      <DashboardShell>
        <div className="@container flex flex-col gap-10">
          {selected ? (
            <Dashboard key={selected.id} organization={selected} />
          ) : resource.status === "error" ? (
            <ErrorState
              title="Couldn’t load organizations"
              message={resource.error.message}
              onRetry={retry}
            />
          ) : resource.status === "loading" ? (
            loadingBlock
          ) : (
            <EmptyState
              title="No workspace yet"
              description="Create an organization or accept an invitation to configure your knowledge base and AI assistant."
              action={
                <Link href="/console/organizations" className={buttonPrimary}>
                  Go to Organizations
                </Link>
              }
            />
          )}

          {settings.analytics && resource.status === "ready" && (
            <AnalyticsDemo
              key={"demo-" + (selected?.id ?? "preview")}
              organizationId={selected?.id}
            />
          )}
        </div>
      </DashboardShell>
    </>
  );
};

const formatNum = (value: number) => value.toLocaleString();

/** Semantic status tones: green ready, amber pending/attention, red failed, gray inactive. */
function websiteTone(status: string): BadgeTone {
  const normalized = status.trim().toLowerCase();
  if (normalized === "ready") return "success";
  if (normalized === "partially_ready" || isActiveCrawlStatus(normalized))
    return "warning";
  if (normalized === "failed") return "danger";
  return "neutral";
}

function websiteStatusLabel(status: string): string {
  const map: Record<string, string> = {
    ready: "Ready",
    partially_ready: "Needs attention",
    failed: "Failed",
    cancelled: "Cancelled",
    pending: "Pending",
    discovering: "Discovering",
    crawling: "Crawling",
    classifying: "Classifying",
    extracting: "Extracting",
    processing: "Processing",
    embedding: "Embedding",
    indexing: "Indexing",
  };
  return map[status.trim().toLowerCase()] ?? status.replace(/_/g, " ");
}

function displayWebsiteHost(
  domain: string | null | undefined,
  rootUrl: string,
): string {
  if (domain && domain.trim()) return domain.trim();
  try {
    return new URL(rootUrl).hostname;
  } catch {
    return rootUrl;
  }
}

function highestPlanUtilization(subscription: SubscriptionDto): {
  percent: number;
  driver: string;
} | null {
  const entries: { label: string; used: number; limit: number }[] = [
    {
      label: "AI answers",
      used: subscription.usage.aiAnswersUsed,
      limit: subscription.plan.aiAnswersPerPeriod,
    },
    {
      label: "documents",
      used: subscription.usage.documentCount,
      limit: subscription.plan.maxDocuments,
    },
    {
      label: "storage",
      used: subscription.usage.storageBytes,
      limit: subscription.plan.maxStorageBytes,
    },
  ].filter((entry) => entry.limit > 0);

  if (entries.length === 0) return null;

  let peak = entries[0];
  let peakRatio = peak.used / peak.limit;
  for (const entry of entries.slice(1)) {
    const ratio = entry.used / entry.limit;
    if (ratio > peakRatio) {
      peak = entry;
      peakRatio = ratio;
    }
  }

  return {
    percent: Math.min(100, Math.round(peakRatio * 100)),
    driver: peak.label,
  };
}

type SourceTab = "websites" | "documents";
type SourceFilter = "all" | "ready" | "attention";

const Dashboard = ({ organization }: { organization: Organization }) => {
  const { id, role } = organization;
  const editable = canManage(role);
  const { formatDate } = useConsoleDates();
  const tabsId = useId();
  const [sourceTab, setSourceTab] = useState<SourceTab>("websites");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [showOrigins, setShowOrigins] = useState(false);

  const { resource, usage, retry, refresh } =
    useOrganizationDocuments(organization);

  const loadWidget = useCallback(
    (signal: AbortSignal) =>
      editable ? widgetApi.get(id, signal) : Promise.resolve(null),
    [editable, id],
  );
  const widget = useResource(loadWidget, {
    cacheKey: editable ? `org:${id}:widget` : undefined,
  });

  const loadWebsites = useCallback(
    (signal: AbortSignal) => websiteHistoryApi.list(id, signal),
    [id],
  );
  const websitesRes = useResource(loadWebsites, {
    cacheKey: `org:${id}:websites`,
  });

  const loadCatalog = useCallback(
    (signal: AbortSignal) =>
      editable ? catalogApi.integration(id, signal) : Promise.resolve(null),
    [editable, id],
  );
  const catalogRes = useResource(loadCatalog, {
    cacheKey: editable ? `org:${id}:catalog-integration` : undefined,
  });

  const docs = resource.status === "ready" ? resource.data : null;
  const failedDocs = docs?.filter((doc) => doc.status === "Failed") ?? [];
  const readyDocs = docs?.filter((doc) => doc.status === "Ready").length ?? 0;
  const activeDocs =
    docs?.filter(
      (doc) => doc.status === "Processing" || doc.status === "Pending",
    ).length ?? 0;

  const websites =
    websitesRes.resource.status === "ready"
      ? websitesRes.resource.data.websites
      : null;
  const catalogAvailable =
    websitesRes.resource.status === "ready"
      ? websitesRes.resource.data.catalogAvailable
      : true;
  const readyWebsites =
    websites?.filter((w) => w.status.trim().toLowerCase() === "ready").length ??
    0;
  const failedWebsites =
    websites?.filter((w) => w.status.trim().toLowerCase() === "failed") ?? [];
  const partialWebsites =
    websites?.filter(
      (w) => w.status.trim().toLowerCase() === "partially_ready",
    ) ?? [];
  const activeWebsites =
    websites?.filter((w) => isActiveCrawlStatus(w.status)).length ?? 0;

  const subscription = usage.status === "ready" ? usage.data : null;
  const config =
    widget.resource.status === "ready" ? widget.resource.data : null;
  const catalog =
    catalogRes.resource.status === "ready" ? catalogRes.resource.data : null;

  const totalReady = readyDocs + readyWebsites;
  const totalInProgress = activeDocs + activeWebsites;
  const totalFailed = failedDocs.length + failedWebsites.length;
  const totalAttention = totalFailed + partialWebsites.length;
  const totalSources = (docs?.length ?? 0) + (websites?.length ?? 0);
  const readinessRate =
    totalSources > 0 ? Math.round((totalReady / totalSources) * 100) : 0;

  // ── 1. Workspace summary KPIs (Band 1 — 5-second glance) ────────────
  const widgetReadyToEmbed = Boolean(
    config && config.isEnabled && config.allowedOrigins.length > 0,
  );

  const assistantSummary = !editable
    ? {
        value: totalReady > 0 ? "Ready" : "Pending",
        tone: (totalReady > 0 ? "success" : "neutral") as BadgeTone,
        context:
          totalReady > 0
            ? `${totalReady} indexed and ready`
            : "Requires knowledge sources",
      }
    : widget.resource.status === "loading"
      ? {
          value: null,
          tone: "neutral" as BadgeTone,
          context: "Checking widget configuration…",
        }
      : widget.resource.status === "error"
        ? {
            value: "Unavailable",
            tone: "danger" as BadgeTone,
            context: "Could not read widget status",
          }
        : !config
          ? {
              value: "Not configured",
              tone: "neutral" as BadgeTone,
              context: "Requires configuration",
            }
          : !config.isEnabled
            ? {
                value: "Disabled",
                tone: "warning" as BadgeTone,
                context: "Paused in widget settings",
              }
            : config.allowedOrigins.length === 0
              ? {
                  value: "Needs origin",
                  tone: "warning" as BadgeTone,
                  context: "Requires website origin",
                }
              : {
                  value: "Configured",
                  tone: "success" as BadgeTone,
                  context: `${config.allowedOrigins.length} connected website${config.allowedOrigins.length === 1 ? "" : "s"} · Ready to embed`,
                };

  const utilization = subscription ? highestPlanUtilization(subscription) : null;
  const remainingAnswers =
    subscription && subscription.plan.aiAnswersPerPeriod > 0
      ? Math.max(
          subscription.plan.aiAnswersPerPeriod -
            subscription.usage.aiAnswersUsed,
          0,
        )
      : null;

  // ── Decision callout (shown ONLY when a real action is needed) ──────
  const primaryActionNeeded: {
    tone: "danger" | "warning" | "info";
    title: string;
    detail: string;
    href: string;
    cta: string;
  } | null =
    totalFailed > 0
      ? {
          tone: "danger",
          title: `${totalFailed} knowledge source${totalFailed === 1 ? "" : "s"} failed to index`,
          detail:
            failedDocs[0]?.error ||
            failedDocs[0]?.fileName ||
            displayWebsiteHost(
              failedWebsites[0]?.domain,
              failedWebsites[0]?.root_url ?? "",
            ),
          href:
            failedDocs.length > 0
              ? "/console/knowledge"
              : "/console/knowledge?tab=url",
          cta: "Review failed sources",
        }
      : utilization && utilization.percent >= 80 && editable
        ? {
            tone: utilization.percent >= 100 ? "danger" : "warning",
            title: `${utilization.percent}% of monthly ${utilization.driver} limit used`,
            detail: `You are on the ${subscription?.plan.name} plan. Upgrade before reaching the limit to keep answers uninterrupted.`,
            href: `/console/organizations/${encodeURIComponent(id)}?tab=billing`,
            cta: "Manage plan",
          }
        : editable &&
            widget.resource.status === "ready" &&
            config &&
            (!config.isEnabled || config.allowedOrigins.length === 0)
          ? {
              tone: "warning",
              title: !config.isEnabled
                ? "Website widget is currently disabled"
                : "Add a website origin to enable embedding",
              detail: !config.isEnabled
                ? "Enable the widget in settings when you are ready for visitors."
                : "Cortex requires at least one registered https:// origin.",
              href: "/console/widget",
              cta: "Review widget",
            }
          : editable && docs !== null && totalSources === 0
            ? {
                tone: "info",
                title: "Add your first knowledge source to activate Policy Q&A",
                detail:
                  "Upload policy documents or crawl your website so Cortex can deliver grounded answers.",
                href: "/console/knowledge",
                cta: "Add content",
              }
            : null;

  // ── 2. Assistant capabilities rows ──────────────────────────────────
  const policyStatus: {
    tone: BadgeTone;
    label: string;
    detail: string;
    href: string;
    cta: string;
  } =
    totalAttention > 0
      ? {
          tone: totalFailed > 0 ? "danger" : "warning",
          label: "Requires attention",
          detail: `${totalReady} indexed and ready · ${totalAttention} source${totalAttention === 1 ? "" : "s"} need review`,
          href:
            failedDocs.length > 0
              ? "/console/knowledge"
              : "/console/knowledge?tab=url",
          cta: "Review",
        }
      : totalReady > 0
        ? {
            tone: "success",
            label: "Ready",
            detail: `${totalReady} available knowledge source${totalReady === 1 ? "" : "s"} · Indexed and ready${totalInProgress > 0 ? ` · ${totalInProgress} processing` : ""}`,
            href: "/console/chat",
            cta: "Test",
          }
        : totalInProgress > 0
          ? {
              tone: "warning",
              label: "Processing",
              detail: `${totalInProgress} source${totalInProgress === 1 ? "" : "s"} indexing now`,
              href: "/console/knowledge",
              cta: "View status",
            }
          : {
              tone: "neutral",
              label: "Not configured",
              detail: "Requires configuration · Upload documents or crawl a website",
              href: "/console/knowledge",
              cta: "Add sources",
            };

  const widgetStatus: {
    tone: BadgeTone;
    label: string;
    detail: string;
    href: string;
    cta: string;
  } = !editable
    ? {
        tone: "neutral",
        label: "Admin managed",
        detail: "Widget configuration requires owner or admin access",
        href: "/console/chat",
        cta: "Playground",
      }
    : widget.resource.status === "error"
      ? {
          tone: "danger",
          label: "Unavailable",
          detail: widget.resource.error.message,
          href: "/console/widget",
          cta: "Open settings",
        }
      : !config
        ? {
            tone: "neutral",
            label: "Not configured",
            detail: "Requires configuration · Set appearance and allowed origins",
            href: "/console/widget",
            cta: "Configure",
          }
        : !config.isEnabled
          ? {
              tone: "warning",
              label: "Disabled",
              detail: `${config.name} is saved but paused for visitors`,
              href: "/console/widget",
              cta: "Enable",
            }
          : config.allowedOrigins.length === 0
            ? {
                tone: "warning",
                label: "Requires attention",
                detail: "Requires website origin before embedding on your site",
                href: "/console/widget",
                cta: "Add origin",
              }
            : {
                tone: "accent",
                label: "Ready to embed",
                detail: `${config.name} · ${config.allowedOrigins.length} connected website${config.allowedOrigins.length === 1 ? "" : "s"} configured`,
                href: "/console/integration",
                cta: "Embed code",
              };

  const catalogStatus: {
    tone: BadgeTone;
    label: string;
    detail: string;
    href: string;
    cta: string;
  } = !editable
    ? {
        tone: "neutral",
        label: "View only",
        detail: "Browse synced products when a store feed is connected",
        href: "/console/catalog",
        cta: "Browse",
      }
    : catalogRes.resource.status === "error"
      ? {
          tone: "danger",
          label: "Unavailable",
          detail: "Could not read product catalog connection status",
          href: "/console/catalog",
          cta: "Inspect",
        }
      : !catalog
        ? {
            tone: "neutral",
            label: "Not connected",
            detail: "Requires configuration · Connect a store API or JSON feed",
            href: "/console/catalog",
            cta: "Connect",
          }
        : catalog.isEnabled
          ? {
              tone: "success",
              label: "Connected",
              detail: catalog.lastSuccessfulSyncAt
                ? `${catalog.name} · Last synchronized ${formatDate(catalog.lastSuccessfulSyncAt)}`
                : `${catalog.name} · Syncs every ${catalog.syncIntervalMinutes} min`,
              href: "/console/catalog",
              cta: "Manage",
            }
          : {
              tone: "warning",
              label: "Paused",
              detail: catalog.lastSuccessfulSyncAt
                ? `${catalog.name} · Last synchronized ${formatDate(catalog.lastSuccessfulSyncAt)}`
                : `${catalog.name} · Scheduled imports paused`,
              href: "/console/catalog",
              cta: "Resume",
            };

  // ── 3. Smart-filtered Knowledge sources ─────────────────────────────
  const allWebsites = websites ?? [];
  const filteredWebsites = allWebsites
    .filter((site) => {
      const s = site.status.trim().toLowerCase();
      if (sourceFilter === "ready") return s === "ready";
      if (sourceFilter === "attention")
        return s === "failed" || s === "partially_ready" || isActiveCrawlStatus(s);
      return true;
    })
    .slice(0, 6);

  const allDocsSorted = docs
    ? [...docs].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
    : [];
  const filteredDocs = allDocsSorted
    .filter((doc) => {
      if (sourceFilter === "ready") return doc.status === "Ready";
      if (sourceFilter === "attention") return doc.status !== "Ready";
      return true;
    })
    .slice(0, 6);

  const activeAttentionCount =
    sourceTab === "websites"
      ? failedWebsites.length + partialWebsites.length + activeWebsites
      : failedDocs.length + activeDocs;
  const activeReadyCount = sourceTab === "websites" ? readyWebsites : readyDocs;
  const activeTotalCount =
    sourceTab === "websites" ? allWebsites.length : allDocsSorted.length;

  const sourceTabs: TabItem<SourceTab>[] = [
    { id: "websites", label: "Websites", count: websites?.length ?? null },
    { id: "documents", label: "Documents", count: docs?.length ?? null },
  ];

  // ── 4. Chronological recent activity (strictly real timestamps) ─────
  const timelineEvents: TimelineEvent[] = [];

  if (docs) {
    for (const doc of docs) {
      const ts = doc.updatedAt || doc.createdAt;
      if (!ts) continue;
      timelineEvents.push({
        id: `doc-${doc.id}`,
        title: doc.fileName,
        detail:
          doc.status === "Ready"
            ? "Document indexed and ready"
            : doc.status === "Failed"
              ? "Document indexing failed"
              : "Document processing",
        timestamp: ts,
        tone:
          doc.status === "Ready"
            ? "success"
            : doc.status === "Failed"
              ? "danger"
              : "warning",
        icon: FileText,
        href: "/console/knowledge",
      });
    }
  }

  if (websites) {
    for (const site of websites) {
      if (!site.updated_at) continue;
      timelineEvents.push({
        id: `site-${site.website_id}`,
        title: displayWebsiteHost(site.domain, site.root_url),
        detail: `Website crawl ${websiteStatusLabel(site.status).toLowerCase()}`,
        timestamp: site.updated_at,
        tone: websiteTone(site.status),
        icon: Globe,
        href: "/console/knowledge?tab=url",
      });
    }
  }

  if (catalog) {
    const syncTs = catalog.lastSuccessfulSyncAt || catalog.updatedAt;
    if (syncTs) {
      timelineEvents.push({
        id: `catalog-${catalog.id}`,
        title: catalog.name,
        detail: catalog.lastSuccessfulSyncAt
          ? "Catalog synchronized"
          : catalog.isEnabled
            ? "Catalog connected"
            : "Catalog paused",
        timestamp: syncTs,
        tone: catalog.isEnabled ? "success" : "warning",
        icon: ShoppingBag,
        href: "/console/catalog",
      });
    }
  }

  timelineEvents.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  return (
    <>
      {/* ── Band 1 (Top F-Pattern): Decision-first KPI strip ───────── */}
      <section aria-label="Workspace summary" className="space-y-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-6 border-b border-brand-ink/10 pb-8 sm:gap-x-8 xl:grid-cols-4">
          <KpiMetric
            icon={Bot}
            label="Assistant status"
            href={
              editable
                ? widgetReadyToEmbed
                  ? "/console/integration"
                  : "/console/widget"
                : undefined
            }
            value={
              assistantSummary.value === null ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="inline-flex items-center gap-2 text-2xl">
                  {assistantSummary.tone === "success" ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-5 w-5 shrink-0 text-status-success"
                    />
                  ) : assistantSummary.tone === "warning" ||
                    assistantSummary.tone === "danger" ? (
                    <AlertTriangle
                      aria-hidden="true"
                      className={clsx(
                        "h-5 w-5 shrink-0",
                        assistantSummary.tone === "danger"
                          ? "text-status-error"
                          : "text-status-warning",
                      )}
                    />
                  ) : null}
                  <span>{assistantSummary.value}</span>
                </span>
              )
            }
            context={assistantSummary.context}
          />

          <KpiMetric
            icon={Database}
            label="Knowledge sources"
            href="/console/knowledge"
            value={
              docs === null && resource.status === "loading" ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                formatNum(totalReady)
              )
            }
            context={
              docs === null && resource.status === "loading"
                ? "Loading available sources…"
                : totalReady > 0
                  ? `Indexed and ready · ${readyDocs} doc${readyDocs === 1 ? "" : "s"}${websites !== null ? `, ${readyWebsites} website${readyWebsites === 1 ? "" : "s"}` : ""}`
                  : totalInProgress > 0
                    ? `${totalInProgress} source${totalInProgress === 1 ? "" : "s"} indexing now`
                    : "Available knowledge sources"
            }
          />

          <KpiMetric
            icon={MessageSquare}
            label="AI answers"
            href={
              editable
                ? `/console/organizations/${encodeURIComponent(id)}?tab=billing`
                : undefined
            }
            value={
              usage.status === "loading" ? (
                <Skeleton className="h-7 w-20" />
              ) : subscription ? (
                formatNum(subscription.usage.aiAnswersUsed)
              ) : (
                "—"
              )
            }
            context={
              usage.status === "loading"
                ? "This billing period…"
                : subscription
                  ? remainingAnswers !== null
                    ? `This billing period · ${formatNum(remainingAnswers)} remaining`
                    : `This billing period · ${subscription.plan.name}`
                  : editable
                    ? "This billing period"
                    : "Visible to workspace admins"
            }
          />

          <KpiMetric
            icon={Gauge}
            label="Plan utilization"
            href={
              editable
                ? `/console/organizations/${encodeURIComponent(id)}?tab=billing`
                : undefined
            }
            barPercent={utilization ? utilization.percent : null}
            value={
              usage.status === "loading" ? (
                <Skeleton className="h-7 w-16" />
              ) : utilization ? (
                `${utilization.percent}%`
              ) : (
                "—"
              )
            }
            context={
              usage.status === "loading"
                ? "Calculating monthly usage…"
                : subscription && utilization
                  ? `${subscription.plan.name} plan · Highest on ${utilization.driver}`
                  : subscription
                    ? `${subscription.plan.name} plan`
                    : editable
                      ? "Remaining monthly usage"
                      : "Visible to workspace admins"
            }
          />
        </dl>

        {/* Conditional single high-priority decision prompt when action is required */}
        {primaryActionNeeded && (
          <div
            role="status"
            className={clsx(
              "flex flex-wrap items-center justify-between gap-4 rounded-box border px-4 py-3 text-[13px]",
              primaryActionNeeded.tone === "danger"
                ? "border-status-error-border bg-status-error-bg/60 text-status-error-text"
                : primaryActionNeeded.tone === "warning"
                  ? "border-status-warning-border bg-status-warning-bg/60 text-status-warning-text"
                  : "border-brand-ink/12 bg-brand-mist/70 text-brand-ink",
            )}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <AlertTriangle
                aria-hidden="true"
                className={clsx(
                  "mt-0.5 h-4 w-4 shrink-0",
                  primaryActionNeeded.tone === "danger"
                    ? "text-status-error"
                    : primaryActionNeeded.tone === "warning"
                      ? "text-status-warning"
                      : "text-primary-700",
                )}
              />
              <div className="min-w-0">
                <p className="font-medium">{primaryActionNeeded.title}</p>
                <p className="mt-0.5 text-xs opacity-85">
                  {primaryActionNeeded.detail}
                </p>
              </div>
            </div>
            <Link
              href={primaryActionNeeded.href}
              className={clsx(
                textLink,
                "inline-flex shrink-0 items-center gap-1 text-xs",
              )}
            >
              {primaryActionNeeded.cta}
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* ── Band 2 (Middle Visual Band): Coverage Chart & Capacity Ring ─ */}
      <div className="grid grid-cols-1 gap-8 border-b border-brand-ink/10 pb-10 lg:grid-cols-12 lg:items-start">
        <section
          aria-labelledby="overview-visual-coverage"
          className="min-w-0 lg:col-span-7"
        >
          <DashboardSectionHeader
            id="overview-visual-coverage"
            icon={Database}
            title="Knowledge coverage"
            count={docs !== null || websites !== null ? totalSources : null}
            description="Indexed coverage across websites and uploaded documents."
            action={
              <Link
                href="/console/knowledge"
                className={clsx(
                  textLink,
                  "inline-flex items-center gap-1 text-xs",
                )}
              >
                Manage sources
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            }
          />

          {docs === null && resource.status === "loading" ? (
            <Skeleton className="h-28 w-full rounded-box" />
          ) : totalSources === 0 ? (
            <CompactEmptyState
              icon={Database}
              title="No knowledge sources indexed yet"
              description="Crawl a website or upload documents to see source distribution and readiness."
              action={
                editable ? (
                  <Link href="/console/knowledge" className={buttonSecondary}>
                    Add first source
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-6 xl:grid-cols-[auto_minmax(0,1fr)] xl:items-center xl:gap-8">
              <DonutRing
                percent={readinessRate}
                label="Indexed & ready"
                sublabel={`${totalReady} of ${totalSources} source${totalSources === 1 ? "" : "s"}${totalInProgress > 0 ? ` · ${totalInProgress} syncing` : ""}`}
                tone={
                  totalFailed > 0
                    ? "warning"
                    : readinessRate === 100
                      ? "success"
                      : "accent"
                }
              />
              <CategoryBarChart
                ariaLabel="Knowledge sources by readiness category"
                items={[
                  {
                    id: "websites-ready",
                    label: "Websites ready",
                    value: readyWebsites,
                    detail:
                      websites && websites.length !== readyWebsites
                        ? `of ${websites.length}`
                        : undefined,
                    colorClass: "bg-primary-700",
                    icon: Globe,
                  },
                  {
                    id: "documents-ready",
                    label: "Documents ready",
                    value: readyDocs,
                    detail:
                      docs && docs.length !== readyDocs
                        ? `of ${docs.length}`
                        : undefined,
                    colorClass: "bg-brand-ink-subtle",
                    icon: FileText,
                  },
                  ...(totalInProgress > 0
                    ? [
                        {
                          id: "indexing",
                          label: "Indexing",
                          value: totalInProgress,
                          detail: "in progress",
                          colorClass: "bg-status-warning",
                          icon: Activity,
                        },
                      ]
                    : []),
                  ...(totalAttention > 0
                    ? [
                        {
                          id: "attention",
                          label: "Needs attention",
                          value: totalAttention,
                          detail:
                            totalFailed > 0 && partialWebsites.length > 0
                              ? `${totalFailed} failed, ${partialWebsites.length} partial`
                              : totalFailed > 0
                                ? `${totalFailed} failed`
                                : `${partialWebsites.length} partial`,
                          colorClass:
                            totalFailed > 0
                              ? "bg-status-error"
                              : "bg-status-warning",
                          icon: AlertTriangle,
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          )}
        </section>

        <section
          aria-labelledby="overview-usage"
          className="min-w-0 border-t border-brand-ink/10 pt-8 lg:col-span-5 lg:border-t-0 lg:border-l lg:border-brand-ink/10 lg:pt-0 lg:pl-8"
        >
          <DashboardSectionHeader
            id="overview-usage"
            icon={Gauge}
            title="Plan usage"
            description={
              subscription
                ? subscription.currentPeriodStart &&
                  subscription.currentPeriodEnd
                  ? `${subscription.plan.name} plan · ${formatDate(subscription.currentPeriodStart)} – ${formatDate(subscription.currentPeriodEnd)}`
                  : `${subscription.plan.name} plan · This billing period`
                : editable
                  ? "Remaining monthly usage and plan limits."
                  : "Plan details are visible to workspace admins."
            }
            action={
              editable ? (
                <Link
                  href={`/console/organizations/${encodeURIComponent(id)}?tab=billing`}
                  className={clsx(textLink, "text-xs")}
                >
                  Manage plan
                </Link>
              ) : undefined
            }
          />

          {usage.status === "loading" && editable ? (
            <div className="space-y-4">
              {[0, 1, 2].map((row) => (
                <div key={row} className="space-y-2">
                  <div className="flex justify-between">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3.5 w-16" />
                  </div>
                  <Skeleton className="h-1.5 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : usage.status === "error" ? (
            <CompactEmptyState
              icon={Gauge}
              title="Could not load plan usage"
              description={usage.error.message}
              action={
                <button
                  type="button"
                  onClick={refresh}
                  className={clsx(textLink, "text-xs")}
                >
                  Try again
                </button>
              }
            />
          ) : subscription ? (
            <dl className="space-y-4">
              <UsageProgressRow
                icon={MessageSquare}
                label="AI answers"
                used={subscription.usage.aiAnswersUsed}
                limit={subscription.plan.aiAnswersPerPeriod}
                format={formatNum}
                remainingLabel="remaining this period"
              />
              <UsageProgressRow
                icon={FileText}
                label="Documents"
                used={subscription.usage.documentCount}
                limit={subscription.plan.maxDocuments}
                format={formatNum}
                remainingLabel="remaining"
              />
              <UsageProgressRow
                icon={HardDrive}
                label="Storage"
                used={subscription.usage.storageBytes}
                limit={subscription.plan.maxStorageBytes}
                format={formatBytes}
                remainingLabel="available"
              />
            </dl>
          ) : (
            <p className={clsx("text-[13px]", mutedText)}>
              Ask an organization owner or admin to review subscription limits
              and monthly usage.
            </p>
          )}
        </section>
      </div>

      {/* ── Band 3 (Bottom Granular Band): Capabilities, Sources & Log ─ */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="flex min-w-0 flex-col gap-10 lg:col-span-8">
          {/* ── Assistant capabilities ─────────────────────────────── */}
          <section aria-labelledby="overview-capabilities">
            <DashboardSectionHeader
              id="overview-capabilities"
              icon={Bot}
              title="Assistant capabilities"
              description="Operational readiness across channels, with quick drill-down actions."
              action={
                <Link
                  href="/console/chat"
                  className={clsx(
                    textLink,
                    "inline-flex items-center gap-1 text-xs",
                  )}
                >
                  Open Playground
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              }
            />

            <dl className="divide-y divide-brand-ink/8 border-t border-brand-ink/10">
              <CapabilityRow
                icon={Database}
                title="Policy Q&A"
                detail={policyStatus.detail}
                tone={policyStatus.tone}
                statusLabel={policyStatus.label}
                pulse={totalReady === 0 && totalInProgress > 0}
                href={policyStatus.href}
                cta={policyStatus.cta}
              />

              <div className="py-3.5">
                <CapabilityRow
                  icon={Rocket}
                  title="Website widget"
                  detail={widgetStatus.detail}
                  tone={widgetStatus.tone}
                  statusLabel={widgetStatus.label}
                  href={widgetStatus.href}
                  cta={widgetStatus.cta}
                  flush
                />
                {config && config.allowedOrigins.length > 0 && (
                  <div className="mt-1.5 pl-8">
                    <button
                      type="button"
                      onClick={() => setShowOrigins((v) => !v)}
                      aria-expanded={showOrigins}
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-ink-subtle transition-colors hover:text-brand-ink"
                    >
                      {showOrigins ? (
                        <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                      {showOrigins
                        ? "Hide connected origins"
                        : `View ${config.allowedOrigins.length} connected origin${config.allowedOrigins.length === 1 ? "" : "s"}`}
                    </button>
                    {showOrigins && (
                      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-receipt text-xs text-brand-ink-muted">
                        {config.allowedOrigins.map((origin) => (
                          <li key={origin} translate="no">
                            {origin}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <CapabilityRow
                icon={ShoppingBag}
                title="Product catalog"
                detail={catalogStatus.detail}
                tone={catalogStatus.tone}
                statusLabel={catalogStatus.label}
                href={catalogStatus.href}
                cta={catalogStatus.cta}
              />
            </dl>
          </section>

          {/* ── Granular Knowledge sources list with smart filter ──── */}
          <section aria-labelledby="overview-sources">
            <DashboardSectionHeader
              id="overview-sources"
              icon={FileText}
              title="Knowledge sources"
              description="Inspect indexed websites and documents or filter by status."
              action={
                <Link
                  href={
                    sourceTab === "websites"
                      ? "/console/knowledge?tab=url"
                      : "/console/knowledge"
                  }
                  className={clsx(
                    textLink,
                    "inline-flex items-center gap-1 text-xs",
                  )}
                >
                  View all
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              }
            />

            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-brand-ink/10 pb-0">
              <Tabs
                items={sourceTabs}
                active={sourceTab}
                onChange={(next) => {
                  setSourceTab(next);
                  setSourceFilter("all");
                }}
                ariaLabel="Knowledge source type"
                idPrefix={tabsId}
                className="-mx-2.5"
              />

              {activeTotalCount > 0 && (
                <div className="pb-2">
                  <FilterPills
                    ariaLabel="Filter sources by status"
                    value={sourceFilter}
                    onChange={setSourceFilter}
                    options={[
                      { value: "all", label: "All", count: activeTotalCount },
                      { value: "ready", label: "Ready", count: activeReadyCount },
                      ...(activeAttentionCount > 0
                        ? [
                            {
                              value: "attention" as const,
                              label: "Attention",
                              count: activeAttentionCount,
                            },
                          ]
                        : []),
                    ]}
                  />
                </div>
              )}
            </div>

            {/* Websites tab */}
            <div
              role="tabpanel"
              id={`${tabsId}-panel-websites`}
              aria-labelledby={`${tabsId}-tab-websites`}
              hidden={sourceTab !== "websites"}
            >
              {websitesRes.resource.status === "loading" ? (
                <InlineListSkeleton rows={3} />
              ) : websitesRes.resource.status === "error" ? (
                <CompactEmptyState
                  icon={Globe}
                  title="Could not load connected websites"
                  description={websitesRes.resource.error.message}
                  action={
                    <button
                      type="button"
                      onClick={websitesRes.retry}
                      className={clsx(textLink, "text-xs")}
                    >
                      Try again
                    </button>
                  }
                />
              ) : allWebsites.length === 0 ? (
                <CompactEmptyState
                  icon={Globe}
                  title={
                    !catalogAvailable
                      ? "Website history unavailable"
                      : "No connected websites yet"
                  }
                  description={
                    !catalogAvailable
                      ? "This deployment does not return website crawl history yet."
                      : "Add a website URL to automatically index policies and catalog pages."
                  }
                  action={
                    <Link
                      href="/console/knowledge?tab=url"
                      className={clsx(
                        textLink,
                        "inline-flex items-center gap-1 text-xs",
                      )}
                    >
                      Crawl website
                      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                  }
                />
              ) : filteredWebsites.length === 0 ? (
                <CompactEmptyState
                  icon={Globe}
                  title="No websites match this filter"
                  description="Switch back to All to see every connected website."
                  action={
                    <button
                      type="button"
                      onClick={() => setSourceFilter("all")}
                      className={clsx(textLink, "text-xs")}
                    >
                      Show all
                    </button>
                  }
                />
              ) : (
                <ul className="divide-y divide-brand-ink/8">
                  {filteredWebsites.map((site) => (
                    <li
                      key={site.website_id}
                      className="flex items-center justify-between gap-4 py-3 text-[13.5px]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Globe
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-brand-ink-subtle"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-brand-ink">
                            {displayWebsiteHost(site.domain, site.root_url)}
                          </p>
                          <p className={clsx("truncate text-xs", mutedText)}>
                            {site.root_url}
                            {site.updated_at
                              ? ` · Last synchronized ${formatDate(site.updated_at)}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <SemanticStatus
                        tone={websiteTone(site.status)}
                        label={websiteStatusLabel(site.status)}
                        pulse={isActiveCrawlStatus(site.status)}
                        className="shrink-0"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Documents tab */}
            <div
              role="tabpanel"
              id={`${tabsId}-panel-documents`}
              aria-labelledby={`${tabsId}-tab-documents`}
              hidden={sourceTab !== "documents"}
            >
              {resource.status === "loading" ? (
                <InlineListSkeleton rows={3} />
              ) : resource.status === "error" ? (
                <CompactEmptyState
                  icon={FileText}
                  title="Could not load uploaded documents"
                  description={resource.error.message}
                  action={
                    <button
                      type="button"
                      onClick={retry}
                      className={clsx(textLink, "text-xs")}
                    >
                      Try again
                    </button>
                  }
                />
              ) : allDocsSorted.length === 0 ? (
                <CompactEmptyState
                  icon={FileText}
                  title="No documents uploaded yet"
                  description="Upload PDFs, Word docs, Markdown, or CSV files to ground policy answers."
                  action={
                    editable ? (
                      <Link
                        href="/console/knowledge"
                        className={clsx(
                          textLink,
                          "inline-flex items-center gap-1 text-xs",
                        )}
                      >
                        Upload files
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </Link>
                    ) : undefined
                  }
                />
              ) : filteredDocs.length === 0 ? (
                <CompactEmptyState
                  icon={FileText}
                  title="No documents match this filter"
                  description="Switch back to All to inspect every uploaded document."
                  action={
                    <button
                      type="button"
                      onClick={() => setSourceFilter("all")}
                      className={clsx(textLink, "text-xs")}
                    >
                      Show all
                    </button>
                  }
                />
              ) : (
                <ul className="divide-y divide-brand-ink/8">
                  {filteredDocs.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between gap-4 py-3 text-[13.5px]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-brand-ink-subtle"
                        />
                        <div className="min-w-0">
                          <p
                            className="truncate font-medium text-brand-ink"
                            title={doc.fileName}
                          >
                            {doc.fileName}
                          </p>
                          {doc.status === "Failed" && doc.error ? (
                            <p
                              className="truncate text-xs text-status-error-text"
                              title={doc.error}
                            >
                              {doc.error}
                            </p>
                          ) : (
                            <p className={clsx("text-xs tabular-nums", mutedText)}>
                              {formatBytes(doc.sizeBytes)} · Added{" "}
                              <ConsoleDate iso={doc.createdAt} />
                            </p>
                          )}
                        </div>
                      </div>
                      <DocumentStatusBadge status={doc.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* ── Recent activity timeline (progressive disclosure) ─────── */}
        <aside
          aria-labelledby="overview-activity"
          className="min-w-0 border-t border-brand-ink/10 pt-8 lg:col-span-4 lg:border-t-0 lg:border-l lg:border-brand-ink/10 lg:pt-0 lg:pl-8"
        >
          <DashboardSectionHeader
            id="overview-activity"
            icon={Activity}
            title="Recent activity"
            description="Latest indexing and catalog sync events."
          />

          {resource.status === "loading" &&
          websitesRes.resource.status === "loading" ? (
            <InlineListSkeleton rows={3} />
          ) : timelineEvents.length === 0 ? (
            <CompactEmptyState
              icon={Activity}
              title="No recent activity yet"
              description="Events will appear here as you upload files, crawl websites, or sync your catalog."
              action={
                editable ? (
                  <Link
                    href="/console/knowledge"
                    className={clsx(textLink, "text-xs")}
                  >
                    Add content
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <ActivityTimeline
              events={timelineEvents}
              formatDate={formatDate}
              initialCount={4}
            />
          )}
        </aside>
      </div>
    </>
  );
};

/* ─── Subcomponents ─────────────────────────────────────────────────── */

const CapabilityRow = ({
  icon: Icon,
  title,
  detail,
  tone,
  statusLabel,
  pulse = false,
  href,
  cta,
  flush = false,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  tone: BadgeTone;
  statusLabel: string;
  pulse?: boolean;
  href: string;
  cta: string;
  flush?: boolean;
}) => (
  <div
    className={clsx(
      "flex flex-wrap items-center justify-between gap-x-6 gap-y-2",
      !flush && "py-3.5",
    )}
  >
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <Icon
        aria-hidden="true"
        className="mt-0.5 h-5 w-5 shrink-0 text-brand-ink-subtle"
      />
      <div className="min-w-0 flex-1">
        <dt className="text-sm font-medium text-brand-ink">{title}</dt>
        <dd
          className={clsx("mt-0.5 truncate text-xs", mutedText)}
          title={detail}
        >
          {detail}
        </dd>
      </div>
    </div>
    <div className="flex shrink-0 items-center gap-5">
      <SemanticStatus tone={tone} label={statusLabel} pulse={pulse} />
      <Link
        href={href}
        className={clsx(textLink, "text-xs sm:min-w-[4.75rem] sm:text-right")}
      >
        {cta}
      </Link>
    </div>
  </div>
);

const InlineListSkeleton = ({ rows }: { rows: number }) => (
  <div aria-hidden="true" className="divide-y divide-brand-ink/8">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center justify-between gap-4 py-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3 w-32" />
        </div>
        <Skeleton className="h-3.5 w-16" />
      </div>
    ))}
  </div>
);
