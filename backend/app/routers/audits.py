from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.deps import get_current_user
from app.models import Audit, Finding, NegotiationArtifact, User
from app.negotiation import generate_artifact
from app.schemas import (
    ArtifactOut,
    AuditDetailOut,
    AuditOut,
    NegotiationRequest,
    PageMeta,
    PaginatedAudits,
)
from app.services import build_audit_detail, load_owned_audit
from app.workers.dispatch import enqueue_audit

router = APIRouter(prefix="/audits", tags=["audits"])


@router.get("", response_model=PaginatedAudits)
async def list_audits(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PaginatedAudits:
    conditions = [Audit.user_id == user.id]
    if status_filter:
        conditions.append(Audit.status == status_filter)
    total = (await session.scalar(select(func.count()).select_from(Audit).where(*conditions))) or 0
    audits = (
        await session.scalars(
            select(Audit)
            .where(*conditions)
            .order_by(Audit.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return PaginatedAudits(
        items=[AuditOut.model_validate(audit) for audit in audits],
        meta=PageMeta(page=page, page_size=page_size, total=total),
    )


@router.get("/{audit_id}", response_model=AuditDetailOut)
async def get_audit(
    audit_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> AuditDetailOut:
    audit, bill = await load_owned_audit(session, audit_id, user)
    return await build_audit_detail(session, audit, bill)


@router.post("/{audit_id}/reaudit", response_model=AuditOut, status_code=status.HTTP_202_ACCEPTED)
async def reaudit(
    audit_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> AuditOut:
    audit, _ = await load_owned_audit(session, audit_id, user)
    if audit.status in {"queued", "extracting"}:
        raise HTTPException(status.HTTP_409_CONFLICT, "This audit is already running")
    audit.status = "queued"
    audit.error = None
    audit.completed_at = None
    await session.commit()
    await enqueue_audit(audit.bill_id, audit.id)
    await session.refresh(audit)
    return AuditOut.model_validate(audit)


@router.get("/{audit_id}/artifacts", response_model=list[ArtifactOut])
async def list_artifacts(
    audit_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[ArtifactOut]:
    audit, _ = await load_owned_audit(session, audit_id, user)
    artifacts = (
        await session.scalars(
            select(NegotiationArtifact)
            .where(NegotiationArtifact.audit_id == audit.id)
            .order_by(NegotiationArtifact.created_at.desc())
        )
    ).all()
    return [ArtifactOut.model_validate(artifact) for artifact in artifacts]


@router.post(
    "/{audit_id}/artifacts", response_model=ArtifactOut, status_code=status.HTTP_201_CREATED
)
async def create_artifact(
    audit_id: str,
    payload: NegotiationRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> ArtifactOut:
    audit, bill = await load_owned_audit(session, audit_id, user)
    if audit.status != "completed":
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Wait for the audit to finish before generating documents"
        )
    findings = list(
        (await session.scalars(select(Finding).where(Finding.audit_id == audit.id))).all()
    )
    body = await generate_artifact(payload.kind, payload.tone, audit, bill, findings)
    artifact = NegotiationArtifact(
        audit_id=audit.id, kind=payload.kind, tone=payload.tone, channel=payload.channel, body=body
    )
    session.add(artifact)
    await session.commit()
    await session.refresh(artifact)
    return ArtifactOut.model_validate(artifact)


@router.get("/{audit_id}/export", response_class=Response)
async def export_audit(
    audit_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> Response:
    audit, bill = await load_owned_audit(session, audit_id, user)
    detail = await build_audit_detail(session, audit, bill)
    lines = [
        f"# BillSense audit: {bill.provider_name}",
        "",
        f"- Status: {audit.status}",
        f"- Grade: {audit.grade or 'pending'} (score {audit.score if audit.score is not None else '-'})",
        f"- Bill total: ${bill.total_amount:,.2f}",
        f"- Recoverable: ${audit.monthly_savings:,.2f}/month (${audit.annual_savings:,.2f}/year)",
        f"- Account: {bill.account_number_masked or 'n/a'}",
        f"- Trace: {audit.trace_id or 'n/a'}",
        "",
        audit.summary,
        "",
        "## Findings",
        "",
        "| Severity | Finding | Monthly savings | Recommended action |",
        "| --- | --- | --- | --- |",
    ]
    lines.extend(
        f"| {finding.severity} | {finding.title.replace('|', '/')} | ${finding.monthly_savings:,.2f} | "
        f"{finding.recommended_action.replace('|', '/')} |"
        for finding in detail.findings
    )
    lines.extend(
        [
            "",
            "## Line-item review",
            "",
            "| Line item | Billed | Benchmark | Delta | Status |",
            "| --- | --- | --- | --- | --- |",
        ]
    )
    lines.extend(
        f"| {item.description.replace('|', '/')} | ${item.amount:,.2f} | ${item.benchmark_amount:,.2f} | "
        f"${item.delta:,.2f} | {item.status} |"
        for item in detail.line_items
    )
    if detail.artifacts:
        lines.extend(["", "## Negotiation document", "", "```", detail.artifacts[0].body, "```"])
    markdown = "\n".join(lines)
    filename = f"billsense-{bill.provider_name.replace(' ', '-').lower()}-{audit.id[:8]}.md"
    return Response(
        content=markdown,
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("/{audit_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_audit(
    audit_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    audit, _ = await load_owned_audit(session, audit_id, user)
    await session.delete(audit)
    await session.commit()
