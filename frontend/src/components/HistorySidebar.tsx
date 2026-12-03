"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Clock,
  History,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { fetchReportById } from "@/lib/api";
import type { ReportSummary, SwarmReport } from "@/types/swarm";

interface HistorySidebarProps {
  reports: ReportSummary[];
  loading: boolean;
  onRefresh: () => void;
  activeReportId?: string;
  layout?: "sidebar" | "grid";
}

function shortHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function HistorySidebar({
  reports,
  loading,
  onRefresh,
  activeReportId,
  layout = "grid",
}: HistorySidebarProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [pair, setPair] = useState<[SwarmReport, SwarmReport] | null>(null);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleOpenCompare = async () => {
    if (selectedIds.length !== 2) return;
    setComparing(true);
    try {
      const [a, b] = await Promise.all([
        fetchReportById(selectedIds[0]),
        fetchReportById(selectedIds[1]),
      ]);
      setPair([a, b]);
    } catch {
      // Ignore compare load failure
    } finally {
      setComparing(false);
    }
  };

  const isGrid = layout === "grid";

  return (
    <>
      <aside className="no-print liquid-glass rounded-[22px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-separator pb-3.5">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-appleBlue" />
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-labelSecondary">
                Saved Runs &amp; Benchmark Diff
              </h2>
              {isGrid && (
                <p className="mt-0.5 text-xs text-labelTertiary">
                  Open any persisted report or select 2 runs to compare scores side by side
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {reports.length >= 2 && (
              <button
                type="button"
                disabled={selectedIds.length !== 2 || comparing}
                onClick={handleOpenCompare}
                className="inline-flex items-center gap-1.5 rounded-full bg-appleBlue/15 px-3 py-1.5 text-xs font-semibold text-appleBlue ring-1 ring-appleBlue/25 transition hover:bg-appleBlue/25 disabled:opacity-40"
              >
                {comparing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                )}
                {selectedIds.length === 2
                  ? "Compare 2 Selected"
                  : `Select 2 (${selectedIds.length}/2)`}
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="liquid-inset rounded-full p-2 text-labelSecondary transition hover:text-label disabled:opacity-50"
              title="Refresh simulation history"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {reports.length === 0 ? (
          <p className="mt-4 text-xs leading-relaxed text-labelTertiary">
            No persisted reports yet. Launch a swarm to save your first evaluation.
          </p>
        ) : (
          <ul
            className={
              isGrid
                ? "mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                : "mt-3 divide-y divide-separator"
            }
          >
            {reports.map((item) => {
              const isActive = item.report_id === activeReportId;
              const isChecked = selectedIds.includes(item.report_id);
              return (
                <li
                  key={item.report_id}
                  className={
                    isGrid
                      ? `liquid-inset flex items-center gap-2.5 rounded-[16px] p-3 transition ${
                          isActive ? "ring-1 ring-appleBlue/50" : "hover:border-appleBlue/40"
                        }`
                      : "flex items-center gap-2 py-1.5 first:pt-0 last:pb-0"
                  }
                >
                  {reports.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => toggleSelect(item.report_id)}
                      aria-label={`Select ${shortHost(item.target_url)} for comparison`}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition ${
                        isChecked
                          ? "border-appleBlue bg-appleBlue text-white"
                          : "border-separator bg-elevated/70 hover:border-appleBlue/50"
                      }`}
                    >
                      {isChecked && <Check className="h-2.5 w-2.5" />}
                    </button>
                  )}

                  <Link
                    href={`/report/${item.report_id}`}
                    className={`group flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[12px] px-1.5 py-1 transition ${
                      !isGrid && isActive ? "bg-appleBlue/12" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-semibold text-label">
                          {shortHost(item.target_url)}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                            item.conversion_rate >= 50
                              ? "bg-appleGreen/15 text-appleGreen"
                              : "bg-appleRed/15 text-appleRed"
                          }`}
                        >
                          {item.conversion_rate}%
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-labelTertiary">
                        <span className="truncate">{item.audience_preset}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3" />
                          {item.load_time_ms}ms
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-labelTertiary transition group-hover:translate-x-0.5 group-hover:text-label" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {pair && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Side-by-side audit comparison"
          onClick={() => setPair(null)}
        >
          <div
            className="liquid-glass max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-[28px] bg-surface/92 p-6 backdrop-blur-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-separator pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-appleBlue">
                  Benchmark Diff
                </span>
                <h3 className="text-lg font-bold tracking-tight text-label">
                  Side-by-Side Swarm Comparison
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPair(null)}
                aria-label="Close comparison dialog"
                className="liquid-inset rounded-full p-2 text-labelSecondary hover:text-label"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {pair.map((rep, idx) => (
                <div
                  key={rep.report_id}
                  className="liquid-inset space-y-3 rounded-[18px] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-surface/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-labelSecondary">
                      Run {idx === 0 ? "A" : "B"}
                    </span>
                    {rep.diagnostic_scores && (
                      <span className="rounded-full bg-appleBlue/15 px-2.5 py-0.5 text-xs font-bold text-appleBlue">
                        Grade {rep.diagnostic_scores.overall_grade}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="truncate text-sm font-semibold text-label">
                      {shortHost(rep.target_url)}
                    </div>
                    <div className="truncate text-xs text-labelSecondary">
                      {rep.audience_preset} · {rep.load_time_ms}ms load
                    </div>
                  </div>

                  <div className="rounded-[12px] bg-surface/75 p-3">
                    <div className="text-[10px] font-semibold uppercase text-labelTertiary">
                      Simulated Conversion
                    </div>
                    <div className="mt-0.5 text-2xl font-bold text-label tabular-nums">
                      {rep.conversion_rate}%{" "}
                      <span className="text-xs font-normal text-labelSecondary">
                        ({rep.funnel_counts.converted}/{rep.funnel_counts.landed})
                      </span>
                    </div>
                  </div>

                  {rep.diagnostic_scores && (
                    <div className="space-y-1.5 text-xs tabular-nums">
                      {[
                        ["Clarity", rep.diagnostic_scores.clarity],
                        ["Trust", rep.diagnostic_scores.trust],
                        ["Pricing / CTA", rep.diagnostic_scores.pricing_cta],
                        ["Mobile UX", rep.diagnostic_scores.mobile_ux],
                        ["Speed", rep.diagnostic_scores.speed_vitals],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between">
                          <span className="text-labelSecondary">{k}</span>
                          <span className="font-mono font-semibold text-label">{v}/100</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-separator pt-2.5 text-xs text-labelSecondary">
                    <strong className="text-label">#1 Fix:</strong>{" "}
                    {rep.recommendations[0]?.area || "N/A"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
