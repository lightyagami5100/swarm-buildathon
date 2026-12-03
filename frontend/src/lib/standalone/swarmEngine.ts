import type {
  BounceStage,
  DiagnosticScores,
  FixRecommendation,
  FunnelCounts,
  InterviewRequest,
  InterviewResponse,
  PersonaStatus,
  PersonaTrace,
  PriorityLevel,
} from "@/types/swarm";
import type {
  CapturedPage,
  PersonaProfile,
  StandaloneSimOptions,
} from "./demoFixtures";

const GEMINI_MODEL = "gemini-2.5-flash";

function seedHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickVariant<T>(items: T[], seed: string): T {
  const idx = seedHash(seed) % items.length;
  return items[idx];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

async function callGeminiJson<T>(
  prompt: string,
  temperature = 0.7,
  timeoutMs = 20000
): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function computeFunnelMetrics(traces: PersonaTrace[]): {
  conversionRate: number;
  funnelCounts: FunnelCounts;
} {
  const total = traces.length;
  if (total === 0) {
    return {
      conversionRate: 0,
      funnelCounts: { landed: 0, passed_hero: 0, passed_trust: 0, converted: 0 },
    };
  }

  let heroBounces = 0;
  let trustBounces = 0;
  let converted = 0;

  for (const t of traces) {
    if (t.status === "CONVERTED") {
      converted += 1;
    } else if (t.bounce_stage === "hero") {
      heroBounces += 1;
    } else if (t.bounce_stage === "navigation_trust") {
      trustBounces += 1;
    }
  }

  const passedHero = Math.max(0, total - heroBounces);
  const passedTrust = Math.max(0, passedHero - trustBounces);
  const conversionRate = Math.round((converted / total) * 1000) / 10;

  return {
    conversionRate,
    funnelCounts: {
      landed: total,
      passed_hero: passedHero,
      passed_trust: passedTrust,
      converted,
    },
  };
}

export function computeDiagnosticScores(
  page: CapturedPage,
  traces: PersonaTrace[],
  funnelCounts: FunnelCounts
): DiagnosticScores {
  const total = Math.max(1, funnelCounts.landed);
  const heroPassRatio = funnelCounts.passed_hero / total;
  const trustPassRatio = funnelCounts.passed_trust / Math.max(1, funnelCounts.passed_hero);
  const ctaPassRatio = funnelCounts.converted / Math.max(1, funnelCounts.passed_trust);

  const avgSentiment =
    traces.length > 0
      ? traces.reduce((acc, t) => acc + t.sentiment_score, 0) / traces.length
      : 5;

  const hasClearH1 = page.h1_headings.length > 0 && page.h1_headings[0].length <= 70;
  const hasTrust = page.trust_signals.length >= 2;
  const hasPricing = page.pricing_snippets.length > 0;
  const hasCta = page.ctas.length > 0;

  const clarity = clamp(
    Math.round(heroPassRatio * 68 + (hasClearH1 ? 16 : 6) + avgSentiment * 1.6),
    18,
    98
  );
  const trust = clamp(
    Math.round(trustPassRatio * 64 + (hasTrust ? 18 : 6) + avgSentiment * 1.8),
    15,
    98
  );
  const pricingCta = clamp(
    Math.round(ctaPassRatio * 62 + (hasPricing ? 14 : 4) + (hasCta ? 12 : 4) + avgSentiment * 1.2),
    15,
    98
  );

  const mobileTraces = traces.filter((t) => t.device === "mobile");
  const mobileConv =
    mobileTraces.length > 0
      ? mobileTraces.filter((t) => t.status === "CONVERTED").length / mobileTraces.length
      : ctaPassRatio;
  const mobileUx = clamp(
    Math.round(mobileConv * 60 + (page.load_time_ms < 2500 ? 22 : 10) + avgSentiment * 1.8),
    16,
    98
  );

  let speedVitals = 92;
  if (page.load_time_ms > 4500) speedVitals = 42;
  else if (page.load_time_ms > 3000) speedVitals = 60;
  else if (page.load_time_ms > 1800) speedVitals = 76;
  if (page.console_errors.length > 0) {
    speedVitals = clamp(speedVitals - page.console_errors.length * 8, 25, 95);
  }

  const weighted = Math.round(
    clarity * 0.25 + trust * 0.25 + pricingCta * 0.25 + mobileUx * 0.15 + speedVitals * 0.1
  );

  let overallGrade = "C";
  if (weighted >= 90) overallGrade = "A";
  else if (weighted >= 83) overallGrade = "A-";
  else if (weighted >= 76) overallGrade = "B+";
  else if (weighted >= 68) overallGrade = "B";
  else if (weighted >= 60) overallGrade = "B-";
  else if (weighted >= 52) overallGrade = "C+";
  else if (weighted >= 44) overallGrade = "C";
  else if (weighted >= 35) overallGrade = "D";
  else overallGrade = "F";

  return {
    clarity,
    trust,
    pricing_cta: pricingCta,
    mobile_ux: mobileUx,
    speed_vitals: speedVitals,
    overall_grade: overallGrade,
  };
}

function heuristicEvaluatePersona(
  persona: PersonaProfile,
  page: CapturedPage,
  opts: StandaloneSimOptions
): PersonaTrace {
  const h1 = page.h1_headings[0] || page.title || "this landing page";
  const cta = page.ctas[0] || "the primary button";
  const pricingText = page.pricing_snippets.join(" | ").toLowerCase();
  const visibleLower = page.visible_text.toLowerCase();
  const whatIf = (opts.what_if_override || "").trim();
  const whatIfLower = whatIf.toLowerCase();

  let score = 5.6;
  let bounceStage: BounceStage | null = null;
  const reasons: string[] = [];

  const hasEnterprisePricing =
    pricingText.includes("contact sales") ||
    pricingText.includes("custom pricing") ||
    pricingText.includes("quote");
  const hasTransparentPrice =
    pricingText.includes("$") ||
    pricingText.includes("pkr") ||
    pricingText.includes("rs") ||
    pricingText.includes("free") ||
    pricingText.includes("/mo");
  const hasTrust = page.trust_signals.length >= 2;
  const hasLocalPay =
    visibleLower.includes("jazzcash") ||
    visibleLower.includes("easypaisa") ||
    visibleLower.includes("cod") ||
    visibleLower.includes("cash on delivery") ||
    visibleLower.includes("raast");

  // Strictness modifier
  if (opts.strictness === "brutal") score -= 1.3;
  else if (opts.strictness === "lenient") score += 1.1;

  // Device + speed
  if (persona.device === "mobile" && page.load_time_ms > 2400) {
    score -= 1.2;
    reasons.push("mobile load felt sluggish");
    bounceStage = bounceStage ?? "hero";
  }

  // Hero clarity
  if (!page.h1_headings.length || h1.length > 78 || /synerg|next-gen|revolution/i.test(h1)) {
    score -= 1.2;
    reasons.push("headline feels vague");
    bounceStage = bounceStage ?? "hero";
  } else {
    score += 0.7;
  }

  // Trust
  if (!hasTrust) {
    score -= 1.1;
    reasons.push("thin proof and security details");
    bounceStage = bounceStage ?? "navigation_trust";
  } else {
    score += 0.6;
  }

  // Pricing & budget sensitivity
  if (hasEnterprisePricing && persona.budget_sensitivity === "high") {
    score -= 1.6;
    reasons.push("pricing hidden behind a sales form");
    bounceStage = bounceStage ?? "pricing_cta";
  } else if (hasTransparentPrice) {
    score += 0.7;
  } else {
    score -= 0.7;
    reasons.push("no upfront pricing visible");
    bounceStage = bounceStage ?? "pricing_cta";
  }

  // Market context
  if (opts.market_context === "pakistan" && !hasLocalPay) {
    score -= 0.9;
    reasons.push("no PKR pricing or JazzCash/EasyPaisa/COD cue");
    bounceStage = bounceStage ?? "pricing_cta";
  }

  // Patience
  if (persona.patience === "low") score -= 0.6;
  if (persona.patience === "high") score += 0.5;

  // What-If override boost
  if (whatIf) {
    let lift = 1.4;
    if (
      whatIfLower.includes("price") ||
      whatIfLower.includes("free") ||
      whatIfLower.includes("pkr") ||
      whatIfLower.includes("trial") ||
      whatIfLower.includes("cod")
    ) {
      lift += 0.8;
    }
    if (
      whatIfLower.includes("soc 2") ||
      whatIfLower.includes("trust") ||
      whatIfLower.includes("review") ||
      whatIfLower.includes("headline") ||
      whatIfLower.includes("sandbox")
    ) {
      lift += 0.6;
    }
    score += lift;
  }

  // Deterministic persona jitter so each persona feels distinct
  const jitter = ((seedHash(`${persona.id}:${page.final_url}:${whatIf}`) % 21) - 10) / 10;
  const finalSentiment = clamp(Math.round((score + jitter) * 10) / 10, 1.5, 9.6);
  const converted = finalSentiment >= 6.0;
  const status: PersonaStatus = converted ? "CONVERTED" : "BOUNCED";

  if (converted) {
    bounceStage = null;
  } else if (!bounceStage) {
    bounceStage = pickVariant<BounceStage>(
      ["hero", "navigation_trust", "pricing_cta"],
      `${persona.id}:${page.title}`
    );
  }

  const goalVerb: Record<string, string> = {
    signup: "start a free signup",
    purchase: "complete checkout",
    book_demo: "book a quick demo",
    waitlist: "join the waitlist",
  };
  const actionLabel = goalVerb[opts.conversion_goal] || "take the next step";

  const convertedThoughts = [
    `Opening on ${persona.device}, "${h1}" immediately told me what this does. Clicking "${cta}" to ${actionLabel} feels low-risk${whatIf ? " especially with the proposed fix live" : ""}.`,
    `As a ${persona.role}, I usually bounce fast, but the value prop here is clear enough to ${actionLabel}. I can verify the rest inside the product.`,
    `The flow matches my goal (${persona.goal.toLowerCase()}). "${cta}" stood out right away on ${persona.device}, so I'm willing to move forward.`,
  ];

  const heroBounceThoughts = [
    `I landed on ${persona.device} and read "${h1}" twice, still not sure what the product actually replaces. With ${persona.patience} patience, I'm not scrolling further.`,
    `As a ${persona.role}, my dealbreaker is ${persona.dealbreaker.toLowerCase()}. The hero didn't answer that in the first five seconds, so I closed the tab.`,
  ];

  const trustBounceThoughts = [
    `The headline caught my eye, but before I ${actionLabel} I looked for real proof, customer logos, or clear policies and came up short.`,
    `On ${persona.device}, I want to trust this before handing over details, especially given ${reasons[0] || "thin credibility signals"}. I'll come back only if someone vouches for it.`,
  ];

  const pricingBounceThoughts = [
    `I got all the way to "${cta}", then hit friction: ${reasons[0] || "pricing and commitment weren't transparent"}. As a ${persona.role}, I won't ${actionLabel} blind.`,
    `My budget sensitivity is ${persona.budget_sensitivity}. Without clear numbers and a low-friction path around "${cta}", I'm bouncing right at the decision step.`,
  ];

  let rawThought: string;
  let frictionPoint: string;

  if (converted) {
    rawThought = pickVariant(convertedThoughts, `${persona.id}:conv:${whatIf}`);
    frictionPoint = whatIf
      ? `Proposed change ("${whatIf.slice(0, 64)}") resolved main hesitation`
      : "Minor polish only — core value and CTA were clear enough to proceed";
  } else if (bounceStage === "hero") {
    rawThought = pickVariant(heroBounceThoughts, `${persona.id}:hero`);
    frictionPoint = `Hero clarity on ${persona.device}: "${h1.slice(0, 56)}" didn't answer "${persona.goal.slice(0, 52)}"`;
  } else if (bounceStage === "navigation_trust") {
    rawThought = pickVariant(trustBounceThoughts, `${persona.id}:trust`);
    frictionPoint = reasons[0]
      ? `Trust gap — ${reasons[0]}`
      : `Missing concrete proof for ${persona.role}`;
  } else {
    rawThought = pickVariant(pricingBounceThoughts, `${persona.id}:price`);
    frictionPoint = reasons[0]
      ? `CTA/Pricing friction — ${reasons[0]}`
      : `Unclear pricing or commitment around "${cta}"`;
  }

  return {
    persona_id: persona.id,
    persona_name: persona.name,
    persona_role: persona.role,
    device: persona.device,
    patience: persona.patience,
    goal: persona.goal,
    status,
    bounce_stage: bounceStage,
    sentiment_score: finalSentiment,
    raw_thought: rawThought,
    friction_point: frictionPoint,
  };
}

export async function evaluatePersonaStandalone(
  persona: PersonaProfile,
  page: CapturedPage,
  opts: StandaloneSimOptions
): Promise<{ trace: PersonaTrace; usedGemini: boolean }> {
  if (!opts.demo_mode && isGeminiConfigured()) {
    const prompt = `You are roleplaying a realistic first-time web visitor evaluating a landing page.
Persona:
- Name: ${persona.name}
- Role: ${persona.role}
- Device: ${persona.device}
- Patience: ${persona.patience}
- Budget sensitivity: ${persona.budget_sensitivity}
- Goal: ${persona.goal}
- Dealbreaker: ${persona.dealbreaker}

Simulation settings:
- Strictness: ${opts.strictness}
- Market context: ${opts.market_context}
- Target conversion goal: ${opts.conversion_goal}
${opts.what_if_override ? `- HYPOTHETICAL CHANGE APPLIED TO THE PAGE: "${opts.what_if_override}" (assume this change is already live when judging!)` : ""}

Page snapshot:
- URL: ${page.final_url}
- Title: ${page.title}
- Load time: ${page.load_time_ms}ms
- H1 headings: ${JSON.stringify(page.h1_headings.slice(0, 3))}
- CTAs: ${JSON.stringify(page.ctas.slice(0, 6))}
- Pricing snippets: ${JSON.stringify(page.pricing_snippets.slice(0, 5))}
- Trust signals: ${JSON.stringify(page.trust_signals.slice(0, 5))}
- Visible copy excerpt: ${page.visible_text.slice(0, 1400)}

Return ONLY valid JSON with these exact keys:
{
  "status": "CONVERTED" | "BOUNCED",
  "bounce_stage": null | "hero" | "navigation_trust" | "pricing_cta",
  "sentiment_score": number (1.0 to 10.0),
  "raw_thought": "1-2 natural first-person sentences reacting to specific copy/elements on the page",
  "friction_point": "concise 6-16 word diagnosis of the primary blocker or why they converted"
}
If status is "CONVERTED", bounce_stage MUST be null. If status is "BOUNCED", bounce_stage MUST be one of "hero", "navigation_trust", or "pricing_cta".`;

    const ai = await callGeminiJson<{
      status?: string;
      bounce_stage?: string | null;
      sentiment_score?: number;
      raw_thought?: string;
      friction_point?: string;
    }>(prompt, 0.75, 18000);

    if (ai && (ai.status === "CONVERTED" || ai.status === "BOUNCED") && ai.raw_thought) {
      const validStages: BounceStage[] = ["hero", "navigation_trust", "pricing_cta"];
      const bounceStage: BounceStage | null =
        ai.status === "CONVERTED"
          ? null
          : validStages.includes(ai.bounce_stage as BounceStage)
          ? (ai.bounce_stage as BounceStage)
          : "pricing_cta";

      return {
        usedGemini: true,
        trace: {
          persona_id: persona.id,
          persona_name: persona.name,
          persona_role: persona.role,
          device: persona.device,
          patience: persona.patience,
          goal: persona.goal,
          status: ai.status,
          bounce_stage: bounceStage,
          sentiment_score: clamp(
            Math.round((Number(ai.sentiment_score) || (ai.status === "CONVERTED" ? 7.4 : 4.2)) * 10) / 10,
            1,
            10
          ),
          raw_thought: String(ai.raw_thought).slice(0, 420),
          friction_point: String(ai.friction_point || "Evaluated page flow").slice(0, 180),
        },
      };
    }
  }

  return {
    usedGemini: false,
    trace: heuristicEvaluatePersona(persona, page, opts),
  };
}

function heuristicSynthesis(
  page: CapturedPage,
  traces: PersonaTrace[],
  conversionRate: number,
  funnelCounts: FunnelCounts,
  opts: StandaloneSimOptions
): { executive_summary: string; recommendations: FixRecommendation[] } {
  const bounced = traces.filter((t) => t.status === "BOUNCED");
  const heroDrops = bounced.filter((t) => t.bounce_stage === "hero").length;
  const trustDrops = bounced.filter((t) => t.bounce_stage === "navigation_trust").length;
  const pricingDrops = bounced.filter((t) => t.bounce_stage === "pricing_cta").length;

  const h1 = page.h1_headings[0] || page.title || "Current headline";
  const cta = page.ctas[0] || "Get Started";
  const topStage =
    pricingDrops >= heroDrops && pricingDrops >= trustDrops
      ? "Pricing & CTA"
      : heroDrops >= trustDrops
      ? "Hero Clarity"
      : "Navigation & Trust";

  const executive_summary = `${funnelCounts.converted} of ${funnelCounts.landed} simulated users (${conversionRate}%) converted on ${page.title || page.final_url}. The steepest drop-off hit at ${topStage}, with ${bounced.length} personas citing friction around headline clarity, proof signals, or commitment before clicking "${cta}".${opts.what_if_override ? ` What-If override tested: "${opts.what_if_override}".` : ""}`;

  const recommendations: FixRecommendation[] = [
    {
      priority: (pricingDrops >= heroDrops ? "HIGH" : "MEDIUM") as PriorityLevel,
      area: "Pricing & CTA Friction",
      issue_summary:
        "Visitors hesitate at the primary CTA when pricing, trial terms, or local payment options aren't visible upfront.",
      before_example: `${cta} — ${page.pricing_snippets[0] || "Pricing hidden until signup"}`,
      after_suggestion:
        opts.market_context === "pakistan"
          ? `Show transparent starting price in PKR & USD right under "${cta}" with "No card required · JazzCash / EasyPaisa / Card supported".`
          : `Show transparent starting price + "Start free — no credit card required" microcopy directly below "${cta}".`,
      code_snippet: `<div class="cta-block">\n  <a href="/signup" class="btn-primary">Start Free — No Card Needed</a>\n  <p class="cta-note">Free tier included · Paid plans from $19/mo · Cancel anytime</p>\n</div>`,
      affected_personas_count: Math.max(1, pricingDrops || Math.ceil(bounced.length * 0.4)),
      estimated_lift_pct: 14,
    },
    {
      priority: (heroDrops > 0 ? "HIGH" : "MEDIUM") as PriorityLevel,
      area: "Hero Value Proposition",
      issue_summary:
        "Impatient mobile and first-time visitors need to grasp what the product does and who it is for within 5 seconds.",
      before_example: h1,
      after_suggestion:
        "Replace abstract phrasing with a concrete outcome headline + 1-line subheadline naming the exact workflow and time saved.",
      code_snippet: `<h1>Ship faster without hidden setup or guesswork</h1>\n<p>Built for teams who want measurable results in under 5 minutes — live preview included.</p>`,
      affected_personas_count: Math.max(1, heroDrops || Math.ceil(bounced.length * 0.3)),
      estimated_lift_pct: 11,
    },
    {
      priority: (trustDrops > 0 ? "MEDIUM" : "LOW") as PriorityLevel,
      area: "Trust & Proof Strip",
      issue_summary:
        "Skeptical buyers looked for concrete social proof, security badges, or refund guarantees before committing.",
      before_example:
        page.trust_signals[0] || "No visible customer proof or guarantee near the CTA",
      after_suggestion:
        "Add a compact 3-item proof bar (verified customer count, security/refund guarantee, and a real user quote) right above the CTA.",
      code_snippet: `<ul class="trust-bar">\n  <li>Verified by 2,400+ teams</li>\n  <li>14-day no-questions refund</li>\n  <li>SOC 2 &amp; TLS encrypted</li>\n</ul>`,
      affected_personas_count: Math.max(1, trustDrops || Math.ceil(bounced.length * 0.25)),
      estimated_lift_pct: 8,
    },
  ];

  // Sort HIGH -> MEDIUM -> LOW
  const rank: Record<PriorityLevel, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  recommendations.sort((a, b) => rank[a.priority] - rank[b.priority]);

  return { executive_summary, recommendations };
}

export async function synthesizeRecommendationsStandalone(
  page: CapturedPage,
  traces: PersonaTrace[],
  conversionRate: number,
  funnelCounts: FunnelCounts,
  opts: StandaloneSimOptions
): Promise<{ executive_summary: string; recommendations: FixRecommendation[] }> {
  if (!opts.demo_mode && isGeminiConfigured()) {
    const compactTraces = traces.map((t) => ({
      name: t.persona_name,
      role: t.persona_role,
      device: t.device,
      status: t.status,
      bounce_stage: t.bounce_stage,
      friction_point: t.friction_point,
    }));

    const prompt = `You are a senior conversion rate optimization (CRO) strategist synthesizing results from a synthetic user focus group.
Page: ${page.title} (${page.final_url})
H1s: ${JSON.stringify(page.h1_headings.slice(0, 3))}
CTAs: ${JSON.stringify(page.ctas.slice(0, 5))}
Pricing snippets: ${JSON.stringify(page.pricing_snippets.slice(0, 4))}
Conversion rate: ${conversionRate}% (${funnelCounts.converted}/${funnelCounts.landed})
Persona results: ${JSON.stringify(compactTraces)}

Return ONLY valid JSON:
{
  "executive_summary": "2-3 crisp, human sentences summarizing conversion rate, biggest drop-off stage, and highest-leverage fix.",
  "recommendations": [
    {
      "priority": "HIGH" | "MEDIUM" | "LOW",
      "area": "short 2-4 word label",
      "issue_summary": "1 sentence grounded in actual persona feedback",
      "before_example": "exact weak copy/element from the page",
      "after_suggestion": "specific concrete rewrite or UI change",
      "code_snippet": "short clean HTML snippet implementing the fix",
      "affected_personas_count": integer,
      "estimated_lift_pct": integer between 4 and 25
    }
  ]
}
Provide exactly 3 recommendations ordered from highest to lowest impact.`;

    const ai = await callGeminiJson<{
      executive_summary?: string;
      recommendations?: FixRecommendation[];
    }>(prompt, 0.5, 20000);

    if (
      ai?.executive_summary &&
      Array.isArray(ai.recommendations) &&
      ai.recommendations.length > 0
    ) {
      const validPriorities: PriorityLevel[] = ["HIGH", "MEDIUM", "LOW"];
      const recs: FixRecommendation[] = ai.recommendations.slice(0, 3).map((r) => ({
        priority: validPriorities.includes(r.priority) ? r.priority : "MEDIUM",
        area: String(r.area || "Conversion Fix"),
        issue_summary: String(r.issue_summary || ""),
        before_example: String(r.before_example || page.h1_headings[0] || "Current element"),
        after_suggestion: String(r.after_suggestion || ""),
        code_snippet: r.code_snippet ? String(r.code_snippet) : null,
        affected_personas_count: clamp(Number(r.affected_personas_count) || 2, 1, traces.length),
        estimated_lift_pct: clamp(Number(r.estimated_lift_pct) || 9, 2, 35),
      }));

      return {
        executive_summary: String(ai.executive_summary),
        recommendations: recs,
      };
    }
  }

  return heuristicSynthesis(page, traces, conversionRate, funnelCounts, opts);
}

export async function interviewPersonaStandalone(
  req: InterviewRequest
): Promise<InterviewResponse> {
  if (!req.demo_mode && isGeminiConfigured()) {
    const historyText = (req.history || [])
      .slice(-6)
      .map((m) => `${m.role === "user" ? "Founder" : req.persona_name}: ${m.content}`)
      .join("\n");

    const prompt = `Stay strictly in character as ${req.persona_name} (${req.persona_role}, browsing on ${req.device}, patience: ${req.patience || "medium"}).
You just visited ${req.target_url} (${req.page_title || "landing page"}).
Your outcome: ${req.status}${req.bounce_stage ? ` (bounced at ${req.bounce_stage})` : ""}.
Your initial reaction: "${req.raw_thought}"
Your friction point: "${req.friction_point}"
${historyText ? `Conversation so far:\n${historyText}\n` : ""}
The founder asks you: "${req.question}"

Return ONLY valid JSON:
{
  "reply": "2-3 natural, direct, in-character sentences answering the founder's question honestly.",
  "would_convert_if": "one concrete 8-18 word condition that would make you happily convert (or refer a teammate if already converted)."
}`;

    const ai = await callGeminiJson<{
      reply?: string;
      would_convert_if?: string;
    }>(prompt, 0.75, 16000);

    if (ai?.reply) {
      return {
        reply: String(ai.reply),
        would_convert_if: String(
          ai.would_convert_if || "Show clear pricing and a 60-second interactive preview above the fold."
        ),
        simulation_mode: "gemini",
      };
    }
  }

  // Intent-aware in-character fallback
  const q = req.question.toLowerCase();
  let reply: string;
  let wouldConvertIf: string;

  if (q.includes("price") || q.includes("cost") || q.includes("free") || q.includes("trial")) {
    reply = `Honestly, as a ${req.persona_role} on ${req.device}, hiding or muddying the price is my fastest exit trigger. If I saw a simple starting tier and a no-card free trial right next to the button, I'd stick around and test it myself.`;
    wouldConvertIf = "Put exact starting pricing and 'No credit card required' directly under the primary CTA.";
  } else if (q.includes("trust") || q.includes("proof") || q.includes("security") || q.includes("review")) {
    reply = `I don't need a wall of logos — just two real customer outcomes, a clear refund or security note, and zero buzzwords. Right now "${req.friction_point}" still makes me hesitate.`;
    wouldConvertIf = "Add a verifiable customer quote and clear security/refund guarantee right above the signup button.";
  } else if (q.includes("mobile") || q.includes("speed") || q.includes("design") || q.includes("ui")) {
    reply = `On ${req.device}, the first screen decides everything. Tighten the hero headline so I understand the product in five seconds without pinching or scrolling past filler.`;
    wouldConvertIf = "Tighten the above-the-fold headline and keep the primary CTA visible without scrolling on mobile.";
  } else if (req.status === "CONVERTED") {
    reply = `I did move forward because the core offer made sense for my goal, though clearing up "${req.friction_point}" would make me confident enough to share it with my team too.`;
    wouldConvertIf = "Keep the onboarding under 2 minutes and surface a live sandbox preview before signup.";
  } else {
    reply = `Speaking as a ${req.persona_role}, what stopped me was "${req.friction_point}". If you fix that single thing directly in the hero or CTA area, I'd give the page another shot right away.`;
    wouldConvertIf = `Directly resolve "${req.friction_point.slice(0, 68)}" above the fold before asking me to commit.`;
  }

  return {
    reply,
    would_convert_if: wouldConvertIf,
    simulation_mode: "demo",
  };
}

