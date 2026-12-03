"""Automated verification suite for Synthetic User Swarm backend."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from capture import CaptureError, _extract_dom_from_soup, validate_and_normalize_url  # noqa: E402
from models import PersonaTrace  # noqa: E402
from swarm import compute_funnel_metrics  # noqa: E402


def test_url_normalization_and_ssrf_guard(monkeypatch):
    monkeypatch.setenv("ALLOW_LOCAL_URLS", "false")
    assert validate_and_normalize_url("example.com") == "https://example.com"

    with pytest.raises(CaptureError):
        validate_and_normalize_url("http://127.0.0.1:8080")

    with pytest.raises(CaptureError):
        validate_and_normalize_url("http://169.254.169.254/latest/meta-data/")

    with pytest.raises(CaptureError):
        validate_and_normalize_url("ftp://example.com")


def test_html_fallback_extraction():
    html = """
    <html>
      <head>
        <title>Acme Cloud — Ship Faster</title>
        <meta name="description" content="Deploy APIs in seconds." />
      </head>
      <body>
        <h1>Deploy Production APIs in 60 Seconds</h1>
        <button class="btn-primary">Start Free Trial</button>
        <a href="/pricing">Pricing starts at $19/mo</a>
        <p>SOC2 Type II certified and trusted by 1,200 teams.</p>
      </body>
    </html>
    """
    captured = _extract_dom_from_soup(html, "https://acme.test", "https://acme.test", 420)
    assert captured.capture_mode == "html_fallback"
    assert captured.title == "Acme Cloud — Ship Faster"
    assert "Deploy Production APIs in 60 Seconds" in captured.h1_headings
    assert "Start Free Trial" in captured.ctas
    assert captured.pricing_snippets
    assert captured.trust_signals


def test_deterministic_funnel_math():
    traces = [
        PersonaTrace(
            persona_id="1",
            persona_name="A",
            persona_role="R",
            device="desktop",
            status="BOUNCED",
            bounce_stage="hero",
            sentiment_score=3,
            raw_thought="Unclear hero.",
            friction_point="H1",
        ),
        PersonaTrace(
            persona_id="2",
            persona_name="B",
            persona_role="R",
            device="mobile",
            status="BOUNCED",
            bounce_stage="navigation_trust",
            sentiment_score=4,
            raw_thought="No proof.",
            friction_point="Trust",
        ),
        PersonaTrace(
            persona_id="3",
            persona_name="C",
            persona_role="R",
            device="desktop",
            status="BOUNCED",
            bounce_stage="pricing_cta",
            sentiment_score=5,
            raw_thought="Hidden price.",
            friction_point="Pricing",
        ),
        PersonaTrace(
            persona_id="4",
            persona_name="D",
            persona_role="R",
            device="desktop",
            status="CONVERTED",
            bounce_stage=None,
            sentiment_score=8,
            raw_thought="Great.",
            friction_point="None",
        ),
    ]
    cvr, counts = compute_funnel_metrics(traces)
    assert cvr == 25.0
    assert counts == {
        "landed": 4,
        "passed_hero": 3,
        "passed_trust": 2,
        "converted": 1,
    }


def _parse_sse_frames(raw_text: str) -> list[tuple[str, dict]]:
    frames: list[tuple[str, dict]] = []
    for block in raw_text.strip().split("\n\n"):
        if not block.strip():
            continue
        event_name = "message"
        data_lines: list[str] = []
        for line in block.splitlines():
            if line.startswith("event:"):
                event_name = line.split(":", 1)[1].strip()
            elif line.startswith("data:"):
                data_lines.append(line.split(":", 1)[1].strip())
        if data_lines:
            frames.append((event_name, json.loads("\n".join(data_lines))))
    return frames


def test_end_to_end_sse_simulation_and_persistence(tmp_path, monkeypatch):
    db_file = tmp_path / "test_reports.db"
    monkeypatch.setenv("SQLITE_PATH", str(db_file))
    monkeypatch.setenv("USE_FIRESTORE", "false")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    # Re-import main cleanly against temporary SQLite DB
    if "main" in sys.modules:
        del sys.modules["main"]
    import main  # noqa: E402

    client = TestClient(main.app)

    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    assert health_resp.json()["status"] == "ok"

    resp = client.post(
        "/api/simulate",
        json={
            "url": "demo://saas-landing",
            "audience_preset": "saas_buyers",
            "demo_mode": True,
        },
    )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers["content-type"]

    frames = _parse_sse_frames(resp.text)
    event_names = [name for name, _ in frames]
    assert "status" in event_names
    assert "capture_ready" in event_names
    assert event_names.count("persona_result") == 10
    assert event_names[-1] == "report_complete"

    personas_status = [payload for name, payload in frames if name == "status" and payload.get("step") == "personas"]
    assert len(personas_status) == 1
    assert len(personas_status[0]["roster"]) == 10

    capture_payload = [payload for name, payload in frames if name == "capture_ready"][0]
    assert "desktop_scroll_screenshot_b64" in capture_payload

    report_payload = frames[-1][1]
    report_id = report_payload["report_id"]
    assert report_payload["funnel_counts"]["landed"] == 10
    assert len(report_payload["recommendations"]) == 3

    fetched = client.get(f"/api/reports/{report_id}")
    assert fetched.status_code == 200
    assert fetched.json()["report_id"] == report_id

    listed = client.get("/api/reports")
    assert listed.status_code == 200
    assert any(item["report_id"] == report_id for item in listed.json())


def test_simulation_options_and_rich_demo_fixtures(tmp_path, monkeypatch):
    db_file = tmp_path / "test_options.db"
    monkeypatch.setenv("SQLITE_PATH", str(db_file))
    monkeypatch.setenv("USE_FIRESTORE", "false")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    if "main" in sys.modules:
        del sys.modules["main"]
    import main  # noqa: E402

    client = TestClient(main.app)
    resp = client.post(
        "/api/simulate",
        json={
            "url": "demo://fintech-app",
            "audience_preset": "pakistan_smb",
            "swarm_size": 15,
            "device_mix": "mobile_first",
            "strictness": "brutal",
            "market_context": "pakistan",
            "conversion_goal": "signup",
            "demo_mode": True,
        },
    )
    assert resp.status_code == 200
    frames = _parse_sse_frames(resp.text)
    event_names = [name for name, _ in frames]
    assert event_names.count("persona_result") == 15
    capture_payload = [payload for name, payload in frames if name == "capture_ready"][0]
    assert capture_payload["desktop_screenshot_b64"].startswith("data:image/svg+xml;base64,")
    assert capture_payload["mobile_screenshot_b64"].startswith("data:image/svg+xml;base64,")
    report_payload = frames[-1][1]
    assert report_payload["swarm_size"] == 15
    assert report_payload["market_context"] == "pakistan"
    assert report_payload["strictness"] == "brutal"
    assert report_payload["diagnostic_scores"]["overall_grade"] in ("A+", "A", "B", "C", "D")
    assert report_payload["recommendations"][0]["code_snippet"]

    interview_resp = client.post(
        "/api/interview",
        json={
            "persona_name": "Salman Chaudhry",
            "persona_role": "Software Export Agency Founder (Lahore)",
            "device": "desktop",
            "patience": "medium",
            "goal": "Verify USD/PKR fee transparency",
            "status": "BOUNCED",
            "bounce_stage": "pricing_cta",
            "raw_thought": "Hidden KYC steps slowed me down.",
            "friction_point": "Unclear onboarding doc list",
            "target_url": "https://zarflow.example/treasury",
            "page_title": "ZarFlow Treasury",
            "h1_headings": ["Global USD Accounts Built for Pakistani Founders"],
            "ctas": ["Open Business Account"],
            "pricing_snippets": ["0.65% flat FX"],
            "question": "What pricing or hero change would make you convert right now?",
            "demo_mode": True,
        },
    )
    assert interview_resp.status_code == 200
    interview_json = interview_resp.json()
    assert len(interview_json["reply"]) > 20
    assert len(interview_json["would_convert_if"]) > 15

