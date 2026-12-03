"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUp,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  Code,
  Download,
  FlaskConical,
  Globe,
  History,
  Layers,
  Loader2,
  Monitor,
  Play,
  Printer,
  Share2,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Timer,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
} from "lucide-react";
import { BentoCard, BentoVariant } from "@/components/BentoCard";
import { DiagnosticScorecard } from "@/components/DiagnosticScorecard";
import { FixCard } from "@/components/FixCard";
import { FunnelChart } from "@/components/FunnelChart";
import { HistorySidebar } from "@/components/HistorySidebar";
import { PersonaCard } from "@/components/PersonaCard";
import { PersonaInterviewDrawer } from "@/components/PersonaInterviewDrawer";
import { RevenueLiftCalculator } from "@/components/RevenueLiftCalculator";
import type {
  AudiencePreset,
  CaptureReadyPayload,
  ConversionGoal,
  FunnelCounts,
  MarketContext,
  PersonaRosterItem,
  PersonaTrace,
  ReportSummary,
  StatusPayload,
  SwarmReport,
} from "@/types/swarm";

export interface ShowcaseScenario {
  title: string;
  subtitle: string;
  badge: string;
  variant: BentoVariant;
  url: string;
  preset: AudiencePreset;
  goal: ConversionGoal;
  market: MarketContext;
}

const DEFAULT_SHOWCASE: ShowcaseScenario[] = [
  {
    title: "PulseFlow",
    subtitle: "AI SaaS · Vague hero & sales gate",
    badge: "SaaS Trap",
    variant: "lavender",
    url: "demo://saas-landing",
    preset: "saas_buyers",
    goal: "signup",
    market: "global",
  },
  {
    title: "Kora Audio",
    subtitle: "D2C Store · Hidden delivery ETA",
    badge: "E-Commerce",
    variant: "peach",
    url: "demo://ecommerce-store",
    preset: "ecommerce",
    goal: "purchase",
    market: "global",
  },
  {
    title: "ZarFlow",
    subtitle: "PK Fintech · USD/PKR exporter flow",
    badge: "PK Fintech",
    variant: "mint",
    url: "demo://fintech-app",
    preset: "pakistan_smb",
    goal: "signup",
    market: "pakistan",
  },
  {
    title: "VectorMesh",
    subtitle: "DevTools · Vector + SQL benchmarks",
    badge: "DevTools",
    variant: "butter",
    url: "demo://devtool-docs",
    preset: "devtools",
    goal: "signup",
    market: "global",
  },
];

const AVATAR_TONES = [
  "bg-[#EBE4FA] text-[#191626]",
  "bg-[#FCD5B4] text-[#241710]",
  "bg-[#9FE4C8] text-[#0F241C]",
  "bg-[#FCE998] text-[#241F0C]",
];

interface SwarmWorkspaceProps {
  isRunning: boolean;
  activeStep?: StatusPayload["step"] | null;
  statusMessage: string | null;
  capture: CaptureReadyPayload | null;
  roster?: PersonaRosterItem[];
  traces: PersonaTrace[];
  report: SwarmReport | null;
  targetSwarmSize?: number;
  baselineCvr?: number | null;
  activeWhatIf?: string | null;
  demoMode?: boolean;
  history?: ReportSummary[];
  loadingHistory?: boolean;
  showHistoryTab?: boolean;
  onRefreshHistory?: () => void;
  onTestWhatIf?: (suggestedFix: string) => void;
  onLaunchScenario?: (scenario: ShowcaseScenario) => void;
}

type PersonaFilter = "all" | "CONVERTED" | "BOUNCED";
type WorkspaceTab = "live" | "diagnostics" | "fixes" | "history";

