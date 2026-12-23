"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { clsx } from "clsx";
import { Container } from "@/app/features/landing/ui/primitives";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import { useResource } from "@/app/features/console/hooks/useResource";
import {
  Badge,
  buttonPrimary,
  buttonSecondary,
  ErrorState,
  Notice,
  Panel,
  Skeleton,
  Spinner,
  textLink,
} from "@/app/features/console/ui/consoleUi";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { OrganizationPicker } from "@/app/features/documents/ui/OrganizationPicker";
import {
  canManage,
  type Organization,
} from "@/app/features/organizations/types/organization.types";
import { useToast } from "@/app/features/toast/hooks/useToast";
import { catalogApi } from "../api/catalogApi";
import type { Integration } from "../types/catalog.types";
import { useCatalogSync } from "../hooks/useCatalogSync";
import { dateTime } from "../utils/format";
import { CatalogEditor } from "./CatalogEditor";
import { ConnectionPanel } from "./ConnectionPanel";
import { ProductBrowser } from "./ProductBrowser";
import { RunStatus, SyncHistory } from "./SyncHistory";

const title = "Product catalog";

function Loading() {
  return (
    <div role="status" aria-label="Loading catalog">
      <Skeleton className="h-60 rounded-card" />
    </div>
  );
}

function Body({ children }: { children: ReactNode }) {
  return <Container className="space-y-4 py-6">{children}</Container>;
}

export function CatalogPage() {
  return (
    <SignedIn fallback={<Loading />}>
      <Catalog />
    </SignedIn>
  );
}

function Catalog() {
  const { resource, organizations, selected, select, retry } = useOrganizationPicker();
  if (selected) {
    return (
      <Workspace
        key={selected.id + selected.role}
        organization={selected}
        organizations={organizations}
        select={select}
      />
    );
  }
  return (
    <>
      <PageHeader title={title} />
      <Body>
        {resource.status === "loading" ? (
          <Loading />
        ) : resource.status === "error" ? (
          <ErrorState
            title="Could not load organizations"
            message={resource.error.message}
            onRetry={retry}
          />
        ) : (
          <Panel className="px-5 py-10 text-center">
            <h2 className="font-semibold">No organization yet</h2>
            <p className="mt-1 mb-4 text-sm text-brand-ink-muted">
              Create an organization or accept an invitation to open its product catalog.
            </p>
            <Link href="/console/organizations" className={buttonSecondary}>
              Go to Organizations
            </Link>
          </Panel>
        )}
      </Body>
    </>
  );
}

interface Selection {
  organization: Organization;
  organizations: Organization[];
  select: (id: string) => void;
}

