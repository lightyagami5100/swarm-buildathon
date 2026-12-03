import { randomUUID } from "node:crypto";
import type {
  AudiencePreset,
  CaptureReadyPayload,
  ConversionGoal,
  DeviceMix,
  MarketContext,
  PersonaRosterItem,
  PersonaTrace,
  SimulateRequest,
  StatusPayload,
  StrictnessLevel,
  SwarmReport,
} from "@/types/swarm";
import { captureUrlStandalone } from "@/lib/standalone/capture";
import type { StandaloneSimOptions } from "@/lib/standalone/demoFixtures";
import { getPersonasStandalone } from "@/lib/standalone/personas";
import { saveReportStandalone } from "@/lib/standalone/reportStore";
import {
  computeDiagnosticScores,
  computeFunnelMetrics,
  evaluatePersonaStandalone,
  synthesizeRecommendationsStandalone,
} from "@/lib/standalone/swarmEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VALID_PRESETS: AudiencePreset[] = [
  "saas_buyers",
  "ecommerce",
  "students",
  "devtools",
  "pakistan_smb",
  "custom",
];
const VALID_DEVICE_MIX: DeviceMix[] = ["balanced", "mobile_first", "desktop_only"];
const VALID_STRICTNESS: StrictnessLevel[] = ["lenient", "realistic", "brutal"];
const VALID_MARKETS: MarketContext[] = ["global", "pakistan", "us_eu"];
const VALID_GOALS: ConversionGoal[] = ["signup", "purchase", "book_demo", "waitlist"];

