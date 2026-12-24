/**
 * Shows the organization dashboard and optional sample analytics.
 */
"use client";

import { useConsoleSettings } from "../hooks/useConsoleSettings";

import { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { hasTriedChat, subscribeChatTried } from "@/app/features/ai/utils/chatTried";
import { widgetApi } from "@/app/features/chatbot/api/widgetApi";
import { useOrganizationDocuments } from "@/app/features/documents/hooks/useOrganizationDocuments";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { Container } from "@/app/features/landing/ui/primitives";
import { canManage, type Organization } from "@/app/features/organizations/types/organization.types";
import { UsageMeter } from "@/app/features/organizations/ui/BillingPanel";
import { formatBytes } from "@/app/features/organizations/utils/planFormat";
import { useResource } from "../hooks/useResource";
import { PageHeader, SignedIn, useConsoleUser } from "./ConsoleShell";
import {
  ErrorState, Panel, PanelHeader, Skeleton, buttonPrimary, buttonSecondary, textLink,
} from "./consoleUi";
import { AnalyticsDemo } from "./AnalyticsDemo";

const description = "Check your knowledge base, track usage and see what needs attention.";
const loading = <Skeleton className="h-32 w-full" />;

export const Overview = () => (
  <SignedIn fallback={<PageHeader title="Overview" description={description} />}>
    <OverviewContent />
  </SignedIn>
);

const OverviewContent = () => {
  const { settings } = useConsoleSettings();
  const { resource, selected, select, organizations, retry } = useOrganizationPicker();

  return (
    <>
      <PageHeader title="Overview" description={description}>
        {selected && (
          <div className="flex flex-wrap items-center gap-2 pt-3 pb-6">
            {canManage(selected.role) && (
              <Link href="/console/knowledge" className={buttonPrimary}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add content
              </Link>
            )}
            <Link href="/console/chat" className={buttonSecondary}>Test chat</Link>
          </div>
        )}
      </PageHeader>
      <Container className="pt-6 pb-12">
        <div className="@container flex flex-col gap-6">
          {selected ? (
            <Dashboard key={selected.id} organization={selected} />
          ) : resource.status === "error" ? (
            <ErrorState title="Couldn’t load organizations" message={resource.error.message} onRetry={retry} />
          ) : resource.status === "loading" ? loading : (
            <Panel className="p-8 text-center text-sm">
              <p className="mb-4">Create an organization or accept an invitation to get started.</p>
              <Link href="/console/organizations" className={buttonPrimary}>Go to Organizations</Link>
            </Panel>
          )}
          {settings.analytics && resource.status === "ready" && (
            <AnalyticsDemo key={"demo-" + (selected?.id ?? "preview")} organizationId={selected?.id} />
          )}
        </div>
      </Container>
    </>
  );
};

const number = (value: number) => value.toLocaleString();

const Dashboard = ({ organization }: { organization: Organization }) => {
  const { id, role } = organization;
  const user = useConsoleUser();
  const editable = canManage(role);
  const { resource, usage, retry, refresh } = useOrganizationDocuments(organization);
  const loadWidget = useCallback(
    (signal: AbortSignal) => editable ? widgetApi.get(id, signal) : Promise.resolve(null),
    [editable, id],
  );
  const widget = useResource(loadWidget);
  const tested = useSyncExternalStore(
    subscribeChatTried, () => hasTriedChat(user.id, id), () => false,
  );
  const docs = resource.status === "ready" ? resource.data : null;
  const failed = docs?.filter((doc) => doc.status === "Failed") ?? [];
  const ready = docs?.filter((doc) => doc.status === "Ready").length ?? 0;
  const subscription = usage.status === "ready" ? usage.data : null;
  const config = widget.resource.status === "ready" ? widget.resource.data : null;
  const tasks = [];
  if (docs && !docs.length && editable) {
    tasks.push(["Add your first document", "/console/knowledge", "Add content"]);
  }
  if (failed.length) {
    tasks.push([failed.length + " failed · " + failed[0].fileName, "/console/knowledge", "Review"]);
  }
  if (ready && !tested) {
    tasks.push(["Test an answer in this browser", "/console/chat", "Open chat"]);
  }
  if (editable && widget.resource.status === "ready") {
    if (!config) tasks.push(["Customize your chat widget", "/console/widget", "Set up"]);
    else if (!config.isEnabled || !config.allowedOrigins.length) {
      tasks.push([!config.isEnabled ? "Widget disabled" : "No website configured", "/console/integration", "Review"]);
    }
  }

  return (
    <>
      {tasks.length > 0 && (
        <Panel>
          <PanelHeader title={docs?.length ? "Next steps" : "Get set up"} />
          <ul className="divide-y divide-brand-ink/10 px-4 text-sm">
            {tasks.map(([label, href, action]) => (
              <li key={href} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 break-words">{label}</span>
                <Link className={textLink + " shrink-0"} href={href}>{action}</Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {docs ? (
        <Panel>
          <PanelHeader title="Knowledge base" actions={<Link href="/console/knowledge" className={textLink}>View documents</Link>} />
          <dl className="grid grid-cols-2 gap-4 p-4 @lg:grid-cols-4">
            {Object.entries({
              Documents: docs.length, Ready: ready,
              "In progress": docs.length - ready - failed.length, Failed: failed.length,
            }).map(([label, count]) => (
              <div key={label}>
                <dt className="text-sm text-brand-ink-muted">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{number(count)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      ) : resource.status === "error" ? (
        <ErrorState title="Couldn’t load documents" message={resource.error.message} onRetry={retry} />
      ) : loading}
      {subscription && (
        <Panel>
          <PanelHeader title="Plan usage" description={subscription.plan.name}
            actions={<Link className={textLink} href={"/console/organizations/" + id}>View plan</Link>} />
          <dl className="grid gap-5 p-4 @lg:grid-cols-3">
            <UsageMeter label="AI answers this period" used={subscription.usage.aiAnswersUsed}
              limit={subscription.plan.aiAnswersPerPeriod} format={number} />
            <UsageMeter label="Documents" used={subscription.usage.documentCount}
              limit={subscription.plan.maxDocuments} format={number} />
            <UsageMeter label="Storage" used={subscription.usage.storageBytes}
              limit={subscription.plan.maxStorageBytes} format={formatBytes} />
          </dl>
        </Panel>
      )}
      {editable && usage.status === "loading" && loading}
      {usage.status === "error" && (
        <ErrorState title="Couldn’t load plan usage" message={usage.error.message} onRetry={refresh} />
      )}
      {widget.resource.status === "error" && (
        <ErrorState title="Couldn’t load widget" message={widget.resource.error.message} onRetry={widget.retry} />
      )}
      {config && (
        <Panel>
          <PanelHeader title="Website widget"
            description={[config.name, config.isEnabled ? "Enabled" : "Disabled", config.allowedOrigins.length + " allowed origins"].join(" · ")}
            actions={<Link href="/console/widget" className={textLink}>Edit widget</Link>} />
        </Panel>
      )}
    </>
  );
};
