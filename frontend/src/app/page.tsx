"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  Cpu,
  FlaskConical,
  Play,
  Radar,
  SlidersHorizontal,
  Sparkles,
  Square,
} from "lucide-react";
import { ShowcaseScenario, SwarmWorkspace } from "@/components/SwarmWorkspace";
import { ThemeToggle } from "@/components/ThemeToggle";
import { checkBackendHealth, fetchReports, streamSimulation } from "@/lib/api";
import type {
  AudiencePreset,
  CaptureReadyPayload,
  ConversionGoal,
  DeviceMix,
  MarketContext,
  PersonaRosterItem,
  PersonaTrace,
  ReportSummary,
  StatusPayload,
  StrictnessLevel,
  SwarmReport,
} from "@/types/swarm";

const AUDIENCE_OPTIONS: { value: AudiencePreset; label: string }[] = [
  { value: "saas_buyers", label: "SaaS Buyers" },
  { value: "ecommerce", label: "E-Commerce" },
  { value: "students", label: "Students" },
  { value: "devtools", label: "DevTools" },
  { value: "pakistan_smb", label: "Pakistan SMB" },
  { value: "custom", label: "Custom" },
];

const QUICK_SCENARIOS: {
  label: string;
  tag: string;
  url: string;
  preset: AudiencePreset;
  goal: ConversionGoal;
  market: MarketContext;
}[] = [
  {
    label: "PulseFlow SaaS",
    tag: "Demo",
    url: "demo://saas-landing",
    preset: "saas_buyers",
    goal: "signup",
    market: "global",
  },
  {
    label: "Kora Audio",
    tag: "Demo",
    url: "demo://ecommerce-store",
    preset: "ecommerce",
    goal: "purchase",
    market: "global",
  },
  {
    label: "ZarFlow PK",
    tag: "PK Demo",
    url: "demo://fintech-app",
    preset: "pakistan_smb",
    goal: "signup",
    market: "pakistan",
  },
  {
    label: "VectorMesh DB",
    tag: "Demo",
    url: "demo://devtool-docs",
    preset: "devtools",
    goal: "signup",
    market: "global",
  },
  {
    label: "Linear.app",
    tag: "Live",
    url: "https://linear.app",
    preset: "saas_buyers",
    goal: "signup",
    market: "global",
  },
  {
    label: "Stripe.com",
    tag: "Live",
    url: "https://stripe.com",
    preset: "saas_buyers",
    goal: "book_demo",
    market: "us_eu",
  },
];

