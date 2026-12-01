import json
import logging
import time
import uuid
from contextvars import ContextVar
from datetime import UTC, datetime

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.config import settings

trace_id_ctx: ContextVar[str] = ContextVar("trace_id", default="")
logger = logging.getLogger("billsense")


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "trace_id": trace_id_ctx.get() or None,
        }
        for key in ("audit_id", "bill_id", "user_id", "stage", "duration_ms"):
            value = getattr(record, key, None)
            if value is not None:
                payload[key] = value
        if record.exc_info:
            payload["exc_info"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def configure_logging() -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(settings.log_level.upper())
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)


def init_error_tracking() -> None:
    if not settings.sentry_dsn:
        return
    try:
        import sentry_sdk

        sentry_sdk.init(
            dsn=settings.sentry_dsn,
            environment=settings.environment,
            traces_sample_rate=0.2,
            send_default_pii=False,
        )
    except Exception:  # pragma: no cover - optional dependency
        logger.warning("Sentry could not be initialized")


class TraceMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        trace_id = request.headers.get("x-trace-id") or uuid.uuid4().hex
        token = trace_id_ctx.set(trace_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
            duration_ms = int((time.perf_counter() - start) * 1000)
            response.headers["x-trace-id"] = trace_id
            response.headers["server-timing"] = f"app;dur={duration_ms}"
            if request.url.path.startswith(settings.api_prefix):
                logger.info("%s %s -> %s", request.method, request.url.path, response.status_code)
            return response
        finally:
            trace_id_ctx.reset(token)


def capture_event(distinct_id: str, event: str, properties: dict | None = None) -> None:
    """Best-effort product analytics; failures must never break a request."""
    if not settings.posthog_api_key:
        return
    import threading

    def _send() -> None:
        try:
            import httpx

            httpx.post(
                f"{settings.posthog_host.rstrip('/')}/capture/",
                json={
                    "api_key": settings.posthog_api_key,
                    "event": event,
                    "distinct_id": distinct_id,
                    "properties": {"$lib": "billsense-api", **(properties or {})},
                },
                timeout=3.0,
            )
        except Exception:  # pragma: no cover - analytics is best effort
            pass

    threading.Thread(target=_send, daemon=True).start()
