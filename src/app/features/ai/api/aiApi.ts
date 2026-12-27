/**
 * Browser-side calls to our own /api/ai/* route handlers (which forward to
 * the AI service with the API key). Never call the AI service directly.
 */

import type {
  AiErrorBody,
  AIProcessRequest,
  AIProcessResponse,
  ChatRecommendation,
  ChatRequestBody,
  ChatSource,
  IngestResponse,
  KnowledgeSource,
  SourceListResponse,
} from "../types/ai.types";
import { refreshSession } from "@/app/shared/utils/API/apiClient";
import { redirectToLoginOnUnauthorized } from "@/app/shared/utils/API/sessionRedirect";

export class AiApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AiApiError";
  }
}

const FALLBACK_MESSAGES: Record<number, string> = {
  401: "Your session has ended. Please sign in again.",
  413: "That file is too large (max 20 MB).",
  503: "The AI service is unavailable right now. Please try again shortly.",
};

async function toError(response: Response): Promise<AiApiError> {
  let message =
    FALLBACK_MESSAGES[response.status] ??
    `Request failed (${response.status}).`;
  try {
    const body = (await response.json()) as AiErrorBody;
    if (typeof body.detail === "string") message = body.detail;
    else if (Array.isArray(body.detail) && body.detail[0]?.msg)
      message = body.detail[0].msg;
  } catch {
    // keep the fallback message
  }
  return new AiApiError(message, response.status);
}

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch {
    throw new AiApiError(
      "Network error. Check your connection and try again.",
      0,
    );
  }
  if (!response.ok) throw await toError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

// ── Knowledge base ─────────────────────────────────────────────────

export async function listSources(): Promise<KnowledgeSource[]> {
  const data = await request<SourceListResponse>("/api/ai/sources", {
    cache: "no-store",
  });
  return data.sources;
}

export function uploadDocument(file: File): Promise<IngestResponse> {
  const form = new FormData();
  form.set("file", file);
  return request<IngestResponse>("/api/ai/documents", {
    method: "POST",
    body: form,
  });
}

export function addUrl(url: string): Promise<IngestResponse> {
  return request<IngestResponse>("/api/ai/urls", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
}

export function addText(title: string, text: string): Promise<IngestResponse> {
  return request<IngestResponse>("/api/ai/documents/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, text }),
  });
}

export function deleteSource(sourceId: string): Promise<void> {
  return request<void>(`/api/ai/sources/${encodeURIComponent(sourceId)}`, {
    method: "DELETE",
  });
}

// ── Website / Unified AI Chat (/api/ai/process → /api/v1/ai/process) ──

const createRequestId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const postProcess = (
  body: AIProcessRequest,
  requestId: string,
  signal?: AbortSignal,
): Promise<Response> =>
  fetch("/api/ai/process", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Request-ID": requestId,
    },
    body: JSON.stringify(body),
    signal,
  });

/**
 * Sends a website-scoped or unified chat turn through `POST /api/ai/process`.
 * Refreshes once on 401 and immediately redirects to login if unauthorized.
 */
export async function processChat(
  body: AIProcessRequest,
  signal?: AbortSignal,
): Promise<AIProcessResponse> {
  const requestId = createRequestId();
  let response: Response;
  try {
    response = await postProcess(body, requestId, signal);
    if (response.status === 401) {
      const refreshed = await refreshSession().then(
        () => true,
        () => false,
      );
      if (refreshed) response = await postProcess(body, requestId, signal);
    }
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new AiApiError(
      "Network error. Check your connection and try again.",
      0,
    );
  }
  if (!response.ok) {
    if (response.status === 401) redirectToLoginOnUnauthorized();
    throw await toError(response);
  }
  return (await response.json()) as AIProcessResponse;
}

// ── Chat (Server-Sent Events) ──────────────────────────────────────

export interface ChatStreamHandlers {
  onSources: (sources: ChatSource[]) => void;
  onToken: (text: string) => void;
  onRecommendations: (recs: ChatRecommendation[]) => void;
  onDone: (info: { grounded: boolean }) => void;
}

const postChat = (
  body: ChatRequestBody,
  signal?: AbortSignal,
): Promise<Response> =>
  fetch("/api/ai/chat", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

const CUT_OFF = "The answer was cut off. Please try again.";

/**
 * Sends a question and calls the handlers as events arrive.
 * Resolves when the stream ends; rejects with AiApiError on failure.
 * The route checks the session's membership, so a 401 refreshes the
 * session once and retries, like apiRequest's `auth: true`.
 */
export async function streamChat(
  body: ChatRequestBody,
  handlers: ChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await postChat(body, signal);
    if (response.status === 401) {
      // A failed refresh leaves the 401 below to report the ended session.
      const refreshed = await refreshSession().then(
        () => true,
        () => false,
      );
      if (refreshed) response = await postChat(body, signal);
    }
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new AiApiError(
      "Network error. Check your connection and try again.",
      0,
    );
  }
  if (!response.ok || !response.body) {
    if (response.status === 401) redirectToLoginOnUnauthorized();
    throw await toError(response);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const dispatch = (block: string) => {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:"))
        dataLines.push(line.slice(5).trimStart());
    }
    if (!dataLines.length) return;
    let data;
    try {
      data = JSON.parse(dataLines.join("\n"));
    } catch {
      throw new AiApiError("The assistant sent an unreadable answer.", 502);
    }
    switch (event) {
      case "sources":
        handlers.onSources(Array.isArray(data) ? data : []);
        break;
      case "token":
        handlers.onToken(typeof data?.text === "string" ? data.text : "");
        break;
      case "recommendations":
        handlers.onRecommendations(Array.isArray(data) ? data : []);
        break;
      case "done":
        finished = true;
        // cortex-ai-infra sends `{}`: grounded stays unknown, not false.
        handlers.onDone({ grounded: data?.grounded });
        break;
      case "error":
        throw new AiApiError(
          typeof data?.detail === "string"
            ? data.detail
            : "The assistant couldn't finish its answer.",
          502,
        );
    }
  };

  // Splits the buffer into complete events (separated by a blank line).
  const drain = () => {
    let boundary: number;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      if (block.trim()) dispatch(block);
    }
  };

  try {
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (error) {
        if ((error as Error).name === "AbortError") throw error;
        throw new AiApiError(CUT_OFF, 0);
      }
      // SSE allows \r\n line endings; normalise so one parser handles both.
      buffer += decoder
        .decode(chunk.value, { stream: !chunk.done })
        .replace(/\r\n?/g, "\n");
      if (chunk.done) break;
      drain();
    }
    drain();
    if (buffer.trim()) dispatch(buffer);
    // The stream closed without `done`: the connection dropped mid-answer.
    if (!finished) throw new AiApiError(CUT_OFF, 502);
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  }
}
