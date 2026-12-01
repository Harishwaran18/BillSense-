# BillSense

**Find the $40 a month you're losing — in five minutes, no spreadsheet.**

BillSense is a full-stack bill and subscription auditor. Upload a utility, telecom, insurance, or subscription statement. It parses every printed line into structured charges, checks the arithmetic, flags duplicate lines, junk fees, zombie add-ons, overages on unlimited plans, and above-market rates, then drafts a negotiation script or cancellation letter.

The deterministic path works with no external AI keys. An OpenAI-compatible provider can be enabled for extraction, embeddings, and document drafting, with schema validation and deterministic fallbacks.

---

## What is in the box

| Area | Implementation |
| --- | --- |
| Frontend | Next.js 16 (App Router, TypeScript), Tailwind CSS 4, SWR, openapi-fetch |
| Backend | FastAPI, SQLAlchemy 2 async, Pydantic 2 |
| Auth | bcrypt passwords, JWT bearer tokens, disposable demo accounts |
| Parsing | Text + pypdf PDF path, optional Textract/Document AI OCR, LLM JSON extraction |
| Audit engine | Deterministic rules, line-item diff, savings aggregation, grade |
| RAG | Plan catalog with deterministic lexical retrieval (or OpenAI embeddings) |
| Documents | Negotiation script and cancellation letter generation |
| Billing | Free audit quota, Pro monthly/annual checkout, dev upgrade, Stripe-compatible webhook |
| Monitoring | Pro-only daily Celery beat scan, manual scans, alert feed |
| Storage | Local disk or S3, HMAC-signed expiring download URLs |
| Observability | Trace IDs, structured access logs, optional Sentry + PostHog |
| Delivery | Dockerfiles, Docker Compose, GitHub Actions CI, GHCR publish workflow |
| Tests | Pytest API suite + Vitest component/unit suite |

## Architecture

```mermaid
flowchart LR
  U[Browser] --> W[Next.js web]
  W -->|JSON over fetch| A[FastAPI API]
  A --> P[(Postgres / SQLite)]
  A --> R[(Redis)]
  R --> C[Celery worker]
  C --> P
  R --> B[Celery beat]
  B --> C
  A --> S[(S3 or local disk)]
  A --> O[Textract / Document AI / pypdf]
  A --> L[OpenAI-compatible LLM]
  A --> G[Plan catalog + retrieval]
```

### Audit pipeline

1. **Upload** — `POST /api/v1/bills` validates type and size (15 MB), stores the original under an unguessable key, creates a `Bill` and a queued `Audit`, and dispatches the job.
2. **OCR / text** — pypdf extracts the text layer; configured cloud OCR handles image-only PDFs.
3. **Extraction** — deterministic parser (or schema-validated LLM) returns `BillExtraction`: provider, category, period, total, line items, account metadata.
4. **Rules** — the engine evaluates arithmetic, duplicates, junk fees, optional recurring charges, overages on unlimited plans, and plan benchmarks. Each finding carries a category, severity, confidence, evidence, and a monthly savings number.
5. **Aggregation** — overlapping findings are deduplicated by line item, savings are capped at the core recurring spend, and a 0–100 bill-health grade is produced.
6. **Documents** — negotiation and cancellation artifacts are generated from verified line items only.
7. **Persistence + events** — every stage writes an `AuditEvent` with a duration and the same trace ID used in logs.

### Audit rules

| Rule | What it catches |
| --- | --- |
| `arithmetic_error` | Printed total differs from the sum of line items |
| `duplicate_charge` | Same normalized description billed more than once |
| `avoidable_fee` | Paper bill, late payment, meter reading, admin/recovery fees |
| `zombie_subscription` | Optional low-value recurring add-ons |
| `overage_on_unlimited` | Usage/overage charges while an unlimited plan is present |
| `better_rate` | Comparable published plan cheaper than current spend |
| `fee_ratio` | Fees exceed a healthy share of the bill |

## Quick start

### Prerequisites

- Python 3.11+
- Node.js 20+
- Optional: Docker + Docker Compose

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

