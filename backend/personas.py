"""Preset audience persona swarms and custom persona generator."""

from __future__ import annotations

import logging
import os
from typing import Optional

from pydantic import BaseModel, Field

from models import AudiencePreset, DeviceMix, MarketContext, PersonaProfile

logger = logging.getLogger(__name__)

SAAS_BUYERS: list[PersonaProfile] = [
    PersonaProfile(
        id="saas_01",
        name="Ayesha Khan",
        role="VP of Engineering (Series B Startup)",
        device="desktop",
        patience="low",
        budget_sensitivity="low",
        goal="Verify SOC2/security posture, API docs, and team seat pricing within 45 seconds.",
        dealbreaker="Vague marketing fluff without technical proof, architecture clarity, or transparent pricing.",
    ),
    PersonaProfile(
        id="saas_02",
        name="Bilal Siddiqui",
        role="Solo Indie Hacker & Bootstrapped Founder",
        device="desktop",
        patience="medium",
        budget_sensitivity="high",
        goal="Find a generous free tier or affordable starter plan to ship an MVP this weekend.",
        dealbreaker="Enterprise-only 'Book a Demo' walls or hidden per-seat minimums.",
    ),
    PersonaProfile(
        id="saas_03",
        name="Sarah Jenkins",
        role="Product Operations Manager",
        device="mobile",
        patience="low",
        budget_sensitivity="medium",
        goal="Understand what the product actually does from the hero section while commuting.",
        dealbreaker="Unclear value proposition, tiny mobile text, or overlapping CTA buttons.",
    ),
    PersonaProfile(
        id="saas_04",
        name="Hamza Tariq",
        role="Staff DevOps Engineer",
        device="desktop",
        patience="medium",
        budget_sensitivity="low",
        goal="Assess integration overhead, CLI/SDK support, and self-hosting or SLA guarantees.",
        dealbreaker="Zero mention of integrations, uptime SLA, or realistic product screenshots.",
    ),
    PersonaProfile(
        id="saas_05",
        name="Elena Rostova",
        role="Head of Growth (Mid-Market B2B)",
        device="desktop",
        patience="medium",
        budget_sensitivity="medium",
        goal="See measurable ROI case studies and social proof from recognizable teams.",
        dealbreaker="Generic stock testimonials with no metrics or named customer logos.",
    ),
    PersonaProfile(
        id="saas_06",
        name="Omar Farooq",
        role="Agency CTO evaluating client tools",
        device="mobile",
        patience="low",
        budget_sensitivity="medium",
        goal="Check multi-workspace support and predictable agency pricing on mobile.",
        dealbreaker="Pricing tables that break horizontally on mobile or unclear billing tiers.",
    ),
    PersonaProfile(
        id="saas_07",
        name="Maya Lin",
        role="Senior UX Researcher",
        device="desktop",
        patience="high",
        budget_sensitivity="medium",
        goal="Evaluate product polish, onboarding flow clarity, and interactive demo availability.",
        dealbreaker="Cluttered visual hierarchy, competing primary CTAs, or broken links.",
    ),
    PersonaProfile(
        id="saas_08",
        name="Daniel Okafor",
        role="IT Procurement & Compliance Lead",
        device="desktop",
        patience="high",
        budget_sensitivity="high",
        goal="Confirm GDPR/SOC2 compliance, invoicing options, and predictable annual billing.",
        dealbreaker="Missing security/privacy trust signals or ambiguous cancellation terms.",
    ),
    PersonaProfile(
        id="saas_09",
        name="Zainab Raza",
        role="Early-Stage Co-Founder (Non-Technical)",
        device="mobile",
        patience="medium",
        budget_sensitivity="high",
        goal="Grasp the core benefit without jargon and start a no-credit-card trial.",
        dealbreaker="Dense developer jargon in the hero or credit card required upfront.",
    ),
    PersonaProfile(
        id="saas_10",
        name="Marcus Vance",
        role="Skeptical Technical Evaluator",
        device="desktop",
        patience="low",
        budget_sensitivity="medium",
        goal="Spot real product differentiation versus generic AI wrapper claims.",
        dealbreaker="Overused buzzwords ('10x AI magic') with no concrete workflow example.",
    ),
]

