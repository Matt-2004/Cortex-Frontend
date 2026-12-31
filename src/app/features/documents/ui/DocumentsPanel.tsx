/**
 * Filterable table of an organization's uploaded documents, with search,
 * status filter pills, plain-English error explanations, download, and delete.
 */
"use client";

import { useMemo, useState } from "react";
import { clsx } from "clsx";
import { AlertCircle, Download, RefreshCw, Trash2 } from "lucide-react";
import { useToast } from "@/app/features/toast/hooks/useToast";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import {
  canManage,
  type Organization,
} from "@/app/features/organizations/types/organization.types";
import { formatBytes } from "@/app/features/organizations/utils/planFormat";
import {
  ConsoleDate,
  EmptyTableRow,
  FilterPills,
  Modal,
  SearchInput,
  SectionHeader,
  SkeletonRows,
  Spinner,
  buttonDanger,
  buttonGhost,
  buttonSecondary,
  mutedText,
  rowLook,
  tableLook,
  tdLook,
  thLook,
} from "@/app/features/console/ui/consoleUi";
import { documentsApi } from "../api/documentsApi";
import type { OrganizationDocuments } from "../hooks/useOrganizationDocuments";
import type {
  DocumentStatus,
  OrganizationDocument,
} from "../types/document.types";
import { documentTypeLabel } from "../utils/documentFiles";
import { DocumentStatusBadge } from "./DocumentStatusBadge";

const NO_FILE: ReadonlySet<DocumentStatus> = new Set([
  "AwaitingUpload",
  "Failed",
]);

const DOCUMENT_COLUMNS = [
  "",
  "hidden w-20 sm:table-cell",
  "hidden w-24 sm:table-cell",
  "hidden w-32 sm:table-cell",
  "hidden w-32 md:table-cell",
  "w-24",
];

type StatusFilter = "all" | "ready" | "processing" | "failed";

