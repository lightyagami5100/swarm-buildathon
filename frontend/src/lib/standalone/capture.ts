import {
  buildDesktopSvg,
  buildMobileSvg,
  getDemoCapture,
  type CapturedPage,
} from "@/lib/standalone/demoFixtures";

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /\.internal$/i,
];

function cleanWs(input: string): string {
  return (input || "").replace(/\s+/g, " ").trim();
}

function stripHtml(html: string): string {
  return cleanWs(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
  );
}

function extractMatches(text: string, regex: RegExp, maxItems = 6): string[] {
  const out: string[] = [];
  const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
  const re = new RegExp(regex.source, flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null && out.length < maxItems) {
    const start = Math.max(0, m.index - 40);
    const end = Math.min(text.length, m.index + m[0].length + 70);
    const snippet = cleanWs(text.slice(start, end));
    if (snippet && !out.includes(snippet)) {
      out.push(snippet);
    }
  }
  return out;
}

export async function captureUrlStandalone(rawUrl: string): Promise<CapturedPage> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("Target URL cannot be empty.");
  }
  if (trimmed.toLowerCase().startsWith("demo://")) {
    return getDemoCapture(trimmed);
  }

  const normalized = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(`Invalid HTTP(S) URL: ${rawUrl}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported URL scheme: ${parsed.protocol}`);
  }
  if (PRIVATE_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) {
    throw new Error(`Blocked local or private host: ${parsed.hostname}`);
  }

  const t0 = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);

  let html = "";
  let finalUrl = normalized;
  try {
    const resp = await fetch(normalized, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    finalUrl = resp.url || normalized;
    if (!resp.ok) {
      throw new Error(`Target site returned HTTP ${resp.status}.`);
    }
    html = await resp.text();
  } catch (err) {
    if ((err as Error).name === "AbortError") {
      throw new Error(`Timed out fetching ${normalized}.`);
    }
    throw new Error(`Unable to reach ${normalized}: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }

  const loadTimeMs = Math.max(120, Date.now() - t0);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? cleanWs(stripHtml(titleMatch[1])) : parsed.hostname;

  const metaMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
  );
  const metaDescription = metaMatch ? cleanWs(metaMatch[1]) : "";

  const headingMatches = Array.from(html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi))
    .map((m) => cleanWs(stripHtml(m[1])))
    .filter((t) => t.length >= 3 && t.length <= 160)
    .slice(0, 8);

  const ctaSet = new Set<string>();
  const ctas: string[] = [];
  for (const m of html.matchAll(/<(button|a)[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const label = cleanWs(stripHtml(m[2]));
    if (!label || label.length > 55) continue;
    const key = label.toLowerCase();
    if (!ctaSet.has(key)) {
      ctaSet.add(key);
      ctas.push(label);
    }
    if (ctas.length >= 16) break;
  }

  const visibleText = stripHtml(html).slice(0, 4000);
  const pricingSnippets = extractMatches(
    visibleText,
    /(\$|€|£|PKR|Rs\.?|\/mo|\/month|free tier|pricing|plan|trial)/i
  );
  const trustSignals = extractMatches(
    visibleText,
    /(SOC2|GDPR|ISO|SSL|trusted by|customers|reviews|guarantee|refund|rating|verified)/i
  );

  const host = parsed.hostname.replace(/^www\./, "");
  const primaryH1 = headingMatches[0] || title || host;
  const primaryCta = ctas[0] || "Get Started";
  const secondaryCta = ctas[1] || "Learn More";

  return {
    url: normalized,
    final_url: finalUrl,
    capture_mode: "html_fallback",
    load_time_ms: loadTimeMs,
    title,
    meta_description: metaDescription,
    h1_headings: headingMatches,
    ctas,
    pricing_snippets: pricingSnippets,
    trust_signals: trustSignals,
    visible_text: visibleText,
    console_errors: [],
    desktop_screenshot_b64: buildDesktopSvg({
      brand: host,
      navItems: ctas.slice(0, 4).length ? ctas.slice(0, 4) : ["Product", "Pricing", "Docs"],
      badge: `LIVE HTML CAPTURE · ${loadTimeMs}ms`,
      headline: primaryH1,
      subheadline: metaDescription || visibleText.slice(0, 110),
      primaryCta,
      secondaryCta,
      accent: "#0A84FF",
      bgTop: "#0B1120",
      bgBottom: "#111827",
      cardTitle: host,
      cardRows: [
        ["Load Speed", `${loadTimeMs} ms`],
        ["CTAs Found", `${ctas.length} actions`],
        ["Pricing", pricingSnippets.length ? "Visible" : "Not detected"],
        ["Trust Proof", trustSignals.length ? "Detected" : "Limited"],
      ],
    }),
    desktop_scroll_screenshot_b64: null,
    mobile_screenshot_b64: buildMobileSvg({
      brand: host,
      headline: primaryH1,
      subheadline: metaDescription || visibleText.slice(0, 76),
      primaryCta,
      priceNote: pricingSnippets[0] || "Pricing not detected above fold",
      accent: "#0A84FF",
      mobileIssueTag: `HTML Fallback · ${ctas.length} CTAs extracted`,
    }),
  };
}

