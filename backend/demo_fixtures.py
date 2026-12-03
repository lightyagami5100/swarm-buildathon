"""Rich demo target fixtures with rendered Desktop, Pricing/Scroll, and Mobile SVG previews."""

from __future__ import annotations

import base64
from html import escape

from models import CapturedPage


def _encode_svg_data_uri(svg: str) -> str:
    b64 = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    return f"data:image/svg+xml;base64,{b64}"


def _build_desktop_svg(
    brand: str,
    nav_items: list[str],
    badge: str,
    headline: str,
    subheadline: str,
    primary_cta: str,
    secondary_cta: str,
    accent: str,
    bg_top: str,
    bg_bottom: str,
    card_title: str,
    card_rows: list[tuple[str, str]],
) -> str:
    nav_svg = "".join(
        f'<text x="{260 + i * 115}" y="46" fill="#98989D" font-size="14" font-family="-apple-system, Inter, sans-serif">{escape(item)}</text>'
        for i, item in enumerate(nav_items[:4])
    )
    rows_svg = "".join(
        f'<rect x="740" y="{270 + i * 64}" width="420" height="48" rx="12" fill="#2C2C2E"/>'
        f'<text x="762" y="{299 + i * 64}" fill="#E5E5EA" font-size="14" font-family="-apple-system, Inter, sans-serif">{escape(k)}</text>'
        f'<text x="1138" y="{299 + i * 64}" text-anchor="end" fill="{accent}" font-size="14" font-weight="600" font-family="ui-monospace, SFMono-Regular, monospace">{escape(v)}</text>'
        for i, (k, v) in enumerate(card_rows[:4])
    )
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{bg_top}"/>
      <stop offset="100%" stop-color="{bg_bottom}"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="800" fill="url(#bg)"/>
  <rect x="0" y="0" width="1280" height="78" fill="rgba(28,28,30,0.72)"/>
  <line x1="0" y1="78" x2="1280" y2="78" stroke="#2C2C2E" stroke-width="1"/>
  <circle cx="92" cy="40" r="14" fill="{accent}"/>
  <text x="118" y="46" fill="#FFFFFF" font-size="18" font-weight="700" font-family="-apple-system, Inter, sans-serif">{escape(brand)}</text>
  {nav_svg}
  <rect x="1060" y="22" width="144" height="36" rx="18" fill="{accent}"/>
  <text x="1132" y="45" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(primary_cta[:16])}</text>

  <rect x="80" y="156" width="290" height="30" rx="15" fill="#1C1C1E" stroke="#3A3A3C"/>
  <text x="225" y="176" text-anchor="middle" fill="{accent}" font-size="12" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(badge)}</text>

  <text x="80" y="248" fill="#FFFFFF" font-size="48" font-weight="700" letter-spacing="-1" font-family="-apple-system, Inter, sans-serif">{escape(headline[:32])}</text>
  <text x="80" y="306" fill="#FFFFFF" font-size="48" font-weight="700" letter-spacing="-1" font-family="-apple-system, Inter, sans-serif">{escape(headline[32:64])}</text>
  <text x="80" y="366" fill="#AEAEB2" font-size="19" font-family="-apple-system, Inter, sans-serif">{escape(subheadline[:56])}</text>
  <text x="80" y="394" fill="#AEAEB2" font-size="19" font-family="-apple-system, Inter, sans-serif">{escape(subheadline[56:112])}</text>

  <rect x="80" y="440" width="210" height="52" rx="14" fill="{accent}"/>
  <text x="185" y="472" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(primary_cta)}</text>
  <rect x="308" y="440" width="185" height="52" rx="14" fill="#1C1C1E" stroke="#3A3A3C"/>
  <text x="400" y="472" text-anchor="middle" fill="#F2F2F7" font-size="15" font-weight="500" font-family="-apple-system, Inter, sans-serif">{escape(secondary_cta)}</text>

  <rect x="704" y="164" width="492" height="430" rx="24" fill="#1C1C1E" stroke="#38383A"/>
  <text x="740" y="216" fill="#FFFFFF" font-size="18" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(card_title)}</text>
  <text x="740" y="242" fill="#8E8E93" font-size="13" font-family="-apple-system, Inter, sans-serif">Live captured workspace preview</text>
  {rows_svg}
