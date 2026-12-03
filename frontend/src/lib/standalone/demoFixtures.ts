import type {
  AudiencePreset,
  ConversionGoal,
  DeviceMix,
  MarketContext,
  PatienceLevel,
  DeviceType,
  StrictnessLevel,
} from "@/types/swarm";

export interface CapturedPage {
  url: string;
  final_url: string;
  capture_mode: "playwright" | "html_fallback";
  load_time_ms: number;
  title: string;
  meta_description: string;
  h1_headings: string[];
  ctas: string[];
  pricing_snippets: string[];
  trust_signals: string[];
  visible_text: string;
  console_errors: string[];
  desktop_screenshot_b64?: string | null;
  desktop_scroll_screenshot_b64?: string | null;
  mobile_screenshot_b64?: string | null;
}

export interface PersonaProfile {
  id: string;
  name: string;
  role: string;
  device: DeviceType;
  patience: PatienceLevel;
  budget_sensitivity: PatienceLevel;
  goal: string;
  dealbreaker: string;
}

export interface StandaloneSimOptions {
  audience_preset: AudiencePreset;
  custom_audience_prompt?: string;
  swarm_size: number;
  device_mix: DeviceMix;
  strictness: StrictnessLevel;
  market_context: MarketContext;
  conversion_goal: ConversionGoal;
  demo_mode: boolean;
  what_if_override?: string;
}

function esc(s: string): string {
  return (s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf-8").toString("base64")}`;
}

export function buildDesktopSvg(opts: {
  brand: string;
  navItems: string[];
  badge: string;
  headline: string;
  subheadline: string;
  primaryCta: string;
  secondaryCta: string;
  accent: string;
  bgTop: string;
  bgBottom: string;
  cardTitle: string;
  cardRows: [string, string][];
}): string {
  const navSvg = opts.navItems
    .slice(0, 4)
    .map(
      (item, i) =>
        `<text x="${260 + i * 115}" y="46" fill="#98989D" font-size="14" font-family="-apple-system, Inter, sans-serif">${esc(item)}</text>`
    )
    .join("");

  const rowsSvg = opts.cardRows
    .slice(0, 4)
    .map(
      ([k, v], i) =>
        `<rect x="740" y="${270 + i * 64}" width="420" height="48" rx="12" fill="#2C2C2E"/>` +
        `<text x="762" y="${299 + i * 64}" fill="#E5E5EA" font-size="14" font-family="-apple-system, Inter, sans-serif">${esc(k)}</text>` +
        `<text x="1138" y="${299 + i * 64}" text-anchor="end" fill="${opts.accent}" font-size="14" font-weight="600" font-family="ui-monospace, SFMono-Regular, monospace">${esc(v.slice(0, 26))}</text>`
    )
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${opts.bgTop}"/>
      <stop offset="100%" stop-color="${opts.bgBottom}"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="800" fill="url(#bg)"/>
  <rect x="0" y="0" width="1280" height="78" fill="rgba(28,28,30,0.72)"/>
  <line x1="0" y1="78" x2="1280" y2="78" stroke="#2C2C2E" stroke-width="1"/>
  <circle cx="92" cy="40" r="14" fill="${opts.accent}"/>
  <text x="118" y="46" fill="#FFFFFF" font-size="18" font-weight="700" font-family="-apple-system, Inter, sans-serif">${esc(opts.brand.slice(0, 22))}</text>
  ${navSvg}
  <rect x="1060" y="22" width="144" height="36" rx="18" fill="${opts.accent}"/>
  <text x="1132" y="45" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(opts.primaryCta.slice(0, 16))}</text>

  <rect x="80" y="156" width="300" height="30" rx="15" fill="#1C1C1E" stroke="#3A3A3C"/>
  <text x="230" y="176" text-anchor="middle" fill="${opts.accent}" font-size="12" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(opts.badge.slice(0, 32))}</text>

  <text x="80" y="248" fill="#FFFFFF" font-size="44" font-weight="700" letter-spacing="-1" font-family="-apple-system, Inter, sans-serif">${esc(opts.headline.slice(0, 30))}</text>
  <text x="80" y="304" fill="#FFFFFF" font-size="44" font-weight="700" letter-spacing="-1" font-family="-apple-system, Inter, sans-serif">${esc(opts.headline.slice(30, 60))}</text>
  <text x="80" y="366" fill="#AEAEB2" font-size="18" font-family="-apple-system, Inter, sans-serif">${esc(opts.subheadline.slice(0, 56))}</text>
  <text x="80" y="394" fill="#AEAEB2" font-size="18" font-family="-apple-system, Inter, sans-serif">${esc(opts.subheadline.slice(56, 112))}</text>

  <rect x="80" y="440" width="210" height="52" rx="14" fill="${opts.accent}"/>
  <text x="185" y="472" text-anchor="middle" fill="#FFFFFF" font-size="15" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(opts.primaryCta.slice(0, 20))}</text>
  <rect x="308" y="440" width="185" height="52" rx="14" fill="#1C1C1E" stroke="#3A3A3C"/>
  <text x="400" y="472" text-anchor="middle" fill="#F2F2F7" font-size="14" font-weight="500" font-family="-apple-system, Inter, sans-serif">${esc(opts.secondaryCta.slice(0, 18))}</text>

  <rect x="704" y="164" width="492" height="430" rx="24" fill="#1C1C1E" stroke="#38383A"/>
  <text x="740" y="216" fill="#FFFFFF" font-size="18" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(opts.cardTitle.slice(0, 34))}</text>
  <text x="740" y="242" fill="#8E8E93" font-size="13" font-family="-apple-system, Inter, sans-serif">Captured viewport &amp; DOM telemetry</text>
  ${rowsSvg}