function toScreenshotSrc(raw?: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("data:")) return raw;
  return `data:image/jpeg;base64,${raw}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function computeLiveFunnel(traces: PersonaTrace[]): {
  conversionRate: number;
  counts: FunnelCounts;
} {
  const landed = traces.length;
  if (landed === 0) {
    return {
      conversionRate: 0,
      counts: { landed: 0, passed_hero: 0, passed_trust: 0, converted: 0 },
    };
  }
  const bouncedHero = traces.filter(
    (t) => t.status === "BOUNCED" && t.bounce_stage === "hero"
  ).length;
  const bouncedTrust = traces.filter(
    (t) => t.status === "BOUNCED" && t.bounce_stage === "navigation_trust"
  ).length;
  const converted = traces.filter((t) => t.status === "CONVERTED").length;
  const passedHero = Math.max(0, landed - bouncedHero);
  const passedTrust = Math.max(0, passedHero - bouncedTrust);
  return {
    conversionRate: Math.round((converted / landed) * 1000) / 10,
    counts: {
      landed,
      passed_hero: passedHero,
      passed_trust: passedTrust,
      converted,
    },
  };
}

function buildMarkdownAudit(report: SwarmReport): string {
  const total = report.funnel_counts.landed || report.swarm_size || 10;
  const scores = report.diagnostic_scores;
  const lines = [
    `# Synthetic User Swarm Conversion Audit`,
    `- **Target URL:** ${report.target_url}`,
    `- **Audience:** ${report.audience_preset}`,
    `- **Capture Mode:** ${report.capture_mode} (${report.load_time_ms} ms)`,
    `- **Simulation Mode:** ${report.simulation_mode}`,
    `- **Simulated Conversion Rate:** ${report.conversion_rate}% (${report.funnel_counts.converted}/${total})`,
    scores
      ? `- **5-Axis UX Grade:** ${scores.overall_grade} (Clarity ${scores.clarity}, Trust ${scores.trust}, Pricing ${scores.pricing_cta}, Mobile ${scores.mobile_ux}, Speed ${scores.speed_vitals})`
      : "",
    ``,
    `## Executive Summary`,
    report.executive_summary,
    ``,
    `## Top 3 Conversion Killers & Fixes`,
    ...report.recommendations.flatMap((rec, idx) => [
      `### ${idx + 1}. [${rec.priority}] ${rec.area} (${rec.affected_personas_count}/${total} impacted)`,
      rec.issue_summary,
      `- **Before:** ${rec.before_example}`,
      `- **After:** ${rec.after_suggestion}`,
      rec.code_snippet ? `\n\`\`\`jsx\n${rec.code_snippet}\n\`\`\`` : "",
      ``,
    ]),
    `## Persona Traces`,
    ...report.persona_traces.map(
      (t) =>
        `- **${t.persona_name}** (${t.persona_role}, ${t.device}) — **${t.status}**` +
        (t.bounce_stage ? ` @ ${t.bounce_stage}` : "") +
        ` (${t.sentiment_score}/10): "${t.raw_thought}" | Friction: ${t.friction_point}`
    ),
  ].filter(Boolean);
  return lines.join("\n");
}

