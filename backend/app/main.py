import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app import __version__
from app.config import settings
from app.db import SessionLocal, init_db
from app.observability import TraceMiddleware, configure_logging, init_error_tracking
from app.rag.catalog import ensure_catalog
from app.routers import audits, auth, billing, bills, dashboard, health, monitoring, plans

logger = logging.getLogger("billsense")


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    init_error_tracking()
    await init_db()
    if settings.seed_on_startup:
        async with SessionLocal() as session:
            seeded = await ensure_catalog(session)
        if seeded:
            logger.info("seeded %s plans", seeded)
    logger.info("BillSense API ready", extra={"stage": "startup"})
    yield
    logger.info("BillSense API shutting down", extra={"stage": "shutdown"})


app = FastAPI(
    title="BillSense API",
    version=__version__,
    description=(
        "AI bill and subscription auditor. Upload a utility, telecom, insurance, or subscription bill; "
        "BillSense extracts line items, benchmarks them against a public plan catalog, flags billing "
        "errors and zombie subscriptions, and drafts negotiation and cancellation documents."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_tags=[
        {"name": "system", "description": "Health and service metadata"},
        {"name": "auth", "description": "Registration, login, and demo sessions"},
        {"name": "bills", "description": "Bill upload, sample bills, and signed downloads"},
        {
            "name": "audits",
            "description": "Audit pipeline results, line-item diffs, documents, exports",
        },
        {"name": "dashboard", "description": "Aggregated savings and alert feed"},
        {"name": "plans", "description": "Public plan catalog semantic search"},
        {"name": "monitoring", "description": "Continuous monitoring alerts (Pro)"},
        {
            "name": "billing",
            "description": "Freemium quota, checkout, and Stripe-compatible webhooks",
        },
    ],
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["x-trace-id", "server-timing"],
)
app.add_middleware(TraceMiddleware)

for router in (
    health.router,
    auth.router,
    bills.router,
    audits.router,
    dashboard.router,
    plans.router,
    monitoring.router,
    billing.router,
):
    app.include_router(router, prefix=settings.api_prefix)


@app.get("/", include_in_schema=False)
async def root():
    return RedirectResponse("/docs")
