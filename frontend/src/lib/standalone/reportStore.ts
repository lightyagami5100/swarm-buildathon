import type { ReportSummary, SwarmReport } from "@/types/swarm";

const MAX_REPORTS = 30;

declare global {
  // eslint-disable-next-line no-var
  var __SWARM_REPORT_STORE__: Map<string, SwarmReport> | undefined;
}

function getStore(): Map<string, SwarmReport> {
  if (!globalThis.__SWARM_REPORT_STORE__) {
    globalThis.__SWARM_REPORT_STORE__ = new Map<string, SwarmReport>();
  }
  return globalThis.__SWARM_REPORT_STORE__;
}

export function saveReportStandalone(report: SwarmReport): void {
  const store = getStore();
  if (store.has(report.report_id)) {
    store.delete(report.report_id);
  }
  store.set(report.report_id, report);

  while (store.size > MAX_REPORTS) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) {
      store.delete(oldestKey);
    } else {
      break;
    }
  }
}

export function getReportStandalone(reportId: string): SwarmReport | null {
  return getStore().get(reportId) ?? null;
}

export function listReportsStandalone(limit = 10): ReportSummary[] {
  const all = Array.from(getStore().values()).reverse().slice(0, limit);
  return all.map((r) => ({
    report_id: r.report_id,
    target_url: r.target_url,
    audience_preset: r.audience_preset,
    capture_mode: r.capture_mode,
    simulation_mode: r.simulation_mode,
    conversion_rate: r.conversion_rate,
    load_time_ms: r.load_time_ms,
    page_title: r.page_title,
    created_at: r.created_at,
  }));
}

