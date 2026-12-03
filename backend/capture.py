"""Stage 1: Single-instance Playwright page capture with httpx + BeautifulSoup fallback."""

from __future__ import annotations

import base64
import ipaddress
import logging
import os
import re
import socket
import time
from typing import Optional
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from models import CapturedPage

logger = logging.getLogger(__name__)

USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
MAX_TEXT_CHARS = 4000
WAF_MARKERS = (
    "just a moment...",
    "attention required! | cloudflare",
    "checking your browser before accessing",
    "verify you are human",
    "cf-browser-verification",
    "enable javascript and cookies to continue",
)


class CaptureError(Exception):
    """Raised when a URL is invalid, blocked by SSRF policy, or completely unreachable."""


def validate_and_normalize_url(raw_url: str) -> str:
    """Normalize URL and enforce HTTP(S) + SSRF protections."""
    candidate = raw_url.strip()
    if not candidate:
        raise CaptureError("Target URL cannot be empty.")

    if "://" not in candidate:
        candidate = f"https://{candidate}"

    parsed = urlparse(candidate)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise CaptureError(f"Invalid HTTP(S) URL: {raw_url}")

    hostname = parsed.hostname
    if not hostname:
        raise CaptureError(f"Could not parse hostname from URL: {raw_url}")

    allow_local = os.getenv("ALLOW_LOCAL_URLS", "false").lower() == "true"
    if not allow_local:
        _assert_public_host(hostname)

    return candidate


def _assert_public_host(hostname: str) -> None:
    """Reject private, loopback, link-local, and metadata IP targets (SSRF guard)."""
    lowered = hostname.lower()
    if lowered in ("localhost", "0.0.0.0", "metadata.google.internal"):
        raise CaptureError("Local or internal metadata hostnames are not allowed.")

    try:
        ip = ipaddress.ip_address(lowered)
        _check_ip(ip)
        return
    except ValueError:
        pass

    try:
        addr_infos = socket.getaddrinfo(hostname, None)
        for info in addr_infos:
            ip_str = info[4][0].split("%")[0]
            _check_ip(ipaddress.ip_address(ip_str))
    except CaptureError:
        raise
    except OSError:
        # DNS may fail inside restricted environments; let HTTP client report reachability.
        return


def _check_ip(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> None:
    if (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    ):
        raise CaptureError(f"Blocked non-public IP address target: {ip}")


def _clean_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _looks_like_waf(title: str, visible_text: str) -> bool:
    combined = f"{title} {visible_text[:600]}".lower()
    return any(marker in combined for marker in WAF_MARKERS)


def _extract_dom_from_soup(html: str, url: str, final_url: str, load_time_ms: int) -> CapturedPage:
    """Parse static HTML into a CapturedPage when Playwright is unavailable or blocked."""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()

    title = _clean_whitespace(soup.title.string) if soup.title and soup.title.string else ""
    meta_desc_tag = soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)})
    meta_desc = _clean_whitespace(meta_desc_tag.get("content", "")) if meta_desc_tag else ""

    h1_headings = [
        _clean_whitespace(h.get_text(" ", strip=True))
        for h in soup.find_all(["h1", "h2"])[:8]
        if _clean_whitespace(h.get_text(" ", strip=True))
    ]

    ctas: list[str] = []
    seen_ctas: set[str] = set()
    for el in soup.find_all(["button", "a"]):
        label = _clean_whitespace(el.get_text(" ", strip=True))
        if not label or len(label) > 60:
            continue
        cls = " ".join(el.get("class") or []).lower()
        is_button_like = el.name == "button" or any(
            kw in cls for kw in ("btn", "button", "cta", "primary", "action")
        )
        if is_button_like or len(ctas) < 12:
            if label.lower() not in seen_ctas:
                seen_ctas.add(label.lower())
                ctas.append(label)
        if len(ctas) >= 18:
            break

    raw_text = _clean_whitespace(soup.get_text(" ", strip=True))
    visible_text = raw_text[:MAX_TEXT_CHARS]

    pricing_snippets = _extract_matching_lines(raw_text, r"(\$|€|£|PKR|Rs\.?|/mo|/month|free tier|pricing|plan|trial)")
    trust_signals = _extract_matching_lines(
        raw_text, r"(SOC2|GDPR|ISO|SSL|trusted by|customers|reviews|guarantee|refund|rating|verified)"
    )

    return CapturedPage(
        url=url,
        final_url=final_url,
        capture_mode="html_fallback",
        load_time_ms=load_time_ms,
        title=title,
        meta_description=meta_desc,
        h1_headings=h1_headings,
        ctas=ctas,
        pricing_snippets=pricing_snippets,
        trust_signals=trust_signals,
        visible_text=visible_text,
        console_errors=[],
    )


