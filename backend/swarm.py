"""Stage 2, Stage 3, 5-axis diagnostics, and 1-on-1 Persona Interview engine."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import logging
import os
import random
import re
from typing import AsyncGenerator, Optional

from models import (
    BounceStage,
    CapturedPage,
    ConversionGoal,
    DiagnosticScores,
    FixRecommendation,
    InterviewLLMOutput,
    InterviewRequest,
    InterviewResponse,
    MarketContext,
    PersonaDecision,
    PersonaProfile,
    PersonaTrace,
    StrictnessLevel,
    SynthesisOutput,
)

logger = logging.getLogger(__name__)

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
MAX_CONCURRENT_GEMINI_CALLS = int(os.getenv("SWARM_CONCURRENCY", "5"))


def compute_funnel_metrics(traces: list[PersonaTrace]) -> tuple[float, dict[str, int]]:
    """Deterministically compute conversion rate and 4-stage funnel counts."""
    landed = len(traces)
    if landed == 0:
        return 0.0, {"landed": 0, "passed_hero": 0, "passed_trust": 0, "converted": 0}

    bounced_hero = sum(1 for t in traces if t.status == "BOUNCED" and t.bounce_stage == "hero")
    bounced_trust = sum(
        1 for t in traces if t.status == "BOUNCED" and t.bounce_stage == "navigation_trust"
    )
    converted = sum(1 for t in traces if t.status == "CONVERTED")

    passed_hero = max(0, landed - bounced_hero)
    passed_trust = max(0, passed_hero - bounced_trust)
    conversion_rate = round((converted / landed) * 100.0, 1)

    return conversion_rate, {
        "landed": landed,
        "passed_hero": passed_hero,
        "passed_trust": passed_trust,
        "converted": converted,
    }


def compute_diagnostic_scores(
    page: CapturedPage,
    traces: list[PersonaTrace],
    funnel_counts: dict[str, int],
) -> DiagnosticScores:
    """Deterministically compute 5-axis UX diagnostic scores (0-100) and overall grade."""
    landed = max(1, funnel_counts.get("landed", len(traces)) or 1)
    passed_hero = funnel_counts.get("passed_hero", 0)
    passed_trust = funnel_counts.get("passed_trust", 0)
    converted = funnel_counts.get("converted", 0)

    # 1. Clarity: Hero retention + heading/meta structure
    hero_rate = passed_hero / landed
    h1_bonus = 12 if (page.h1_headings and 12 <= len(page.h1_headings[0]) <= 75) else 4
    meta_bonus = 8 if page.meta_description else 2
    clarity = min(99, max(18, int(round(hero_rate * 78 + h1_bonus + meta_bonus))))

    # 2. Trust: Retention across trust stage + concrete proof signals
    trust_denom = max(1, passed_hero)
    trust_stage_rate = passed_trust / trust_denom if passed_hero > 0 else 0.25
    concrete_proof = sum(
        1
        for s in page.trust_signals
        if re.search(r"(\d+|SOC2|HIPAA|ISO|Apache|SBP|warranty|verified)", s, re.I)
    )
    trust = min(98, max(15, int(round(trust_stage_rate * 72 + min(24, concrete_proof * 12)))))

    # 3. Pricing & CTA: Final stage conversion + explicit pricing snippets
    pricing_denom = max(1, passed_trust)
    pricing_stage_rate = converted / pricing_denom if passed_trust > 0 else 0.2
    pricing_bonus = 20 if page.pricing_snippets else 0
    cta_bonus = 8 if page.ctas else 0
    pricing_cta = min(98, max(14, int(round(pricing_stage_rate * 70 + pricing_bonus + cta_bonus))))

    # 4. Mobile UX: Mobile persona sentiment & conversion
    mobile_traces = [t for t in traces if t.device == "mobile"]
    if mobile_traces:
        mob_conv = sum(1 for t in mobile_traces if t.status == "CONVERTED") / len(mobile_traces)
        mob_sent = sum(t.sentiment_score for t in mobile_traces) / (len(mobile_traces) * 10.0)
        mobile_ux = min(98, max(20, int(round(mob_conv * 55 + mob_sent * 42))))
    else:
        avg_sent = (sum(t.sentiment_score for t in traces) / (len(traces) * 10.0)) if traces else 0.65
        mobile_ux = min(95, max(35, int(round(avg_sent * 85))))

    # 5. Speed & Vitals: Load time + console errors
    ms = page.load_time_ms
    if ms <= 900:
        speed_base = 96
    elif ms <= 1500:
        speed_base = 88
    elif ms <= 2400:
        speed_base = 74
    elif ms <= 3500:
        speed_base = 56
    else:
        speed_base = 38
    err_penalty = min(25, len(page.console_errors) * 6)
    speed_vitals = max(18, speed_base - err_penalty)

    avg_all = (clarity + trust + pricing_cta + mobile_ux + speed_vitals) / 5.0
    if avg_all >= 86:
        grade = "A+"
    elif avg_all >= 78:
        grade = "A"
    elif avg_all >= 66:
        grade = "B"
    elif avg_all >= 52:
        grade = "C"
    else:
        grade = "D"

    return DiagnosticScores(
        clarity=clarity,
        trust=trust,
        pricing_cta=pricing_cta,
        mobile_ux=mobile_ux,
        speed_vitals=speed_vitals,
        overall_grade=grade,
    )


def _build_dom_summary(page: CapturedPage, what_if_override: Optional[str] = None) -> str:
    """Assemble compact textual context from Stage 1 capture."""
    parts = [
        f"URL: {page.final_url}",
        f"Capture Mode: {page.capture_mode}",
        f"Load Time: {page.load_time_ms} ms",
        f"Page Title: {page.title or 'N/A'}",
        f"Meta Description: {page.meta_description or 'N/A'}",
        f"Headings (H1/H2): {', '.join(page.h1_headings[:6]) or 'None detected'}",
        f"Primary CTAs/Links: {', '.join(page.ctas[:14]) or 'None detected'}",
        f"Pricing Snippets: {' | '.join(page.pricing_snippets[:4]) or 'No explicit pricing visible'}",
        f"Trust Signals: {' | '.join(page.trust_signals[:4]) or 'Few explicit trust/security badges visible'}",
        f"Console Errors: {', '.join(page.console_errors[:4]) or 'None'}",
    ]
    if what_if_override:
        parts.append(
            f"PROPOSED COPY/UX REWRITE UNDER TEST (evaluate as if this replaces the current hero/CTA):\n{what_if_override}"
        )
    parts.append(f"Visible Page Text (truncated):\n{page.visible_text[:3200]}")
    return "\n".join(parts)


def _attach_jpeg(contents: list, label: str, b64_payload: Optional[str], types_module) -> None:
    """Attach raw JPEG screenshots to Gemini multimodal contents (skipping SVG data URIs)."""
    if not b64_payload or b64_payload.startswith("data:image/svg"):
        return
    clean_b64 = b64_payload.split(",", 1)[1] if b64_payload.startswith("data:") else b64_payload
    contents.append(label)
    contents.append(
        types_module.Part.from_bytes(
            data=base64.b64decode(clean_b64),
            mime_type="image/jpeg",
        )
    )


def _build_persona_contents(
    persona: PersonaProfile,
    page: CapturedPage,
    dom_summary: str,
    types_module,
    strictness: StrictnessLevel = "realistic",
    market_context: MarketContext = "global",
    conversion_goal: ConversionGoal = "signup",
) -> list:
    """Build multimodal prompt parts tailored to the persona's device and simulation parameters."""
    strictness_guide = {
        "lenient": "Be generous like warm referral traffic: overlook minor polish flaws if the core offer makes sense.",
        "realistic": "Evaluate with realistic everyday buyer skepticism.",
        "brutal": "Be a ruthless, cynical evaluator: bounce immediately on vague buzzwords, missing pricing, or weak proof.",
    }[strictness]
    market_guide = {
        "global": "Global international market expectations.",
        "pakistan": "Pakistan local market context (consider PKR affordability, local payment/COD/SBP trust cues, and 4G load speed).",
        "us_eu": "US/EU buyer context (expect SOC2/GDPR compliance, transparent USD/EUR SaaS pricing, and clean UX).",
    }[market_context]
    goal_guide = {
        "signup": "Self-serve account/free-trial signup",
        "purchase": "Direct checkout/product purchase",
        "book_demo": "Booking a sales discovery demo",
        "waitlist": "Joining an early-access waitlist",
    }[conversion_goal]

    prompt = (
        "You are simulating a real human website visitor in a conversion focus group.\n"
        "Stay strictly in character. Sound like a real human speaking candidly — never robotic.\n"
        "Ground your reaction ONLY in what is actually visible in the attached screenshots and DOM summary.\n\n"
        f"SIMULATION PARAMETERS:\n"
        f"- Target Conversion Action: {goal_guide}\n"
        f"- Evaluator Strictness: {strictness.upper()} — {strictness_guide}\n"
        f"- Market Context: {market_guide}\n\n"
        f"PERSONA PROFILE:\n"
        f"- Name: {persona.name}\n"
        f"- Role: {persona.role}\n"
        f"- Device: {persona.device.upper()} (judge layout, readability, and CTA prominence on {persona.device})\n"
        f"- Patience Level: {persona.patience}\n"
        f"- Budget Sensitivity: {persona.budget_sensitivity}\n"
        f"- Goal: {persona.goal}\n"
        f"- Dealbreaker: {persona.dealbreaker}\n\n"
        "EVALUATION RUBRIC:\n"
        "1. Hero Impression ('hero'): Within 5 seconds, is the value proposition clear and relevant to your goal?\n"
        "2. Navigation & Trust ('navigation_trust'): Can you find key info, social proof, or security/credibility signals?\n"
        "3. Pricing & CTA ('pricing_cta'): Is pricing transparent/acceptable and the next action frictionless?\n\n"
        "If any stage triggers your dealbreaker or exhausts your patience, set status='BOUNCED' and "
        "bounce_stage to the exact stage where you dropped off ('hero', 'navigation_trust', or 'pricing_cta').\n"
        "Otherwise set status='CONVERTED' and bounce_stage=null.\n"
        "Write raw_thought as 1-2 vivid first-person sentences reacting to specific text or visuals on this page.\n"
        "Write friction_point naming the concrete UI element, copy phrase, or missing information that caused "
        "hesitation or drop-off (or minor friction even if you converted).\n\n"
        f"WEBSITE TELEMETRY & DOM:\n{dom_summary}"
    )

    contents: list = [prompt]

    if persona.device == "mobile" and page.mobile_screenshot_b64:
        _attach_jpeg(
            contents,
            "Attached Screenshot 1: Mobile Viewport (390x844)",
            page.mobile_screenshot_b64,
            types_module,
        )
        _attach_jpeg(
            contents,
            "Attached Screenshot 2: Lower/Pricing Section Context",
            page.desktop_scroll_screenshot_b64,
            types_module,
        )
    else:
        _attach_jpeg(
            contents,
            "Attached Screenshot 1: Desktop Above-the-Fold (1280x800)",
            page.desktop_screenshot_b64,
            types_module,
        )
        _attach_jpeg(
            contents,
            "Attached Screenshot 2: Desktop Mid-Page / Pricing Section",
            page.desktop_scroll_screenshot_b64,
            types_module,
        )

    return contents


