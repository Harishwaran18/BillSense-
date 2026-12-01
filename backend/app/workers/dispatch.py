import asyncio
import logging

from app.audit.engine import process_bill_audit
from app.config import settings

logger = logging.getLogger("billsense.worker")


async def _background_run(bill_id: str, audit_id: str) -> None:
    try:
        await process_bill_audit(bill_id, audit_id)
    except Exception:  # pragma: no cover - defensive
        logger.exception(
            "background audit failed", extra={"audit_id": audit_id, "bill_id": bill_id}
        )


async def enqueue_audit(bill_id: str, audit_id: str) -> None:
    mode = settings.worker_mode
    if mode == "inline":
        await process_bill_audit(bill_id, audit_id)
        return
    if mode == "celery":
        try:
            from app.workers.tasks import process_audit

            process_audit.delay(bill_id, audit_id)
            return
        except Exception as exc:
            logger.warning("Celery enqueue failed, falling back to background task: %s", exc)
    task = asyncio.create_task(_background_run(bill_id, audit_id))
    task.add_done_callback(lambda t: t.exception() if not t.cancelled() else None)