export function SwarmWorkspace({
  isRunning,
  activeStep = null,
  statusMessage,
  capture,
  roster = [],
  traces,
  report,
  targetSwarmSize = 10,
  baselineCvr = null,
  activeWhatIf = null,
  demoMode = false,
  history = [],
  loadingHistory = false,
  showHistoryTab = true,
  onRefreshHistory,
  onTestWhatIf,
  onLaunchScenario,
}: SwarmWorkspaceProps) {
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("live");
  const [viewportTab, setViewportTab] = useState<"desktop" | "scroll" | "mobile">("desktop");
  const [filter, setFilter] = useState<PersonaFilter>("all");
  const [copiedLink, setCopiedLink] = useState(false);
  const [interviewTarget, setInterviewTarget] = useState<PersonaTrace | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (isRunning) {
      setWorkspaceTab("live");
    }
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning) return;
    setElapsedMs(0);
    const start = performance.now();
    const id = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - start));
    }, 100);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const expectedCount = report?.swarm_size ?? (roster.length || targetSwarmSize);

  const liveMetrics = useMemo(() => {
    if (report) {
      return {
        conversionRate: report.conversion_rate,
        counts: report.funnel_counts,
      };
    }
    return computeLiveFunnel(traces);
  }, [report, traces]);

  const primaryDropOff = useMemo(() => {
    const counts = liveMetrics.counts;
    const dropHero = Math.max(0, counts.landed - counts.passed_hero);
    const dropTrust = Math.max(0, counts.passed_hero - counts.passed_trust);
    const dropPrice = Math.max(0, counts.passed_trust - counts.converted);
    const candidates = [
      { label: "Hero Clarity", drop: dropHero },
      { label: "Trust & Nav", drop: dropTrust },
      { label: "Pricing & CTA", drop: dropPrice },
    ].sort((a, b) => b.drop - a.drop);
    if (candidates[0].drop === 0) {
      return { stage: traces.length ? "None" : "Pending", drop: 0 };
    }
    return { stage: candidates[0].label, drop: candidates[0].drop };
  }, [liveMetrics.counts, traces.length]);

  const deviceSplit = useMemo(() => {
    const desktop = traces.filter((t) => t.device === "desktop");
    const mobile = traces.filter((t) => t.device === "mobile");
    const desktopConv = desktop.filter((t) => t.status === "CONVERTED").length;
    const mobileConv = mobile.filter((t) => t.status === "CONVERTED").length;
    return {
      desktopTotal: desktop.length,
      desktopConv,
      desktopPct: desktop.length ? Math.round((desktopConv / desktop.length) * 100) : 0,
      mobileTotal: mobile.length,
      mobileConv,
      mobilePct: mobile.length ? Math.round((mobileConv / mobile.length) * 100) : 0,
    };
  }, [traces]);

  const traceById = useMemo(() => {
    const map = new Map<string, PersonaTrace>();
    for (const t of traces) {
      map.set(t.persona_id, t);
    }
    return map;
  }, [traces]);

  const avatarRoster = useMemo(() => {
    if (roster.length > 0) return roster;
    return traces.map((t) => ({
      persona_id: t.persona_id,
      persona_name: t.persona_name,
      persona_role: t.persona_role,
      device: t.device,
      patience: t.patience,
    }));
  }, [roster, traces]);

  const pendingRoster = useMemo(() => {
    if (!isRunning || roster.length === 0) return [];
    return roster.filter((r) => !traceById.has(r.persona_id));
  }, [isRunning, roster, traceById]);

  const filteredTraces = useMemo(() => {
    if (filter === "all") return traces;
    return traces.filter((t) => t.status === filter);
  }, [traces, filter]);

  const activeDesktopImg = toScreenshotSrc(
    capture?.desktop_screenshot_b64 ?? report?.desktop_screenshot_b64
  );
  const activeScrollImg = toScreenshotSrc(
    capture?.desktop_scroll_screenshot_b64 ?? report?.desktop_scroll_screenshot_b64
  );
  const activeMobileImg = toScreenshotSrc(
    capture?.mobile_screenshot_b64 ?? report?.mobile_screenshot_b64
  );
  const activeCaptureMode = capture?.capture_mode ?? report?.capture_mode;
  const activeLoadMs = capture?.load_time_ms ?? report?.load_time_ms;
  const activeUrl = capture?.final_url || report?.target_url || "preview.local";
  const activeTitle = capture?.page_title || report?.page_title || activeUrl;
  const activeH1s = capture?.h1_headings ?? report?.h1_headings ?? [];
  const activeCtas = capture?.ctas ?? report?.ctas ?? [];
  const activePricing = capture?.pricing_snippets ?? report?.pricing_snippets ?? [];
  const activeTrust = capture?.trust_signals ?? report?.trust_signals ?? [];
  const activeErrors = capture?.console_errors ?? report?.console_errors ?? [];

  const cvrDelta = useMemo(() => {
    if (baselineCvr === null || !activeWhatIf || traces.length === 0) return null;
    const currentCvr = report ? report.conversion_rate : liveMetrics.conversionRate;
    return Math.round((currentCvr - baselineCvr) * 10) / 10;
  }, [baselineCvr, activeWhatIf, traces.length, report, liveMetrics.conversionRate]);

  const handleCopyShareLink = async () => {
    if (!report) return;
    const shareUrl = `${window.location.origin}/report/${report.report_id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const md = buildMarkdownAudit(report);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `swarm-audit-${report.report_id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stepOrder = ["capturing", "personas", "synthesizing"] as const;
  const currentStepIdx = activeStep ? stepOrder.indexOf(activeStep) : report ? 3 : -1;
  const finalDurationSec = report?.total_duration_ms
    ? (report.total_duration_ms / 1000).toFixed(1)
    : (elapsedMs / 1000).toFixed(1);

  const isIdleShowcase = !isRunning && traces.length === 0 && !report;

  return (
    <div className="space-y-6">
      {/* Top 4-Column Apple Studio Pastel / iOS Refractive Bento Strip */}
      {isIdleShowcase && onLaunchScenario ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-label">
                Quick Benchmark Playbook
              </h2>
              <p className="text-xs text-labelSecondary">
                Pick a curated scenario card below or enter any live URL above
              </p>
            </div>
            <div className="liquid-inset hidden items-center gap-3 rounded-full px-3.5 py-1.5 text-[11px] font-medium text-labelSecondary md:inline-flex">
              <span>1. Single Capture</span>
              <span className="opacity-40">·</span>
              <span>2. Parallel Swarm</span>
              <span className="opacity-40">·</span>
              <span>3. Interview &amp; Fix</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {DEFAULT_SHOWCASE.map((sc) => (
              <BentoCard
                key={sc.url}
                variant={sc.variant}
                eyebrow={sc.badge}
                sublabel={sc.subtitle}
                value={sc.title}
                onClick={() => onLaunchScenario(sc)}
                footerLeft={<span className="font-mono text-[10px]">{sc.url}</span>}
                footerRight={
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/15 transition group-hover:scale-105">
                    <Play className="h-3 w-3 fill-current" />
                  </span>
                }
              />
            ))}
          </div>
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <BentoCard
            variant="lavender"
            eyebrow="Conversion Rate"
            sublabel="Simulated buyer checkout"
            value={`${liveMetrics.conversionRate}%`}
            footerLeft={`${liveMetrics.counts.converted}/${liveMetrics.counts.landed || expectedCount} converted`}
            footerRight={
              report?.simulation_mode === "demo" ? (
                <span className="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">Demo</span>
              ) : null
            }
          />
          <BentoCard
            variant="peach"
            eyebrow="Primary Drop-Off"
            sublabel="Highest friction stage"
            value={primaryDropOff.stage}
            footerLeft={
              primaryDropOff.drop > 0
                ? `-${primaryDropOff.drop} personas bounced`
                : "Evaluating funnel"
            }
          />
          <BentoCard
            variant="mint"
            eyebrow="UX Health Grade"
            sublabel="5-Axis Retention Audit"
            value={
              report?.diagnostic_scores
                ? `Grade ${report.diagnostic_scores.overall_grade}`
                : isRunning
                  ? "Scoring…"
                  : "Pending"
            }
            footerLeft={
              report?.diagnostic_scores
                ? `Clarity ${report.diagnostic_scores.clarity} · Trust ${report.diagnostic_scores.trust}`
                : "Clarity · Trust · Speed"
            }
          />
          <BentoCard
            variant="butter"
            eyebrow="Page Load Speed"
            sublabel={
              activeCaptureMode === "playwright"
                ? "Visual Chromium Capture"
                : activeCaptureMode === "html_fallback"
                  ? "DOM Fallback Capture"
                  : "Stage 1 Telemetry"
            }
            value={activeLoadMs !== undefined ? `${activeLoadMs} ms` : "…"}
            footerLeft={`Swarm time: ${
              isRunning ? `${(elapsedMs / 1000).toFixed(1)}s` : `${finalDurationSec}s`
            }`}
          />
        </section>
      )}

      {/* Live 3-Stage Pipeline Progress & Stopwatch */}
      {(isRunning || report) && (
        <div className="liquid-glass rounded-[22px] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                { key: "capturing", label: "1. Single Capture" },
                { key: "personas", label: `2. ${expectedCount}× Gemini Swarm` },
                { key: "synthesizing", label: "3. CRO Synthesis" },
              ].map((s, idx) => {
                const done = currentStepIdx > idx || Boolean(report);
                const current = isRunning && currentStepIdx === idx;
                return (
                  <React.Fragment key={s.key}>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                        done
                          ? "bg-appleGreen/15 text-appleGreen ring-1 ring-appleGreen/25"
                          : current
                            ? "bg-appleBlue/15 text-appleBlue ring-1 ring-appleBlue/30"
                            : "liquid-inset text-labelTertiary"
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : current ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      {s.label}
                    </span>
                    {idx < 2 && <span className="text-labelTertiary">→</span>}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              {statusMessage && (
                <span className="hidden max-w-xs truncate text-labelSecondary md:inline">
                  {statusMessage}
                </span>
              )}
              <span className="liquid-inset inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-label tabular-nums">
                <Timer className="h-3 w-3 text-appleBlue" />
                {isRunning ? `${(elapsedMs / 1000).toFixed(1)}s` : `${finalDurationSec}s total`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* What-If Baseline vs Rewrite Comparison Banner */}
      {baselineCvr !== null && activeWhatIf && (
        <div className="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-appleBlue/35 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-appleBlue/15 text-appleBlue">
              <FlaskConical className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-appleBlue">
                What-If A/B Comparison
              </div>
              <p className="line-clamp-1 text-xs text-labelSecondary">{activeWhatIf}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
            <div className="liquid-inset rounded-full px-3 py-1 text-labelSecondary">
              Baseline <span className="font-semibold text-label">{baselineCvr}%</span>
            </div>
            <ArrowUpRight className="h-3.5 w-3.5 text-labelTertiary" />
            <div className="liquid-inset rounded-full px-3 py-1 text-labelSecondary">
              With Fix{" "}
              <span className="font-semibold text-label">{liveMetrics.conversionRate}%</span>
            </div>
            {cvrDelta !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                  cvrDelta > 0
                    ? "bg-appleGreen/15 text-appleGreen ring-1 ring-appleGreen/25"
                    : cvrDelta < 0
                      ? "bg-appleRed/15 text-appleRed ring-1 ring-appleRed/25"
                      : "liquid-inset text-labelSecondary"
                }`}
              >
                {cvrDelta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : cvrDelta < 0 ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : null}
                {cvrDelta > 0 ? `+${cvrDelta}% lift` : `${cvrDelta}% change`}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Clear 4-Tab Capsule Switcher (Solid Dark Ink / Crisp White Active Pill) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Workspace Views"
          className="liquid-glass inline-flex flex-wrap items-center gap-1 rounded-full p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === "live"}
            onClick={() => setWorkspaceTab("live")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              workspaceTab === "live"
                ? "apple-active-pill"
                : "text-labelSecondary hover:text-label"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Live Swarm</span>
            <span className="rounded-full bg-black/15 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
              {traces.length}/{expectedCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === "diagnostics"}
            onClick={() => setWorkspaceTab("diagnostics")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              workspaceTab === "diagnostics"
                ? "apple-active-pill"
                : "text-labelSecondary hover:text-label"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Statistic &amp; X-Ray</span>
            {report?.diagnostic_scores && (
              <span className="rounded-full bg-appleBlue/20 px-1.5 py-0.5 font-mono text-[10px] text-appleBlue">
                {report.diagnostic_scores.overall_grade}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === "fixes"}
            onClick={() => setWorkspaceTab("fixes")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              workspaceTab === "fixes"
                ? "apple-active-pill"
                : "text-labelSecondary hover:text-label"
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Playbook Fixes</span>
            {report && (
              <span className="rounded-full bg-appleGreen/20 px-1.5 py-0.5 font-mono text-[10px] text-appleGreen">
                {report.recommendations.length}
              </span>
            )}
          </button>

          {showHistoryTab && (
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === "history"}
              onClick={() => setWorkspaceTab("history")}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                workspaceTab === "history"
                  ? "apple-active-pill"
                  : "text-labelSecondary hover:text-label"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Saved Runs</span>
              <span className="rounded-full bg-black/15 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                {history.length}
              </span>
            </button>
          )}
        </div>

        {report && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="liquid-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-label transition hover:border-appleBlue/40"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-appleGreen" />
              ) : (
                <Share2 className="h-3.5 w-3.5 text-appleBlue" />
              )}
              {copiedLink ? "Link Copied" : "Share"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="liquid-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-labelSecondary transition hover:text-label"
            >
              <Printer className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="liquid-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-labelSecondary transition hover:text-label"
            >
              <Download className="h-3.5 w-3.5" />
              .md
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: LIVE SWARM */}
      {workspaceTab === "live" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Safari/iPhone Preview & Funnel Statistic */}
            <section className="space-y-5 lg:col-span-5">
              <div className="liquid-glass rounded-[28px] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-appleBlue" />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-labelSecondary">
                      Captured Surface
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {activeLoadMs !== undefined && (
                      <span className="liquid-inset inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-labelSecondary tabular-nums">
                        <Timer className="h-3 w-3 text-appleGreen" />
                        {activeLoadMs}ms
                      </span>
                    )}
                    {activeCaptureMode && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          activeCaptureMode === "playwright"
                            ? "bg-appleGreen/15 text-appleGreen"
                            : "bg-appleOrange/15 text-appleOrange"
                        }`}
                      >
                        {activeCaptureMode === "playwright" ? "Visual" : "DOM Fallback"}
                      </span>
                    )}
                  </div>
                </div>

                {activeTitle && (
                  <p className="mt-2 truncate text-[13px] font-medium text-label" title={activeTitle}>
                    {activeTitle}
                  </p>
                )}

                <div className="no-print liquid-inset mt-3 grid grid-cols-3 gap-1 rounded-full p-1">
                  {[
                    { key: "desktop", label: "Desktop", icon: Monitor },
                    { key: "scroll", label: "Pricing", icon: Layers },
                    { key: "mobile", label: "Mobile", icon: Smartphone },
                  ].map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setViewportTab(key as "desktop" | "scroll" | "mobile")}
                      className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[11px] font-semibold transition ${
                        viewportTab === key
                          ? "apple-active-pill"
                          : "text-labelSecondary hover:text-label"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mt-3">
                  {viewportTab !== "mobile" ? (
                    <div className="overflow-hidden rounded-[20px] border border-separator bg-canvas/70">
                      <div className="flex items-center gap-2 border-b border-separator bg-elevated/60 px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
                          <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
                          <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
                        </div>
                        <div className="mx-auto max-w-[72%] truncate rounded-full bg-surface/80 px-3 py-0.5 text-[10px] text-labelSecondary">
                          {activeUrl}
                        </div>
                      </div>
                      <div className="flex min-h-[195px] items-center justify-center">
                        {viewportTab === "desktop" && activeDesktopImg ? (
                          <img
                            src={activeDesktopImg}
                            alt="Captured desktop viewport"
                            className="h-auto max-h-64 w-full object-cover object-top"
                          />
                        ) : viewportTab === "scroll" && activeScrollImg ? (
                          <img
                            src={activeScrollImg}
                            alt="Captured pricing section viewport"
                            className="h-auto max-h-64 w-full object-cover object-top"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                            <ShieldAlert className="h-6 w-6 text-labelTertiary" />
                            <p className="text-xs text-labelSecondary">
                              {activeCaptureMode === "html_fallback"
                                ? "HTML Fallback active — open Statistic & X-Ray to inspect DOM copy."
                                : isRunning
                                  ? "Capturing desktop and pricing sections..."
                                  : "Click a scenario card above or enter any live URL."}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mx-auto w-[210px] overflow-hidden rounded-[32px] border-[4px] border-elevated bg-black p-1.5 shadow-appleElevated">
                      <div className="mx-auto mb-1.5 h-3 w-16 rounded-full bg-[#1C1C1E]" />
                      <div className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-[24px] bg-canvas">
                        {activeMobileImg ? (
                          <img
                            src={activeMobileImg}
                            alt="Captured mobile viewport"
                            className="h-64 w-full object-cover object-top"
                          />
                        ) : (
                          <p className="px-4 text-center text-[11px] text-labelTertiary">
                            {isRunning ? "Capturing mobile 390×844..." : "No mobile frame yet."}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Conversion Funnel Statistic */}
              <div className="liquid-glass rounded-[28px] p-5">
                <div className="flex items-end justify-between border-b border-separator pb-3.5">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-labelSecondary">
                      Conversion Funnel
                    </div>
                    <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                      <span className="text-4xl font-bold tracking-tight text-label">
                        {liveMetrics.conversionRate}%
                      </span>
                      <span className="text-xs font-medium text-labelSecondary">
                        {liveMetrics.counts.converted}/{liveMetrics.counts.landed || expectedCount}{" "}
                        converted
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                  <div className="liquid-inset flex items-center justify-between rounded-[14px] px-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-labelSecondary">
                      <Monitor className="h-3.5 w-3.5 text-appleBlue" />
                      Desktop
                    </span>
                    <span className="font-semibold text-label tabular-nums">
                      {deviceSplit.desktopTotal > 0
                        ? `${deviceSplit.desktopPct}% (${deviceSplit.desktopConv}/${deviceSplit.desktopTotal})`
                        : "—"}
                    </span>
                  </div>
                  <div className="liquid-inset flex items-center justify-between rounded-[14px] px-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-labelSecondary">
                      <Smartphone className="h-3.5 w-3.5 text-appleBlue" />
                      Mobile
                    </span>
                    <span className="font-semibold text-label tabular-nums">
                      {deviceSplit.mobileTotal > 0
                        ? `${deviceSplit.mobilePct}% (${deviceSplit.mobileConv}/${deviceSplit.mobileTotal})`
                        : "—"}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <FunnelChart counts={liveMetrics.counts} totalTarget={expectedCount} />
                </div>
              </div>
            </section>

            {/* Right Column: Circular Swarm Roster + Streaming Persona Feed */}
            <section className="liquid-glass rounded-[28px] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-separator pb-3.5">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-appleGreen" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-labelSecondary">
                    Swarm Roster &amp; Feed
                  </h2>
                  <span className="liquid-inset rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-label tabular-nums">
                    {traces.length}/{expectedCount}
                  </span>
                </div>

                <div className="no-print liquid-inset flex items-center gap-1 rounded-full p-1">
                  {(["all", "CONVERTED", "BOUNCED"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                        filter === tab
                          ? "apple-active-pill"
                          : "text-labelSecondary hover:text-label"
                      }`}
                    >
                      {tab === "all" ? "All" : tab === "CONVERTED" ? "Converted" : "Bounced"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Circular Named Persona Avatar Strip ("Transfer" row style from Image 2) */}
              {avatarRoster.length > 0 && (
                <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
                  {avatarRoster.map((slot, idx) => {
                    const done = traceById.get(slot.persona_id);
                    const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
                    const firstName = slot.persona_name.split(" ")[0];
                    return (
                      <button
                        key={slot.persona_id}
                        type="button"
                        disabled={!done}
                        onClick={() => done && setInterviewTarget(done)}
                        title={
                          done
                            ? `Interview ${slot.persona_name} (${done.status})`
                            : `${slot.persona_name} evaluating...`
                        }
                        className="group flex shrink-0 flex-col items-center gap-1.5 disabled:cursor-default"
                      >
                        <div className="relative">
                          <div
                            className={`flex h-11 w-11 items-center justify-center rounded-full text-xs font-bold shadow-sm ring-2 ring-white/40 transition group-hover:scale-105 ${tone} ${
                              !done ? "animate-pulse opacity-75" : ""
                            }`}
                          >
                            {getInitials(slot.persona_name)}
                          </div>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white ring-2 ring-surface ${
                              !done
                                ? "bg-appleBlue"
                                : done.status === "CONVERTED"
                                  ? "bg-appleGreen"
                                  : "bg-appleRed"
                            }`}
                          >
                            {!done ? "·" : done.status === "CONVERTED" ? "✓" : "✕"}
                          </span>
                        </div>
                        <span className="max-w-[54px] truncate text-[11px] font-medium text-labelSecondary group-hover:text-label">
                          {firstName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 space-y-3">
                {filteredTraces.length === 0 && pendingRoster.length === 0 ? (
                  <div className="liquid-inset flex min-h-[380px] flex-col items-center justify-center rounded-[22px] p-8 text-center">
                    <Users className="h-9 w-9 text-labelTertiary" />
                    <p className="mt-3 text-sm font-semibold text-label">
                      {isRunning
                        ? "Personas are inspecting the captured views..."
                        : traces.length === 0
                          ? "Click a Scenario Card Above or Paste Any URL"
                          : "No personas match this filter"}
                    </p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-labelSecondary">
                      {traces.length === 0
                        ? "Each synthetic buyer evaluates hero clarity, trust proof, and pricing on desktop or mobile in parallel."
                        : "Switch the filter pill above to inspect converted or bounced buyers."}
                    </p>
                  </div>
                ) : (
                  <>
                    {filteredTraces.map((trace, idx) => (
                      <PersonaCard
                        key={trace.persona_id}
                        trace={trace}
                        index={idx}
                        onInterview={(selected) => setInterviewTarget(selected)}
                      />
                    ))}
                    {filter === "all" &&
                      pendingRoster.map((slot) => (
                        <div
                          key={`pending-${slot.persona_id}`}
                          className="liquid-inset flex items-center justify-between gap-2 rounded-[18px] px-4 py-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-label">
                              {slot.persona_name}
                            </div>
                            <div className="truncate text-[11px] text-labelSecondary">
                              {slot.persona_role}
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-appleBlue/15 px-2.5 py-1 text-[11px] font-medium text-appleBlue">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Evaluating ({slot.device})
                          </span>
                        </div>
                      ))}
                  </>
                )}
              </div>
            </section>
          </div>

          {/* Next-Step Action Banner once report finishes */}
          {report && (
            <div className="no-print liquid-glass flex flex-wrap items-center justify-between gap-4 rounded-[24px] p-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-appleGreen/15 text-appleGreen">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-label">
                    Audit Complete — Grade {report.diagnostic_scores?.overall_grade ?? "Ready"}
                  </div>
                  <p className="text-xs text-labelSecondary">
                    Inspect the 5-axis UX scorecard &amp; DOM X-Ray, or jump straight to your 3
                    drop-in JSX fixes &amp; ROI model.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("diagnostics")}
                  className="liquid-inset inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-label transition hover:border-appleBlue/40"
                >
                  <BarChart3 className="h-3.5 w-3.5 text-appleBlue" />
                  Statistic &amp; X-Ray
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("fixes")}
                  className="liquid-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  View 3 Fixes &amp; ROI
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 5-AXIS UX SCORECARD & DOM X-RAY */}
      {workspaceTab === "diagnostics" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            {report?.diagnostic_scores ? (
              <DiagnosticScorecard scores={report.diagnostic_scores} />
            ) : (
              <div className="liquid-glass rounded-[28px] p-8 text-center">
                <BarChart3 className="mx-auto h-8 w-8 text-labelTertiary" />
                <p className="mt-3 text-sm font-semibold text-label">
                  {isRunning
                    ? "Computing 5-axis UX scorecard..."
                    : "Run a simulation to generate your 5-axis UX grade."}
                </p>
              </div>
            )}
          </div>

          <div className="liquid-glass rounded-[28px] p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-separator pb-3.5">
              <div className="flex items-center gap-2">
                <Code className="h-4 w-4 text-appleBlue" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-labelSecondary">
                  DOM X-Ray Telemetry
                </h2>
              </div>
              <span className="liquid-inset rounded-full px-2.5 py-0.5 font-mono text-[11px] text-labelSecondary">
                {activeUrl}
              </span>
            </div>

            {!capture && !report ? (
              <p className="py-12 text-center text-xs text-labelSecondary">
                No page telemetry captured yet. Launch a swarm from the command bar above.
              </p>
            ) : (
              <div className="mt-4 space-y-4 text-xs">
                <div className="liquid-inset rounded-[18px] p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-labelTertiary">
                    Extracted Headings ({activeH1s.length})
                  </div>
                  {activeH1s.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-sm text-label">
                      {activeH1s.map((h, i) => (
                        <li key={i} className="font-medium">
                          · {h}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-labelSecondary">No headings captured.</p>
                  )}
                </div>

                <div className="liquid-inset rounded-[18px] p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-labelTertiary">
                    Detected Primary CTAs ({activeCtas.length})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeCtas.length > 0 ? (
                      activeCtas.map((c, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-appleBlue/12 px-3 py-1 text-xs font-medium text-appleBlue ring-1 ring-appleBlue/25"
                        >
                          {c}
                        </span>
                      ))
                    ) : (
                      <span className="text-labelSecondary">None detected</span>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="liquid-inset rounded-[18px] p-4">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-labelTertiary">
                      Pricing Signals
                    </div>
                    <p
                      className={`mt-1.5 text-xs font-medium leading-relaxed ${
                        activePricing.length > 0 ? "text-appleGreen" : "text-appleRed"
                      }`}
                    >
                      {activePricing.length > 0
                        ? activePricing.join(" · ")
                        : "Missing explicit pricing above the fold"}
                    </p>
                  </div>
                  <div className="liquid-inset rounded-[18px] p-4">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-labelTertiary">
                      Trust &amp; Compliance Proof
                    </div>
                    <p
                      className={`mt-1.5 text-xs font-medium leading-relaxed ${
                        activeTrust.length > 0 ? "text-appleGreen" : "text-appleOrange"
                      }`}
                    >
                      {activeTrust.length > 0
                        ? activeTrust.join(" · ")
                        : "No concrete customer metrics or badges detected"}
                    </p>
                  </div>
                </div>

                {activeErrors.length > 0 && (
                  <div className="rounded-[16px] border border-appleRed/30 bg-appleRed/10 p-3.5 text-xs text-appleRed">
                    <strong>Browser Console Errors ({activeErrors.length}):</strong>{" "}
                    {activeErrors.join(" | ")}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ACTIONABLE FIXES, JSX PATCHES & REVENUE IMPACT */}
      {workspaceTab === "fixes" && (
        report ? (
          <section className="liquid-glass space-y-5 rounded-[28px] p-6">
            <div className="border-b border-separator pb-5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-appleGreen" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-labelSecondary">
                  Top 3 Conversion Killers &amp; Playbook Fixes
                </h2>
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-label">
                {report.executive_summary}
              </p>
            </div>

            <div className="no-print">
              <RevenueLiftCalculator
                currentCvr={report.conversion_rate}
                recommendations={report.recommendations}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {report.recommendations.map((rec, idx) => (
                <FixCard
                  key={`${rec.area}-${idx}`}
                  fix={rec}
                  rank={idx + 1}
                  targetUrl={report.target_url}
                  onTestWhatIf={onTestWhatIf}
                  isSimulating={isRunning}
                />
              ))}
            </div>
          </section>
        ) : (
          <div className="liquid-glass rounded-[28px] p-10 text-center">
            <Wrench className="mx-auto h-8 w-8 text-labelTertiary" />
            <p className="mt-3 text-sm font-semibold text-label">
              {isRunning
                ? "Synthesizing conversion killers & JSX patches..."
                : "Complete a swarm run to unlock Before/After fixes, JSX patches, and ROI projections."}
            </p>
          </div>
        )
      )}

      {/* TAB 4: SAVED HISTORY & SIDE-BY-SIDE COMPARE */}
      {workspaceTab === "history" && showHistoryTab && (
        <HistorySidebar
          reports={history}
          loading={loadingHistory}
          onRefresh={onRefreshHistory ?? (() => {})}
          activeReportId={report?.report_id}
          layout="grid"
        />
      )}

      {/* Floating Vertical Liquid Glass Quick-Action Pill Rail (Reference Image 2) */}
      {report && (
        <div
          aria-label="Quick report actions"
          className="no-print liquid-glass fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-2 rounded-full p-2 xl:flex"
        >
          <button
            type="button"
            onClick={handleCopyShareLink}
            title="Copy shareable report link"
            aria-label="Copy shareable report link"
            className="liquid-inset flex h-9 w-9 items-center justify-center rounded-full text-label transition hover:text-appleBlue"
          >
            {copiedLink ? (
              <Check className="h-4 w-4 text-appleGreen" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title="Print / Save PDF"
            aria-label="Print or save PDF"
            className="liquid-inset flex h-9 w-9 items-center justify-center rounded-full text-label transition hover:text-appleBlue"
          >
            <Printer className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            title="Export Markdown Audit"
            aria-label="Export Markdown Audit"
            className="liquid-inset flex h-9 w-9 items-center justify-center rounded-full text-label transition hover:text-appleBlue"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            title="Scroll to top"
            aria-label="Scroll to top"
            className="apple-active-pill flex h-9 w-9 items-center justify-center rounded-full transition"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 1-on-1 Persona Interview Slide-Over */}
      <PersonaInterviewDrawer
        trace={interviewTarget}
        targetUrl={activeUrl}
        pageTitle={activeTitle}
        h1Headings={activeH1s}
        ctas={activeCtas}
        pricingSnippets={activePricing}
        demoMode={demoMode || report?.simulation_mode === "demo"}
        onClose={() => setInterviewTarget(null)}
        onTestWhatIf={onTestWhatIf}
      />
    </div>
  );
}