def _extract_matching_lines(text: str, pattern: str, max_items: int = 6) -> list[str]:
    """Pull short context windows matching pricing or trust keywords."""
    matches: list[str] = []
    for match in re.finditer(pattern, text, flags=re.IGNORECASE):
        start = max(0, match.start() - 40)
        end = min(len(text), match.end() + 70)
        snippet = _clean_whitespace(text[start:end])
        if snippet and snippet not in matches:
            matches.append(snippet)
        if len(matches) >= max_items:
            break
    return matches


async def _capture_with_playwright(url: str, timeout_ms: int = 15000) -> CapturedPage:
    """Launch one headless Chromium browser and capture desktop + scroll + mobile viewports."""
    from playwright.async_api import async_playwright

    console_errors: list[str] = []
    start = time.perf_counter()

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=[
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-gpu",
            ],
        )
        try:
            # Desktop Context (1280x800)
            desktop_ctx = await browser.new_context(
                viewport={"width": 1280, "height": 800},
                user_agent=USER_AGENT,
                device_scale_factor=1,
            )
            page = await desktop_ctx.new_page()
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text[:200])
                if msg.type == "error" and len(console_errors) < 10
                else None,
            )
            page.on(
                "pageerror",
                lambda err: console_errors.append(str(err)[:200])
                if len(console_errors) < 10
                else None,
            )

            response = await page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
            # Short settle window for web fonts and hero hydration
            await page.wait_for_timeout(900)
            load_time_ms = int((time.perf_counter() - start) * 1000)

            if response and response.status in (403, 429, 503):
                body_preview = await page.inner_text("body") if await page.locator("body").count() else ""
                title_preview = await page.title()
                if _looks_like_waf(title_preview, body_preview):
                    raise CaptureError(f"WAF challenge detected (HTTP {response.status}).")

            desktop_bytes = await page.screenshot(type="jpeg", quality=70, full_page=False)
            desktop_b64 = base64.b64encode(desktop_bytes).decode("ascii")

            # Mid-page / pricing scroll capture so agents can inspect pricing/CTA sections
            await page.evaluate(
                """() => {
                    const pricing = document.querySelector('#pricing, [id*="pricing" i], [class*="pricing" i]');
                    if (pricing) {
                        pricing.scrollIntoView({ behavior: 'instant', block: 'center' });
                    } else {
                        window.scrollTo(0, Math.min(document.body.scrollHeight * 0.52, 1600));
                    }
                }"""
            )
            await page.wait_for_timeout(350)
            scroll_bytes = await page.screenshot(type="jpeg", quality=62, full_page=False)
            desktop_scroll_b64 = base64.b64encode(scroll_bytes).decode("ascii")

            extracted = await page.evaluate(
                """() => {
                    const clean = (s) => (s || '').replace(/\\s+/g, ' ').trim();
                    const title = clean(document.title);
                    const metaEl = document.querySelector('meta[name="description" i]');
                    const metaDescription = metaEl ? clean(metaEl.getAttribute('content')) : '';
                    const h1Headings = Array.from(document.querySelectorAll('h1, h2'))
                        .map(el => clean(el.innerText))
                        .filter(Boolean)
                        .slice(0, 8);
                    const ctaCandidates = Array.from(document.querySelectorAll('button, a, [role="button"], input[type="submit"]'));
                    const ctas = [];
                    const seen = new Set();
                    for (const el of ctaCandidates) {
                        const text = clean(el.innerText || el.value || el.getAttribute('aria-label'));
                        if (!text || text.length > 60) continue;
                        const key = text.toLowerCase();
                        if (!seen.has(key)) {
                            seen.add(key);
                            ctas.push(text);
                        }
                        if (ctas.length >= 18) break;
                    }
                    const visibleText = clean(document.body ? document.body.innerText : '');
                    return { title, metaDescription, h1Headings, ctas, visibleText, finalUrl: window.location.href };
                }"""
            )

            if _looks_like_waf(extracted["title"], extracted["visibleText"]):
                raise CaptureError("WAF interstitial detected during Playwright capture.")

            # Mobile Context (390x844) reusing the same single browser instance
            mobile_ctx = await browser.new_context(
                viewport={"width": 390, "height": 844},
                user_agent=USER_AGENT,
                is_mobile=True,
                has_touch=True,
            )
            mobile_page = await mobile_ctx.new_page()
            await mobile_page.goto(extracted["finalUrl"] or url, wait_until="domcontentloaded", timeout=timeout_ms)
            await mobile_page.wait_for_timeout(700)
            mobile_bytes = await mobile_page.screenshot(type="jpeg", quality=70, full_page=False)
            mobile_b64 = base64.b64encode(mobile_bytes).decode("ascii")

            raw_text = extracted["visibleText"]
            return CapturedPage(
                url=url,
                final_url=extracted["finalUrl"] or url,
                capture_mode="playwright",
                load_time_ms=load_time_ms,
                title=extracted["title"],
                meta_description=extracted["metaDescription"],
                h1_headings=extracted["h1Headings"],
                ctas=extracted["ctas"],
                pricing_snippets=_extract_matching_lines(
                    raw_text, r"(\$|€|£|PKR|Rs\.?|/mo|/month|free tier|pricing|plan|trial)"
                ),
                trust_signals=_extract_matching_lines(
                    raw_text, r"(SOC2|GDPR|ISO|SSL|trusted by|customers|reviews|guarantee|refund|rating|verified)"
                ),
                visible_text=raw_text[:MAX_TEXT_CHARS],
                console_errors=console_errors,
                desktop_screenshot_b64=desktop_b64,
                desktop_scroll_screenshot_b64=desktop_scroll_b64,
                mobile_screenshot_b64=mobile_b64,
            )
        finally:
            await browser.close()


