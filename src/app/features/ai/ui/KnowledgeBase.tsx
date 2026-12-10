/**
 * Console knowledge base screen: add content and see an organization's
 * uploaded documents.
 */
"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Container } from "@/app/features/landing/ui/primitives";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import { Skeleton, buttonSecondary } from "@/app/features/console/ui/consoleUi";
import { AddContentPanel } from "./AddContentPanel";
import type { Organization } from "@/app/features/organizations/types/organization.types";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { useOrganizationDocuments } from "@/app/features/documents/hooks/useOrganizationDocuments";
import { DocumentsPanel } from "@/app/features/documents/ui/DocumentsPanel";
import {
  DocumentUploadTab,
  DocumentUploadUnavailable,
} from "@/app/features/documents/ui/DocumentUploadTab";
import { OrganizationPicker } from "@/app/features/documents/ui/OrganizationPicker";

// Web page and Paste text still post to the old AI service, whose list this
// page no longer shows: the knowledge base is the backend's documents.
const noRefresh = () => undefined;

const header = (
  <PageHeader
    title="Knowledge base"
    description="The documents and pages your website assistant answers from. It only uses what’s here, and says so when something isn’t covered."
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

/** /console/knowledge — what the assistant answers from. */
export const KnowledgeBase = () => (
  <SignedIn
    fallback={
      <>
        {header}
        <Container className="py-8 sm:py-10">
          <Skeleton className="h-56 w-full rounded-card" />
        </Container>
      </>
    }
  >
    <Knowledge />
  </SignedIn>
);

const Knowledge = () => {
  // Uploaded files belong to an organization in the backend.
  const organizations = useOrganizationPicker();
  const [uploading, setUploading] = useState(false);
  const selected = organizations.selected;

  return (
    <>
      {header}
      <Container className="flex flex-col gap-6 py-8 sm:py-10">
        {selected ? (
          <OrganizationFiles
            // A fresh mount per organization: never another one's files.
            key={selected.id}
            organization={selected}
            onBusyChange={setUploading}
            picker={
              organizations.organizations.length > 1 && (
                <OrganizationPicker
                  organizations={organizations.organizations}
                  selectedId={selected.id}
                  onSelect={organizations.select}
                  disabled={uploading}
                />
              )
            }
          />
        ) : (
          <AddContentPanel
            onAdded={noRefresh}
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
 * Add content, with Upload files sending to `organization`, and the list of
 * that organization's uploaded files. They share one documents state, so an
 * upload shows in the list as soon as it settles.
 */
const OrganizationFiles = ({
  organization,
  onBusyChange,
  picker,
}: {
  organization: Organization;
  onBusyChange: (busy: boolean) => void;
  picker: React.ReactNode;
}) => {
  const documents = useOrganizationDocuments(organization);
  return (
    <>
      <AddContentPanel
        onAdded={noRefresh}
        uploadTab={
          <DocumentUploadTab
            organization={organization}
            onSettled={documents.refresh}
            onBusyChange={onBusyChange}
          />
        }
      />
      <DocumentsPanel
        organization={organization}
        documents={documents}
        picker={picker}
      />
    </>
  );
};
