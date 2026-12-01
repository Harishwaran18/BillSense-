from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.extraction.schema import BillExtraction
from app.models import Audit, AuditEvent, Bill, Finding, NegotiationArtifact, User
from app.observability import trace_id_ctx
from app.schemas import (
    ArtifactOut,
    AuditDetailOut,
    AuditEventOut,
    AuditOut,
    BillOut,
    FindingOut,
    LineItemAuditOut,
)
from app.storage import storage


def bill_out(bill: Bill, include_extraction: bool = True) -> BillOut:
    extraction = None
    if include_extraction and bill.extraction:
        try:
            extraction = BillExtraction.model_validate(bill.extraction)
        except Exception:
            extraction = None
    return BillOut(
        id=bill.id,
        filename=bill.filename,
        content_type=bill.content_type,
        provider_name=bill.provider_name,
        category=bill.category,
        account_number_masked=bill.account_number_masked,
        period_start=bill.period_start,
        period_end=bill.period_end,
        total_amount=bill.total_amount,
        currency=bill.currency,
        status=bill.status,
        trace_id=bill.trace_id,
        created_at=bill.created_at,
        signed_url=storage.signed_url(bill.storage_key),
        extraction=extraction,
    )


async def create_audit(session: AsyncSession, user: User, bill: Bill) -> Audit:
    audit = Audit(
        bill_id=bill.id,
        user_id=user.id,
        status="queued",
        trace_id=trace_id_ctx.get() or uuid4().hex,
    )
    session.add(audit)
    if user.tier != "pro":
        user.free_audits_used += 1
    await session.commit()
    await session.refresh(audit)
    return audit


async def load_owned_audit(session: AsyncSession, audit_id: str, user: User) -> tuple[Audit, Bill]:
    audit = await session.get(Audit, audit_id)
    if audit is None or audit.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Audit not found")
    bill = await session.get(Bill, audit.bill_id)
    if bill is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bill not found")
    return audit, bill


def _line_item_breakdown(bill: Bill, findings: list[Finding]) -> list[LineItemAuditOut]:
    if not bill.extraction:
        return []
    try:
        extraction = BillExtraction.model_validate(bill.extraction)
    except Exception:
        return []

    per_line: dict[int, list[Finding]] = {}
    unallocated = 0.0
    for finding in findings:
        if finding.line_item_ref is not None and 0 <= finding.line_item_ref < len(
            extraction.line_items
        ):
            per_line.setdefault(finding.line_item_ref, []).append(finding)
        elif finding.category == "better_rate":
            unallocated += finding.monthly_savings

    charge_total = sum(
        item.amount for item in extraction.line_items if item.kind == "charge" and item.amount > 0
    )
    result: list[LineItemAuditOut] = []
    for item in extraction.line_items:
        related = per_line.get(item.index, [])
        savings = max((finding.monthly_savings for finding in related), default=0.0)
        if unallocated and item.kind == "charge" and item.amount > 0 and charge_total > 0:
            savings += unallocated * (item.amount / charge_total)
        savings = round(min(savings, max(item.amount, 0)), 2)
        benchmark = round(item.amount - savings, 2)
        status_value = "savings" if savings > 0.004 else ("review" if related else "ok")
        result.append(
            LineItemAuditOut(
                index=item.index,
                description=item.description,
                quantity=item.quantity,
                unit_price=item.unit_price,
                amount=item.amount,
                kind=item.kind,
                recurring=item.recurring,
                optional=item.optional,
                benchmark_amount=benchmark,
                delta=round(item.amount - benchmark, 2),
                status=status_value,
                note=related[0].title if related else None,
                finding_ids=[finding.id for finding in related],
            )
        )
    return result


async def build_audit_detail(session: AsyncSession, audit: Audit, bill: Bill) -> AuditDetailOut:
    findings = list(
        (
            await session.scalars(
                select(Finding)
                .where(Finding.audit_id == audit.id)
                .order_by(Finding.monthly_savings.desc())
            )
        ).all()
    )
    artifacts = list(
        (
            await session.scalars(
                select(NegotiationArtifact)
                .where(NegotiationArtifact.audit_id == audit.id)
                .order_by(NegotiationArtifact.created_at.desc())
            )
        ).all()
    )
    events = list(
        (
            await session.scalars(
                select(AuditEvent)
                .where(AuditEvent.audit_id == audit.id)
                .order_by(AuditEvent.created_at)
            )
        ).all()
    )
    base = AuditOut.model_validate(audit)
    return AuditDetailOut(
        **base.model_dump(),
        bill=bill_out(bill),
        findings=[FindingOut.model_validate(finding) for finding in findings],
        artifacts=[ArtifactOut.model_validate(artifact) for artifact in artifacts],
        events=[AuditEventOut.model_validate(event) for event in events],
        line_items=_line_item_breakdown(bill, findings),
    )


def max_upload_bytes() -> int:
    return settings.max_upload_bytes