export DATABASE_URL="sqlite+aiosqlite:///./billsense.db"
export JWT_SECRET="local-dev-secret-change-me"
export WORKER_MODE="inline"          # inline is perfect for local development
export ALLOW_DEV_UPGRADE="true"      # mock checkout activates Pro instantly

PYTHONPATH=. uvicorn app.main:app --reload --port 8000
```

- API docs: <http://localhost:8000/docs>
- Health: <http://localhost:8000/api/v1/health>

The app creates tables and seeds the public plan catalog on startup.

### 2. Frontend

```bash
cd frontend
npm ci
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

Open <http://localhost:3000>. Click **Run a free sample audit** — no account form required. The demo creates a disposable user, runs the audit inline, and opens the report.

### 3. Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

This starts Postgres, Redis, the API, a Celery worker, Celery beat, and the web app. The default compose setup uses `WORKER_MODE=celery` and `ALLOW_DEV_UPGRADE=false`; set the latter to `true` only for local demos without Stripe.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite+aiosqlite:///./billsense.db` | SQLAlchemy async URL (`postgresql+asyncpg://…` in prod) |
| `JWT_SECRET` | dev placeholder | Must be replaced in production |
| `CORS_ORIGINS` | `http://localhost:3000,...` | Comma-separated allowed origins |
| `WORKER_MODE` | `background` | `background`, `celery`, or `inline` |
| `REDIS_URL` | `redis://localhost:6379/0` | Celery broker/result backend |
| `OCR_PROVIDER` | `pypdf` | `pypdf`, `textract`, `documentai` |
| `LLM_PROVIDER` | `deterministic` | `deterministic` or `openai` |
| `LLM_API_KEY` | empty | Enables LLM extraction when provider is `openai` |
| `EMBEDDING_PROVIDER` | `hash` | `hash` (lexical catalog retrieval) or `openai` |
| `STORAGE_BACKEND` | `local` | `local` or `s3` |
| `SIGNED_URL_TTL_SECONDS` | `900` | Signed download lifetime |
| `FREE_AUDIT_LIMIT` | `1` | Free audits per account |
| `ALLOW_DEV_UPGRADE` | `true` | Mock checkout, no Stripe needed |
| `STRIPE_SECRET_KEY` | empty | Real Checkout Session creation |
| `STRIPE_WEBHOOK_SECRET` | empty | Webhook signature verification |
| `SENTRY_DSN` | empty | Error tracking |
| `POSTHOG_API_KEY` | empty | Product analytics |

See [`.env.example`](.env.example) for the full list.

## API surface

All routes are under `/api/v1`. Interactive docs are available at `/docs`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | DB, worker, OCR/LLM provider, catalog count |
| POST | `/auth/register` | Create an account and receive a JWT |
| POST | `/auth/login` | Password login |
| POST | `/auth/demo` | Disposable demo account |
| GET / PATCH | `/auth/me` | Profile and quota |
| POST | `/auth/logout` | Client-side token invalidation |
| POST / GET | `/bills` | Upload a bill / list bills |
| POST | `/bills/demo` | Run one of the built-in sample statements |
| GET | `/bills/samples` | Sample metadata for the picker |
| GET / DELETE | `/bills/{bill_id}` | Fetch / delete a bill and its audit |
| GET | `/files/{key}` | HMAC-signed download (expiring) |
| GET | `/audits` | Paginated audit list, optional status filter |
| GET / DELETE | `/audits/{audit_id}` | Full report / delete |
| POST | `/audits/{audit_id}/reaudit` | Re-run the pipeline |
| GET / POST | `/audits/{audit_id}/artifacts` | List / generate negotiation or cancellation documents |
| GET | `/audits/{audit_id}/export` | Markdown report download |
| GET | `/dashboard` | Aggregated savings, recent audits, alerts |
| GET | `/plans` | Public catalog search (`q`, `category`, `max_price`) |
| GET | `/plans/{plan_id}` | Plan detail |
| POST | `/monitoring/toggle` | Enable/disable monitoring (Pro) |
| GET | `/monitoring/alerts` | Alert feed |
| POST | `/monitoring/alerts/{alert_id}/read` | Mark read |
| POST | `/monitoring/scan` | Manual scan (Pro) |
| GET | `/billing/status` | Tier, quota, prices |
| POST | `/billing/checkout` | Stripe Checkout or mock activation |
| POST | `/billing/cancel` | Cancel subscription |
| POST | `/billing/webhook` | Stripe-compatible webhook |
| GET | `/billing/me` | Subscription summary |