ECOMMERCE_SHOPPERS: list[PersonaProfile] = [
    PersonaProfile(
        id="ecom_01",
        name="Hira Ahmed",
        role="Impulse Mobile Instagram Shopper",
        device="mobile",
        patience="low",
        budget_sensitivity="medium",
        goal="See crisp product photography, final price, and 1-tap checkout within 15 seconds.",
        dealbreaker="Slow load time, intrusive newsletter popups, or hidden shipping fees.",
    ),
    PersonaProfile(
        id="ecom_02",
        name="Usman Malik",
        role="Bargain-Hunting Comparison Shopper",
        device="desktop",
        patience="high",
        budget_sensitivity="high",
        goal="Compare specs, warranty, discount codes, and return policy before buying.",
        dealbreaker="No clear pricing breakdown, missing return policy, or inflated 'original' prices.",
    ),
    PersonaProfile(
        id="ecom_03",
        name="Chloe Bennett",
        role="Gift Buyer on a Deadline",
        device="mobile",
        patience="low",
        budget_sensitivity="low",
        goal="Confirm delivery timeline and gift/express shipping availability immediately.",
        dealbreaker="No estimated delivery dates shown before checkout.",
    ),
    PersonaProfile(
        id="ecom_04",
        name="Saad Qureshi",
        role="Quality-Focused Tech Enthusiast",
        device="desktop",
        patience="medium",
        budget_sensitivity="low",
        goal="Inspect authentic customer reviews, detailed materials/specs, and brand credibility.",
        dealbreaker="Fake-looking 5-star reviews with zero photos or vague product descriptions.",
    ),
    PersonaProfile(
        id="ecom_05",
        name="Nadia Hassan",
        role="First-Time Skeptical Buyer",
        device="mobile",
        patience="medium",
        budget_sensitivity="high",
        goal="Verify store legitimacy via contact info, COD/secure payment badges, and social proof.",
        dealbreaker="No physical address, broken trust links, or sketchy checkout appearance.",
    ),
    PersonaProfile(
        id="ecom_06",
        name="Liam Carter",
        role="Returning Repeat Customer",
        device="desktop",
        patience="low",
        budget_sensitivity="medium",
        goal="Quickly locate top categories, search bar, or bundle offers without scrolling forever.",
        dealbreaker="Confusing navigation menu or buried 'Add to Cart' CTA.",
    ),
    PersonaProfile(
        id="ecom_07",
        name="Fatima Noor",
        role="Eco-Conscious Millennial Buyer",
        device="mobile",
        patience="high",
        budget_sensitivity="medium",
        goal="Check sourcing transparency, authentic brand story, and fair value.",
        dealbreaker="Generic dropshipper template feel with inconsistent branding.",
    ),
    PersonaProfile(
        id="ecom_08",
        name="Jason Park",
        role="Mobile Commuter Browsing Deals",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Scan top value proposition and pricing on a 390px screen without pinching.",
        dealbreaker="Tiny unreadable fonts, clipped buttons, or horizontal scroll overflow.",
    ),
    PersonaProfile(
        id="ecom_09",
        name="Amna Yousuf",
        role="Parent Buying Household Essentials",
        device="desktop",
        patience="medium",
        budget_sensitivity="high",
        goal="Confirm bulk/subscription savings and hassle-free returns.",
        dealbreaker="Unclear sizing/quantity options or forced account creation.",
    ),
    PersonaProfile(
        id="ecom_10",
        name="Victor Cruz",
        role="High-AOV Luxury/Premium Buyer",
        device="desktop",
        patience="medium",
        budget_sensitivity="low",
        goal="Feel immediate visual brand prestige, craftsmanship details, and concierge support.",
        dealbreaker="Cheap discount banners, cluttered badges, or low-contrast typography.",
    ),
]