function formatSse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(request: Request) {
  let body: Partial<SimulateRequest>;
  try {
    body = (await request.json()) as Partial<SimulateRequest>;
  } catch {
    return new Response("Invalid JSON request body.", { status: 400 });
  }

  const targetUrl = String(body.url || "").trim();
  if (!targetUrl) {
    return new Response("Missing required 'url' field.", { status: 400 });
  }

  const preset: AudiencePreset = VALID_PRESETS.includes(body.audience_preset as AudiencePreset)
    ? (body.audience_preset as AudiencePreset)
    : "saas_buyers";
  const swarmSize = Math.min(15, Math.max(3, Number(body.swarm_size) || 10));
  const deviceMix: DeviceMix = VALID_DEVICE_MIX.includes(body.device_mix as DeviceMix)
    ? (body.device_mix as DeviceMix)
    : "balanced";
  const strictness: StrictnessLevel = VALID_STRICTNESS.includes(body.strictness as StrictnessLevel)
    ? (body.strictness as StrictnessLevel)
    : "realistic";
  const marketContext: MarketContext = VALID_MARKETS.includes(body.market_context as MarketContext)
    ? (body.market_context as MarketContext)
    : "global";
  const conversionGoal: ConversionGoal = VALID_GOALS.includes(
    body.conversion_goal as ConversionGoal
  )
    ? (body.conversion_goal as ConversionGoal)
    : "signup";

  const isDemoUrl = targetUrl.toLowerCase().startsWith("demo://");
  const demoMode = Boolean(body.demo_mode) || isDemoUrl || !process.env.GEMINI_API_KEY?.trim();

  const opts: StandaloneSimOptions = {
    audience_preset: preset,
    custom_audience_prompt: body.custom_audience_prompt?.trim() || undefined,
    swarm_size: swarmSize,
    device_mix: deviceMix,
    strictness,
    market_context: marketContext,
    conversion_goal: conversionGoal,
    demo_mode: demoMode,
    what_if_override: body.what_if_override?.trim() || undefined,
  };

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(formatSse(event, payload)));
        } catch {
          // Client disconnected
        }
      };

      const startMs = Date.now();

      try {
        const capturingStatus: StatusPayload = {
          step: "capturing",
          message: isDemoUrl
            ? `Loading built-in fixture for ${targetUrl}...`
            : `Capturing live DOM, headings, pricing, and CTAs from ${targetUrl}...`,
        };
        send("status", capturingStatus);

        const captured = await captureUrlStandalone(targetUrl);

        const capturePayload: CaptureReadyPayload = {
          load_time_ms: captured.load_time_ms,
          capture_mode: captured.capture_mode,
          page_title: captured.title,
          final_url: captured.final_url,
          desktop_screenshot_b64: captured.desktop_screenshot_b64 ?? null,
          desktop_scroll_screenshot_b64: captured.desktop_scroll_screenshot_b64 ?? null,
          mobile_screenshot_b64: captured.mobile_screenshot_b64 ?? null,
          h1_headings: captured.h1_headings,
          ctas: captured.ctas,
          pricing_snippets: captured.pricing_snippets,
          trust_signals: captured.trust_signals,
          console_errors: captured.console_errors,
          console_errors_count: captured.console_errors.length,
        };
        send("capture_ready", capturePayload);

        const personas = getPersonasStandalone(
          opts.audience_preset,
          opts.custom_audience_prompt,
          opts.swarm_size,
          opts.device_mix
        );

        const roster: PersonaRosterItem[] = personas.map((p) => ({
          persona_id: p.id,
          persona_name: p.name,
          persona_role: p.role,
          device: p.device,
          patience: p.patience,
        }));

        send("status", {
          step: "personas",
          message: `Dispatching ${personas.length} synthetic users (${
            opts.demo_mode ? "Demo Mode" : "Gemini 2.5 Flash"
          })...`,
          roster,
        } satisfies StatusPayload);

        const traces: PersonaTrace[] = [];
        let anyGemini = false;

        if (opts.demo_mode) {
          // Stagger demo mode slightly so the live streaming UI feels responsive and readable
          for (const persona of personas) {
            await sleep(95);
            const { trace } = await evaluatePersonaStandalone(persona, captured, opts);
            traces.push(trace);
            send("persona_result", trace);
          }
        } else {
          // Concurrency-bounded parallel Gemini calls (5 at a time)
          const concurrency = 5;
          let cursor = 0;

          const worker = async () => {
            while (cursor < personas.length) {
              const idx = cursor++;
              const persona = personas[idx];
              const { trace, usedGemini } = await evaluatePersonaStandalone(
                persona,
                captured,
                opts
              );
              if (usedGemini) anyGemini = true;
              traces.push(trace);
              send("persona_result", trace);
            }
          };

          await Promise.all(
            Array.from({ length: Math.min(concurrency, personas.length) }, () => worker())
          );
        }

        send("status", {
          step: "synthesizing",
          message: "Synthesizing funnel drop-offs, diagnostic scores, and prioritized fixes...",
        } satisfies StatusPayload);

        const { conversionRate, funnelCounts } = computeFunnelMetrics(traces);
        const diagnosticScores = computeDiagnosticScores(captured, traces, funnelCounts);
        const synthesis = await synthesizeRecommendationsStandalone(
          captured,
          traces,
          conversionRate,
          funnelCounts,
          opts
        );

        const report: SwarmReport = {
          report_id: randomUUID(),
          target_url: captured.final_url,
          audience_preset: opts.audience_preset,
          capture_mode: captured.capture_mode,
          simulation_mode: anyGemini ? "gemini" : "demo",
          swarm_size: personas.length,
          device_mix: opts.device_mix,
          strictness: opts.strictness,
          market_context: opts.market_context,
          conversion_goal: opts.conversion_goal,
          load_time_ms: captured.load_time_ms,
          total_duration_ms: Date.now() - startMs,
          page_title: captured.title,
          executive_summary: synthesis.executive_summary,
          conversion_rate: conversionRate,
          funnel_counts: funnelCounts,
          diagnostic_scores: diagnosticScores,
          h1_headings: captured.h1_headings,
          ctas: captured.ctas,
          pricing_snippets: captured.pricing_snippets,
          trust_signals: captured.trust_signals,
          console_errors: captured.console_errors,
          persona_traces: traces,
          recommendations: synthesis.recommendations,
          desktop_screenshot_b64: captured.desktop_screenshot_b64 ?? null,
          desktop_scroll_screenshot_b64: captured.desktop_scroll_screenshot_b64 ?? null,
          mobile_screenshot_b64: captured.mobile_screenshot_b64 ?? null,
          created_at: new Date().toISOString(),
        };

        saveReportStandalone(report);
        send("report_complete", report);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Simulation failed unexpectedly.";
        send("error", { code: "SIMULATION_ERROR", message });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