async def _evaluate_single_persona_gemini(
    client,
    types_module,
    semaphore: asyncio.Semaphore,
    persona: PersonaProfile,
    page: CapturedPage,
    dom_summary: str,
    strictness: StrictnessLevel = "realistic",
    market_context: MarketContext = "global",
    conversion_goal: ConversionGoal = "signup",
) -> PersonaTrace:
    """Evaluate one persona via Gemini 2.5 Flash with retries and structured output."""
    contents = _build_persona_contents(
        persona,
        page,
        dom_summary,
        types_module,
        strictness=strictness,
        market_context=market_context,
        conversion_goal=conversion_goal,
    )
    last_exc: Optional[Exception] = None

    for attempt in range(3):
        try:
            async with semaphore:
                response = await client.aio.models.generate_content(
                    model=GEMINI_MODEL,
                    contents=contents,
                    config=types_module.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=PersonaDecision,
                        thinking_config=types_module.ThinkingConfig(thinking_budget=0),
                        temperature=0.7,
                    ),
                )
            if response.parsed and isinstance(response.parsed, PersonaDecision):
                decision = response.parsed
            elif response.text:
                decision = PersonaDecision.model_validate_json(response.text)
            else:
                raise ValueError("Empty Gemini structured response")

            return PersonaTrace(
                persona_id=persona.id,
                persona_name=persona.name,
                persona_role=persona.role,
                device=persona.device,
                patience=persona.patience,
                goal=persona.goal,
                status=decision.status,
                bounce_stage=decision.bounce_stage,
                sentiment_score=decision.sentiment_score,
                raw_thought=decision.raw_thought,
                friction_point=decision.friction_point,
            )
        except Exception as exc:
            last_exc = exc
            backoff = (0.7 * (2**attempt)) + random.uniform(0.05, 0.35)
            logger.warning(
                "Persona %s Gemini attempt %d failed (%s); retrying in %.2fs.",
                persona.id,
                attempt + 1,
                exc,
                backoff,
            )
            await asyncio.sleep(backoff)

    logger.error("Persona %s fell back to heuristic evaluation after Gemini errors: %s", persona.id, last_exc)
    return _heuristic_persona_trace(
        persona,
        page,
        what_if_override=None,
        strictness=strictness,
        market_context=market_context,
        conversion_goal=conversion_goal,
    )