export default function CommandCenterPage() {
  const [url, setUrl] = useState("demo://saas-landing");
  const [audiencePreset, setAudiencePreset] = useState<AudiencePreset>("saas_buyers");
  const [customPrompt, setCustomPrompt] = useState("");
  const [demoMode, setDemoMode] = useState(false);
  const [geminiReady, setGeminiReady] = useState<boolean | null>(null);

  // Simulation parameters
  const [showOptions, setShowOptions] = useState(false);
  const [swarmSize, setSwarmSize] = useState<number>(10);
  const [deviceMix, setDeviceMix] = useState<DeviceMix>("balanced");
  const [strictness, setStrictness] = useState<StrictnessLevel>("realistic");
  const [marketContext, setMarketContext] = useState<MarketContext>("global");
  const [conversionGoal, setConversionGoal] = useState<ConversionGoal>("signup");

  const [isRunning, setIsRunning] = useState(false);
  const [activeStep, setActiveStep] = useState<StatusPayload["step"] | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capture, setCapture] = useState<CaptureReadyPayload | null>(null);
  const [roster, setRoster] = useState<PersonaRosterItem[]>([]);
  const [traces, setTraces] = useState<PersonaTrace[]>([]);
  const [report, setReport] = useState<SwarmReport | null>(null);
  const [baselineCvr, setBaselineCvr] = useState<number | null>(null);
  const [activeWhatIf, setActiveWhatIf] = useState<string | null>(null);

  const [history, setHistory] = useState<ReportSummary[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const refreshHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const items = await fetchReports();
      setHistory(items);
    } catch {
      // Backend may not be running yet during initial page load
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    refreshHistory();
    checkBackendHealth().then((health) => {
      if (health) {
        setGeminiReady(health.gemini_configured);
        if (!health.gemini_configured) {
          setDemoMode(true);
        }
      }
    });
  }, [refreshHistory]);

  const executeSimulation = useCallback(
    async (opts?: {
      whatIfOverride?: string;
      overrideUrl?: string;
      overridePreset?: AudiencePreset;
      overrideGoal?: ConversionGoal;
      overrideMarket?: MarketContext;
    }) => {
      const targetUrl = (opts?.overrideUrl ?? url).trim();
      const targetPreset = opts?.overridePreset ?? audiencePreset;
      const targetGoal = opts?.overrideGoal ?? conversionGoal;
      const targetMarket = opts?.overrideMarket ?? marketContext;
      const whatIfOverride = opts?.whatIfOverride;

      if (!targetUrl) {
        setErrorMessage("Please enter a target website URL.");
        return;
      }
      if (targetPreset === "custom" && !customPrompt.trim()) {
        setErrorMessage("Please describe your custom audience before launching.");
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (whatIfOverride && report && baselineCvr === null) {
        setBaselineCvr(report.conversion_rate);
      } else if (!whatIfOverride) {
        setBaselineCvr(null);
      }

      setIsRunning(true);
      setActiveStep("capturing");
      setErrorMessage(null);
      setStatusMessage(
        whatIfOverride
          ? "Re-simulating swarm with your selected UX/copy fix..."
          : "Initializing Synthetic User Swarm pipeline..."
      );
      setActiveWhatIf(whatIfOverride ?? null);
      setCapture(null);
      setRoster([]);
      setTraces([]);
      setReport(null);

      try {
        await streamSimulation(
          {
            url: targetUrl,
            audience_preset: targetPreset,
            custom_audience_prompt: targetPreset === "custom" ? customPrompt.trim() : undefined,
            swarm_size: swarmSize,
            device_mix: deviceMix,
            strictness,
            market_context: targetMarket,
            conversion_goal: targetGoal,
            demo_mode: demoMode,
            what_if_override: whatIfOverride,
          },
          {
            onStatus: (payload) => {
              setActiveStep(payload.step);
              setStatusMessage(payload.message);
              if (payload.roster) {
                setRoster(payload.roster);
              }
            },
            onCaptureReady: (payload) => setCapture(payload),
            onPersonaResult: (trace) => setTraces((prev) => [...prev, trace]),
            onReportComplete: (finalReport) => {
              setReport(finalReport);
              setActiveStep(null);
              setStatusMessage(null);
              refreshHistory();
            },
            onError: (err) => {
              setErrorMessage(err.message);
              setActiveStep(null);
              setStatusMessage(null);
            },
          },
          controller.signal
        );
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to connect to simulation backend."
          );
          setActiveStep(null);
          setStatusMessage(null);
        }
      } finally {
        setIsRunning(false);
      }
    },
    [
      url,
      audiencePreset,
      customPrompt,
      swarmSize,
      deviceMix,
      strictness,
      marketContext,
      conversionGoal,
      demoMode,
      refreshHistory,
      baselineCvr,
      report,
    ]
  );

  const handleLaunchScenario = useCallback(
    (sc: ShowcaseScenario) => {
      setUrl(sc.url);
      setAudiencePreset(sc.preset);
      setConversionGoal(sc.goal);
      setMarketContext(sc.market);
      executeSimulation({
        overrideUrl: sc.url,
        overridePreset: sc.preset,
        overrideGoal: sc.goal,
        overrideMarket: sc.market,
      });
    },
    [executeSimulation]
  );

  const handleCancel = () => {
    abortRef.current?.abort();
    setIsRunning(false);
    setActiveStep(null);
    setStatusMessage("Simulation cancelled.");
  };

  const handleShortcutKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      executeSimulation();
    }
  };

  return (
    <div className="min-h-screen">
      {/* Liquid Glass Sticky Navigation Bar */}
      <nav className="no-print liquid-glass-nav sticky top-0 z-30">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="liquid-cta flex h-9 w-9 items-center justify-center rounded-[12px] text-white">
              <Radar className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold tracking-tight text-label">
                Synthetic User Swarm
              </span>
              <span className="liquid-inset hidden rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-labelSecondary sm:inline-block">
                1-Capture · N-Agent
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDemoMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                demoMode
                  ? "bg-appleOrange/15 text-appleOrange ring-1 ring-appleOrange/30"
                  : "bg-appleGreen/15 text-appleGreen ring-1 ring-appleGreen/30"
              }`}
              title="Switch between Live Gemini 2.5 Flash and offline Demo Simulator"
            >
              <Cpu className="h-3.5 w-3.5" />
              {demoMode ? "Demo Mode" : "Live Gemini 2.5"}
            </button>
            {geminiReady === false && (
              <span className="liquid-inset hidden rounded-full px-2.5 py-1 text-[11px] text-labelTertiary md:inline-block">
                API key unset
              </span>
            )}
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8">
        {/* Liquid Glass Command Deck */}
        <section className="no-print liquid-glass rounded-[32px] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-label sm:text-[32px]">
                Autonomous Focus Group &amp; Conversion Lab
              </h1>
              <p className="mt-1.5 text-sm text-labelSecondary">
                Capture any live page once, stream parallel buyer critiques, interview personas
                1-on-1, and simulate revenue lift.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOptions((v) => !v)}
              className="liquid-inset inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-semibold text-label transition hover:border-appleBlue/40 sm:self-auto"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-appleBlue" />
              <span>
                Tune: {swarmSize} agents · {deviceMix.replace("_", " ")} · {strictness}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-labelSecondary transition-transform ${
                  showOptions ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeSimulation();
            }}
            className="mt-5 space-y-4"
          >
            {/* URL + Primary Liquid Gradient CTA */}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <label htmlFor="target-url" className="sr-only">
                  Target Website URL
                </label>
                <input
                  id="target-url"
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={handleShortcutKeyDown}
                  placeholder="https://your-product.com or demo://saas-landing"
                  className="liquid-inset w-full rounded-full px-5 py-3 text-sm text-label placeholder:text-labelTertiary focus:border-appleBlue focus:outline-none focus:ring-2 focus:ring-appleBlue/25"
                />
              </div>

              {isRunning ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-appleRed px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  className="liquid-cta inline-flex items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white transition"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Launch Swarm
                  <span className="hidden rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                    ⌘↵
                  </span>
                </button>
              )}
            </div>

            {/* Expandable Liquid Glass Simulation Options */}
            {showOptions && (
              <div className="liquid-inset grid gap-3 rounded-[20px] p-4 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-labelSecondary">
                    Swarm Size
                  </label>
                  <div className="mt-1.5 flex rounded-[10px] bg-surface/65 p-1">
                    {[5, 10, 15].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSwarmSize(n)}
                        className={`flex-1 rounded-[7px] py-1 text-xs font-semibold tabular-nums transition ${
                          swarmSize === n
                            ? "liquid-cta text-white"
                            : "text-labelSecondary hover:text-label"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-labelSecondary">
                    Device Mix
                  </label>
                  <select
                    value={deviceMix}
                    onChange={(e) => setDeviceMix(e.target.value as DeviceMix)}
                    className="mt-1.5 w-full rounded-[10px] border border-separator bg-surface/80 px-3 py-1.5 text-xs font-medium text-label focus:border-appleBlue focus:outline-none"
                  >
                    <option value="balanced">Balanced (50/50)</option>
                    <option value="mobile_first">Mobile-First (80%)</option>
                    <option value="desktop_only">Desktop Only (100%)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-labelSecondary">
                    Buyer Strictness
                  </label>
                  <select
                    value={strictness}
                    onChange={(e) => setStrictness(e.target.value as StrictnessLevel)}
                    className="mt-1.5 w-full rounded-[10px] border border-separator bg-surface/80 px-3 py-1.5 text-xs font-medium text-label focus:border-appleBlue focus:outline-none"
                  >
                    <option value="lenient">Lenient (Warm)</option>
                    <option value="realistic">Realistic (Standard)</option>
                    <option value="brutal">Brutal (VC Skeptic)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-labelSecondary">
                    Market Context
                  </label>
                  <select
                    value={marketContext}
                    onChange={(e) => setMarketContext(e.target.value as MarketContext)}
                    className="mt-1.5 w-full rounded-[10px] border border-separator bg-surface/80 px-3 py-1.5 text-xs font-medium text-label focus:border-appleBlue focus:outline-none"
                  >
                    <option value="global">Global</option>
                    <option value="pakistan">Pakistan (PKR / 4G)</option>
                    <option value="us_eu">US &amp; Europe</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-labelSecondary">
                    Conversion Goal
                  </label>
                  <select
                    value={conversionGoal}
                    onChange={(e) => setConversionGoal(e.target.value as ConversionGoal)}
                    className="mt-1.5 w-full rounded-[10px] border border-separator bg-surface/80 px-3 py-1.5 text-xs font-medium text-label focus:border-appleBlue focus:outline-none"
                  >
                    <option value="signup">Free Signup / Trial</option>
                    <option value="purchase">Checkout Purchase</option>
                    <option value="book_demo">Book Sales Demo</option>
                    <option value="waitlist">Join Waitlist</option>
                  </select>
                </div>
              </div>
            )}

            {/* Audience Segmented Pills + Quick Scenario Chips */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="liquid-inset inline-flex flex-wrap items-center gap-1 rounded-full p-1">
                {AUDIENCE_OPTIONS.map((opt) => {
                  const selected = audiencePreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAudiencePreset(opt.value)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? "apple-active-pill"
                          : "text-labelSecondary hover:text-label"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-labelTertiary">
                  <Sparkles className="h-3 w-3 text-appleOrange" />
                  Presets:
                </span>
                {QUICK_SCENARIOS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => {
                      setUrl(preset.url);
                      setAudiencePreset(preset.preset);
                      setConversionGoal(preset.goal);
                      setMarketContext(preset.market);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      url === preset.url
                        ? "apple-active-pill"
                        : "liquid-inset text-labelSecondary hover:text-label"
                    }`}
                  >
                    <span>{preset.label}</span>
                    <span className="text-[10px] opacity-65">{preset.tag}</span>
                  </button>
                ))}
              </div>
            </div>

            {audiencePreset === "custom" && (
              <div>
                <input
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  onKeyDown={handleShortcutKeyDown}
                  placeholder="Describe your custom audience (e.g., Pakistani SaaS founders evaluating USD treasury tools)"
                  className="liquid-inset w-full rounded-[16px] px-4 py-2.5 text-sm text-label placeholder:text-labelTertiary focus:border-appleBlue focus:outline-none"
                />
              </div>
            )}

            {activeWhatIf && (
              <div className="flex items-center justify-between gap-2 rounded-[16px] bg-appleBlue/12 px-4 py-2.5 text-xs text-label ring-1 ring-appleBlue/25">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-appleBlue" />
                  <span>
                    <strong>Active What-If Rewrite:</strong> {activeWhatIf}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveWhatIf(null);
                    setBaselineCvr(null);
                  }}
                  className="font-semibold text-appleBlue hover:underline"
                >
                  Reset
                </button>
              </div>
            )}

            {errorMessage && (
              <div className="flex items-center gap-2 rounded-[16px] bg-appleRed/15 px-4 py-2.5 text-xs font-medium text-appleRed ring-1 ring-appleRed/25">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
          </form>
        </section>

        {/* Full-Width Tabbed Workspace */}
        <main className="mt-6">
          <SwarmWorkspace
            isRunning={isRunning}
            activeStep={activeStep}
            statusMessage={statusMessage}
            capture={capture}
            roster={roster}
            traces={traces}
            report={report}
            targetSwarmSize={swarmSize}
            baselineCvr={baselineCvr}
            activeWhatIf={activeWhatIf}
            demoMode={demoMode}
            history={history}
            loadingHistory={loadingHistory}
            showHistoryTab={true}
            onRefreshHistory={refreshHistory}
            onTestWhatIf={(fixText) => executeSimulation({ whatIfOverride: fixText })}
            onLaunchScenario={handleLaunchScenario}
          />
        </main>
      </div>
    </div>
  );
}