</svg>"""
    return _encode_svg_data_uri(svg)


def _build_pricing_svg(
    title: str,
    subtitle: str,
    tiers: list[tuple[str, str, str, str]],
    accent: str,
) -> str:
    cols = []
    for i, (name, price, desc, cta) in enumerate(tiers[:3]):
        x = 110 + i * 365
        is_mid = i == 1
        stroke = accent if is_mid else "#38383A"
        fill = "#1C1C1E" if is_mid else "#141416"
        cols.append(
            f'<rect x="{x}" y="210" width="330" height="450" rx="24" fill="{fill}" stroke="{stroke}" stroke-width="2"/>'
            f'<text x="{x + 32}" y="264" fill="#FFFFFF" font-size="20" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(name)}</text>'
            f'<text x="{x + 32}" y="330" fill="#FFFFFF" font-size="40" font-weight="700" font-family="-apple-system, Inter, sans-serif">{escape(price)}</text>'
            f'<text x="{x + 32}" y="384" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">{escape(desc[:34])}</text>'
            f'<text x="{x + 32}" y="410" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">{escape(desc[34:68])}</text>'
            f'<rect x="{x + 32}" y="570" width="266" height="48" rx="14" fill="{accent if is_mid else "#2C2C2E"}"/>'
            f'<text x="{x + 165}" y="600" text-anchor="middle" fill="#FFFFFF" font-size="15" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(cta)}</text>'
        )
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <rect width="1280" height="800" fill="#0B0B0D"/>
  <text x="640" y="106" text-anchor="middle" fill="#FFFFFF" font-size="38" font-weight="700" font-family="-apple-system, Inter, sans-serif">{escape(title)}</text>
  <text x="640" y="148" text-anchor="middle" fill="#8E8E93" font-size="18" font-family="-apple-system, Inter, sans-serif">{escape(subtitle)}</text>
  {"".join(cols)}
</svg>"""
    return _encode_svg_data_uri(svg)


def _build_mobile_svg(
    brand: str,
    headline: str,
    subheadline: str,
    primary_cta: str,
    price_note: str,
    accent: str,
    mobile_issue_tag: str,
) -> str:
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844" viewBox="0 0 390 844">
  <rect width="390" height="844" fill="#000000"/>
  <rect x="0" y="0" width="390" height="72" fill="#1C1C1E"/>
  <circle cx="34" cy="38" r="10" fill="{accent}"/>
  <text x="54" y="44" fill="#FFFFFF" font-size="16" font-weight="700" font-family="-apple-system, Inter, sans-serif">{escape(brand)}</text>
  <rect x="292" y="22" width="76" height="32" rx="16" fill="{accent}"/>
  <text x="330" y="42" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="600" font-family="-apple-system, Inter, sans-serif">Menu</text>

  <text x="24" y="150" fill="#FFFFFF" font-size="32" font-weight="700" font-family="-apple-system, Inter, sans-serif">{escape(headline[:20])}</text>
  <text x="24" y="190" fill="#FFFFFF" font-size="32" font-weight="700" font-family="-apple-system, Inter, sans-serif">{escape(headline[20:40])}</text>
  <text x="24" y="236" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">{escape(subheadline[:38])}</text>
  <text x="24" y="260" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">{escape(subheadline[38:76])}</text>

  <rect x="24" y="302" width="342" height="52" rx="14" fill="{accent}"/>
  <text x="195" y="334" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(primary_cta)}</text>

  <rect x="24" y="384" width="342" height="170" rx="20" fill="#1C1C1E" stroke="#38383A"/>
  <text x="44" y="424" fill="#FFFFFF" font-size="16" font-weight="600" font-family="-apple-system, Inter, sans-serif">{escape(price_note)}</text>
  <text x="44" y="460" fill="#FF9F0A" font-size="13" font-family="ui-monospace, SFMono-Regular, monospace">{escape(mobile_issue_tag)}</text>
  <rect x="44" y="490" width="302" height="36" rx="10" fill="#2C2C2E"/>
  <text x="195" y="513" text-anchor="middle" fill="#AEAEB2" font-size="12" font-family="-apple-system, Inter, sans-serif">Scroll to inspect plans &amp; terms</text>