def _pick_variant(seed_key: str, options: list[str]) -> str:
    digest = int(hashlib.md5(seed_key.encode("utf-8")).hexdigest()[:8], 16)
    return options[digest % len(options)]


def _heuristic_persona_trace(
    persona: PersonaProfile,
    page: CapturedPage,
    what_if_override: Optional[str] = None,
    strictness: StrictnessLevel = "realistic",
    market_context: MarketContext = "global",
    conversion_goal: ConversionGoal = "signup",
) -> PersonaTrace:
    """Rich, distinct, persona-voiced evaluation used in Demo Mode or emergency fallback."""
    has_pricing = bool(page.pricing_snippets)
    concrete_trust = any(
        re.search(r"(\d+|SOC2|HIPAA|ISO|Apache|SBP|warranty)", s, re.IGNORECASE)
        for s in page.trust_signals
    )
    has_buzzwords = any(
        kw in " ".join(page.h1_headings + [page.visible_text[:300]]).lower()
        for kw in ("10x", "ai magic", "synergy", "next-gen")
    )
    has_clear_h1 = bool(page.h1_headings and len(page.h1_headings[0]) >= 10)
    slow_load = page.load_time_ms > (2200 if strictness == "brutal" else 2800)
    has_override = bool(what_if_override and len(what_if_override.strip()) > 15)

    h1_sample = page.h1_headings[0] if page.h1_headings else (page.title or page.final_url)
    cta_sample = page.ctas[0] if page.ctas else "Get Started"
    price_sample = page.pricing_snippets[0] if page.pricing_snippets else "unlisted pricing"
    role_short = persona.role.split("(")[0].strip()
    seed = f"{persona.id}:{page.final_url}:{what_if_override or ''}"

    wants_self_serve = conversion_goal in ("signup", "waitlist") and any(
        "demo" in c.lower() or "contact sales" in c.lower() for c in page.ctas
    )

    if (
        not has_clear_h1
        or (slow_load and persona.patience == "low" and not has_override)
        or (has_buzzwords and strictness != "lenient" and persona.patience == "low" and not has_override)
    ):
        status = "BOUNCED"
        bounce_stage: Optional[BounceStage] = "hero"
        score = 3 if slow_load else 4
        thought = _pick_variant(
            seed + ":hero",
            [
                f"'{h1_sample[:52]}' reads like a pitch deck slide, not a product — after waiting {page.load_time_ms}ms on {persona.device}, I still can't tell what workflow it actually replaces.",
                f"I opened this hoping to {persona.goal[:55].lower()}, but '{h1_sample[:48]}' is pure buzzwords with zero concrete product screenshot above the fold.",
                f"On {persona.device}, a {page.load_time_ms}ms load followed by '{h1_sample[:45]}' loses me immediately; tell me what it does in plain English.",
                f"As a {role_short}, whenever I see vague claims like '{h1_sample[:48]}' instead of how the engine works, I close the tab.",
            ],
        )
        friction = _pick_variant(
            seed + ":hero_f",
            [
                f"Hero H1 '{h1_sample[:48]}' relies on abstract hype rather than a specific user outcome.",
                f"Slow {page.load_time_ms}ms initial render paired with non-specific hero copy on {persona.device}.",
                f"Above-the-fold layout lacks an immediate product Mechanism/UI proof for '{persona.goal[:45]}...'",
            ],
        )
    elif (
        not concrete_trust
        and not has_override
        and (
            strictness == "brutal"
            or persona.patience != "high"
            or any(
                k in persona.dealbreaker.lower()
                for k in ("security", "trust", "proof", "review", "compliance", "metrics")
            )
        )
    ):
        status = "BOUNCED"
        bounce_stage = "navigation_trust"
        score = 4 if strictness == "brutal" else 5
        thought = _pick_variant(
            seed + ":trust",
            [
                f"The premise behind '{h1_sample[:45]}' is intriguing, yet there are zero named customer metrics, SOC2 badges, or real architecture docs to back it up.",
                f"Before I risk my team's workflow as a {role_short}, I need verifiable proof — 'trusted by innovative teams' without logos or benchmarks doesn't cut it.",
                f"I scrolled past the hero looking for real user reviews, security compliance, or live telemetry, and came up empty.",
                f"My dealbreaker is {persona.dealbreaker[:65].lower()} — right now this page asks for trust without showing any receipts.",
            ],
        )
        friction = _pick_variant(
            seed + ":trust_f",
            [
                "Unquantified social proof — missing named logos, benchmark numbers, or SOC2/compliance verification.",
                f"No technical documentation or credibility evidence visible before pushing '{cta_sample}'.",
                "Trust strip lacks concrete customer outcomes, SLA guarantees, or refund/security assurances.",
            ],
        )
    elif (
        (not has_pricing and persona.budget_sensitivity in ("high", "medium") and not has_override)
        or (wants_self_serve and persona.budget_sensitivity == "high" and not has_override)
        or (
            market_context == "pakistan"
            and not any(k in page.visible_text.lower() for k in ("pkr", "free", "$0", "sbp", "cod"))
            and persona.budget_sensitivity == "high"
            and not has_override
        )
        or (
            strictness == "brutal"
            and persona.device == "mobile"
            and not has_override
            and any("checkout" in p.lower() or "contact sales" in p.lower() for p in page.pricing_snippets)
        )
    ):
        status = "BOUNCED"
        bounce_stage = "pricing_cta"
        score = 5
        thought = _pick_variant(
            seed + ":price",
            [
                f"I was ready to try it, then hit '{cta_sample}' with {price_sample[:45]} — I'm not sitting through a 30-minute sales call just to learn the starting price.",
                f"On {persona.device}, gating access behind '{cta_sample}' with no self-serve free tier is an instant pass for my budget.",
                f"Everything looked solid until pricing: as a {role_short}, hidden seat minimums or surprise checkout costs make me bounce right at the finish line.",
                f"I wanted a frictionless way to {conversion_goal.replace('_', ' ')}, not an opaque '{cta_sample}' form with zero transparent tier breakdown.",
            ],
        )
        friction = _pick_variant(
            seed + ":price_f",
            [
                f"Primary CTA '{cta_sample}' hides starting price and lacks a no-credit-card self-serve path.",
                f"Pricing friction ({price_sample[:55]}) blocks budget-conscious visitors at final conversion.",
                f"High commitment CTA '{cta_sample}' without transparent tier limits or instant trial sandbox.",
            ],
        )
    else:
        status = "CONVERTED"
        bounce_stage = None
        score = 9 if has_override else (8 if (has_pricing and concrete_trust) else 7)
        thought = (
            _pick_variant(
                seed + ":conv_override",
                [
                    f"That updated hero & CTA immediately answers my biggest question — clear outcome, upfront terms, and zero guesswork. I'm clicking '{cta_sample}'.",
                    f"Much sharper! Seeing transparent terms right beside '{cta_sample}' removes my hesitation as a {role_short}; I'd sign up on {persona.device} right now.",
                    f"Now this speaks my language — concrete value instead of fluff, and a low-friction path to {conversion_goal.replace('_', ' ')}.",
                ],
            )
            if has_override
            else _pick_variant(
                seed + ":conv",
                [
                    f"'{h1_sample[:48]}' nails what I care about as a {role_short}, and '{price_sample[:42]}' gives me enough clarity to click '{cta_sample}'.",
                    f"Clean hierarchy on {persona.device}, credible proof ({(page.trust_signals[0] if page.trust_signals else 'solid positioning')[:40]}), and a straightforward '{cta_sample}' flow.",
                    f"Fast {page.load_time_ms}ms load and zero nonsense — the offer matches my goal so I'm comfortable converting here.",
                ],
            )
        )
        friction = (
            "Primary objection resolved by the rewrite; an interactive 30-second product tour could push conviction even higher."
            if has_override
            else _pick_variant(
                seed + ":conv_f",
                [
                    f"Minor microcopy polish: clarify exact setup time (~2 mins) directly underneath '{cta_sample}'.",
                    f"On {persona.device}, surfacing a compact FAQ or comparison toggle near pricing would speed up sign-off.",
                    "Consider pinning a subtle security/guarantee badge right beside the primary action button.",
                ],
            )
        )

    return PersonaTrace(
        persona_id=persona.id,
        persona_name=persona.name,
        persona_role=persona.role,
        device=persona.device,
        patience=persona.patience,
        goal=persona.goal,
        status=status,  # type: ignore[arg-type]
        bounce_stage=bounce_stage,
        sentiment_score=score,
        raw_thought=thought,
        friction_point=friction,
    )