export const DocumentsPanel = ({
  organization,
  documents,
}: {
  organization: Organization;
  documents: OrganizationDocuments;
}) => {
  const organizationId = organization.id;
  const manageable = canManage(organization.role);
  const { resource, usage, retry, refresh } = documents;
  const { addToastMessage } = useToast();
  const handleApiError = useApiErrorHandler();

  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState<OrganizationDocument | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());

  const markGone = (documentId: string) =>
    setGone((prev) => new Set(prev).add(documentId));

  const refreshByHand = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const download = async (document: OrganizationDocument) => {
    setDownloading(document.id);
    try {
      const link = await documentsApi.downloadLink(organizationId, document.id);
      window.location.assign(link.url);
    } catch (caught) {
      handleApiError(caught, {
        onStatus: {
          404: () => {
            addToastMessage("error", `${document.fileName} no longer exists.`);
            markGone(document.id);
            void refresh();
            return true;
          },
          409: (error) => {
            addToastMessage("error", error.message);
            void refresh();
            return true;
          },
        },
      });
    } finally {
      setDownloading(null);
    }
  };

  const allRows = useMemo(
    () =>
      resource.status === "ready"
        ? resource.data.filter((document) => !gone.has(document.id))
        : [],
    [resource, gone],
  );

  const counts = useMemo(() => {
    let ready = 0;
    let processing = 0;
    let failed = 0;
    for (const d of allRows) {
      if (d.status === "Ready") ready += 1;
      else if (d.status === "Failed") failed += 1;
      else processing += 1;
    }
    return { all: allRows.length, ready, processing, failed };
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((doc) => {
      if (statusFilter === "ready" && doc.status !== "Ready") return false;
      if (statusFilter === "failed" && doc.status !== "Failed") return false;
      if (
        statusFilter === "processing" &&
        (doc.status === "Ready" || doc.status === "Failed")
      ) {
        return false;
      }
      if (q && !doc.fileName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allRows, query, statusFilter]);

  const subscription = usage.status === "ready" ? usage.data : null;

  if (resource.status === "ready" && allRows.length === 0 && deleting === null) {
    return null;
  }

  return (
    <>
      <section aria-labelledby="uploaded-files">
        <SectionHeader
          id="uploaded-files"
          title="Uploaded files"
          count={resource.status === "ready" ? allRows.length : null}
          description={
            subscription
              ? `${subscription.usage.documentCount.toLocaleString()} of ${subscription.plan.maxDocuments.toLocaleString()} documents · ${formatBytes(subscription.usage.storageBytes)} of ${formatBytes(subscription.plan.maxStorageBytes)} used`
              : `Files stored for ${organization.name}`
          }
          actions={
            <button
              type="button"
              onClick={refreshByHand}
              disabled={refreshing || resource.status === "loading"}
              className={clsx(buttonSecondary, "h-8 px-2.5 text-xs")}
            >
              {refreshing ? (
                <Spinner />
              ) : (
                <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              Refresh
            </button>
          }
        />

        {resource.status === "ready" && allRows.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <FilterPills
              ariaLabel="Filter documents by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "All", count: counts.all },
                { value: "ready", label: "Ready", count: counts.ready },
                {
                  value: "processing",
                  label: "In progress",
                  count: counts.processing,
                },
                { value: "failed", label: "Failed", count: counts.failed },
              ]}
            />
            <SearchInput
              label="Search uploaded files"
              placeholder="Filter by file name…"
              value={query}
              onChange={setQuery}
            />
          </div>
        )}

        <div className="overflow-x-auto border-t border-brand-ink/10">
          <table className={clsx(tableLook, "table-fixed")}>
            <thead>
              <tr>
                <th scope="col" className={thLook}>
                  File name
                </th>
                <th
                  scope="col"
                  className={clsx(thLook, "hidden w-24 sm:table-cell")}
                >
                  Type
                </th>
                <th
                  scope="col"
                  className={clsx(thLook, "hidden w-24 sm:table-cell")}
                >
                  Size
                </th>
                <th
                  scope="col"
                  className={clsx(thLook, "hidden w-32 sm:table-cell")}
                >
                  Status
                </th>
                <th
                  scope="col"
                  className={clsx(thLook, "hidden w-32 md:table-cell")}
                >
                  Added
                </th>
                <th scope="col" className={clsx(thLook, "w-24 text-right")}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody aria-busy={resource.status === "loading"}>
              {resource.status === "loading" && (
                <SkeletonRows columns={DOCUMENT_COLUMNS} />
              )}
              {resource.status === "error" && (
                <EmptyTableRow
                  colSpan={6}
                  title={
                    resource.error.status === 403 ||
                    resource.error.status === 404
                      ? "These files are not available to you"
                      : "The files could not be loaded"
                  }
                >
                  <p>{resource.error.message}</p>
                  <button
                    type="button"
                    onClick={retry}
                    className={clsx(buttonSecondary, "mt-3")}
                  >
                    Try again
                  </button>
                </EmptyTableRow>
              )}
              {resource.status === "ready" && allRows.length === 0 && (
                <EmptyTableRow colSpan={6} title="No files uploaded yet">
                  {manageable
                    ? "Upload a PDF, Word, TXT, Markdown, or CSV file above to ground your assistant."
                    : "Owners and admins can upload files for this organization."}
                </EmptyTableRow>
              )}
              {resource.status === "ready" &&
                allRows.length > 0 &&
                filteredRows.length === 0 && (
                  <EmptyTableRow colSpan={6} title="No matching files">
                    Try clearing your search query or switching the status filter.
                  </EmptyTableRow>
                )}
              {filteredRows.map((document) => (
                <DocumentRow
                  key={document.id}
                  document={document}
                  manageable={manageable}
                  downloading={downloading === document.id}
                  onDownload={() => download(document)}
                  onDelete={() => setDeleting(document)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {manageable && (
        <DeleteDocumentModal
          organizationId={organizationId}
          document={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={(documentId) => {
            markGone(documentId);
            void refresh();
          }}
        />
      )}
    </>
  );
};

const DocumentRow = ({
  document,
  manageable,
  downloading,
  onDownload,
  onDelete,
}: {
  document: OrganizationDocument;
  manageable: boolean;
  downloading: boolean;
  onDownload: () => void;
  onDelete: () => void;
}) => {
  const type = documentTypeLabel(document.contentType);
  const size = formatBytes(document.sizeBytes);
  const canDownload = !NO_FILE.has(document.status);

  return (
    <tr className={rowLook}>
      <td className={tdLook}>
        <p className="truncate font-medium text-brand-ink" title={document.fileName}>
          {document.fileName}
        </p>
        <p className={clsx("mt-0.5 truncate text-xs sm:hidden", mutedText)}>
          {type} · {size}
        </p>
        <div className="mt-1 sm:hidden">
          <DocumentStatusBadge status={document.status} />
        </div>
        {document.status === "Failed" && document.error && (
          <p className="mt-1 flex items-start gap-1.5 text-xs leading-snug text-status-error-text">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
            />
            <span>{document.error}</span>
          </p>
        )}
      </td>
      <td
        className={clsx(
          tdLook,
          "hidden truncate text-xs sm:table-cell",
          mutedText,
        )}
      >
        {type}
      </td>
      <td
        className={clsx(
          tdLook,
          "hidden text-xs whitespace-nowrap tabular-nums sm:table-cell",
          mutedText,
        )}
      >
        {size}
      </td>
      <td className={clsx(tdLook, "hidden sm:table-cell")}>
        <DocumentStatusBadge status={document.status} />
      </td>
      <td
        className={clsx(
          tdLook,
          "hidden text-xs whitespace-nowrap md:table-cell",
          mutedText,
        )}
      >
        <ConsoleDate iso={document.createdAt} />
      </td>
      <td className={clsx(tdLook, "pr-2")}>
        <div className="flex justify-end gap-0.5">
          <button
            type="button"
            onClick={onDownload}
            disabled={!canDownload || downloading}
            aria-label={`Download ${document.fileName}`}
            title={canDownload ? "Download" : "No stored file to download"}
            className={clsx(buttonGhost, "h-7 w-7 px-0")}
          >
            {downloading ? (
              <Spinner />
            ) : (
              <Download aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>
          {manageable && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${document.fileName}`}
              title="Delete"
              className={clsx(
                buttonGhost,
                "h-7 w-7 px-0 hover:bg-status-error-bg hover:text-status-error-text",
              )}
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
};

const DeleteDocumentModal = ({
  organizationId,
  document,
  onClose,
  onDeleted,
}: {
  organizationId: string;
  document: OrganizationDocument | null;
  onClose: () => void;
  onDeleted: (documentId: string) => void;
}) => {
  const { addToastMessage } = useToast();
  const handleApiError = useApiErrorHandler();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!document) return;
    setBusy(true);
    try {
      await documentsApi.remove(organizationId, document.id);
      onDeleted(document.id);
      addToastMessage("success", `${document.fileName} was deleted.`);
      onClose();
    } catch (caught) {
      handleApiError(caught, {
        onStatus: {
          404: () => {
            addToastMessage(
              "info",
              `${document.fileName} was already deleted.`,
            );
            onDeleted(document.id);
            onClose();
            return true;
          },
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const unfinished = document?.status === "AwaitingUpload";

  return (
    <Modal
      open={document !== null}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Delete this file?"
      description={
        document &&
        (unfinished
          ? `This cancels the upload of ${document.fileName} and frees its share of the plan.`
          : `${document.fileName} and its stored file are removed permanently. This can't be undone.`)
      }
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className={buttonSecondary}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className={buttonDanger}
        >
          {busy && <Spinner />}
          Delete
        </button>
      </div>
    </Modal>
  );
};
