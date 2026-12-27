/**
 * Renders unified AI responses from `POST /api/ai/process` inside a chat
 * message: product/entity recommendation cards, policy RAG answers with
 * clickable citations, agentic notices, and clarification prompts.
 */
"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ExternalLink,
  Star,
} from "lucide-react";
import {
  Badge,
  Notice,
  textLink,
  type BadgeTone,
} from "@/app/features/console/ui/consoleUi";
import {
  isPolicyPipelineData,
  isRecommendationPipelineData,
  type AIProcessResponse,
  type PolicySource,
  type RecommendationItem,
  type RecommendationPipelineData,
} from "../types/ai.types";
import {
  extractEntityPrice,
  formatDynamicAttributes,
} from "../utils/entityAttributes";

const CitedAnswerText = ({
  text,
  sourceNumbers,
  onCite,
}: {
  text: string;
  sourceNumbers: Set<number>;
  onCite: (n: number) => void;
}) => {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const match = /^\[(\d+)\]$/.exec(part);
        const n = match ? Number(match[1]) : 0;
        if (!match || !sourceNumbers.has(n)) {
          return <Fragment key={i}>{part}</Fragment>;
        }
        return (
          <button
            key={i}
            type="button"
            onClick={() => onCite(n)}
            aria-label={`Show source ${n}`}
            className="mx-0.5 inline-flex h-4 min-w-4 -translate-y-0.5 items-center justify-center rounded-badge bg-primary-100 px-1 align-middle text-[10px] font-semibold text-primary-800 hover:bg-primary-200"
          >
            {n}
          </button>
        );
      })}
    </>
  );
};

