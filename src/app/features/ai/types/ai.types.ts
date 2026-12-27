/**
 * Shapes returned by the Cortex AI service (FastAPI, ~/Desktop/RAG).
 * Kept in sync with app/schemas/*.py there.
 */

export type SourceType = "file" | "url" | "text";

export interface KnowledgeSource {
  source_id: string;
  source_type: SourceType | null;
  title: string | null;
  url: string | null;
  chunks: number;
  /** Unix seconds */
  ingested_at: number | null;
}

export interface SourceListResponse {
  tenant_id: string;
  sources: KnowledgeSource[];
}

export interface IngestResponse {
  tenant_id: string;
  source_id: string;
  source_type: SourceType;
  title: string;
  chunks: number;
}

export interface ChatSource {
  index: number;
  source_id: string;
  title: string;
  url: string | null;
  page: number | null;
  chunk: number;
  score: number;
  snippet: string;
}

export interface CatalogItem {
  id: string;
  title: string;
  description: string;
  url: string | null;
  image_url: string | null;
  category: string | null;
  tags: string[];
  price: number | null;
  currency: string | null;
  available: boolean;
}

export interface ChatRecommendation {
  item: CatalogItem;
  score: number;
  reason: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/** Body of POST /api/ai/chat, forwarded to cortex-ai-infra's /policy/stream. */
export interface ChatRequestBody {
  /** The organization (uuid) whose documents answer the question. */
  organizationId: string;
  question: string;
  history: ChatTurn[];
}

/** Error body from the AI service (FastAPI) or our proxy. */
export interface AiErrorBody {
  detail?: string | { msg: string }[];
  error?: {
    code?: string;
    message?: string;
  };
}

export type WebsiteCrawlStage =
  | "pending"
  | "discovering"
  | "crawling"
  | "classifying"
  | "extracting"
  | "processing"
  | "embedding"
  | "indexing";

export type WebsiteCrawlTerminalStatus =
  | "ready"
  | "partially_ready"
  | "failed"
  | "cancelled";

export type WebsiteCrawlStatus = WebsiteCrawlStage | WebsiteCrawlTerminalStatus;

export const ACTIVE_CRAWL_STATUSES = [
  "pending",
  "queued",
  "discovering",
  "crawling",
  "classifying",
  "extracting",
  "processing",
  "embedding",
  "indexing",
  "running",
  "in_progress",
] as const;

export const TERMINAL_CRAWL_STATUSES: readonly WebsiteCrawlTerminalStatus[] = [
  "ready",
  "partially_ready",
  "failed",
  "cancelled",
] as const;

/**
 * Allowlist check: only known in-progress crawl stages should be polled.
 * Unknown, empty, or completed statuses must NOT trigger infinite polling.
 */
export function isActiveCrawlStatus(status: unknown): boolean {
  if (typeof status !== "string") return false;
  return (ACTIVE_CRAWL_STATUSES as readonly string[]).includes(
    status.trim().toLowerCase(),
  );
}

export function isTerminalCrawlStatus(
  status: string,
): status is WebsiteCrawlTerminalStatus {
  return (TERMINAL_CRAWL_STATUSES as readonly string[]).includes(
    status.trim().toLowerCase(),
  );
}

export interface AIProcessContextTurn {
  query: string;
  intent?: string | null;
}

export interface AIProcessRequest {
  message: string;
  organizationId: string;
  website_id?: string | null;
  sessionId?: string | null;
  context?: {
    turns?: AIProcessContextTurn[];
    top_k?: number;
  } | null;
}

export interface IntentResult {
  intent: "policy questions" | "recommendation system" | "agent" | null;
  canonical_intent: "policy" | "recommendation" | "agentic" | null;
  confidence: number;
  model_version: string;
  fallback_used: boolean;
  stage:
    | "rule_based"
    | "prediction_fusion"
    | "llm_fallback"
    | "clarification_needed";
  language: string;
  message: string;
  scores?: Record<string, number> | null;
  cached?: boolean;
  cached_at?: string | null;
  cache_ttl_remaining?: number | null;
}

export interface PolicySource {
  n?: number;
  node_id?: string;
  document_id?: string;
  page?: number | null;
  title?: string | null;
  section?: string | null;
  source_url?: string | null;
  text?: string;
  content?: string;
}

export interface PolicyPipelineData {
  organization_id?: string | null;
  website_id?: string | null;
  answer: string;
  sources: PolicySource[];
}

export interface RecommendationItem {
  id?: string;
  entity_id?: string;
  website_id?: string;
  entity_type?: string;
  name: string;
  description?: string | null;
  category?: string | null;
  tags?: string[];
  attributes?: Record<string, unknown>;
  relevant_attributes?: Record<string, unknown>;
  price?: { amount: number; currency: string | null; is_free: boolean } | null;
  source_url?: string | null;
  image_url?: string | null;
  image_urls?: string[];
  score?: number;
  ranking_score?: number;
  signal_scores?: Record<string, number>;
  explanation?: string | null;
}

export interface RecommendationPipelineData {
  query?: string;
  website_id?: string | null;
  recommendations: RecommendationItem[];
  total_candidates_considered?: number;
  total_after_hard_filters?: number;
  constraints_relaxed?: boolean;
  suggested_relaxations?: string[];
  message?: string | null;
  retrieval_method?: string;
  latency_ms?: number;
  warnings?: string[];
  cached?: boolean;
  cached_at?: string | null;
  cache_ttl_remaining?: number | null;
}

export interface AIProcessResponse {
  status:
    | "completed"
    | "context_required"
    | "not_implemented"
    | "clarification_needed"
    | "error";
  intent: IntentResult;
  pipeline: {
    pipeline:
      | "policy_rag_pipeline"
      | "recommendation_pipeline"
      | "agentic_pipeline"
      | "none"
      | string;
    status: string;
    implemented: boolean;
    message: string | null;
    data: PolicyPipelineData | RecommendationPipelineData | null;
  };
  crawl: Record<string, unknown> | null;
  website_id: string | null;
}

export function isPolicyPipelineData(
  data: PolicyPipelineData | RecommendationPipelineData | null | undefined,
): data is PolicyPipelineData {
  return Boolean(
    data &&
      typeof data === "object" &&
      "answer" in data &&
      typeof data.answer === "string" &&
      "sources" in data &&
      Array.isArray(data.sources),
  );
}

export function isRecommendationPipelineData(
  data: PolicyPipelineData | RecommendationPipelineData | null | undefined,
): data is RecommendationPipelineData {
  return Boolean(
    data &&
      typeof data === "object" &&
      "recommendations" in data &&
      Array.isArray(data.recommendations),
  );
}
