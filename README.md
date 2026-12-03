# Synthetic User Swarm

An autonomous focus group and conversion simulator built for the DevFest Pakistan 2026 Buildathon.

Paste any live URL, pick a buyer cohort (or describe your own), and watch 5–15 parallel Gemini 2.5 Flash personas evaluate the page in real time over Server-Sent Events (SSE). Instead of a generic chat summary, you get a deterministic 4-stage conversion funnel, a 5-axis UX scorecard, 1-on-1 follow-up interviews with bounced personas, and Before/After copy + Tailwind JSX fixes you can re-test immediately.

## Why "1-Capture, N-Agent"

Launching 10 headless Chromium instances per request triggers OOM crashes on Cloud Run and trips Cloudflare/WAF rate limits. This backend separates capture from reasoning:

1. **Stage 1 — Single-Instance Capture (`backend/capture.py`)**
   - Opens one headless Chromium browser per request and captures three views: desktop hero (`1280×800`), mid-page/pricing scroll (`1280×800`), and mobile (`390×844`).
   - Extracts headings, CTAs, pricing snippets, trust signals, visible text, load time, and console errors.
   - Enforces SSRF checks against private/loopback/metadata IP ranges and falls back to `httpx` + `BeautifulSoup` (`html_fallback`) if Playwright times out or hits a WAF interstitial.
2. **Stage 2 — Parallel Persona Swarm (`backend/swarm.py`, `backend/personas.py`)**
   - Runs 5, 10, or 15 concurrent `gemini-2.5-flash` evaluations (`thinking_budget=0`, Pydantic Structured Outputs, concurrency semaphore + jittered retries).
   - Routes each persona its matching viewport first (mobile personas judge the `390×844` frame; desktop personas judge `1280×800` + pricing scroll).
   - Streams each `PersonaTrace` to the frontend over `POST /api/simulate` as soon as it finishes.
3. **Stage 3 — Deterministic Scoring, CRO Fixes & Interviews (`backend/swarm.py`, `backend/main.py`)**
   - Funnel counts (`landed → passed_hero → passed_trust → converted`), conversion rate, and 5-axis UX scores (**Clarity, Trust, Pricing, Mobile, Speed**) are calculated deterministically in Python — never left to LLM arithmetic.
   - A final synthesis call clusters the top 3 conversion blockers into Before/After rewrites and drop-in Tailwind JSX patches.
   - `POST /api/interview` lets you question any evaluated persona 1-on-1 in character and re-run the swarm with their suggested fix (`what_if_override`) to compare baseline vs. rewritten CVR.

## Stack

- **Backend:** Python 3.11+, FastAPI, Uvicorn, Playwright, `google-genai` (`gemini-2.5-flash`), Pydantic v2, `httpx`, BeautifulSoup4.
- **Persistence:** Google Cloud Firestore in production (`USE_FIRESTORE=true`) with automatic local SQLite fallback (`backend/data/reports.db`).
- **Frontend:** Next.js 15 (App Router, TypeScript), Tailwind CSS, Recharts, Lucide icons.
- **Themes:** Three switchable appearances — **Studio** (light pastel bento), **iOS Glass** (optical liquid glass), and **Midnight**.

## Local Setup

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium   # optional; falls back to httpx if omitted

cp .env.example .env          # set GEMINI_API_KEY for live Gemini mode
uvicorn main:app --reload --port 8000
```

Leaving `GEMINI_API_KEY` blank runs the built-in **Demo Mode** (including 4 local `demo://` fixtures with rendered previews) so the streaming pipeline, interviews, and What-If comparisons can be tested offline.

Run backend tests:

```bash
pytest tests/test_pipeline.py -v
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Cloud Run Deployment

```bash
cd backend
gcloud run deploy synthetic-swarm-api \
  --source . \
  --region asia-south1 \
  --memory 2Gi \
  --cpu 2 \
  --allow-unauthenticated \
  --set-env-vars "USE_FIRESTORE=true,CORS_ORIGINS=https://your-frontend-domain" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

## Project Layout

```text
synthetic-user-swarm/
├── backend/
│   ├── main.py           # FastAPI app, SSE /api/simulate, /api/interview, /api/reports
│   ├── capture.py        # Single-instance Playwright capture + httpx fallback + SSRF guard
│   ├── personas.py       # 5 built-in cohorts + custom persona generator
│   ├── swarm.py          # Async Gemini 2.5 Flash swarm, deterministic scoring, CRO synthesis
│   ├── demo_fixtures.py  # Offline demo targets with desktop/pricing/mobile previews
│   ├── db.py             # Firestore + local SQLite persistence
│   ├── models.py         # Pydantic v2 schemas
│   ├── Dockerfile        # Playwright Python image for Cloud Run
│   └── tests/
├── frontend/
│   ├── src/app/          # Command Center (/) and shareable report page (/report/[id])
│   ├── src/components/   # BentoCard, SwarmWorkspace, FunnelChart, DiagnosticScorecard,
│   │                     # PersonaCard, PersonaInterviewDrawer, FixCard, RevenueLiftCalculator
│   └── Dockerfile
└── docker-compose.yml
```
