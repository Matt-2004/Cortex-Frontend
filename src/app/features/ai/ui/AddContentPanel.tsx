/**
 * Knowledge base source input surface: upload files, crawl a website, or paste
 * text. Uses a flat layout without outer card boxes and keeps upload and crawl
 * panels mounted (`hidden`) so active uploads and inputs survive tab switches.
 */
"use client";

import { useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { Globe } from "lucide-react";
import {
  Field,
  FormActions,
  Spinner,
  buttonPrimary,
  inputLook,
  textareaLook,
} from "@/app/features/console/ui/consoleUi";
import { useConsoleSection } from "@/app/features/console/hooks/useConsoleSection";
import { ApiError } from "@/app/shared/utils/errors/apiError";
import { addText, AiApiError } from "../api/aiApi";
import type { StartWebsiteCrawlResponse } from "../types/websiteHistory.types";

export type ContentTab = "upload" | "url" | "text";

const errorMessage = (error: unknown) => {
  if (error instanceof ApiError || error instanceof AiApiError) {
    if (error.status === 403) return `Blocked URL: ${error.message}`;
    if (error.status === 422) return `Invalid URL: ${error.message}`;
    return error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
};

export const AddContentPanel = ({
  onAdded,
  uploadTab,
  activeTab,
  onStartCrawl,
  tabsIdPrefix,
}: {
  /** After text was added to the AI service. */
  onAdded: () => void;
  uploadTab: ReactNode;
  activeTab?: ContentTab;
  onTabChange?: (next: ContentTab) => void;
  /** Starts an organization-scoped website crawl (HTTP 202) and tracks it in history. */
  onStartCrawl?: (url: string) => Promise<StartWebsiteCrawlResponse>;
  /** Shared prefix for aria-labelledby / aria-controls when tabs live in PageHeader. */
  tabsIdPrefix?: string;
}) => {
  const [sectionTab] = useConsoleSection("/console/knowledge");
  const tab = activeTab ?? sectionTab;
  const fallbackId = useId();
  const prefix = tabsIdPrefix ?? fallbackId;

  return (
    <section aria-label="Add knowledge source">
      {/* Hidden, not unmounted, so uploads in progress are never cancelled. */}
      <div
        role="tabpanel"
        id={`${prefix}-panel-upload`}
        aria-labelledby={`${prefix}-tab-upload`}
        hidden={tab !== "upload"}
      >
        {uploadTab}
      </div>
      <div
        role="tabpanel"
        id={`${prefix}-panel-url`}
        aria-labelledby={`${prefix}-tab-url`}
        hidden={tab !== "url"}
        className="border-b border-brand-ink/10 pb-6"
      >
        <WebsiteCrawlTab onStartCrawl={onStartCrawl} />
      </div>
      {tab === "text" && (
        <div
          role="tabpanel"
          id={`${prefix}-panel-text`}
          aria-labelledby={`${prefix}-tab-text`}
        >
          <TextTab onAdded={onAdded} />
        </div>
      )}
    </section>
  );
};

// ── Website crawl submission ─────────────────────────────────────────

const WebsiteCrawlTab = ({
  onStartCrawl,
}: {
  onStartCrawl?: (url: string) => Promise<StartWebsiteCrawlResponse>;
}) => {
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const id = useId();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = url.trim();
    if (!/^https?:\/\/\S+\.\S+/i.test(value)) {
      setError("Enter a valid website URL starting with https://");
      setNotice(null);
      return;
    }
    if (!onStartCrawl) {
      setError("Choose an organization before crawling a website.");
      setNotice(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const accepted = await onStartCrawl(value);
      setUrl("");
      setNotice(
        `Crawl queued for ${accepted.website_id}. Progress updates automatically below.`,
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-2.5">
      <Field
        label="Website URL"
        htmlFor={id}
        required
        error={error ?? undefined}
        hint="Enter your site's root URL. Cortex discovers public pages, extracts policies and catalog items, and indexes them automatically."
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={id}
            type="url"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            placeholder="https://yourwebsite.com"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            disabled={submitting || !onStartCrawl}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : `${id}-hint`}
            className={inputLook}
          />
          <button
            type="submit"
            disabled={submitting || !url.trim() || !onStartCrawl}
            className={clsx(buttonPrimary, "shrink-0")}
          >
            {submitting ? (
              <Spinner />
            ) : (
              <Globe aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            {submitting ? "Starting…" : "Crawl website"}
          </button>
        </div>
      </Field>

      {notice && (
        <p role="status" className="text-xs font-medium text-primary-700">
          {notice}
        </p>
      )}
    </form>
  );
};

// ── Text ─────────────────────────────────────────────────────────────

const TextTab = ({ onAdded }: { onAdded: () => void }) => {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const id = useId();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !text.trim()) {
      setStatus({ ok: false, text: "Add a title and some text." });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await addText(title.trim(), text);
      setStatus({
        ok: true,
        text: `Added “${res.title}” (${res.chunks} chunk${res.chunks === 1 ? "" : "s"}).`,
      });
      setTitle("");
      setText("");
      onAdded();
    } catch (error) {
      setStatus({ ok: false, text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-sm font-semibold tracking-[-0.01em] text-brand-ink">
          Add text passage
        </h2>
        <p className="mt-0.5 text-xs text-brand-ink-muted">
          Paste policy language, FAQ answers, or product notes directly into your
          knowledge base.
        </p>
      </div>

      <Field
        label="Title"
        htmlFor={`${id}-title`}
        required
        className="max-w-md"
      >
        <input
          id={`${id}-title`}
          value={title}
          maxLength={300}
          required
          placeholder="e.g. Refund policy"
          onChange={(e) => setTitle(e.target.value)}
          className={inputLook}
        />
      </Field>

      <Field
        label="Content"
        htmlFor={`${id}-text`}
        required
        hint="Plain text or Markdown. Cortex splits long passages into searchable sections automatically."
      >
        <textarea
          id={`${id}-text`}
          value={text}
          rows={7}
          required
          placeholder="Paste policy language, FAQ answers, or internal product notes…"
          onChange={(e) => setText(e.target.value)}
          className={textareaLook}
        />
      </Field>

      <FormActions
        leading={
          status ? (
            <p
              id={`${id}-status`}
              role={status.ok ? "status" : "alert"}
              className={clsx(
                "text-xs font-medium",
                status.ok ? "text-primary-700" : "text-status-error-text",
              )}
            >
              {status.text}
            </p>
          ) : null
        }
      >
        <button type="submit" disabled={busy} className={buttonPrimary}>
          {busy && <Spinner />}
          {busy ? "Adding…" : "Add text"}
        </button>
      </FormActions>
    </form>
  );
};
