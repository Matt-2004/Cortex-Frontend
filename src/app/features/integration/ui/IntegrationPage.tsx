"use client";

import { useCallback, type ReactNode } from "react";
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
import { useResource } from "@/app/features/console/hooks/useResource";
import { canManage } from "@/app/features/organizations/types/organization.types";
import { apiRequest } from "@/app/shared/utils/API/apiClient";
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
        ) : selected && !canManage(selected.role) ? (
          <Panel className="p-4">Only owners and admins can get the installation code.</Panel>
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
  const load = useCallback((signal: AbortSignal) =>
    apiRequest<{ snippet: string }>(
      "/api/organizations/" + encodeURIComponent(organization.id) + "/widget/embed",
      { auth: true, signal },
    ), [organization.id]);
  const { resource, retry } = useResource(load);

  if (resource.status === "loading") return <Loading />;
  if (resource.status === "error") {
    if (resource.error.status === 404) {
      return (
        <Panel className="space-y-3 p-4">
          <p>Save a widget for {organization.name} to generate its installation code.</p>
          <Link href="/console/widget" className={buttonSecondary}>Set up widget</Link>
        </Panel>
      );
    }
    return <ErrorState title="Embed code could not be loaded" message={resource.error.message} onRetry={retry} />;
  }
  return (
    <div className="grid gap-4">
      <EmbedCodePanel snippet={resource.data.snippet} organizationName={organization.name} illustrative={false} />
      <Panel className="p-4">
        Add your website&apos;s exact origin to the <Link className="underline" href="/console/widget">widget settings</Link> and enable the widget.
      </Panel>
      <InstallStepsPanel />
    </div>
  );
};