async def stream_persona_swarm(
    personas: list[PersonaProfile],
    page: CapturedPage,
    demo_mode: bool = False,
    what_if_override: Optional[str] = None,
    strictness: StrictnessLevel = "realistic",
    market_context: MarketContext = "global",
    conversion_goal: ConversionGoal = "signup",
) -> AsyncGenerator[tuple[PersonaTrace, str], None]:
    """Run Stage 2 swarm concurrently and yield each (PersonaTrace, simulation_mode) as it finishes."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    use_demo = demo_mode or not api_key

    if use_demo:
        async def _delayed_demo(idx: int, persona: PersonaProfile) -> PersonaTrace:
            await asyncio.sleep(0.11 + (idx * 0.10) + random.uniform(0.02, 0.12))
            return _heuristic_persona_trace(
                persona,
                page,
                what_if_override=what_if_override,
                strictness=strictness,
                market_context=market_context,
                conversion_goal=conversion_goal,
            )

        tasks = [asyncio.create_task(_delayed_demo(i, p)) for i, p in enumerate(personas)]
        for coro in asyncio.as_completed(tasks):
            trace = await coro
            yield trace, "demo"
        return

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    semaphore = asyncio.Semaphore(MAX_CONCURRENT_GEMINI_CALLS)
    dom_summary = _build_dom_summary(page, what_if_override=what_if_override)

    tasks = [
        asyncio.create_task(
            _evaluate_single_persona_gemini(
                client,
                types,
                semaphore,
                p,
                page,
                dom_summary,
                strictness=strictness,
                market_context=market_context,
                conversion_goal=conversion_goal,
            )
        )
        for p in personas
    ]
    for coro in asyncio.as_completed(tasks):
        trace = await coro
        yield trace, "gemini"


async def synthesize_recommendations(
    page: CapturedPage,
    traces: list[PersonaTrace],
    conversion_rate: float,
    funnel_counts: dict[str, int],
    simulation_mode: str,
) -> SynthesisOutput:
    """Stage 3: Cluster friction points and generate concrete Before vs. After fixes + code snippets."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if simulation_mode == "demo" or not api_key:
        return _fallback_synthesis(page, traces, conversion_rate, funnel_counts)

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        trace_lines = "\n".join(
            f"- {t.persona_name} ({t.persona_role}, {t.device}): {t.status}"
            + (f" @ {t.bounce_stage}" if t.bounce_stage else "")
            + f" | Sentiment {t.sentiment_score}/10 | Friction: {t.friction_point} | Quote: {t.raw_thought}"
            for t in traces
        )
        prompt = (
            "You are a Principal Conversion Rate Optimization (CRO) Strategist & Staff Frontend Engineer.\n"
            f"Target URL: {page.final_url}\n"
            f"Page Title: {page.title}\n"
            f"Headings: {', '.join(page.h1_headings[:5])}\n"
            f"CTAs: {', '.join(page.ctas[:10])}\n"
            f"Deterministic Conversion Rate: {conversion_rate}%\n"
            f"Deterministic Funnel Counts: {funnel_counts}\n\n"
            f"ALL {len(traces)} PERSONA TRACES:\n{trace_lines}\n\n"
            f"Cluster the top 3 highest-impact conversion killers across these {len(traces)} personas.\n"
            "For each recommendation:\n"
            "- Use exact observed copy/elements from the page in before_example.\n"
            "- Write a crisp, drop-in replacement in after_suggestion.\n"
            "- Provide a concise, clean HTML/Tailwind snippet (4-8 lines) in code_snippet implementing after_suggestion.\n"
            "- Count affected_personas_count accurately from the traces above.\n"
            "- Provide an estimated_lift_pct (integer 5-35) if fixed.\n"
            "Also write a concise 2-sentence executive_summary."
        )
        response = await client.aio.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=SynthesisOutput,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
                temperature=0.35,
            ),
        )
        if response.parsed and isinstance(response.parsed, SynthesisOutput):
            return response.parsed
        if response.text:
            return SynthesisOutput.model_validate_json(response.text)
    except Exception as exc:
        logger.warning("Stage 3 synthesis failed (%s); using deterministic synthesis fallback.", exc)

    return _fallback_synthesis(page, traces, conversion_rate, funnel_counts)