UNIVERSITY_STUDENTS: list[PersonaProfile] = [
    PersonaProfile(
        id="stu_01",
        name="Zoya Mansoor",
        role="CS Undergrad & Hackathon Builder",
        device="desktop",
        patience="low",
        budget_sensitivity="high",
        goal="Find student discounts, free tier limits, and quickstart docs in under 30 seconds.",
        dealbreaker="No free tier or student plan, or gated behind work-email verification.",
    ),
    PersonaProfile(
        id="stu_02",
        name="Ahmed Raza",
        role="Final-Year Engineering Student on Campus Wi-Fi",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Understand the product fast on mobile without heavy page lag.",
        dealbreaker="Slow-loading bloated hero or vague copy that never states what it does.",
    ),
    PersonaProfile(
        id="stu_03",
        name="Sofia Martinez",
        role="Design & Media Sophomore",
        device="desktop",
        patience="high",
        budget_sensitivity="high",
        goal="See inspiring visual templates, interactive examples, and easy onboarding.",
        dealbreaker="Dated UI, confusing wall of text, or credit card required for free trial.",
    ),
    PersonaProfile(
        id="stu_04",
        name="Hassan Ali",
        role="Master's AI/Data Research Student",
        device="desktop",
        patience="medium",
        budget_sensitivity="high",
        goal="Check real technical benchmarks, API limits, and reproducibility.",
        dealbreaker="Unverified hype claims with zero documentation or sample outputs.",
    ),
    PersonaProfile(
        id="stu_05",
        name="Emily Chen",
        role="Pre-Med Student Seeking Study Productivity",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Immediately see how this saves time this semester and how much it costs per month.",
        dealbreaker="Hidden monthly pricing or overly complex onboarding steps.",
    ),
    PersonaProfile(
        id="stu_06",
        name="Taimoor Shah",
        role="Campus Society President",
        device="mobile",
        patience="medium",
        budget_sensitivity="high",
        goal="Check team collaboration features and whether student clubs can use it free.",
        dealbreaker="Per-member pricing that scales poorly for student teams.",
    ),
    PersonaProfile(
        id="stu_07",
        name="Priya Nair",
        role="Bootcamp Career Switcher",
        device="desktop",
        patience="high",
        budget_sensitivity="high",
        goal="Find beginner-friendly tutorials, clear next steps, and community support.",
        dealbreaker="Assumes deep enterprise expertise or lacks clear getting-started guidance.",
    ),
    PersonaProfile(
        id="stu_08",
        name="Noah Williams",
        role="Skeptical Gen-Z Ad-Blocker User",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Get an authentic, no-BS explanation of why this beats free alternatives.",
        dealbreaker="Corporate buzzwords, aggressive popups, or dark-pattern countdown timers.",
    ),
    PersonaProfile(
        id="stu_09",
        name="Maham Tariq",
        role="Freelance Student Developer",
        device="desktop",
        patience="medium",
        budget_sensitivity="high",
        goal="See export options, commercial usage rights on free/cheap tiers, and real demos.",
        dealbreaker="Unclear licensing or lock-in with no export capabilities.",
    ),
    PersonaProfile(
        id="stu_10",
        name="Lucas Kim",
        role="Part-Time Intern Evaluating Tools",
        device="mobile",
        patience="medium",
        budget_sensitivity="medium",
        goal="Share a clean summary link with teammates and test sign-up friction.",
        dealbreaker="Broken mobile layout or ambiguous CTA labels like 'Learn More' everywhere.",
    ),
]

