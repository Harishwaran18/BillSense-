import asyncio

from sqlalchemy import select

from app.audit.engine import process_bill_audit
from app.db import SessionLocal
from app.models import Audit, MonitoringAlert, User
from app.workers.celery_app import celery_app


@celery_app.task(
    name="app.workers.tasks.process_audit", bind=True, max_retries=2, default_retry_delay=15
)
def process_audit(self, bill_id: str, audit_id: str) -> str:
    try:
        asyncio.run(process_bill_audit(bill_id, audit_id))
    except Exception as exc:  # pragma: no cover - celery path
        raise self.retry(exc=exc) from exc
    return audit_id


async def _scan_monitoring() -> int:
    created = 0
    async with SessionLocal() as session:
        users = (await session.scalars(select(User).where(User.monitoring_enabled.is_(True)))).all()
        for user in users:
            user_audits = (
                await session.scalars(
                    select(Audit)
                    .where(Audit.user_id == user.id, Audit.status == "completed")
                    .order_by(Audit.created_at.desc())
                    .limit(20)
                )
            ).all()
            existing = {
                alert.audit_id
                for alert in (
                    await session.scalars(
                        select(MonitoringAlert).where(MonitoringAlert.user_id == user.id)
                    )
                ).all()
            }
            for audit in user_audits:
                if audit.monthly_savings < 10 or audit.id in existing:
                    continue
                session.add(
                    MonitoringAlert(
                        user_id=user.id,
                        bill_id=audit.bill_id,
                        audit_id=audit.id,
                        kind="monitoring_scan",
                        severity="opportunity" if audit.monthly_savings >= 25 else "info",
                        message=f"Monitoring found {audit.monthly_savings:.2f}/month of recoverable spend",
                        monthly_savings=audit.monthly_savings,
                    )
                )
                created += 1
        await session.commit()
    return created


@celery_app.task(name="app.workers.tasks.scan_monitoring")
def scan_monitoring() -> int:
    return asyncio.run(_scan_monitoring())