def _fallback_synthesis(
    page: CapturedPage,
    traces: list[PersonaTrace],
    conversion_rate: float,
    funnel_counts: dict[str, int],
) -> SynthesisOutput:
    """Deterministic fallback synthesis grounded in the captured page & persona traces."""
    bounced = [t for t in traces if t.status == "BOUNCED"]
    hero_bounces = sum(1 for t in bounced if t.bounce_stage == "hero")
    trust_bounces = sum(1 for t in bounced if t.bounce_stage == "navigation_trust")
    pricing_bounces = sum(1 for t in bounced if t.bounce_stage == "pricing_cta")

    hero_text = page.h1_headings[0] if page.h1_headings else (page.title or "Current Hero Headline")
    brand_guess = (page.title.split("—")[0].split("|")[0].strip() or "Product")[:28]
    cta_text = page.ctas[0] if page.ctas else "Get Started"
    pricing_text = page.pricing_snippets[0] if page.pricing_snippets else "Pricing hidden behind sales call"

    recs = [
        FixRecommendation(
            priority="HIGH" if hero_bounces >= 2 or pricing_bounces >= 2 else "MEDIUM",
            area="Hero Value Proposition & Outcome Clarity",
            issue_summary=(
                "Low-patience visitors could not map the opening headline to a measurable workflow outcome "
                "within the first 5 seconds."
            ),
            before_example=hero_text[:140],
            after_suggestion=(
                f"{brand_guess}: Automate pipeline follow-ups & close deals 2× faster — live in 3 minutes, free up to 5 seats"
                if "pulseflow" in page.final_url.lower()
                else f"{hero_text[:58]} — Ship in 2 minutes with upfront pricing & interactive sandbox"
            ),
            code_snippet=(
                '<section className="mx-auto max-w-3xl py-16 text-center">\n'
                '  <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-400">2-Minute Self-Serve Setup</span>\n'
                f'  <h1 className="mt-4 text-4xl font-semibold tracking-tight">{brand_guess} — Concrete Outcome Without Guesswork</h1>\n'
                '  <p className="mt-3 text-base text-neutral-400">Start free with transparent pricing and live product preview.</p>\n'
                "</section>"
            ),
            affected_personas_count=max(1, hero_bounces + 1),
            estimated_lift_pct=16,
        ),
        FixRecommendation(
            priority="HIGH" if pricing_bounces >= 2 else "MEDIUM",
            area="Self-Serve CTA & Upfront Pricing Microcopy",
            issue_summary=(
                "Budget-conscious evaluators dropped off when the primary CTA demanded commitment without "
                "displaying free-tier boundaries, delivery ETA, or starting price."
            ),
            before_example=f"CTA: '{cta_text}' ({pricing_text[:90]})",
            after_suggestion=(
                f"'Start Free Workspace — $0/mo (No Card)' + secondary '{cta_text}' link & inline starting price"
            ),
            code_snippet=(
                '<div className="mt-6 flex flex-wrap items-center justify-center gap-3">\n'
                '  <a href="/signup" className="rounded-full bg-blue-600 px-6 py-3 text-sm font-semibold text-white">Start Free — No Card Required</a>\n'
                f'  <a href="/demo" className="rounded-full border border-neutral-700 px-5 py-3 text-sm">{cta_text}</a>\n'
                '  <p className="w-full text-xs text-neutral-400">Free up to 5 users · Pro starts at $29/mo · Cancel anytime</p>\n'
                "</div>"
            ),
            affected_personas_count=max(1, pricing_bounces + 1),
            estimated_lift_pct=21,
        ),
        FixRecommendation(
            priority="MEDIUM" if trust_bounces >= 1 else "LOW",
            area="Quantified Trust Strip & Mobile Hierarchy",
            issue_summary=(
                "Skeptical buyers searched above the fold for named customer metrics, compliance badges, "
                "and thumb-friendly mobile spacing before trusting the platform."
            ),
            before_example="Unquantified social proof buried below the primary viewport fold",
            after_suggestion="Pin SOC2 / verified rating + named customer metric bar directly beneath the hero CTAs",
            code_snippet=(
                '<div className="mt-8 flex flex-wrap items-center justify-center gap-6 border-t border-neutral-800 pt-6 text-xs text-neutral-400">\n'
                '  <span>✓ SOC2 Type II Audited</span>\n'
                '  <span>★ 4.9/5 from 1,400+ verified teams</span>\n'
                '  <span>⚡ 99.99% Uptime SLA</span>\n'
                "</div>"
            ),
            affected_personas_count=max(1, trust_bounces + 1),
            estimated_lift_pct=11,
        ),
    ]

    total = len(traces) or 10
    summary = (
        f"Across {total} synthetic visitors ({funnel_counts['converted']}/{total} converted, {conversion_rate}% simulated CVR), "
        f"drop-offs clustered around hero clarity ({hero_bounces}), proof verification ({trust_bounces}), "
        f"and pricing/CTA friction ({pricing_bounces}). Pairing a concrete outcome headline with a no-card "
        "self-serve CTA unlocks the highest immediate conversion lift."
    )
    return SynthesisOutput(executive_summary=summary, recommendations=recs)