DEVTOOLS_ENGINEERS: list[PersonaProfile] = [
    PersonaProfile(
        id="dev_01",
        name="Hassan Raza",
        role="Principal Backend Architect",
        device="desktop",
        patience="low",
        budget_sensitivity="low",
        goal="Inspect SDK code samples, latency benchmarks, and self-hosting docs within 30 seconds.",
        dealbreaker="Buzzword landing pages with zero API docs, curl examples, or pricing limits.",
    ),
    PersonaProfile(
        id="dev_02",
        name="Neha Kapoor",
        role="Full-Stack Founding Engineer",
        device="desktop",
        patience="medium",
        budget_sensitivity="high",
        goal="Spin up a free tier cluster with no credit card and verify TypeScript SDK ergonomics.",
        dealbreaker="Mandatory sales call or credit card gate before seeing the dashboard.",
    ),
    PersonaProfile(
        id="dev_03",
        name="Devon Brooks",
        role="Platform SRE Lead",
        device="desktop",
        patience="medium",
        budget_sensitivity="low",
        goal="Check 99.9%+ SLA, SOC2/HIPAA compliance, and Terraform/VPC peering support.",
        dealbreaker="Missing uptime SLA or opaque egress/compute overage charges.",
    ),
    PersonaProfile(
        id="dev_04",
        name="Arham Siddiqui",
        role="AI Systems Engineer",
        device="mobile",
        patience="low",
        budget_sensitivity="medium",
        goal="Scan benchmarks and GitHub/open-source license details on mobile from Hacker News.",
        dealbreaker="Wide code blocks breaking mobile layout or unverified '10x faster' claims.",
    ),
    PersonaProfile(
        id="dev_05",
        name="Claire Moreau",
        role="Developer Advocate",
        device="desktop",
        patience="high",
        budget_sensitivity="high",
        goal="Evaluate onboarding time-to-hello-world and community Discord/docs clarity.",
        dealbreaker="Broken quickstart links or ambiguous free-tier quota caps.",
    ),
    PersonaProfile(
        id="dev_06",
        name="Tariq Javed",
        role="Mobile App Lead",
        device="mobile",
        patience="low",
        budget_sensitivity="medium",
        goal="Confirm REST/GraphQL client support and predictable per-MAU pricing.",
        dealbreaker="Unresponsive mobile navigation or hidden enterprise pricing tiers.",
    ),
    PersonaProfile(
        id="dev_07",
        name="Kenji Sato",
        role="Security & Infra Auditor",
        device="desktop",
        patience="high",
        budget_sensitivity="low",
        goal="Verify BYOC, audit logs, and data residency guarantees.",
        dealbreaker="No security page or vague compliance statements.",
    ),
    PersonaProfile(
        id="dev_08",
        name="Samira Al-Mansoor",
        role="Staff Data Engineer",
        device="desktop",
        patience="medium",
        budget_sensitivity="medium",
        goal="Check Postgres/Parquet compatibility and batch ingestion throughput.",
        dealbreaker="Proprietary lock-in with no standard SQL or export path.",
    ),
    PersonaProfile(
        id="dev_09",
        name="Lucas Meyer",
        role="Open-Source Maintainer",
        device="desktop",
        patience="low",
        budget_sensitivity="high",
        goal="Verify Apache/MIT license boundaries versus gated enterprise features.",
        dealbreaker="Bait-and-switch open-core wording.",
    ),
    PersonaProfile(
        id="dev_10",
        name="Zara Qureshi",
        role="Hackathon Builder",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Copy an API key or CLI command fast and ship a prototype tonight.",
        dealbreaker="Long multi-step approval forms.",
    ),
]

PAKISTAN_SMB_FOUNDERS: list[PersonaProfile] = [
    PersonaProfile(
        id="pk_01",
        name="Salman Chaudhry",
        role="Software Export Agency Founder (Lahore)",
        device="desktop",
        patience="medium",
        budget_sensitivity="medium",
        goal="Verify USD/PKR fee transparency, PRC readiness, and reliable payout timelines.",
        dealbreaker="Hidden FX spreads or unclear SBP compliance status.",
    ),
    PersonaProfile(
        id="pk_02",
        name="Ayesha Siddiqui",
        role="Top-Rated Upwork & Direct Client Consultant (Karachi)",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Check exact payout fees and mobile onboarding steps on 4G.",
        dealbreaker="Slow heavy pages or confusing KYC document requirements.",
    ),
    PersonaProfile(
        id="pk_03",
        name="Usama Tariq",
        role="D2C Apparel Brand Owner (Faisalabad)",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Confirm COD/local card compatibility and transparent monthly pricing in PKR/USD.",
        dealbreaker="Dollar-only enterprise contracts or missing WhatsApp/local support.",
    ),
    PersonaProfile(
        id="pk_04",
        name="Hina Khalid",
        role="Remote Product Designer & Freelancer (Islamabad)",
        device="desktop",
        patience="medium",
        budget_sensitivity="high",
        goal="See real customer proof from Pakistani teams and zero monthly minimum fees.",
        dealbreaker="Generic foreign testimonials or mandatory $50+/mo minimums.",
    ),
    PersonaProfile(
        id="pk_05",
        name="Fawad Ahmed",
        role="CTO at 25-Person Dev Shop (Karachi)",
        device="desktop",
        patience="high",
        budget_sensitivity="medium",
        goal="Evaluate team roles, audit trails, and invoice automation.",
        dealbreaker="No multi-user permissions or opaque enterprise sales walls.",
    ),
    PersonaProfile(
        id="pk_06",
        name="Mahnoor Raza",
        role="EdTech Startup Co-Founder (Lahore)",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Understand the core benefit in 5 seconds and try it without a corporate card.",
        dealbreaker="Buzzword-heavy hero copy or credit card gate on signup.",
    ),
    PersonaProfile(
        id="pk_07",
        name="Kamran Malik",
        role="Finance Lead at Remote SaaS (Islamabad)",
        device="desktop",
        patience="high",
        budget_sensitivity="medium",
        goal="Confirm bank-grade security, audit certifications, and tax certificate exports.",
        dealbreaker="Missing compliance documentation or vague fee calculators.",
    ),
    PersonaProfile(
        id="pk_08",
        name="Sanaullah Khan",
        role="AI Automation Freelancer (Peshawar)",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Verify low starter pricing and fast setup from mobile.",
        dealbreaker="Broken mobile pricing cards or hidden onboarding fees.",
    ),
    PersonaProfile(
        id="pk_09",
        name="Rida Fatima",
        role="E-Commerce Operations Manager (Lahore)",
        device="desktop",
        patience="medium",
        budget_sensitivity="high",
        goal="Compare ROI against existing manual workflows and see setup time.",
        dealbreaker="No concrete numbers or realistic workflow examples.",
    ),
    PersonaProfile(
        id="pk_10",
        name="Bilal Humayun",
        role="Seed-Stage Angel & Startup Advisor",
        device="desktop",
        patience="low",
        budget_sensitivity="low",
        goal="Assess credibility, clear market positioning, and trust signals immediately.",
        dealbreaker="Generic template claims with zero verifiable traction.",
    ),
]

