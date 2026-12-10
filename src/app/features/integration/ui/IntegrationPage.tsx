/**
 * The Integration page (/console/integration): the embed code, how to install
 * it on a custom HTML website, and the connection status.
 *
 * A frontend shell for now. The snippet and the status come from
 * ../placeholder/integrationPlaceholder.ts until the backend can generate
 * codes and check installations; see that file before wiring real data.
 */
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/app/features/landing/ui/primitives";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import {
  ErrorState,
  Panel,
  Skeleton,
  buttonSecondary,
} from "@/app/features/console/ui/consoleUi";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { OrganizationPicker } from "@/app/features/documents/ui/OrganizationPicker";
import type { Organization } from "@/app/features/organizations/types/organization.types";
import {
  EXAMPLE_EMBED_SNIPPET,
  PLACEHOLDER_CONNECTION_STATE,
  VERIFICATION_AVAILABLE,
} from "../placeholder/integrationPlaceholder";
import type { ConnectionState } from "../types/integration.types";
import { ConnectionPanel } from "./ConnectionPanel";
import { ConnectionStatePreview } from "./ConnectionStatePreview";
import { EmbedCodePanel } from "./EmbedCodePanel";
import { InstallStepsPanel } from "./InstallStepsPanel";

const TITLE = "Integration";
const DESCRIPTION =
  "Add the Cortex assistant to your website with one snippet of code.";

/**
 * From xl: the setup cards on the left, the Connection card in a narrow
 * column on the right, top-aligned and only as tall as its content.
 * Narrower screens stack them, Connection last.
 */
const columns =
  "grid gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] xl:items-start";

const Loading = () => (
  <div role="status" aria-label="Loading integration" className={columns}>
    <div className="flex flex-col gap-4">
      <Skeleton className="h-64 w-full rounded-card" />
      <Skeleton className="h-72 w-full rounded-card" />
    </div>
    <Skeleton className="h-56 w-full rounded-card" />
  </div>
);

/** /console/integration */
export const IntegrationPage = () => (
  <SignedIn
    fallback={
      <>
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <Body>
          <Loading />
        </Body>
      </>
    }
  >
    <Integration />
  </SignedIn>
);

const Body = ({ children }: { children: ReactNode }) => (
  <Container className="py-6">
    {/* Wider from xl, where the Connection card gets its own column. */}
    <div className="flex max-w-3xl flex-col gap-4 xl:max-w-5xl">{children}</div>
  </Container>
);

const Integration = () => {
  // The same organization choice as the Knowledge base page.
  const { resource, organizations, selected, select, retry } =
    useOrganizationPicker();

  return (
    <>
      <PageHeader
        title={TITLE}
        description={DESCRIPTION}
        actions={
          selected &&
          organizations.length > 1 && (
            <OrganizationPicker
              organizations={organizations}
              selectedId={selected.id}
              onSelect={select}
            />
          )
        }
      />
      <Body>
        {resource.status === "loading" ? (
          <Loading />
        ) : resource.status === "error" ? (
          <ErrorState
            title="Your organizations could not be loaded"
            message={resource.error.message}
            onRetry={retry}
          />
        ) : selected ? (
          // A fresh mount per organization, so no state carries across.
          <OrganizationIntegration key={selected.id} organization={selected} />
        ) : (
          <Panel className="px-6 py-10 text-center">
            <h2 className="text-sm font-semibold text-brand-ink">
              No organization yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-brand-ink-muted">
              The assistant is installed for an organization. Create one, or
              accept an invitation, to get its embed code.
            </p>
            <div className="mt-4">
              <Link href="/console/organizations" className={buttonSecondary}>
                Go to Organizations
              </Link>
            </div>
          </Panel>
        )}
      </Body>
    </>
  );
};

const OrganizationIntegration = ({
  organization,
}: {
  organization: Organization;
}) => {
  // Frontend-only until the backend reports a real status.
  const [state, setState] = useState<ConnectionState>(
    PLACEHOLDER_CONNECTION_STATE,
  );

  return (
    <div className={columns}>
      <div className="flex min-w-0 flex-col gap-4">
        <EmbedCodePanel
          snippet={EXAMPLE_EMBED_SNIPPET}
          organizationName={organization.name}
          illustrative
        />
        <InstallStepsPanel />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <ConnectionPanel
          state={state}
          verificationAvailable={VERIFICATION_AVAILABLE}
        />
        {process.env.NODE_ENV === "development" && (
          <ConnectionStatePreview value={state} onChange={setState} />
        )}
      </div>
    </div>
  );
};