async def _capture_with_httpx(url: str, timeout_s: float = 12.0) -> CapturedPage:
    """Fallback static HTML capture using httpx + BeautifulSoup."""
    start = time.perf_counter()
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }
    async with httpx.AsyncClient(follow_redirects=True, timeout=timeout_s, headers=headers) as client:
        resp = await client.get(url)
        load_time_ms = int((time.perf_counter() - start) * 1000)
        if resp.status_code >= 400:
            raise CaptureError(f"HTTP fallback returned status {resp.status_code} for {url}.")
        page = _extract_dom_from_soup(resp.text, url=url, final_url=str(resp.url), load_time_ms=load_time_ms)
        if _looks_like_waf(page.title, page.visible_text):
            raise CaptureError("Target site is protected by a strict bot/WAF challenge.")
        if not page.visible_text and not page.title:
            raise CaptureError("Target URL returned empty HTML content.")
        return page


async def capture_page(url: str) -> CapturedPage:
    """Run Stage 1 single-instance capture with automatic httpx fallback."""
    normalized_url = validate_and_normalize_url(url)

    try:
        return await _capture_with_playwright(normalized_url)
    except Exception as pw_exc:
        logger.warning("Playwright capture failed for %s (%s); falling back to httpx.", normalized_url, pw_exc)

    try:
        return await _capture_with_httpx(normalized_url)
    except CaptureError:
        raise
    except Exception as http_exc:
        raise CaptureError(f"Unable to reach {normalized_url}: {http_exc}") from http_exc
