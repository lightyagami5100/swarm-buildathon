"""FastAPI backend, SSE streaming orchestrator, and 1-on-1 Persona Interview API."""

from __future__ import annotations

import json
import logging
import os
import time
import uuid
from datetime import datetime, timezone
from typing import AsyncGenerator

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from capture import CaptureError, capture_page
from db import ReportStore
from demo_fixtures import get_demo_capture
from models import (
    InterviewRequest,
    InterviewResponse,
    PersonaTrace,
    ReportSummary,
    SimulateRequest,
    SwarmReport,
)
from personas import get_personas_for_request
from swarm import (
    compute_diagnostic_scores,
    compute_funnel_metrics,
    interview_persona,
    stream_persona_swarm,
    synthesize_recommendations,
)

load_dotenv()
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Synthetic User Swarm API",
    version="2.0.0",
    description="Autonomous N-persona Focus Group, UX Diagnostics & Conversion Simulator powered by Gemini 2.5 Flash.",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins if "*" not in allowed_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = ReportStore()


def _sse_event(event: str, payload: dict) -> str:
    """Format a Server-Sent Events frame."""
    return f"event: {event}\ndata: {json.dumps(payload)}\n\n"


@app.get("/health")
async def health() -> dict[str, str]:
    """Liveness check for Cloud Run and local dev."""
    gemini_configured = bool(os.getenv("GEMINI_API_KEY", "").strip())
    return {
        "status": "ok",
        "gemini_configured": "true" if gemini_configured else "false",
    }


@app.post("/api/simulate")
async def simulate(request: SimulateRequest) -> StreamingResponse:
    """Run the 3-stage 1-Capture, N-Agent simulation and stream SSE events."""

    async def event_stream() -> AsyncGenerator[str, None]:
        t0 = time.perf_counter()
        try:
            yield _sse_event(
                "status",
                {
                    "step": "capturing",
                    "message": "Launching single-instance browser & capturing desktop/mobile viewports...",
                },
            )

            if request.url.strip().startswith("demo://"):
                captured = get_demo_capture(request.url)
            else:
                captured = await capture_page(request.url)

            yield _sse_event(
                "capture_ready",
                {
                    "load_time_ms": captured.load_time_ms,
                    "capture_mode": captured.capture_mode,
                    "page_title": captured.title,
                    "final_url": captured.final_url,
                    "desktop_screenshot_b64": captured.desktop_screenshot_b64,
                    "desktop_scroll_screenshot_b64": captured.desktop_scroll_screenshot_b64,
                    "mobile_screenshot_b64": captured.mobile_screenshot_b64,
                    "h1_headings": captured.h1_headings[:6],
                    "ctas": captured.ctas[:12],
                    "pricing_snippets": captured.pricing_snippets[:6],
                    "trust_signals": captured.trust_signals[:6],
                    "console_errors": captured.console_errors[:6],
                    "console_errors_count": len(captured.console_errors),
                },
            )

            personas = await get_personas_for_request(
                audience_preset=request.audience_preset,
                custom_audience_prompt=request.custom_audience_prompt,
                swarm_size=request.swarm_size,
                device_mix=request.device_mix,
                market_context=request.market_context,
                demo_mode=request.demo_mode,
            )

            yield _sse_event(
                "status",
                {
                    "step": "personas",
                    "message": (
                        f"Generated {len(personas)} custom personas & deploying swarm..."
                        if request.audience_preset == "custom"
                        else f"Deploying {len(personas)} parallel persona agents via Gemini 2.5 Flash..."
                    ),
                    "roster": [
                        {
                            "persona_id": p.id,
                            "persona_name": p.name,
                            "persona_role": p.role,
                            "device": p.device,
                            "patience": p.patience,
                        }
                        for p in personas
                    ],
                },
            )

            traces: list[PersonaTrace] = []
            effective_sim_mode = "gemini"

            async for trace, sim_mode in stream_persona_swarm(
                personas=personas,
                page=captured,
                demo_mode=request.demo_mode,
                what_if_override=request.what_if_override,
                strictness=request.strictness,
                market_context=request.market_context,
                conversion_goal=request.conversion_goal,
            ):
                effective_sim_mode = sim_mode
                traces.append(trace)
                yield _sse_event("persona_result", trace.model_dump())

            yield _sse_event(
                "status",
                {
                    "step": "synthesizing",
                    "message": "Computing 5-axis UX diagnostics & synthesizing Before/After fixes...",
                },
            )

            conversion_rate, funnel_counts = compute_funnel_metrics(traces)
            diagnostic_scores = compute_diagnostic_scores(captured, traces, funnel_counts)
            synthesis = await synthesize_recommendations(
                page=captured,
                traces=traces,
                conversion_rate=conversion_rate,
                funnel_counts=funnel_counts,
                simulation_mode=effective_sim_mode,
            )

            total_duration_ms = int((time.perf_counter() - t0) * 1000)
            report_id = uuid.uuid4().hex[:12]
            report = SwarmReport(
                report_id=report_id,
                target_url=captured.final_url,
                audience_preset=(
                    f"custom: {request.custom_audience_prompt.strip()[:60]}"
                    if request.audience_preset == "custom" and request.custom_audience_prompt
                    else request.audience_preset
                ),
                capture_mode=captured.capture_mode,
                simulation_mode=effective_sim_mode,  # type: ignore[arg-type]
                swarm_size=len(personas),
                device_mix=request.device_mix,
                strictness=request.strictness,
                market_context=request.market_context,
                conversion_goal=request.conversion_goal,
                load_time_ms=captured.load_time_ms,
                total_duration_ms=total_duration_ms,
                page_title=captured.title,
                executive_summary=synthesis.executive_summary,
                conversion_rate=conversion_rate,
                funnel_counts=funnel_counts,
                diagnostic_scores=diagnostic_scores,
                h1_headings=captured.h1_headings[:6],
                ctas=captured.ctas[:12],
                pricing_snippets=captured.pricing_snippets[:6],
                trust_signals=captured.trust_signals[:6],
                console_errors=captured.console_errors[:6],
                persona_traces=traces,
                recommendations=synthesis.recommendations,
                desktop_screenshot_b64=captured.desktop_screenshot_b64,
                desktop_scroll_screenshot_b64=captured.desktop_scroll_screenshot_b64,
                mobile_screenshot_b64=captured.mobile_screenshot_b64,
                created_at=datetime.now(timezone.utc).isoformat(),
            )
            await store.save_report(report)
            yield _sse_event("report_complete", report.model_dump())

        except CaptureError as exc:
            logger.warning("Capture failed for %s: %s", request.url, exc)
            yield _sse_event("error", {"code": "CAPTURE_ERROR", "message": str(exc)})
        except Exception as exc:
            logger.exception("Unexpected simulation error: %s", exc)
            yield _sse_event(
                "error",
                {"code": "SIMULATION_ERROR", "message": f"Simulation failed: {exc}"},
            )

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/interview", response_model=InterviewResponse)
async def persona_interview_endpoint(request: InterviewRequest) -> InterviewResponse:
    """Conduct a live 1-on-1 user research interview with an evaluated persona."""
    return await interview_persona(request)


@app.get("/api/reports/{report_id}", response_model=SwarmReport)
async def get_report(report_id: str) -> SwarmReport:
    """Fetch a persisted SwarmReport for shareable report links."""
    report = await store.get_report(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Simulation report not found.")
    return report


@app.get("/api/reports", response_model=list[ReportSummary])
async def list_reports() -> list[ReportSummary]:
    """List the 10 most recent simulations for the dashboard history sidebar."""
    return await store.list_reports(limit=10)