</svg>`;
  return encodeSvgDataUri(svg);
}

export function buildPricingSvg(
  title: string,
  subtitle: string,
  tiers: [string, string, string, string][],
  accent: string
): string {
  const cols = tiers
    .slice(0, 3)
    .map(([name, price, desc, cta], i) => {
      const x = 110 + i * 365;
      const isMid = i === 1;
      const stroke = isMid ? accent : "#38383A";
      const fill = isMid ? "#1C1C1E" : "#141416";
      return (
        `<rect x="${x}" y="210" width="330" height="450" rx="24" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` +
        `<text x="${x + 32}" y="264" fill="#FFFFFF" font-size="20" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(name)}</text>` +
        `<text x="${x + 32}" y="330" fill="#FFFFFF" font-size="38" font-weight="700" font-family="-apple-system, Inter, sans-serif">${esc(price)}</text>` +
        `<text x="${x + 32}" y="384" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">${esc(desc.slice(0, 34))}</text>` +
        `<text x="${x + 32}" y="410" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">${esc(desc.slice(34, 68))}</text>` +
        `<rect x="${x + 32}" y="570" width="266" height="48" rx="14" fill="${isMid ? accent : "#2C2C2E"}"/>` +
        `<text x="${x + 165}" y="600" text-anchor="middle" fill="#FFFFFF" font-size="15" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(cta)}</text>`
      );
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <rect width="1280" height="800" fill="#0B0B0D"/>
  <text x="640" y="106" text-anchor="middle" fill="#FFFFFF" font-size="38" font-weight="700" font-family="-apple-system, Inter, sans-serif">${esc(title)}</text>
  <text x="640" y="148" text-anchor="middle" fill="#8E8E93" font-size="18" font-family="-apple-system, Inter, sans-serif">${esc(subtitle)}</text>
  ${cols}
</svg>`;
  return encodeSvgDataUri(svg);
}

export function buildMobileSvg(opts: {
  brand: string;
  headline: string;
  subheadline: string;
  primaryCta: string;
  priceNote: string;
  accent: string;
  mobileIssueTag: string;
}): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844" viewBox="0 0 390 844">
  <rect width="390" height="844" fill="#000000"/>
  <rect x="0" y="0" width="390" height="72" fill="#1C1C1E"/>
  <circle cx="34" cy="38" r="10" fill="${opts.accent}"/>
  <text x="54" y="44" fill="#FFFFFF" font-size="16" font-weight="700" font-family="-apple-system, Inter, sans-serif">${esc(opts.brand.slice(0, 18))}</text>
  <rect x="292" y="22" width="76" height="32" rx="16" fill="${opts.accent}"/>
  <text x="330" y="42" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="600" font-family="-apple-system, Inter, sans-serif">Menu</text>

  <text x="24" y="150" fill="#FFFFFF" font-size="30" font-weight="700" font-family="-apple-system, Inter, sans-serif">${esc(opts.headline.slice(0, 20))}</text>
  <text x="24" y="188" fill="#FFFFFF" font-size="30" font-weight="700" font-family="-apple-system, Inter, sans-serif">${esc(opts.headline.slice(20, 40))}</text>
  <text x="24" y="236" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">${esc(opts.subheadline.slice(0, 38))}</text>
  <text x="24" y="260" fill="#AEAEB2" font-size="15" font-family="-apple-system, Inter, sans-serif">${esc(opts.subheadline.slice(38, 76))}</text>

  <rect x="24" y="302" width="342" height="52" rx="14" fill="${opts.accent}"/>
  <text x="195" y="334" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(opts.primaryCta.slice(0, 22))}</text>

  <rect x="24" y="384" width="342" height="170" rx="20" fill="#1C1C1E" stroke="#38383A"/>
  <text x="44" y="424" fill="#FFFFFF" font-size="15" font-weight="600" font-family="-apple-system, Inter, sans-serif">${esc(opts.priceNote.slice(0, 32))}</text>
  <text x="44" y="460" fill="#FF9F0A" font-size="12" font-family="ui-monospace, SFMono-Regular, monospace">${esc(opts.mobileIssueTag.slice(0, 40))}</text>
  <rect x="44" y="490" width="302" height="36" rx="10" fill="#2C2C2E"/>
  <text x="195" y="513" text-anchor="middle" fill="#AEAEB2" font-size="12" font-family="-apple-system, Inter, sans-serif">Scroll to inspect plans &amp; terms</text>
</svg>`;
  return encodeSvgDataUri(svg);
}

