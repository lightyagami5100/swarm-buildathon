import type {
  CaptureReadyPayload,
  InterviewRequest,
  InterviewResponse,
  PersonaTrace,
  ReportSummary,
  SimulateRequest,
  StatusPayload,
  StreamErrorPayload,
  SwarmReport,
} from "@/types/swarm";

// Empty string defaults to same-origin Next.js App Router API routes (/api/*),
// so Vercel deployments work standalone without requiring a separate backend.
// Set NEXT_PUBLIC_API_URL (e.g. http://localhost:8000 or Cloud Run URL) to use FastAPI.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "") || "";

const REPORT_CACHE_KEY = "swarm-reports-cache-v1";
const MAX_CACHED_REPORTS = 12;

function readCachedReports(): SwarmReport[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REPORT_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SwarmReport[]) : [];
  } catch {
    return [];
  }
}

function cacheReportLocally(report: SwarmReport): void {
  if (typeof window === "undefined") return;
  const existing = readCachedReports().filter((r) => r.report_id !== report.report_id);
  const next = [report, ...existing].slice(0, MAX_CACHED_REPORTS);

  try {
    window.localStorage.setItem(REPORT_CACHE_KEY, JSON.stringify(next));
  } catch {
    // If screenshots exceed localStorage quota, cache a lightweight copy without base64 images
    try {
      const compact = next.map((r) => ({
        ...r,
        desktop_screenshot_b64: null,
        desktop_scroll_screenshot_b64: null,
        mobile_screenshot_b64: null,
      }));
      window.localStorage.setItem(REPORT_CACHE_KEY, JSON.stringify(compact));
    } catch {
      // Storage unavailable
    }
  }
}

function toSummary(r: SwarmReport): ReportSummary {
  return {
    report_id: r.report_id,
    target_url: r.target_url,
    audience_preset: r.audience_preset,
    capture_mode: r.capture_mode,
    simulation_mode: r.simulation_mode,
    conversion_rate: r.conversion_rate,
    load_time_ms: r.load_time_ms,
    page_title: r.page_title,
    created_at: r.created_at,
  };
}

export interface StreamHandlers {
  onStatus?: (data: StatusPayload) => void;
  onCaptureReady?: (data: CaptureReadyPayload) => void;
  onPersonaResult?: (data: PersonaTrace) => void;
  onReportComplete?: (data: SwarmReport) => void;
  onError?: (data: StreamErrorPayload) => void;
}

export async function checkBackendHealth(): Promise<{
  status: string;
  gemini_configured: boolean;
} | null> {
  try {
    const healthUrl = API_BASE_URL ? `${API_BASE_URL}/health` : "/api/health";
    const res = await fetch(healthUrl, { cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json()) as { status: string; gemini_configured?: string };
    return {
      status: json.status,
      gemini_configured: json.gemini_configured === "true",
    };
  } catch {
    return null;
  }
}

export async function fetchReports(): Promise<ReportSummary[]> {
  let remote: ReportSummary[] = [];
  try {
    const res = await fetch(`${API_BASE_URL}/api/reports`, { cache: "no-store" });
    if (res.ok) {
      remote = (await res.json()) as ReportSummary[];
    }
  } catch {
    // Fall back to local cache
  }

  const cached = readCachedReports().map(toSummary);
  const byId = new Map<string, ReportSummary>();
  for (const item of [...remote, ...cached]) {
    if (!byId.has(item.report_id)) {
      byId.set(item.report_id, item);
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 12);
}

export async function fetchReportById(reportId: string): Promise<SwarmReport> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/reports/${encodeURIComponent(reportId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const report = (await res.json()) as SwarmReport;
      cacheReportLocally(report);
      return report;
    }
  } catch {
    // Fall back to local cache below
  }

  const cached = readCachedReports().find((r) => r.report_id === reportId);
  if (cached) {
    return cached;
  }

  throw new Error("Report not found.");
}

function dispatchSseBlock(block: string, handlers: StreamHandlers): void {
  const trimmed = block.trim();
  if (!trimmed) return;

  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of trimmed.split(/\r?\n/)) {
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return;
  const rawJson = dataLines.join("\n");
  const parsed = JSON.parse(rawJson);

  switch (eventName) {
    case "status":
      handlers.onStatus?.(parsed as StatusPayload);
      break;
    case "capture_ready":
      handlers.onCaptureReady?.(parsed as CaptureReadyPayload);
      break;
    case "persona_result":
      handlers.onPersonaResult?.(parsed as PersonaTrace);
      break;
    case "report_complete": {
      const report = parsed as SwarmReport;
      cacheReportLocally(report);
      handlers.onReportComplete?.(report);
      break;
    }
    case "error":
      handlers.onError?.(parsed as StreamErrorPayload);
      break;
    default:
      break;
  }
}

export async function streamSimulation(
  payload: SimulateRequest,
  handlers: StreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/simulate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status} starting simulation`);
  }

  if (!response.body) {
    throw new Error("Streaming response body is unavailable.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      dispatchSseBlock(part, handlers);
    }
  }

  if (buffer.trim()) {
    dispatchSseBlock(buffer, handlers);
  }
}

export async function askPersonaInterview(
  payload: InterviewRequest
): Promise<InterviewResponse> {
  const res = await fetch(`${API_BASE_URL}/api/interview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Interview request failed (${res.status})`);
  }
  return (await res.json()) as InterviewResponse;
}
