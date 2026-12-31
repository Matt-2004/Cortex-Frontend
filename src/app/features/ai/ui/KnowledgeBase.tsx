/**
 * Console Knowledge Base screen: unified source management across uploaded
 * files, crawled websites (`?tab=url`), and pasted text.
 */
"use client";

import { Suspense, useId, useState } from "react";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Container } from "@/app/features/landing/ui/primitives";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import {
  Skeleton,
  Tabs,
  buttonSecondary,
  type TabItem,
} from "@/app/features/console/ui/consoleUi";
import { useConsoleSection } from "@/app/features/console/hooks/useConsoleSection";
import { useGuardOrganizationSwitch } from "@/app/features/console/ui/OrganizationChoice";
import type { Organization } from "@/app/features/organizations/types/organization.types";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { useOrganizationDocuments } from "@/app/features/documents/hooks/useOrganizationDocuments";
import { DocumentsPanel } from "@/app/features/documents/ui/DocumentsPanel";
import {
  DocumentUploadTab,
  DocumentUploadUnavailable,
} from "@/app/features/documents/ui/DocumentUploadTab";
import { useCrawledWebsites } from "../hooks/useCrawledWebsites";
import { AddContentPanel, type ContentTab } from "./AddContentPanel";
import { CrawledWebsitesPanel } from "./CrawledWebsitesPanel";

const noRefresh = () => undefined;

const DESCRIPTION =
  "Manage the documents, websites, and text passages your assistant uses for grounded answers.";

const headerActions = (
  <Link href="/console/chat" className={buttonSecondary}>
    <MessageSquare aria-hidden="true" className="h-3.5 w-3.5 text-primary-700" />
    Test in Playground
  </Link>
);

const knowledgeFallback = (
  <>
    <PageHeader
      title="Knowledge base"
      description={DESCRIPTION}
      actions={headerActions}
    />
    <Container className="py-6">
      <Skeleton className="h-56 w-full rounded-box" />
    </Container>
  </>
);

/** /console/knowledge — source management for the active organization. */
export const KnowledgeBase = () => (
  <SignedIn fallback={knowledgeFallback}>
    <Suspense fallback={knowledgeFallback}>
      <Knowledge />
    </Suspense>
  </SignedIn>
);

const Knowledge = () => {
  const [tab, setTab] = useConsoleSection("/console/knowledge");
  const tabsId = useId();
  const organizations = useOrganizationPicker();
  const [uploading, setUploading] = useState(false);
  useGuardOrganizationSwitch(uploading);
  const selected = organizations.selected;

  if (selected) {
    return (
      <OrganizationKnowledge
        key={selected.id}
        organization={selected}
        tab={tab}
        onTabChange={setTab}
        onBusyChange={setUploading}
        tabsId={tabsId}
      />
    );
  }

  const baseTabs: TabItem<ContentTab>[] = [
    { id: "upload", label: "Upload files" },
    { id: "url", label: "Website" },
    { id: "text", label: "Paste text" },
  ];

  return (
    <>
      <PageHeader
        title="Knowledge base"
        description={DESCRIPTION}
        actions={headerActions}
      >
        <Tabs
          items={baseTabs}
          active={tab}
          onChange={setTab}
          ariaLabel="Knowledge source type"
          idPrefix={tabsId}
          className="-mx-2.5"
        />
      </PageHeader>
      <Container className="flex flex-col gap-8 py-6 pb-12">
        <AddContentPanel
          onAdded={noRefresh}
          activeTab={tab}
          onTabChange={setTab}
          tabsIdPrefix={tabsId}
          uploadTab={
            <DocumentUploadUnavailable
              status={
                organizations.resource.status === "ready"
                  ? "none"
                  : organizations.resource.status
              }
              message={
                organizations.resource.status === "error"
                  ? organizations.resource.error.message
                  : undefined
              }
              onRetry={organizations.retry}
            />
          }
        />
      </Container>
    </>
  );
};

const OrganizationKnowledge = ({
  organization,
  tab,
  onTabChange,
  onBusyChange,
  tabsId,
}: {
  organization: Organization;
  tab: ContentTab;
  onTabChange: (next: ContentTab) => void;
  onBusyChange: (busy: boolean) => void;
  tabsId: string;
}) => {
  const documents = useOrganizationDocuments(organization);
  const crawledWebsites = useCrawledWebsites(organization.id, true);

  const docCount =
    documents.resource.status === "ready"
      ? documents.resource.data.length
      : null;
  const siteCount =
    crawledWebsites.listState.status === "ready"
      ? crawledWebsites.websites.length
      : null;

  const tabs: TabItem<ContentTab>[] = [
    { id: "upload", label: "Upload files", count: docCount },
    { id: "url", label: "Website", count: siteCount },
    { id: "text", label: "Paste text" },
  ];

  return (
    <>
      <PageHeader
        title="Knowledge base"
        description={`Sources indexed for ${organization.name.replace(/\.+$/, "")}. Answers stay grounded in ready files and crawled websites.`}
        actions={headerActions}
      >
        <Tabs
          items={tabs}
          active={tab}
          onChange={onTabChange}
          ariaLabel="Knowledge source type"
          idPrefix={tabsId}
          className="-mx-2.5"
        />
      </PageHeader>

      <Container className="flex flex-col gap-8 py-6 pb-12">
        <AddContentPanel
          onAdded={noRefresh}
          activeTab={tab}
          onTabChange={onTabChange}
          onStartCrawl={crawledWebsites.submitCrawl}
          tabsIdPrefix={tabsId}
          uploadTab={
            <DocumentUploadTab
              organization={organization}
              onSettled={documents.refresh}
              onBusyChange={onBusyChange}
            />
          }
        />

        {tab === "upload" && (
          <DocumentsPanel organization={organization} documents={documents} />
        )}

        {tab === "url" && (
          <CrawledWebsitesPanel
            organization={organization}
            crawledWebsites={crawledWebsites}
          />
        )}
      </Container>
    </>
  );
};