export function getDemoCapture(demoUrl: string): CapturedPage {
  const slug = demoUrl.trim().replace(/^demo:\/\//i, "").toLowerCase();

  if (slug.includes("ecom")) {
    return {
      url: `demo://${slug}`,
      final_url: "https://kora-audio.example/studio-anc",
      capture_mode: "playwright",
      load_time_ms: 1680,
      title: "Kora Studio ANC — Flagship Wireless Headphones",
      meta_description: "Lossless wireless sound with 48-hour battery life.",
      h1_headings: ["Hear Everything. Feel Nothing.", "Studio Acoustics Without Wires"],
      ctas: ["Shop Now", "Add to Bag — $249", "Compare Models", "Watch Sound Test"],
      pricing_snippets: [
        "$249 Launch Edition — Free 30-day returns",
        "Ships in 3-5 business days (calculated at checkout)",
      ],
      trust_signals: [
        "4.9/5 average across 1,420 verified listeners",
        "2-Year Hardware Replacement Warranty",
      ],
      visible_text:
        "Hear Everything. Feel Nothing. Kora Studio ANC pairs custom 40mm beryllium drivers with adaptive noise cancellation and 48-hour USB-C battery life. Launch Edition $249 with 30-day home trial and 2-year warranty. Shipping fees and delivery dates calculated at checkout.",
      console_errors: [],
      desktop_screenshot_b64: buildDesktopSvg({
        brand: "Kora Audio",
        navItems: ["Headphones", "Specs", "Reviews", "Support"],
        badge: "FLAGSHIP LAUNCH EDITION",
        headline: "Hear Everything. Feel Nothing.",
        subheadline: "40mm beryllium acoustic drivers, adaptive ANC, and 48-hour lossless playback.",
        primaryCta: "Add to Bag — $249",
        secondaryCta: "Compare Models",
        accent: "#0A84FF",
        bgTop: "#0A0A0D",
        bgBottom: "#141418",
        cardTitle: "Kora Studio ANC",
        cardRows: [
          ["Price", "$249"],
          ["Battery", "48 Hours"],
          ["Rating", "4.9 / 5 (1,420)"],
          ["Shipping", "Calculated at checkout"],
        ],
      }),
      desktop_scroll_screenshot_b64: buildPricingSvg(
        "Choose Your Edition",
        "30-day risk-free audition · 2-year warranty",
        [
          ["Kora Air", "$169", "Lightweight commuter ANC · 32h battery", "Select Air"],
          ["Kora Studio ANC", "$249", "Beryllium drivers · Lossless USB-C DAC", "Add to Bag"],
          ["Studio Pro Bundle", "$319", "Includes balanced cable + travel hardcase", "Select Bundle"],
        ],
        "#0A84FF"
      ),
      mobile_screenshot_b64: buildMobileSvg({
        brand: "Kora Audio",
        headline: "Hear Everything. Feel Nothing.",
        subheadline: "40mm drivers · 48h battery · $249 Launch Edition",
        primaryCta: "Add to Bag — $249",
        priceNote: "$249 · 30-day returns",
        accent: "#0A84FF",
        mobileIssueTag: "Delivery ETA hidden until step 3 of checkout",
      }),
    };
  }

  if (slug.includes("fintech")) {
    return {
      url: `demo://${slug}`,
      final_url: "https://zarflow.example/treasury",
      capture_mode: "playwright",
      load_time_ms: 1120,
      title: "ZarFlow — Multi-Currency USD & PKR Accounts for Pakistani Teams",
      meta_description: "Receive global client wires and pay contractors in seconds.",
      h1_headings: [
        "Global USD Accounts Built for Pakistani Founders",
        "Zero Hidden FX Spreads on Client Wires",
      ],
      ctas: ["Open Business Account", "Check Live FX Rate", "Book Compliance Call"],
      pricing_snippets: [
        "Free PKR & USD receiving · 0.65% flat FX conversion · $0 monthly minimum",
        "Enterprise multi-sig treasury $49/mo",
      ],
      trust_signals: [
        "Partnered with SBP-licensed settlement rails · SOC2 Type II audited",
        "Trusted by 3,400+ software exporters in Lahore, Karachi & Islamabad",
      ],
      visible_text:
        "Global USD Accounts Built for Pakistani Founders. Receive ACH and SWIFT client payments, hold USD, and settle to local PKR bank accounts at interbank rates with a flat 0.65% fee. Trusted by 3,400+ software exporters across Lahore, Karachi, and Islamabad. Free starter account.",
      console_errors: [],
      desktop_screenshot_b64: buildDesktopSvg({
        brand: "ZarFlow",
        navItems: ["USD Accounts", "FX Rates", "Compliance", "Pricing"],
        badge: "FOR PAKISTANI EXPORTERS & STUDIOS",
        headline: "Global USD Accounts for Pakistani Founders",
        subheadline: "Receive US & EU client wires with 0.65% flat FX and instant PKR settlement.",
        primaryCta: "Open Free Account",
        secondaryCta: "Live FX Calculator",
        accent: "#30D158",
        bgTop: "#040B07",
        bgBottom: "#0E1410",
        cardTitle: "Live Settlement Preview",
        cardRows: [
          ["Wire Received", "$5,000.00 USD"],
          ["Flat FX Fee", "0.65% ($32.50)"],
          ["PKR Payout", "Rs 1,384,500"],
          ["Compliance", "PRC / SBP Ready"],
        ],
      }),
      desktop_scroll_screenshot_b64: buildPricingSvg(
        "Transparent Exporter Pricing",
        "No hidden bank spreads · Downloadable PRC certificates included",
        [
          ["Freelancer", "$0 / mo", "Free USD receiving · 0.65% FX conversion", "Start Free"],
          ["Studio / Agency", "$29 / mo", "5 team cards · 0.45% FX · Auto-PRC", "Open Studio"],
          ["Enterprise", "$99 / mo", "Dedicated IBANs · Custom treasury limits", "Talk to Ops"],
        ],
        "#30D158"
      ),
      mobile_screenshot_b64: buildMobileSvg({
        brand: "ZarFlow",
        headline: "Global USD Accounts for Pakistani Teams",
        subheadline: "Receive client wires · 0.65% flat FX · Instant PKR",
        primaryCta: "Open Free Account",
        priceNote: "$0/mo · SBP-partnered rails",
        accent: "#30D158",
        mobileIssueTag: "CNIC + company docs list unclear before signup",
      }),
    };
  }

  if (slug.includes("devtool")) {
    return {
      url: `demo://${slug}`,
      final_url: "https://vectormesh.example/docs",
      capture_mode: "playwright",
      load_time_ms: 890,
      title: "VectorMesh — Serverless Hybrid Vector + SQL Engine",
      meta_description: "Sub-12ms semantic + SQL queries on one Postgres-compatible API.",
      h1_headings: [
        "Hybrid Vector + SQL Queries in Under 12ms",
        "Drop-in Postgres Extension & REST SDK",
      ],
      ctas: ["Start Free Cluster", "Copy Quickstart CLI", "Read Benchmarks", "View Pricing"],
      pricing_snippets: [
        "Free Tier: 1M vectors & 10GB storage ($0/mo, no credit card)",
        "Pro: $25/mo · Dedicated NVMe shards",
      ],
      trust_signals: [
        "Open-source Apache 2.0 core · 14k GitHub stars · SOC2 & HIPAA ready",
        "99.99% multi-region SLA",
      ],
      visible_text:
        "Hybrid Vector + SQL Queries in Under 12ms. Run npx vectormesh init to spin up a serverless index with Postgres joins, HNSW filtering, and Python/TypeScript SDKs. Free tier includes 1M vectors and 10GB storage with no credit card required. Pro starts at $25/mo.",
      console_errors: [],
      desktop_screenshot_b64: buildDesktopSvg({
        brand: "VectorMesh",
        navItems: ["Docs", "Benchmarks", "SDKs", "Pricing"],
        badge: "APACHE 2.0 · POSTGRES COMPATIBLE",
        headline: "Hybrid Vector + SQL in Under 12ms",
        subheadline: "One serverless engine for semantic search, metadata filters, and transactional joins.",
        primaryCta: "Start Free Cluster",
        secondaryCta: "npx vectormesh init",
        accent: "#5E5CE6",
        bgTop: "#07070E",
        bgBottom: "#11111C",
        cardTitle: "p99 Query Telemetry (10M rows)",
        cardRows: [
          ["p99 Latency", "11.4 ms"],
          ["Recall@10", "98.7%"],
          ["Free Tier", "1M vectors / $0"],
          ["License", "Apache 2.0"],
        ],
      }),
      desktop_scroll_screenshot_b64: buildPricingSvg(
        "Predictable Storage & Query Pricing",
        "1M vectors free forever · No surprise egress fees",
        [
          ["Developer", "$0 / mo", "1M vectors · 10GB NVMe · No card needed", "Deploy Free"],
          ["Production", "$25 / mo", "10M vectors · Read replicas · 99.95% SLA", "Start Pro"],
          ["Dedicated", "$199 / mo", "VPC peering · BYOC · SOC2 + HIPAA BAA", "Contact Eng"],
        ],
        "#5E5CE6"
      ),
      mobile_screenshot_b64: buildMobileSvg({
        brand: "VectorMesh",
        headline: "Hybrid Vector + SQL in Under 12ms",
        subheadline: "Apache 2.0 · 1M vectors free · No card required",
        primaryCta: "Start Free Cluster",
        priceNote: "$0/mo Developer · $25/mo Pro",
        accent: "#5E5CE6",
        mobileIssueTag: "CLI snippet wraps horizontally on 390px screens",
      }),
    };
  }

  return {
    url: `demo://${slug}`,
    final_url: "https://pulseflow.example/cloud",
    capture_mode: "playwright",
    load_time_ms: 2950,
    title: "PulseFlow — Autonomous Revenue Ops for Modern Teams",
    meta_description: "Automate your go-to-market workflows with AI.",
    h1_headings: [
      "10x Your Revenue Velocity with AI Magic",
      "Built for High-Growth Enterprise Teams",
    ],
    ctas: ["Book a Demo", "Learn More", "Watch Video"],
    pricing_snippets: [],
    trust_signals: ["Trusted by innovative teams worldwide"],
    visible_text:
      "10x Your Revenue Velocity with AI Magic. PulseFlow unifies your pipeline, leverages autonomous intelligence, and unlocks next-generation synergy across your go-to-market stack. Book a Demo to speak with our enterprise solutions specialists.",
    console_errors: [],
    desktop_screenshot_b64: buildDesktopSvg({
      brand: "PulseFlow",
      navItems: ["Platform", "Solutions", "Resources", "Company"],
      badge: "NEXT-GEN AI PLATFORM",
      headline: "10x Your Revenue Velocity with AI Magic",
      subheadline: "Unify your enterprise workflows with autonomous intelligence and next-gen synergy.",
      primaryCta: "Book a Demo",
      secondaryCta: "Learn More",
      accent: "#FF9F0A",
      bgTop: "#09090B",
      bgBottom: "#18181B",
      cardTitle: "Enterprise Revenue Suite",
      cardRows: [
        ["Self-Serve Trial", "Not Available"],
        ["Public Pricing", "Contact Sales"],
        ["Customer Logos", "Generic Claims"],
        ["Page Load", "2,950 ms"],
      ],
    }),
    desktop_scroll_screenshot_b64: buildPricingSvg(
      "Custom Enterprise Licensing",
      "Pricing tailored to your organization — schedule a discovery call",
      [
        ["Growth", "Contact Sales", "Annual contract required · 10-seat minimum", "Book a Demo"],
        ["Scale", "Contact Sales", "Custom implementation & onboarding fee", "Request Quote"],
        ["Enterprise", "Custom", "Dedicated account executive · SLA add-on", "Talk to Sales"],
      ],
      "#FF9F0A"
    ),
    mobile_screenshot_b64: buildMobileSvg({
      brand: "PulseFlow",
      headline: "10x Revenue Velocity with AI Magic",
      subheadline: "Next-gen synergy for your enterprise stack.",
      primaryCta: "Book a Demo",
      priceNote: "Pricing hidden behind sales call",
      accent: "#FF9F0A",
      mobileIssueTag: "Slow 2.95s load + vague buzzwords + no free tier",
    }),
  };
}

