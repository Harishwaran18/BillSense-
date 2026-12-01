# BillSense repository notes

Full-stack bill/subscription auditor: FastAPI backend in `backend/`, Next.js frontend in `frontend/`.

## Commands

```bash
# Backend
cd backend
PYTHONPATH=. WORKER_MODE=inline python -m pytest
PYTHONPATH=. uvicorn app.main:app --reload --port 8000
python -m ruff check app tests && python -m ruff format --check app tests

# Frontend
cd frontend
npm run dev
npm test
npm run lint
npm run typecheck
npm run build

# API contract
cd backend && PYTHONPATH=. python scripts/export_openapi.py
cd frontend && npm run api:generate
```

## Backend conventions

- Routers live in `app/routers/`; register new routers in `app/main.py` under `settings.api_prefix`.
- All persistence is async SQLAlchemy (`AsyncSession` from `app/db.py`). Use `Depends(get_current_user)` for user-scoped routes; never trust a user ID from the request body.
- Pydantic schemas are in `app/schemas.py`; SQLAlchemy models are in `app/models.py`.
- Audit work goes through `app/audit/engine.py` and is dispatched by `app/workers/dispatch.py`. `WORKER_MODE=inline` runs it synchronously for tests/dev, `celery` uses the worker, `background` uses FastAPI background tasks.
- The deterministic parser (`app/extraction/parser.py`) and rules (`app/audit/rules.py`) are the source of truth. LLM output must validate against `BillExtraction` and fall back to deterministic parsing.
- Savings are deduplicated by line item; do not add overlapping findings to `monthly_savings` twice.
- Plan comparisons must stay compatible (`app/rag/catalog.py:compatible_plan`): same service type, same provider for utilities, coverage preserved for insurance.
- Signed file URLs are generated in `app/storage.py`; keep account numbers masked and never expose raw storage keys.

## Frontend conventions

- `src/lib/api/schema.d.ts` is generated from `openapi.json`. Regenerate it after changing backend schemas; do not hand-edit it.
- Use the typed `api` client from `src/lib/api/client.ts`. For endpoints whose generated type has no error union, use `unwrap<T>()` so the HTTP status is preserved.
- Auth state lives in `src/lib/auth.tsx`; protected pages wrap content in `<RequireAuth>`.
- SWR keys are stable strings (`"dashboard"`, `"audits"`, `"alerts"`, `audit:${id}`). Refresh polling is used for queued/extracting audits.
- Design language: cream background, pine/ink text, mint accents, serif display headings (`display` class), small uppercase eyebrows (`eyebrow` class), structured line-item/spreadsheet visuals. Reuse `Button`, `ButtonLink`, `Card`, `Badge`, `PageHeader`, and `PageSkeleton`.
- Tests use Vitest + Testing Library; keep component tests free of network calls.

## Testing notes

- Use SQLite (`sqlite+aiosqlite:///...`) and `WORKER_MODE=inline` for tests.
- `conftest.py` provides `client`, `user_headers`, `pro_headers`, and `sample_audit` fixtures.
- The free tier is one audit per account; use `pro_headers` when a test needs more than one.
- The demo endpoint creates a new disposable user each call.

## Gotchas

- `ALLOW_DEV_UPGRADE=true` makes checkout activate Pro instantly. Production must set it false.
- The bundled plan URLs use `plans.example.com`; they are demo metadata, not live tariffs.
- The default hash embeddings are deterministic and collision-prone; catalog search intentionally uses lexical overlap unless OpenAI embeddings are enabled.
- Frontend environment is build-time for `NEXT_PUBLIC_API_URL`; rebuild the image when it changes.
