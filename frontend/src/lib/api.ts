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

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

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
    const res = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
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
  const res = await fetch(`${API_BASE_URL}/api/reports`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch history (${res.status})`);
  }
  return (await res.json()) as ReportSummary[];
}

export async function fetchReportById(reportId: string): Promise<SwarmReport> {
  const res = await fetch(`${API_BASE_URL}/api/reports/${encodeURIComponent(reportId)}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(res.status === 404 ? "Report not found." : `Failed to load report (${res.status})`);
  }
  return (await res.json()) as SwarmReport;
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
    case "report_complete":
      handlers.onReportComplete?.(parsed as SwarmReport);
      break;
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