EXTRA_SCALING_PERSONAS: list[PersonaProfile] = [
    PersonaProfile(
        id="extra_11",
        name="Nadia Alvi",
        role="Growth Marketer",
        device="desktop",
        patience="low",
        budget_sensitivity="medium",
        goal="Check attribution clarity and crisp conversion path.",
        dealbreaker="Competing primary buttons or weak headline.",
    ),
    PersonaProfile(
        id="extra_12",
        name="Owen Reed",
        role="Mobile Power User",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="Complete primary action in under 20 seconds on mobile.",
        dealbreaker="Cramped mobile spacing or buried pricing.",
    ),
    PersonaProfile(
        id="extra_13",
        name="Farah Naz",
        role="Procurement Analyst",
        device="desktop",
        patience="high",
        budget_sensitivity="high",
        goal="Verify exact pricing tiers, cancellation policy, and vendor trust.",
        dealbreaker="Hidden annual lock-in or missing contact details.",
    ),
    PersonaProfile(
        id="extra_14",
        name="Hassan Raza Jr.",
        role="Early-Stage Founder on 4G",
        device="mobile",
        patience="low",
        budget_sensitivity="high",
        goal="See fast load and immediate free trial option.",
        dealbreaker="Slow load time (>2.5s) or sales-gated signup.",
    ),
    PersonaProfile(
        id="extra_15",
        name="Sophia Laurent",
        role="Design Director",
        device="desktop",
        patience="medium",
        budget_sensitivity="low",
        goal="Assess visual polish, typography hierarchy, and product authenticity.",
        dealbreaker="Cluttered layout or generic AI stock copy.",
    ),
]

PRESETS: dict[str, list[PersonaProfile]] = {
    "saas_buyers": SAAS_BUYERS,
    "ecommerce": ECOMMERCE_SHOPPERS,
    "students": UNIVERSITY_STUDENTS,
    "devtools": DEVTOOLS_ENGINEERS,
    "pakistan_smb": PAKISTAN_SMB_FOUNDERS,
}


class CustomPersonaBatch(BaseModel):
    """Structured output container for generating custom personas."""

    personas: list[PersonaProfile] = Field(..., min_length=3, max_length=15)


def _apply_simulation_modifiers(
    personas: list[PersonaProfile],
    swarm_size: int,
    device_mix: DeviceMix,
) -> list[PersonaProfile]:
    """Scale persona count (3-15) and enforce requested device distribution."""
    pool = list(personas)
    if len(pool) < swarm_size:
        pool.extend(EXTRA_SCALING_PERSONAS)
    selected = [p.model_copy(deep=True) for p in pool[:swarm_size]]

    for idx, p in enumerate(selected):
        if device_mix == "desktop_only":
            p.device = "desktop"
        elif device_mix == "mobile_first":
            p.device = "mobile" if idx % 5 != 4 else "desktop"
    return selected