function Workspace({ organization, organizations, select }: Selection) {
  const { id, role, name } = organization;
  const manager = canManage(role);
  const load = useCallback(
    (signal: AbortSignal) => (manager ? catalogApi.integration(id, signal) : Promise.resolve(null)),
    [manager, id],
  );
  const { resource, retry } = useResource(load);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const discard = () => !dirty || window.confirm("Discard unsaved catalog settings?");
  const picker = organizations.length > 1 && (
    <fieldset disabled={busy} className="max-w-[calc(100vw-2.5rem)]">
      <OrganizationPicker
        organizations={organizations}
        selectedId={id}
        onSelect={(next) => {
          if (discard()) select(next);
        }}
      />
    </fieldset>
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (manager && resource.status === "ready") {
    return (
      <Manager
        org={id}
        name={name}
        initial={resource.data}
        picker={picker}
        discard={discard}
        onDirty={setDirty}
        busy={busy}
        setBusy={setBusy}
        reload={retry}
      />
    );
  }
  return (
    <>
      <PageHeader
        title={title}
        description={manager ? name : `Browse products synced for ${name}.`}
        actions={picker}
      />
      <Body>
        {!manager ? (
          <ProductBrowser org={id} />
        ) : resource.status === "error" ? (
          <ErrorState
            title="Could not load the catalog"
            message={resource.error.message}
            onRetry={retry}
          />
        ) : (
          <Loading />
        )}
      </Body>
    </>
  );
}

interface ManagerProps {
  org: string;
  name: string;
  initial: Integration | null;
  picker: ReactNode;
  discard: () => boolean;
  onDirty: (dirty: boolean) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
  reload: () => void;
}

function Manager({
  org,
  name,
  initial,
  picker,
  discard,
  onDirty,
  busy,
  setBusy,
  reload,
}: ManagerProps) {
  const [saved, setSaved] = useState(initial);
  const [editing, setEditing] = useState(false);
  const { addToastMessage } = useToast();
  const changed = (integration: Integration | null) => {
    setSaved(integration);
    setEditing(false);
    onDirty(false);
    setBusy(false);
    document.getElementById("console-main")?.scrollTo({ top: 0 });
    addToastMessage(
      "success",
      !integration
        ? "Store disconnected."
        : integration.isEnabled
          ? "Connection saved. Sync queued."
          : "Connection paused.",
    );
  };

  if (!saved || editing) {
    return (
      <>
        <PageHeader
          title={title}
          description={`Configure the product API or JSON feed for ${name}.`}
          actions={picker}
        />
        <Body>
          <CatalogEditor
            org={org}
            saved={saved ?? undefined}
            onSaved={changed}
            onCancel={
              saved
                ? () => {
                    if (discard()) {
                      onDirty(false);
                      setEditing(false);
                    }
                  }
                : undefined
            }
            onDirty={onDirty}
            onSaving={setBusy}
          />
        </Body>
      </>
    );
  }

  return (
    <Connected
      key={saved.updatedAt}
      integration={saved}
      picker={picker}
      busy={busy}
      setBusy={setBusy}
      onEdit={() => setEditing(true)}
      onChange={changed}
      reload={reload}
    />
  );
}

const sections = ["Products", "Sync history", "Connection"] as const;

function Connected({
  integration,
  picker,
  busy,
  setBusy,
  onEdit,
  onChange,
  reload,
}: {
  integration: Integration;
  picker: ReactNode;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onEdit: () => void;
  onChange: (next: Integration | null) => void;
  reload: () => void;
}) {
  const [section, setSection] = useState<(typeof sections)[number]>("Products");
  const sync = useCatalogSync(integration, reload);
  const { state } = sync;
  const run = state?.latest;
  const enabled = integration.isEnabled;
  const org = integration.organizationId;
  return (
    <>
      <PageHeader
        title={title}
        description={
          <span className="wrap-anywhere">
            {integration.name} · {integration.baseUrl}
          </span>
        }
        actions={
          <div className="flex max-w-[calc(100vw-2.5rem)] flex-wrap items-center gap-2 sm:max-w-[calc(100vw-4rem)] lg:max-w-none">
            {picker}
            {enabled ? (
              <button
                type="button"
                className={buttonPrimary}
                onClick={() => void sync.sync()}
                disabled={sync.busy || busy}
              >
                {sync.busy ? <Spinner /> : <RefreshCw size={15} aria-hidden />}
                {sync.busy ? "Syncing…" : "Sync now"}
              </button>
            ) : (
              <Badge tone="warning">Paused</Badge>
            )}
          </div>
        }
      >
        <nav aria-label="Catalog" className="-mx-2 flex flex-wrap gap-x-1">
          {sections.map((name) => (
            <button
              type="button"
              key={name}
              disabled={busy}
              onClick={() => setSection(name)}
              aria-current={section === name ? "page" : undefined}
              className={clsx(
                "-mb-px border-b-2 px-2 pb-2.5 text-sm font-medium transition-colors",
                section === name
                  ? "border-brand-teal"
                  : "border-transparent text-brand-ink-muted hover:border-brand-ink/20 hover:text-brand-ink",
              )}
            >
              {name}
            </button>
          ))}
        </nav>
      </PageHeader>
      <Body>
        {!enabled && (
          <Notice tone="warning">
            Sync and live checks are paused. Stored prices and inventory are unverified.
          </Notice>
        )}
        {sync.error ? (
          <Notice tone="warning">
            Could not check sync status. {sync.error}{" "}
            <button className={textLink} onClick={sync.retry}>
              Retry
            </button>
          </Notice>
        ) : (
          <div
            role="status"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-brand-ink-muted"
          >
            {run && (
              <span className="inline-flex items-center gap-2">
                Latest sync <RunStatus run={run} />
              </span>
            )}
            <span>
              Last successful sync ·{" "}
              {dateTime((state ?? integration).lastSuccessfulSyncAt, "Never")}
            </span>
            {enabled && (
              <span>
                Next sync ·{" "}
                {sync.busy
                  ? "In progress"
                  : dateTime((state ?? integration).nextSyncAt, "Not scheduled")}
              </span>
            )}
          </div>
        )}
        {enabled &&
          section !== "Sync history" &&
          (run?.status === "Partial" || run?.status === "Failed") && (
            <Notice tone="warning">
              {run.errorSummary ||
                "The latest import did not finish. Some data may be out of date."}{" "}
              <button type="button" className={textLink} onClick={() => setSection("Sync history")}>
                View sync history
              </button>
            </Notice>
          )}
        {section === "Connection" ? (
          <ConnectionPanel
            integration={integration}
            onEdit={onEdit}
            onChange={onChange}
            busy={busy}
            setBusy={setBusy}
          />
        ) : section === "Sync history" ? (
          <SyncHistory org={org} version={run ? run.id + run.status : ""} />
        ) : (
          <ProductBrowser
            org={org}
            integration={integration}
            syncing={sync.busy}
            version={
              (run?.status === "Partial" || run?.status === "Failed"
                ? run.completedAt
                : (state ?? integration).lastSuccessfulSyncAt) ?? ""
            }
          />
        )}
      </Body>
    </>
  );
}
