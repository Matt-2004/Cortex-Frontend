/**
 * Console knowledge base screen: add content, see an organization's uploaded
 * documents, and crawl/inspect websites at `/console/knowledge?tab=url`.
 */
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Container } from "@/app/features/landing/ui/primitives";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import { Skeleton, buttonSecondary } from "@/app/features/console/ui/consoleUi";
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

const header = (
  <PageHeader
    title="Knowledge base"
    description="The documents and websites your assistant answers from. It only uses what’s here, and says so when something isn’t covered."
    actions={
      <Link href="/console/chat" className={buttonSecondary}>
        <MessageSquare
          aria-hidden="true"
          className="h-4 w-4 text-primary-700"
        />
        Test in chat
      </Link>
    }
  />
);

const knowledgeFallback = (
  <>
    {header}
    <Container className="py-8 sm:py-10">
      <Skeleton className="h-56 w-full rounded-card" />
    </Container>
  </>
);

/** /console/knowledge — what the assistant answers from. */
export const KnowledgeBase = () => (
  <SignedIn fallback={knowledgeFallback}>
    <Suspense fallback={knowledgeFallback}>
      <Knowledge />
    </Suspense>
  </SignedIn>
);

const Knowledge = () => {
  const [tab, setTab] = useConsoleSection("/console/knowledge");
  // Uploaded files and crawled websites belong to the active organization.
  const organizations = useOrganizationPicker();
  const [uploading, setUploading] = useState(false);
  useGuardOrganizationSwitch(uploading);
  const selected = organizations.selected;

  return (
    <>
      {header}
      <Container className="flex flex-col gap-6 py-8 sm:py-10">
        {selected ? (
          <OrganizationKnowledge
            // A fresh mount per organization: immediately clears previous org's
            // files, crawled websites, details cache, and active pollers.
            key={selected.id}
            organization={selected}
            tab={tab}
            onTabChange={setTab}
            onBusyChange={setUploading}
          />
        ) : (
          <AddContentPanel
            onAdded={noRefresh}
            activeTab={tab}
            onTabChange={setTab}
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
        )}
      </Container>
    </>
  );
};

/**
 * Organization-scoped knowledge base content: upload files, website crawl
 * history (at `?tab=url`), and the uploaded files list.
 */
const OrganizationKnowledge = ({
  organization,
  tab,
  onTabChange,
  onBusyChange,
}: {
  organization: Organization;
  tab: ContentTab;
  onTabChange: (next: ContentTab) => void;
  onBusyChange: (busy: boolean) => void;
}) => {
  const documents = useOrganizationDocuments(organization);
  const crawledWebsites = useCrawledWebsites(organization.id, tab === "url");

  return (
    <>
      <AddContentPanel
        onAdded={noRefresh}
        activeTab={tab}
        onTabChange={onTabChange}
        onStartCrawl={crawledWebsites.submitCrawl}
        uploadTab={
          <DocumentUploadTab
            organization={organization}
            onSettled={documents.refresh}
            onBusyChange={onBusyChange}
          />
        }
      />
      {tab === "url" && (
        <CrawledWebsitesPanel
          organization={organization}
          crawledWebsites={crawledWebsites}
        />
      )}
      <DocumentsPanel organization={organization} documents={documents} />
    </>
  );
};
