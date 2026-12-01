import logging
import time
from datetime import UTC, datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.audit.rules import (
    aggregate_savings,
    build_summary,
    core_monthly_spend,
    evaluate_rules,
    score_and_grade,
)
from app.db import SessionLocal
from app.extraction.llm import extract_with_llm
from app.extraction.schema import BillExtraction
from app.models import Audit, AuditEvent, Bill, Finding, MonitoringAlert, User
from app.observability import capture_event
from app.ocr import extract_text
from app.rag.catalog import all_plans, plan_alternatives
from app.storage import storage

logger = logging.getLogger("billsense.audit")


async def _event(
    session: AsyncSession,
    audit_id: str,
    stage: str,
    status: str,
    message: str,
    duration_ms: int = 0,
):
    session.add(
        AuditEvent(
            audit_id=audit_id,
            stage=stage,
            status=status,
            message=message[:300],
            duration_ms=duration_ms,
        )
    )
    await session.commit()


def _apply_extraction(bill: Bill, extraction: BillExtraction) -> None:
    bill.provider_name = extraction.provider_name or "Unknown provider"
    bill.category = extraction.category
    bill.account_number_masked = extraction.account_number_masked
    bill.total_amount = extraction.total_amount
    bill.currency = extraction.currency
    if extraction.period_start:
        bill.period_start = datetime.combine(
            extraction.period_start, datetime.min.time(), tzinfo=UTC
        )
    if extraction.period_end:
        bill.period_end = datetime.combine(extraction.period_end, datetime.min.time(), tzinfo=UTC)
    bill.extraction = extraction.model_dump(mode="json")
    bill.status = "parsed"


async def process_bill_audit(bill_id: str, audit_id: str) -> None:
    """Run the full OCR -> extraction -> rules -> savings pipeline for one audit."""
    async with SessionLocal() as session:
        audit = await session.get(Audit, audit_id)
        if audit is None:
            logger.warning("audit %s missing; skipping", audit_id)
            return
        bill = await session.get(Bill, bill_id)
        user = await session.get(User, audit.user_id)
        if bill is None or user is None:
            audit.status = "failed"
            audit.error = "Bill or user record missing"
            await session.commit()
            return
        if audit.status == "completed":
            return

        audit.status = "extracting"
        await session.commit()
        await _event(session, audit.id, "queue", "ok", "Job picked up by audit worker")

        try:
            start = time.perf_counter()
            try:
                raw = storage.read(bill.storage_key)
                text, engine = extract_text(raw, bill.content_type, bill.filename)
            except Exception as exc:
                raise RuntimeError(f"Could not read document: {exc}") from exc
            bill.ocr_text = text[:40000]
            await _event(
                session,
                audit.id,
                "ocr",
                "ok",
                f"Extracted {len(text)} characters via {engine}",
                int((time.perf_counter() - start) * 1000),
            )

            start = time.perf_counter()
            extraction = await extract_with_llm(text)
            _apply_extraction(bill, extraction)
            await session.commit()
            await _event(
                session,
                audit.id,
                "extraction",
                "ok",
                f"{len(extraction.line_items)} line items via {extraction.source}",
                int((time.perf_counter() - start) * 1000),
            )

            start = time.perf_counter()
            plans = await all_plans(session, extraction.category)
            benchmark, _ = core_monthly_spend(extraction)
            alternatives = (
                await plan_alternatives(session, extraction, benchmark, limit=3)
                if benchmark
                else []
            )
            drafts = evaluate_rules(extraction, extraction.total_amount, plans, alternatives)
            monthly, annual = aggregate_savings(drafts, extraction.total_amount)
            score, grade = score_and_grade(drafts, monthly, extraction.total_amount)
            summary = build_summary(
                drafts,
                monthly,
                annual,
                extraction.provider_name,
                extraction.category,
                len(extraction.line_items),
            )

            await session.execute(delete(Finding).where(Finding.audit_id == audit.id))
            for draft in drafts:
                session.add(
                    Finding(
                        audit_id=audit.id,
                        category=draft.category,
                        severity=draft.severity,
                        title=draft.title,
                        description=draft.description,
                        recommended_action=draft.recommended_action,
                        current_amount=round(draft.current_amount, 2),
                        projected_amount=round(draft.projected_amount, 2),
                        monthly_savings=round(draft.monthly_savings, 2),
                        annual_savings=round(draft.monthly_savings * 12, 2),
                        confidence=draft.confidence,
                        line_item_ref=draft.line_item_ref,
                        plan_id=draft.plan_id,
                        evidence=draft.evidence,
                    )
                )
            audit.status = "completed"
            audit.grade = grade
            audit.score = score
            audit.summary = summary
            audit.monthly_savings = monthly
            audit.annual_savings = annual
            audit.findings_count = len(drafts)
            audit.completed_at = datetime.now(UTC)
            audit.error = None
            bill.status = "audited"
            await session.commit()
            await _event(
                session,
                audit.id,
                "rules",
                "ok",
                f"{len(drafts)} findings, {monthly:.2f}/month savings, grade {grade}",
                int((time.perf_counter() - start) * 1000),
            )

            if user.monitoring_enabled and monthly >= 5:
                session.add(
                    MonitoringAlert(
                        user_id=user.id,
                        bill_id=bill.id,
                        audit_id=audit.id,
                        kind="new_savings",
                        severity="opportunity" if monthly >= 25 else "info",
                        message=f"{bill.provider_name}: {monthly:.2f}/month in new savings found",
                        monthly_savings=monthly,
                    )
                )
                await session.commit()

            capture_event(
                user.id,
                "audit_completed",
                {
                    "audit_id": audit.id,
                    "category": bill.category,
                    "provider": bill.provider_name,
                    "monthly_savings": monthly,
                    "findings": len(drafts),
                    "grade": grade,
                    "trace_id": audit.trace_id,
                },
            )
            logger.info(
                "audit completed",
                extra={
                    "audit_id": audit.id,
                    "bill_id": bill.id,
                    "user_id": user.id,
                    "stage": "rules",
                },
            )
        except Exception as exc:  # keep failed jobs inspectable rather than crashing the worker
            logger.exception("audit failed", extra={"audit_id": audit_id, "bill_id": bill_id})
            await session.rollback()
            audit = await session.get(Audit, audit_id)
            if audit is not None:
                audit.status = "failed"
                audit.error = str(exc)[:1000]
                await session.commit()
                await _event(session, audit_id, "pipeline", "failed", str(exc)[:300])
            bill = await session.get(Bill, bill_id)
            if bill is not None:
                bill.status = "failed"
                await session.commit()


async def latest_audit_for_bill(session: AsyncSession, bill_id: str) -> Audit | None:
    return await session.scalar(
        select(Audit).where(Audit.bill_id == bill_id).order_by(Audit.created_at.desc()).limit(1)
    )