### Security model

- Passwords are hashed with bcrypt; JWTs are bearer tokens signed with `JWT_SECRET`.
- Every bill, audit, alert, and artifact query is scoped to the authenticated user.
- File keys are unguessable and downloads require a short-lived HMAC signature. Tampered or expired links return `403`.
- Account numbers are masked after extraction (last four characters only).
- Uploads are size- and extension-validated; the stored filename is generated, not client-supplied.
- The Stripe webhook verifies the signature when a secret is configured; without it, the endpoint rejects production traffic.

## Tests

```bash
# Backend
cd backend
PYTHONPATH=. WORKER_MODE=inline python -m pytest

# Frontend
cd frontend
npm test
```

CI runs Ruff, backend tests, ESLint, TypeScript, Vitest, the production Next build, and both Docker image builds on every push and pull request to `main`.

## Project layout

```
.
├── backend/
│   ├── app/
│   │   ├── audit/           # rules, scoring, pipeline engine
│   │   ├── extraction/      # schema, deterministic parser, LLM extraction
│   │   ├── rag/             # embeddings, catalog retrieval, compatibility
│   │   ├── routers/         # auth, bills, audits, dashboard, plans, monitoring, billing
│   │   ├── workers/         # Celery app, tasks, dispatch
│   │   ├── models.py        # SQLAlchemy models
│   │   ├── negotiation.py   # document generation
│   │   ├── storage.py       # local/S3 + signed URLs
│   │   └── main.py          # FastAPI app + lifespan
│   ├── data/                # plan catalog + sample statements
│   ├── scripts/             # OpenAPI export
│   └── tests/               # API and rules tests
├── frontend/
│   ├── src/app/             # landing, auth, dashboard, upload, audits, plans, pricing, alerts, settings
│   ├── src/components/      # UI, charts, findings, document studio, upload flow
│   ├── src/lib/             # API client, generated schema, auth, formatting
│   └── public/
├── .github/workflows/       # CI + GHCR publish
├── docker-compose.yml
└── Makefile
```

## Design decisions worth knowing

- **Deterministic core first.** The parser, rules, and catalog retrieval never require an API key. LLM extraction is an enhancement, not a dependency, so demos and tests are reproducible.
- **Money is only counted once.** Better-rate findings and per-line findings can overlap. The engine assigns each line to at most one primary finding and caps total savings at the core recurring spend.
- **Comparisons must be honest.** Telecom comparisons exclude fiber/home-internet plans for a mobile bill; utility comparisons stay with the same provider; insurance comparisons preserve auto/home/health coverage.
- **Catalog retrieval is inspectable.** With the default hash embeddings, the search route uses lexical overlap rather than unreliable vector collisions. OpenAI embeddings can be enabled with `EMBEDDING_PROVIDER=openai`.
- **Documents are grounded.** Negotiation and cancellation text is assembled from parsed line items and findings; the LLM prompt receives the same verified facts and falls back to deterministic text on failure.
- **Demo accounts are disposable.** They exist so the landing page can deliver a real audit without a signup wall. They are separated from real credentials and rate-limited by the free-audit quota.

## Production notes

- Replace `JWT_SECRET`, disable `ALLOW_DEV_UPGRADE`, and use Postgres + Redis.
- Put the API behind TLS and set `CORS_ORIGINS` to the exact web origin.
- Use S3 with server-side encryption for `STORAGE_BACKEND=s3`.
- Run the API with multiple workers and Celery workers separately; the compose file is a reference topology, not a hardened production deployment.
- Configure `SENTRY_DSN` and `POSTHOG_API_KEY` for traceable production observability.
- The sample plan source URLs point to `plans.example.com`. Replace them with official tariff pages before using the catalog for real negotiations.

## License

No license file is included. Treat this repository as private unless a license is added.