</svg>"""
    return _encode_svg_data_uri(svg)


def get_demo_capture(demo_url: str) -> CapturedPage:
    """Return a rich, visually grounded CapturedPage fixture for built-in demo:// URLs."""
    slug = demo_url.strip().replace("demo://", "", 1).lower()

    if "ecom" in slug:
        return CapturedPage(
            url=f"demo://{slug}",
            final_url="https://kora-audio.example/studio-anc",
            capture_mode="playwright",
            load_time_ms=1680,
            title="Kora Studio ANC — Flagship Wireless Headphones",
            meta_description="Lossless wireless sound with 48-hour battery life.",
            h1_headings=["Hear Everything. Feel Nothing.", "Studio Acoustics Without Wires"],
            ctas=["Shop Now", "Add to Bag — $249", "Compare Models", "Watch Sound Test"],
            pricing_snippets=[
                "$249 Launch Edition — Free 30-day returns",
                "Ships in 3-5 business days (calculated at checkout)",
            ],
            trust_signals=[
                "4.9/5 average across 1,420 verified listeners",
                "2-Year Hardware Replacement Warranty",
            ],
            visible_text=(
                "Hear Everything. Feel Nothing. Kora Studio ANC pairs custom 40mm beryllium drivers "
                "with adaptive noise cancellation and 48-hour USB-C battery life. Launch Edition $249 "
                "with 30-day home trial and 2-year warranty. Shipping fees and delivery dates calculated at checkout."
            ),
            desktop_screenshot_b64=_build_desktop_svg(
                brand="Kora Audio",
                nav_items=["Headphones", "Specs", "Reviews", "Support"],
                badge="FLAGSHIP LAUNCH EDITION",
                headline="Hear Everything. Feel Nothing.",
                subheadline="40mm beryllium acoustic drivers, adaptive ANC, and 48-hour lossless playback.",
                primary_cta="Add to Bag — $249",
                secondary_cta="Compare Models",
                accent="#0A84FF",
                bg_top="#0A0A0D",
                bg_bottom="#141418",
                card_title="Kora Studio ANC",
                card_rows=[
                    ("Price", "$249"),
                    ("Battery", "48 Hours"),
                    ("Rating", "4.9 / 5 (1,420)"),
                    ("Shipping", "Calculated at checkout"),
                ],
            ),
            desktop_scroll_screenshot_b64=_build_pricing_svg(
                title="Choose Your Edition",
                subtitle="30-day risk-free audition · 2-year warranty",
                tiers=[
                    ("Kora Air", "$169", "Lightweight commuter ANC · 32h battery", "Select Air"),
                    ("Kora Studio ANC", "$249", "Beryllium drivers · Lossless USB-C DAC", "Add to Bag"),
                    ("Studio Pro Bundle", "$319", "Includes balanced cable + travel hardcase", "Select Bundle"),
                ],
                accent="#0A84FF",
            ),
            mobile_screenshot_b64=_build_mobile_svg(
                brand="Kora Audio",
                headline="Hear Everything. Feel Nothing.",
                subheadline="40mm drivers · 48h battery · $249 Launch Edition",
                primary_cta="Add to Bag — $249",
                price_note="$249 · 30-day returns",
                accent="#0A84FF",
                mobile_issue_tag="Delivery ETA hidden until step 3 of checkout",
            ),
        )

    if "fintech" in slug:
        return CapturedPage(
            url=f"demo://{slug}",
            final_url="https://zarflow.example/treasury",
            capture_mode="playwright",
            load_time_ms=1120,
            title="ZarFlow — Multi-Currency USD & PKR Accounts for Pakistani Teams",
            meta_description="Receive global client wires and pay contractors in seconds.",
            h1_headings=[
                "Global USD Accounts Built for Pakistani Founders",
                "Zero Hidden FX Spreads on Client Wires",
            ],
            ctas=["Open Business Account", "Check Live FX Rate", "Book Compliance Call"],
            pricing_snippets=[
                "Free PKR & USD receiving · 0.65% flat FX conversion · $0 monthly minimum",
                "Enterprise multi-sig treasury $49/mo",
            ],
            trust_signals=[
                "Partnered with SBP-licensed settlement rails · SOC2 Type II audited",
                "Trusted by 3,400+ software exporters in Lahore, Karachi & Islamabad",
            ],
            visible_text=(
                "Global USD Accounts Built for Pakistani Founders. Receive ACH and SWIFT client payments, "
                "hold USD, and settle to local PKR bank accounts at interbank rates with a flat 0.65% fee. "
                "Trusted by 3,400+ software exporters across Lahore, Karachi, and Islamabad. Free starter account."
            ),
            desktop_screenshot_b64=_build_desktop_svg(
                brand="ZarFlow",
                nav_items=["USD Accounts", "FX Rates", "Compliance", "Pricing"],
                badge="FOR PAKISTANI EXPORTERS & STUDIOS",
                headline="Global USD Accounts for Pakistani Founders",
                subheadline="Receive US & EU client wires with 0.65% flat FX and instant PKR settlement.",
                primary_cta="Open Free Account",
                secondary_cta="Live FX Calculator",
                accent="#30D158",
                bg_top="#040B07",
                bg_bottom="#0E1410",
                card_title="Live Settlement Preview",
                card_rows=[
                    ("Wire Received", "$5,000.00 USD"),
                    ("Flat FX Fee", "0.65% ($32.50)"),
                    ("PKR Payout", "Rs 1,384,500"),
                    ("Compliance", "PRC / SBP Ready"),
                ],
            ),
            desktop_scroll_screenshot_b64=_build_pricing_svg(
                title="Transparent Exporter Pricing",
                subtitle="No hidden bank spreads · Downloadable PRC certificates included",
                tiers=[
                    ("Freelancer", "$0 / mo", "Free USD receiving · 0.65% FX conversion", "Start Free"),
                    ("Studio / Agency", "$29 / mo", "5 team cards · 0.45% FX · Auto-PRC", "Open Studio"),
                    ("Enterprise", "$99 / mo", "Dedicated IBANs · Custom treasury limits", "Talk to Ops"),
                ],
                accent="#30D158",
            ),
            mobile_screenshot_b64=_build_mobile_svg(
                brand="ZarFlow",
                headline="Global USD Accounts for Pakistani Teams",
                subheadline="Receive client wires · 0.65% flat FX · Instant PKR",
                primary_cta="Open Free Account",
                price_note="$0/mo · SBP-partnered rails",
                accent="#30D158",
                mobile_issue_tag="CNIC + company docs list unclear before signup",
            ),
        )

    if "devtool" in slug:
        return CapturedPage(
            url=f"demo://{slug}",
            final_url="https://vectormesh.example/docs",
            capture_mode="playwright",
            load_time_ms=890,
            title="VectorMesh — Serverless Hybrid Vector + SQL Engine",
            meta_description="Sub-12ms semantic + SQL queries on one Postgres-compatible API.",
            h1_headings=[
                "Hybrid Vector + SQL Queries in Under 12ms",
                "Drop-in Postgres Extension & REST SDK",
            ],
            ctas=["Start Free Cluster", "Copy Quickstart CLI", "Read Benchmarks", "View Pricing"],
            pricing_snippets=[
                "Free Tier: 1M vectors & 10GB storage ($0/mo, no credit card)",
                "Pro: $25/mo · Dedicated NVMe shards",
            ],
            trust_signals=[
                "Open-source Apache 2.0 core · 14k GitHub stars · SOC2 & HIPAA ready",
                "99.99% multi-region SLA",
            ],
            visible_text=(
                "Hybrid Vector + SQL Queries in Under 12ms. Run npx vectormesh init to spin up a serverless "
                "index with Postgres joins, HNSW filtering, and Python/TypeScript SDKs. Free tier includes "
                "1M vectors and 10GB storage with no credit card required. Pro starts at $25/mo."
            ),
            desktop_screenshot_b64=_build_desktop_svg(
                brand="VectorMesh",
                nav_items=["Docs", "Benchmarks", "SDKs", "Pricing"],
                badge="APACHE 2.0 · POSTGRES COMPATIBLE",
                headline="Hybrid Vector + SQL in Under 12ms",
                subheadline="One serverless engine for semantic search, metadata filters, and transactional joins.",
                primary_cta="Start Free Cluster",
                secondary_cta="npx vectormesh init",
                accent="#5E5CE6",
                bg_top="#07070E",
                bg_bottom="#11111C",
                card_title="p99 Query Telemetry (10M rows)",
                card_rows=[
                    ("p99 Latency", "11.4 ms"),
                    ("Recall@10", "98.7%"),
                    ("Free Tier", "1M vectors / $0"),
                    ("License", "Apache 2.0"),
                ],
            ),
            desktop_scroll_screenshot_b64=_build_pricing_svg(
                title="Predictable Storage & Query Pricing",
                subtitle="1M vectors free forever · No surprise egress fees",
                tiers=[
                    ("Developer", "$0 / mo", "1M vectors · 10GB NVMe · No card needed", "Deploy Free"),
                    ("Production", "$25 / mo", "10M vectors · Read replicas · 99.95% SLA", "Start Pro"),
                    ("Dedicated", "$199 / mo", "VPC peering · BYOC · SOC2 + HIPAA BAA", "Contact Eng"),
                ],
                accent="#5E5CE6",
            ),
            mobile_screenshot_b64=_build_mobile_svg(
                brand="VectorMesh",
                headline="Hybrid Vector + SQL in Under 12ms",
                subheadline="Apache 2.0 · 1M vectors free · No card required",
                primary_cta="Start Free Cluster",
                price_note="$0/mo Developer · $25/mo Pro",
                accent="#5E5CE6",
                mobile_issue_tag="CLI snippet wraps horizontally on 390px screens",
            ),
        )

    # Default: demo://saas-landing (intentionally shows conversion friction so What-If lift shines!)
    return CapturedPage(
        url=f"demo://{slug}",
        final_url="https://pulseflow.example/cloud",
        capture_mode="playwright",
        load_time_ms=2950,
        title="PulseFlow — Autonomous Revenue Ops for Modern Teams",
        meta_description="Automate your go-to-market workflows with AI.",
        h1_headings=[
            "10x Your Revenue Velocity with AI Magic",
            "Built for High-Growth Enterprise Teams",
        ],
        ctas=["Book a Demo", "Learn More", "Watch Video"],
        pricing_snippets=[],
        trust_signals=["Trusted by innovative teams worldwide"],
        visible_text=(
            "10x Your Revenue Velocity with AI Magic. PulseFlow unifies your pipeline, leverages autonomous "
            "intelligence, and unlocks next-generation synergy across your go-to-market stack. Book a Demo "
            "to speak with our enterprise solutions specialists."
        ),
        desktop_screenshot_b64=_build_desktop_svg(
            brand="PulseFlow",
            nav_items=["Platform", "Solutions", "Resources", "Company"],
            badge="NEXT-GEN AI PLATFORM",
            headline="10x Your Revenue Velocity with AI Magic",
            subheadline="Unify your enterprise workflows with autonomous intelligence and next-gen synergy.",
            primary_cta="Book a Demo",
            secondary_cta="Learn More",
            accent="#FF9F0A",
            bg_top="#09090B",
            bg_bottom="#18181B",
            card_title="Enterprise Revenue Suite",
            card_rows=[
                ("Self-Serve Trial", "Not Available"),
                ("Public Pricing", "Contact Sales"),
                ("Customer Logos", "Generic Claims"),
                ("Page Load", "2,950 ms"),
            ],
        ),
        desktop_scroll_screenshot_b64=_build_pricing_svg(
            title="Custom Enterprise Licensing",
            subtitle="Pricing tailored to your organization — schedule a discovery call",
            tiers=[
                ("Growth", "Contact Sales", "Annual contract required · 10-seat minimum", "Book a Demo"),
                ("Scale", "Contact Sales", "Custom implementation & onboarding fee", "Request Quote"),
                ("Enterprise", "Custom", "Dedicated account executive · SLA add-on", "Talk to Sales"),
            ],
            accent="#FF9F0A",
        ),
        mobile_screenshot_b64=_build_mobile_svg(
            brand="PulseFlow",
            headline="10x Revenue Velocity with AI Magic",
            subheadline="Next-gen synergy for your enterprise stack.",
            primary_cta="Book a Demo",
            price_note="Pricing hidden behind sales call",
            accent="#FF9F0A",
            mobile_issue_tag="Slow 2.95s load + vague buzzwords + no free tier",
        ),
    )

