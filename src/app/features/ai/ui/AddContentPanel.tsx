/**
 * Knowledge base panel for adding content: upload files, crawl a website, or
 * paste text. Syncs the active tab with `?tab=url` via `useConsoleSection`.
 */
"use client";

import { useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { AlertTriangle, Globe, Loader2, Type, UploadCloud } from "lucide-react";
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

const inputClass =
  "w-full rounded-control border border-brand-ink/15 bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink-subtle focus:border-primary-700 focus:ring-3 focus:ring-brand-teal/25 focus:outline-none";

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-control bg-brand-teal px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-primary-400 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Upload files goes to the Cortex backend (documents of an organization) and
 * comes in as `uploadTab`; Website submits full-site crawls into the
 * organization's crawled-websites history; Paste text goes to the AI service.
 */
export const AddContentPanel = ({
  onAdded,
  uploadTab,
  activeTab,
  onTabChange,
  onStartCrawl,
}: {
  /** After text was added to the AI service. */
  onAdded: () => void;
  uploadTab: ReactNode;
  activeTab?: ContentTab;
  onTabChange?: (next: ContentTab) => void;
  /** Starts an organization-scoped website crawl (HTTP 202) and tracks it in history. */
  onStartCrawl?: (url: string) => Promise<StartWebsiteCrawlResponse>;
}) => {
  const [sectionTab, setSectionTab] = useConsoleSection("/console/knowledge");
  const tab = activeTab ?? sectionTab;
  const setTab = onTabChange ?? setSectionTab;
  const tabsId = useId();

  const tabs: { id: ContentTab; label: string; icon: typeof UploadCloud }[] = [
    { id: "upload", label: "Upload files", icon: UploadCloud },
    { id: "url", label: "Website", icon: Globe },
    { id: "text", label: "Paste text", icon: Type },
  ];

  return (
    <section
      aria-labelledby={`${tabsId}-heading`}
      className="console-glass-panel rounded-box border border-brand-ink/10 bg-white"
    >
      <div className="border-b border-brand-ink/10 px-5 pt-4">
        <h2 id={`${tabsId}-heading`} className="text-base font-semibold">
          Add content
        </h2>
        <div
          role="tablist"
          aria-label="Content type"
          className="mt-3 flex flex-wrap gap-x-1 gap-y-2"
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              id={`${tabsId}-tab-${id}`}
              role="tab"
              type="button"
              aria-selected={tab === id}
              aria-controls={`${tabsId}-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const i = tabs.findIndex((t) => t.id === tab);
                const next =
                  tabs[
                    (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) %
                      tabs.length
                  ].id;
                setTab(next);
                document.getElementById(`${tabsId}-tab-${next}`)?.focus();
              }}
              className={clsx(
                "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 whitespace-nowrap px-3 pb-2.5 text-sm font-medium transition-colors",
                tab === id
                  ? "border-primary-700 text-brand-ink"
                  : "border-transparent text-brand-ink-muted hover:text-brand-ink",
              )}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Hidden, not unmounted, on the other tabs: unmounting would cancel
          uploads in progress. */}
      <div
        role="tabpanel"
        id={`${tabsId}-panel-upload`}
        aria-labelledby={`${tabsId}-tab-upload`}
        hidden={tab !== "upload"}
        className="p-5"
      >
        {uploadTab}
      </div>
      <div
        role="tabpanel"
        id={`${tabsId}-panel-url`}
        aria-labelledby={`${tabsId}-tab-url`}
        hidden={tab !== "url"}
        className="p-5"
      >
        <WebsiteCrawlTab onStartCrawl={onStartCrawl} />
      </div>
      {tab === "text" && (
        <div
          role="tabpanel"
          id={`${tabsId}-panel-text`}
          aria-labelledby={`${tabsId}-tab-text`}
          className="p-5"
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
        `Crawl started for ${accepted.website_id}. Track live indexing progress in Crawled websites below.`,
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <label htmlFor={id} className="text-sm font-medium text-brand-ink">
        Your website URL
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          type="url"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="https://yourwebsite.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={submitting || !onStartCrawl}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={submitting || !url.trim() || !onStartCrawl}
          className={clsx(primaryButtonClass, "shrink-0 sm:w-40")}
        >
          {submitting ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Globe aria-hidden="true" className="h-4 w-4" />
          )}
          {submitting ? "Starting…" : "Crawl website"}
        </button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-brand-ink-subtle">
        Enter your site&rsquo;s root URL. Cortex will discover pages, extract
        policies and products, and index them automatically.
      </p>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-box border border-status-error-border bg-status-error-bg px-3.5 py-2.5 text-sm text-status-error-text"
        >
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-status-error"
          />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <p role="status" className="text-sm text-primary-700">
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${id}-title`}
          className="text-sm font-medium text-brand-ink-muted"
        >
          Title
        </label>
        <input
          id={`${id}-title`}
          value={title}
          maxLength={300}
          placeholder="e.g. Refund policy"
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${id}-text`}
          className="text-sm font-medium text-brand-ink-muted"
        >
          Text
        </label>
        <textarea
          id={`${id}-text`}
          value={text}
          rows={7}
          placeholder="Paste your policy, FAQ answers or product details…"
          onChange={(e) => setText(e.target.value)}
          className={clsx(inputClass, "resize-y")}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p
          id={`${id}-status`}
          role="status"
          className={clsx(
            "text-sm",
            status?.ok ? "text-primary-700" : "text-status-error-text",
          )}
        >
          {status?.text}
        </p>
        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {busy && (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          )}
          {busy ? "Adding…" : "Add text"}
        </button>
      </div>
    </form>
  );
};