function readNumberAttr(
  attrs: Record<string, unknown>,
  key: string,
): number | null {
  const val = attrs[key];
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export const IntentPill = ({ response }: { response: AIProcessResponse }) => {
  const { intent, pipeline, status } = response;
  const pct = Math.round((intent.confidence ?? 0) * 100);
  const canonical = intent.canonical_intent;

  let label = `Clarification · ${pct}%`;
  let tone: BadgeTone = "neutral";

  if (
    canonical === "agentic" ||
    pipeline.pipeline === "agentic_pipeline" ||
    status === "not_implemented" ||
    pipeline.implemented === false
  ) {
    label = `Agentic · Not enabled (${pct}%)`;
    tone = "info";
  } else if (
    canonical === "recommendation" ||
    pipeline.pipeline === "recommendation_pipeline"
  ) {
    label = `Recommendation · ${pct}%`;
    tone = "success";
  } else if (
    canonical === "policy" ||
    pipeline.pipeline === "policy_rag_pipeline"
  ) {
    label = `Policy · ${pct}%`;
    tone = "accent";
  }

  return <Badge tone={tone}>{label}</Badge>;
};

const RecommendationCard = ({ item }: { item: RecommendationItem }) => {
  const [imageFailed, setImageFailed] = useState(false);

  const mergedAttrs: Record<string, unknown> = {
    ...(item.attributes ?? {}),
    ...(item.relevant_attributes ?? {}),
  };
  const priceLabel = extractEntityPrice(mergedAttrs, item.price);
  const rating = readNumberAttr(mergedAttrs, "rating");
  const reviewCount = readNumberAttr(mergedAttrs, "review_count");
  const dynamicAttrs = formatDynamicAttributes(mergedAttrs, [
    "price",
    "currency",
    "is_free",
    "rating",
    "review_count",
  ]);
  const thumb = item.image_url || item.image_urls?.[0] || null;
  const matchScore =
    typeof item.score === "number"
      ? item.score
      : typeof item.ranking_score === "number"
        ? item.ranking_score
        : null;

  return (
    <li className="flex flex-col rounded-box border border-brand-ink/15 bg-white p-3.5 text-xs transition-colors hover:border-primary-700/40">
      <div className="flex items-start gap-3">
        {thumb && !imageFailed && (
          // External product images come from arbitrary website/catalog domains.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumb}
            alt={item.name}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-14 w-14 shrink-0 rounded-control border border-brand-ink/10 object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm leading-snug font-semibold text-brand-ink">
              {item.name}
            </h3>
            {priceLabel && (
              <span
                className={clsx(
                  "shrink-0 font-receipt text-xs font-semibold tabular-nums",
                  priceLabel === "Free"
                    ? "text-status-success-text"
                    : "text-primary-700",
                )}
              >
                {priceLabel}
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {item.category && <Badge tone="neutral">{item.category}</Badge>}
            {item.entity_type && (
              <Badge tone="accent">{item.entity_type}</Badge>
            )}
            {rating !== null && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-ink-muted tabular-nums">
                <Star
                  aria-hidden="true"
                  className="h-3 w-3 fill-status-warning text-status-warning"
                />
                {rating.toFixed(1)}
                {reviewCount !== null && (
                  <span className="text-brand-ink-subtle">
                    ({reviewCount.toLocaleString()})
                  </span>
                )}
              </span>
            )}
            {matchScore !== null && matchScore > 0 && matchScore <= 1 && (
              <span className="font-receipt text-[10px] text-brand-ink-subtle tabular-nums">
                {Math.round(matchScore * 100)}% match
              </span>
            )}
          </div>
        </div>
      </div>

      {item.description && (
        <p className="mt-2.5 line-clamp-3 leading-relaxed text-brand-ink-muted">
          {item.description}
        </p>
      )}

      {dynamicAttrs.length > 0 && (
        <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-1 rounded-control bg-brand-mist px-2.5 py-1.5 font-receipt text-[11px]">
          {dynamicAttrs.slice(0, 6).map((attr) => (
            <div key={attr.key} className="flex items-baseline gap-1">
              <dt className="text-brand-ink-subtle">{attr.label}:</dt>
              <dd className="font-medium text-brand-ink">{attr.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {item.explanation && (
        <p className="mt-2 rounded-control border border-brand-ink/10 bg-brand-mist px-2.5 py-1.5 text-[11px] leading-relaxed text-brand-ink">
          {item.explanation}
        </p>
      )}

      {item.source_url && (
        <div className="mt-2.5 pt-1">
          <a
            href={item.source_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline"
          >
            View details
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </a>
        </div>
      )}
    </li>
  );
};

const RecommendationSection = ({
  data,
  onSuggestionClick,
}: {
  data: RecommendationPipelineData;
  onSuggestionClick?: (text: string) => void;
}) => {
  const recs = data.recommendations ?? [];
  const ttl =
    data.cached && data.cache_ttl_remaining != null
      ? ` (${Math.max(0, Math.round(data.cache_ttl_remaining))}s)`
      : "";

  return (
    <section
      aria-label="Product recommendations"
      className="flex flex-col gap-2.5"
    >
      {recs.length > 0 ? (
        <>
          <p className="text-[15px] leading-7 text-brand-ink">
            {data.message ||
              `Here ${recs.length === 1 ? "is 1 recommendation" : `are ${recs.length} recommendations`} for you:`}
          </p>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {recs.map((item, idx) => (
              <RecommendationCard
                key={item.entity_id || item.id || `${item.name}-${idx}`}
                item={item}
              />
            ))}
          </ul>
        </>
      ) : (
        <div className="flex flex-col gap-2.5">
          <p className="text-[15px] leading-7 text-brand-ink">
            {data.message || "No matching items were found for this website."}
          </p>
          {data.suggested_relaxations &&
            data.suggested_relaxations.length > 0 && (
              <div>
                <p className="text-xs font-medium text-brand-ink-muted">
                  Try broadening your search:
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {data.suggested_relaxations.map((relaxation) => (
                    <li key={relaxation}>
                      <button
                        type="button"
                        onClick={() => onSuggestionClick?.(relaxation)}
                        disabled={!onSuggestionClick}
                        className="rounded-full border border-brand-ink/15 bg-brand-mist px-3 py-1 text-xs text-brand-ink transition-colors hover:border-primary-700/50 hover:bg-white disabled:cursor-default"
                      >
                        {relaxation}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
        </div>
      )}

      {data.warnings && data.warnings.length > 0 && (
        <Notice tone="warning">
          <ul className="list-disc pl-4 text-xs">
            {data.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </Notice>
      )}

      {(typeof data.cached === "boolean" ||
        typeof data.latency_ms === "number") && (
        <div className="flex flex-wrap items-center gap-1.5 font-receipt text-[11px] text-brand-ink-subtle">
          {typeof data.cached === "boolean" && (
            <Badge tone={data.cached ? "success" : "neutral"}>
              {data.cached ? `Cache HIT${ttl}` : "Cache MISS"}
            </Badge>
          )}
          {typeof data.latency_ms === "number" && (
            <Badge tone="neutral">{Math.round(data.latency_ms)}ms</Badge>
          )}
        </div>
      )}
    </section>
  );
};

const PolicyCitations = ({
  messageId,
  sources,
  showSources,
  onToggle,
  citedSource,
}: {
  messageId: string;
  sources: PolicySource[];
  showSources: boolean;
  onToggle: () => void;
  citedSource: number | null;
}) => (
  <div className="text-xs">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={showSources}
      aria-controls={`${messageId}-policy-sources`}
      className="inline-flex items-center gap-1.5 rounded-full border border-brand-ink/10 bg-brand-mist px-3 py-1.5 font-medium text-brand-ink-muted hover:bg-brand-wash hover:text-brand-ink"
    >
      <BookOpen aria-hidden="true" className="size-3.5" />
      {sources.length} source{sources.length === 1 ? "" : "s"}
      <ChevronDown
        aria-hidden="true"
        className={clsx(
          "h-3.5 w-3.5 transition-transform",
          showSources && "rotate-180",
        )}
      />
    </button>
    <ol
      id={`${messageId}-policy-sources`}
      hidden={!showSources}
      className="mt-2 flex flex-col gap-2"
    >
      {sources.map((s, idx) => {
        const num = s.n ?? idx + 1;
        const excerpt = s.text || s.content || "";
        return (
          <li
            key={`${num}-${s.node_id || s.document_id || idx}`}
            id={`${messageId}-source-${num}`}
            className={clsx(
              "rounded-control border bg-white px-3 py-2 transition-colors",
              citedSource === num
                ? "border-primary-700/60"
                : "border-brand-ink/10",
            )}
          >
            <div className="flex flex-wrap items-center gap-2 font-medium text-brand-ink">
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-badge bg-primary-100 px-1 text-[10px] font-semibold text-primary-800">
                {num}
              </span>
              <span className="truncate">
                {s.title || s.document_id || `Source ${num}`}
              </span>
              {s.section && (
                <span className="truncate text-brand-ink-muted">
                  · {s.section}
                </span>
              )}
              {s.page != null && (
                <span className="shrink-0 text-brand-ink-subtle">
                  p. {s.page}
                </span>
              )}
              {s.source_url && (
                <a
                  href={s.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary-700 hover:underline"
                >
                  Open source
                  <ExternalLink aria-hidden="true" className="h-3 w-3" />
                </a>
              )}
            </div>
            {excerpt && (
              <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-brand-ink-muted">
                {excerpt}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  </div>
);

export const UnifiedChatResponse = ({
  messageId,
  response,
  onSuggestionClick,
}: {
  messageId: string;
  response: AIProcessResponse;
  onSuggestionClick?: (text: string) => void;
}) => {
  const [showSources, setShowSources] = useState(false);
  const [citedSource, setCitedSource] = useState<number | null>(null);

  const cite = (n: number) => {
    setShowSources(true);
    setCitedSource(n);
    requestAnimationFrame(() => {
      const source = document.getElementById(`${messageId}-source-${n}`);
      if (!source) return;
      const smooth = window.matchMedia(
        "(prefers-reduced-motion: no-preference)",
      ).matches;
      source.scrollIntoView({
        behavior: smooth ? "smooth" : "instant",
        block: "nearest",
      });
    });
  };

  const { status, intent, pipeline } = response;

  // 1. Clarification needed
  if (
    status === "clarification_needed" ||
    (intent.canonical_intent === null &&
      intent.intent === null &&
      status !== "error")
  ) {
    return (
      <p className="text-[15px] leading-7 whitespace-pre-wrap text-brand-ink">
        {intent.message ||
          pipeline.message ||
          "Could you clarify what you are looking for?"}
      </p>
    );
  }

  // 2. Agentic / Not implemented
  if (
    intent.canonical_intent === "agentic" ||
    pipeline.pipeline === "agentic_pipeline" ||
    status === "not_implemented" ||
    pipeline.implemented === false
  ) {
    const heading =
      intent.canonical_intent === "agentic" ||
      pipeline.pipeline === "agentic_pipeline"
        ? "Agentic actions are not enabled yet"
        : "This capability is not implemented yet";
    return (
      <Notice tone="info">
        <p className="font-medium">{heading}</p>
        {pipeline.message && (
          <p className="mt-1 text-xs leading-relaxed opacity-90">
            {pipeline.message}
          </p>
        )}
      </Notice>
    );
  }

  // 3. Recommendations
  if (
    (intent.canonical_intent === "recommendation" ||
      pipeline.pipeline === "recommendation_pipeline") &&
    status === "completed" &&
    isRecommendationPipelineData(pipeline.data)
  ) {
    return (
      <RecommendationSection
        data={pipeline.data}
        onSuggestionClick={onSuggestionClick}
      />
    );
  }

  // 4. Policy RAG
  if (
    intent.canonical_intent === "policy" ||
    pipeline.pipeline === "policy_rag_pipeline"
  ) {
    if (status === "context_required") {
      return (
        <Notice tone="warning">
          <p className="font-medium">Knowledge base required</p>
          <p className="mt-1 text-xs leading-relaxed">
            {pipeline.message ||
              "Upload policy documents or crawl your website in Knowledge base first."}
          </p>
          <p className="mt-1.5 text-xs">
            Go to{" "}
            <Link href="/console/knowledge" className={textLink}>
              Knowledge base
            </Link>
            .
          </p>
        </Notice>
      );
    }

    if (status === "completed" && isPolicyPipelineData(pipeline.data)) {
      const sources = pipeline.data.sources ?? [];
      const sourceNumbers = new Set(sources.map((s, idx) => s.n ?? idx + 1));
      return (
        <div className="flex flex-col gap-2">
          <p className="text-[15px] leading-7 whitespace-pre-wrap text-brand-ink">
            <CitedAnswerText
              text={pipeline.data.answer}
              sourceNumbers={sourceNumbers}
              onCite={cite}
            />
          </p>
          {sources.length > 0 && (
            <PolicyCitations
              messageId={messageId}
              sources={sources}
              showSources={showSources}
              onToggle={() => setShowSources((v) => !v)}
              citedSource={citedSource}
            />
          )}
        </div>
      );
    }
  }

  // 5. Error
  if (status === "error") {
    return (
      <p
        role="alert"
        className="flex items-start gap-2 text-sm text-status-error-text"
      >
        <AlertTriangle
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-status-error-text"
        />
        {pipeline.message ||
          intent.message ||
          "The assistant returned an error."}
      </p>
    );
  }

  return (
    <p className="text-[15px] leading-7 whitespace-pre-wrap text-brand-ink">
      {pipeline.message || intent.message || "Response received."}
    </p>
  );
};
