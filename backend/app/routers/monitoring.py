from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.deps import get_current_user
from app.models import Audit, MonitoringAlert, User
from app.schemas import AlertUpdate, MonitoringAlertOut, MonitoringToggle, MonitoringToggleOut

router = APIRouter(prefix="/monitoring", tags=["monitoring"])


def _require_pro(user: User) -> None:
    if user.tier != "pro":
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "detail": "Continuous monitoring is available on BillSense Pro.",
                "code": "upgrade_required",
                "upgrade_url": "/pricing",
            },
        )


@router.post("/toggle", response_model=MonitoringToggleOut)
async def toggle_monitoring(
    payload: MonitoringToggle,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> MonitoringToggleOut:
    if not payload.enabled:
        user.monitoring_enabled = False
        await session.commit()
        return MonitoringToggleOut(enabled=False)
    _require_pro(user)
    user.monitoring_enabled = True
    await session.commit()
    return MonitoringToggleOut(enabled=True)


@router.get("/alerts", response_model=list[MonitoringAlertOut])
async def list_alerts(
    unread_only: bool = Query(default=False),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[MonitoringAlertOut]:
    statement = select(MonitoringAlert).where(MonitoringAlert.user_id == user.id)
    if unread_only:
        statement = statement.where(MonitoringAlert.read.is_(False))
    alerts = (
        await session.scalars(statement.order_by(MonitoringAlert.created_at.desc()).limit(100))
    ).all()
    return [MonitoringAlertOut.model_validate(alert) for alert in alerts]


@router.post("/alerts/{alert_id}/read", response_model=MonitoringAlertOut)
async def mark_alert_read(
    alert_id: str,
    payload: AlertUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> MonitoringAlertOut:
    alert = await session.get(MonitoringAlert, alert_id)
    if alert is None or alert.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Alert not found")
    alert.read = payload.read
    await session.commit()
    await session.refresh(alert)
    return MonitoringAlertOut.model_validate(alert)


@router.post("/scan", response_model=list[MonitoringAlertOut], status_code=status.HTTP_202_ACCEPTED)
async def scan_now(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[MonitoringAlertOut]:
    _require_pro(user)
    audits = (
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
            await session.scalars(select(MonitoringAlert).where(MonitoringAlert.user_id == user.id))
        ).all()
    }
    created: list[MonitoringAlert] = []
    for audit in audits:
        if audit.monthly_savings < 5 or audit.id in existing:
            continue
        alert = MonitoringAlert(
            user_id=user.id,
            bill_id=audit.bill_id,
            audit_id=audit.id,
            kind="monitoring_scan",
            severity="opportunity" if audit.monthly_savings >= 25 else "info",
            message=f"Monitoring re-check found {audit.monthly_savings:.2f}/month in recoverable spend",
            monthly_savings=audit.monthly_savings,
        )
        session.add(alert)
        created.append(alert)
    await session.commit()
    for alert in created:
        await session.refresh(alert)
    return [MonitoringAlertOut.model_validate(alert) for alert in created]
