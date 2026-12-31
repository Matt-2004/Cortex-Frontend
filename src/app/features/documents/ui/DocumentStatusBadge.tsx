/**
 * Minimal dot + label status indicator for uploaded documents.
 */
import {
  StatusIndicator,
  type BadgeTone,
} from "@/app/features/console/ui/consoleUi";
import type { DocumentStatus } from "../types/document.types";

/** Each status as the backend reports it, with a plain-English hint. */
export const DOCUMENT_STATUS: Record<
  DocumentStatus,
  { label: string; tone: BadgeTone; hint: string }
> = {
  AwaitingUpload: {
    label: "Awaiting upload",
    tone: "warning",
    hint: "Upload started but was not finalized. Delete it to reclaim quota.",
  },
  Pending: {
    label: "Queued",
    tone: "neutral",
    hint: "File stored and queued for text extraction and indexing.",
  },
  Processing: {
    label: "Processing",
    tone: "info",
    hint: "Extracting text and building searchable embeddings.",
  },
  Ready: {
    label: "Ready",
    tone: "success",
    hint: "Indexed and available for AI Playground and widget answers.",
  },
  Failed: {
    label: "Failed",
    tone: "danger",
    hint: "Processing failed. Review the error reason and re-upload.",
  },
};

export const documentStatusLabel = (status: DocumentStatus) =>
  DOCUMENT_STATUS[status]?.label ?? status;

export const DocumentStatusBadge = ({ status }: { status: DocumentStatus }) => {
  const meta = DOCUMENT_STATUS[status] ?? {
    label: status,
    tone: "neutral" as const,
    hint: "",
  };
  return (
    <StatusIndicator
      tone={meta.tone}
      label={meta.label}
      pulse={status === "Processing"}
      title={meta.hint}
    />
  );
};