async def interview_persona(req: InterviewRequest) -> InterviewResponse:
    """Conduct a live 1-on-1 user research interview turn with a specific evaluated persona."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not req.demo_mode and api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=api_key)
            transcript = "\n".join(
                f"{'Founder' if m.role == 'user' else req.persona_name}: {m.content}"
                for m in req.history[-6:]
            )
            prompt = (
                f"You are {req.persona_name}, {req.persona_role}, browsing {req.target_url} on {req.device}.\n"
                f"Your patience is {req.patience}. Your goal: {req.goal}\n"
                f"Your evaluation result: {req.status}"
                + (f" (bounced at {req.bounce_stage})" if req.bounce_stage else "")
                + "\n"
                f"Your initial reaction was: \"{req.raw_thought}\"\n"
                f"Your noted friction point: \"{req.friction_point}\"\n"
                f"Observed Page Headings: {', '.join(req.h1_headings[:4])}\n"
                f"Observed CTAs: {', '.join(req.ctas[:6])}\n"
                f"Observed Pricing: {', '.join(req.pricing_snippets[:3]) or 'None visible'}\n\n"
                + (f"Conversation so far:\n{transcript}\n\n" if transcript else "")
                + f"Founder's question: {req.question}\n\n"
                "Respond in first person as this exact persona in 2-3 crisp, candid, specific sentences. "
                "Reference concrete copy or UX details from the page. Also provide a 1-sentence 'would_convert_if' "
                "stating the single concrete change that guarantees your conversion."
            )
            response = await client.aio.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=InterviewLLMOutput,
                    thinking_config=types.ThinkingConfig(thinking_budget=0),
                    temperature=0.65,
                ),
            )
            if response.parsed and isinstance(response.parsed, InterviewLLMOutput):
                return InterviewResponse(
                    reply=response.parsed.reply,
                    would_convert_if=response.parsed.would_convert_if,
                    simulation_mode="gemini",
                )
            if response.text:
                parsed = InterviewLLMOutput.model_validate_json(response.text)
                return InterviewResponse(
                    reply=parsed.reply,
                    would_convert_if=parsed.would_convert_if,
                    simulation_mode="gemini",
                )
        except Exception as exc:
            logger.warning("Gemini persona interview failed (%s); using persona heuristic reply.", exc)

    q = req.question.lower()
    h1 = req.h1_headings[0] if req.h1_headings else (req.page_title or req.target_url)
    cta = req.ctas[0] if req.ctas else "Get Started"
    role_short = req.persona_role.split("(")[0].strip()

    if any(k in q for k in ("headline", "hero", "copy", "rewrite", "say")):
        reply = (
            f"Drop the generic pitch in '{h1[:48]}' and state the exact workflow outcome in plain numbers. "
            f"As a {role_short} on {req.device}, if your hero told me what I can ship in the first 3 minutes "
            f"and showed a real UI preview right beside '{cta}', I wouldn't hesitate."
        )
    elif any(k in q for k in ("price", "pricing", "cost", "pay", "plan", "free", "tier")):
        reply = (
            f"Right now '{cta}' feels like a trap because I can't verify the starting cost or free-tier limits upfront. "
            f"Show a transparent $0 starter tier (no card required) and a predictable flat monthly Pro tier so I can validate ROI before talking to sales."
        )
    elif any(k in q for k in ("trust", "security", "proof", "badge", "review", "credib")):
        reply = (
            f"I need receipts, not adjectives. Put named customer metrics, verifiable reviews, and security/compliance "
            f"assurances (like SOC2, SLA, or refund terms) directly underneath '{cta}' so I know real teams rely on this."
        )
    else:
        reply = (
            f"Speaking candidly as a {role_short}, my main blocker was: {req.friction_point} "
            f"When I landed on {req.device}, '{h1[:45]}' paired with '{cta}' didn't give me fast enough proof that it solves my goal ({req.goal or 'quick evaluation'})."
        )

    unlock = (
        f"Replace '{cta}' with a no-card interactive sandbox/trial, show starting price above the fold, "
        f"and add 1 concrete benchmark or customer metric directly under the H1."
    )
    return InterviewResponse(reply=reply, would_convert_if=unlock, simulation_mode="demo")