def _fallback_custom_personas(custom_prompt: str, swarm_size: int = 10) -> list[PersonaProfile]:
    """Generate deterministic tailored personas when Gemini is unavailable."""
    topic = (custom_prompt or "Target Website Evaluators").strip()[:80]
    templates = [
        ("Alex Mercer", "Impatient Early Adopter", "mobile", "low", "high"),
        ("Sana Mir", "Budget-Conscious Decision Maker", "desktop", "medium", "high"),
        ("Rohan Kapoor", "Technical Skeptic", "desktop", "low", "low"),
        ("Noor Fatima", "Mobile-First Casual Browser", "mobile", "low", "medium"),
        ("David Kim", "Detail-Oriented Researcher", "desktop", "high", "medium"),
        ("Amina Siddiq", "Time-Pressed Team Lead", "mobile", "low", "low"),
        ("Carlos Vega", "Value & ROI Comparer", "desktop", "medium", "high"),
        ("Hannah Brooks", "First-Time Visitor", "mobile", "medium", "medium"),
        ("Tariq Mahmood", "Security & Trust Auditor", "desktop", "high", "low"),
        ("Chloe Lin", "Action-Ready Buyer", "desktop", "medium", "medium"),
        ("Zainab Ali", "Mobile Comparison Shopper", "mobile", "low", "high"),
        ("Marcus Chen", "Enterprise Evaluator", "desktop", "high", "low"),
        ("Ibrahim Shah", "Bootstrap Founder", "mobile", "medium", "high"),
        ("Elena Novak", "UX Quality Critic", "desktop", "medium", "medium"),
        ("Kiran Patel", "ROI-Focused Manager", "desktop", "low", "high"),
    ]
    personas: list[PersonaProfile] = []
    for idx, (name, archetype, device, patience, budget) in enumerate(templates[:swarm_size], start=1):
        personas.append(
            PersonaProfile(
                id=f"custom_{idx:02d}",
                name=name,
                role=f"{archetype} ({topic})",
                device=device,  # type: ignore[arg-type]
                patience=patience,  # type: ignore[arg-type]
                budget_sensitivity=budget,  # type: ignore[arg-type]
                goal=f"Evaluate whether this site solves '{topic}' clearly and offers a trustworthy next step.",
                dealbreaker="Unclear value proposition, weak trust signals, or hidden pricing/CTA friction.",
            )
        )
    return personas


async def get_personas_for_request(
    audience_preset: AudiencePreset,
    custom_audience_prompt: Optional[str] = None,
    swarm_size: int = 10,
    device_mix: DeviceMix = "balanced",
    market_context: MarketContext = "global",
    demo_mode: bool = False,
) -> list[PersonaProfile]:
    """Return swarm_size PersonaProfile instances configured with requested modifiers."""
    if audience_preset != "custom":
        base = PRESETS.get(audience_preset, SAAS_BUYERS)
        return _apply_simulation_modifiers(base, swarm_size=swarm_size, device_mix=device_mix)

    prompt_text = (custom_audience_prompt or "").strip()
    if not prompt_text:
        return _apply_simulation_modifiers(SAAS_BUYERS, swarm_size=swarm_size, device_mix=device_mix)

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if demo_mode or not api_key:
        base = _fallback_custom_personas(prompt_text, swarm_size=swarm_size)
        return _apply_simulation_modifiers(base, swarm_size=swarm_size, device_mix=device_mix)

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        instruction = (
            f"Generate exactly {swarm_size} diverse, realistic user personas representing this target audience:\n"
            f"'{prompt_text}'\n"
            f"Market Context: {market_context}\n"
            f"Preferred Device Mix: {device_mix}\n\n"
            "Requirements:\n"
            "- Match the requested device mix across desktop and mobile devices.\n"
            "- Include varied patience ('low', 'medium', 'high') and budget_sensitivity ('low', 'medium', 'high').\n"
            f"- Give each persona a unique id ('custom_01'..'custom_{swarm_size:02d}'), realistic full name, specific role, "
            "concrete conversion goal, and sharp dealbreaker.\n"
        )
        response = await client.aio.models.generate_content(
            model="gemini-2.5-flash",
            contents=instruction,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=CustomPersonaBatch,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
                temperature=0.7,
            ),
        )
        if response.parsed and isinstance(response.parsed, CustomPersonaBatch):
            return _apply_simulation_modifiers(
                response.parsed.personas, swarm_size=swarm_size, device_mix=device_mix
            )
        if response.text:
            batch = CustomPersonaBatch.model_validate_json(response.text)
            return _apply_simulation_modifiers(
                batch.personas, swarm_size=swarm_size, device_mix=device_mix
            )
    except Exception as exc:
        logger.warning("Custom persona generation failed, using deterministic fallback: %s", exc)

    base = _fallback_custom_personas(prompt_text, swarm_size=swarm_size)
    return _apply_simulation_modifiers(base, swarm_size=swarm_size, device_mix=device_mix)

