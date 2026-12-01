from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.deps import get_current_user
from app.models import Audit, MonitoringAlert, User
from app.schemas import AuditOut, DashboardOut, DashboardStats, MonitoringAlertOut

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardOut)
async def dashboard(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> DashboardOut:
    audits = (
        await session.scalars(
            select(Audit).where(Audit.user_id == user.id).order_by(Audit.created_at.desc())
        )
    ).all()
    completed = [audit for audit in audits if audit.status == "completed"]
    latest_by_bill: dict[str, Audit] = {}
    for audit in completed:
        latest_by_bill.setdefault(audit.bill_id, audit)
    monthly = round(sum(audit.monthly_savings for audit in latest_by_bill.values()), 2)
    unread = (
        await session.scalar(
            select(func.count())
            .select_from(MonitoringAlert)
            .where(MonitoringAlert.user_id == user.id, MonitoringAlert.read.is_(False))
        )
    ) or 0
    alerts = (
        await session.scalars(
            select(MonitoringAlert)
            .where(MonitoringAlert.user_id == user.id)
            .order_by(MonitoringAlert.created_at.desc())
            .limit(8)
        )
    ).all()
    remaining = (
        9999 if user.tier == "pro" else max(settings.free_audit_limit - user.free_audits_used, 0)
    )
    stats = DashboardStats(
        total_audits=len(audits),
        completed_audits=len(completed),
        bills_audited=len({audit.bill_id for audit in completed}),
        total_monthly_savings=monthly,
        total_annual_savings=round(monthly * 12, 2),
        unread_alerts=unread,
        monitoring_enabled=user.monitoring_enabled,
        free_audits_remaining=remaining,
        tier=user.tier,
    )
    return DashboardOut(
        stats=stats,
        recent_audits=[AuditOut.model_validate(audit) for audit in audits[:6]],
        alerts=[MonitoringAlertOut.model_validate(alert) for alert in alerts],
    )
