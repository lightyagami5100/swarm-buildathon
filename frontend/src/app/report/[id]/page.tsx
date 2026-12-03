"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Radar } from "lucide-react";
import { SwarmWorkspace } from "@/components/SwarmWorkspace";
import { ThemeToggle } from "@/components/ThemeToggle";
import { fetchReportById } from "@/lib/api";
import type { SwarmReport } from "@/types/swarm";

export default function ShareableReportPage() {
  const params = useParams<{ id: string }>();
  const reportId = params?.id;

  const [report, setReport] = useState<SwarmReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reportId) return;
    setLoading(true);
    fetchReportById(reportId)
      .then((data) => {
        setReport(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load report.");
      })
      .finally(() => setLoading(false));
  }, [reportId]);

  return (
    <div className="min-h-screen">
      <nav className="no-print liquid-glass-nav sticky top-0 z-30">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="liquid-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-label transition hover:border-appleBlue/40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Command Center
            </Link>
            <div className="flex items-center gap-2">
              <div className="liquid-cta flex h-8 w-8 items-center justify-center rounded-[10px] text-white">
                <Radar className="h-3.5 w-3.5" />
              </div>
              <div>
                <h1 className="text-sm font-semibold tracking-tight text-label">
                  Persisted Swarm Report
                </h1>
                <p className="font-mono text-[11px] text-labelTertiary">ID · {reportId}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {report && (
              <a
                href={report.target_url}
                target="_blank"
                rel="noreferrer"
                className="liquid-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-appleBlue transition hover:border-appleBlue/40"
              >
                <span className="max-w-[220px] truncate">{report.target_url}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            )}
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8">
        {loading ? (
          <div className="liquid-glass rounded-[22px] p-12 text-center text-sm text-labelSecondary">
            Loading persisted simulation report...
          </div>
        ) : error ? (
          <div className="liquid-glass rounded-[22px] border border-appleRed/30 p-8 text-center">
            <p className="text-sm font-semibold text-appleRed">{error}</p>
            <Link
              href="/"
              className="liquid-cta mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold text-white"
            >
              Return to Command Center
            </Link>
          </div>
        ) : report ? (
          <SwarmWorkspace
            isRunning={false}
            statusMessage={null}
            capture={null}
            traces={report.persona_traces}
            report={report}
            targetSwarmSize={report.swarm_size}
            showHistoryTab={false}
          />
        ) : null}
      </main>
    </div>
  );
}
