import mimetypes
import re
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.deps import assert_audit_quota, get_current_user
from app.models import Bill, MonitoringAlert, User
from app.observability import trace_id_ctx
from app.samples import SAMPLES, get_sample, read_sample
from app.schemas import AuditCreatedOut, AuditOut, BillOut, DemoAuditRequest, SampleBillOut
from app.services import bill_out, create_audit, max_upload_bytes
from app.storage import storage, verify_key_signature
from app.workers.dispatch import enqueue_audit

router = APIRouter(tags=["bills"])

ALLOWED_TYPES = {
    "application/pdf",
    "text/plain",
    "text/markdown",
    "application/octet-stream",
}
SAFE_NAME = re.compile(r"[^A-Za-z0-9._-]+")


def _safe_name(filename: str) -> str:
    name = SAFE_NAME.sub("_", Path(filename).name)[:120]
    return name or "bill.pdf"


async def _store_bill(
    session: AsyncSession,
    user: User,
    filename: str,
    content_type: str,
    data: bytes,
) -> tuple[Bill, "AuditCreatedOut"]:
    bill_id = f"{user.id[:8]}-{trace_id_ctx.get()[:8]}"
    bill = Bill(
        id=bill_id,
        user_id=user.id,
        filename=filename,
        content_type=content_type,
        storage_key="",
        byte_size=len(data),
        trace_id=trace_id_ctx.get(),
    )
    key = f"users/{user.id}/bills/{bill_id}/{_safe_name(filename)}"
    stored = storage.save(key, data)
    bill.storage_key = key
    bill.byte_size = stored.size
    session.add(bill)
    await session.commit()
    await session.refresh(bill)

    audit = await create_audit(session, user, bill)
    await enqueue_audit(bill.id, audit.id)
    await session.refresh(audit)
    await session.refresh(bill)
    created = AuditCreatedOut(
        audit=AuditOut.model_validate(audit),
        bill=bill_out(bill),
        poll_url=f"{settings.api_prefix}/audits/{audit.id}",
    )
    return bill, created


@router.post("/bills", response_model=AuditCreatedOut, status_code=status.HTTP_202_ACCEPTED)
async def upload_bill(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> AuditCreatedOut:
    assert_audit_quota(user)
    data = await file.read()
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The uploaded file is empty")
    if len(data) > max_upload_bytes():
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"Bill files must be under {max_upload_bytes() // (1024 * 1024)} MB",
        )
    content_type = (file.content_type or "").split(";")[0].strip()
    suffix = Path(file.filename or "").suffix.lower()
    if content_type not in ALLOWED_TYPES and suffix not in {".pdf", ".txt"}:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "Upload a PDF or TXT bill. Photographed bills require a configured OCR provider.",
        )
    if not content_type or content_type == "application/octet-stream":
        content_type = (
            "application/pdf" if suffix == ".pdf" or data[:4] == b"%PDF" else "text/plain"
        )
    _, created = await _store_bill(session, user, file.filename or "bill.pdf", content_type, data)
    return created


@router.post("/bills/demo", response_model=AuditCreatedOut, status_code=status.HTTP_202_ACCEPTED)
async def demo_bill(
    payload: DemoAuditRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> AuditCreatedOut:
    assert_audit_quota(user)
    sample = get_sample(payload.sample_id)
    if sample is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown sample bill")
    data = read_sample(sample)
    _, created = await _store_bill(session, user, sample["file"], "text/plain", data)
    return created


@router.get("/bills/samples", response_model=list[SampleBillOut])
async def list_samples() -> list[SampleBillOut]:
    return [
        SampleBillOut(
            **{key: sample[key] for key in ("id", "name", "description", "provider", "category")}
        )
        for sample in SAMPLES
    ]


@router.get("/bills", response_model=list[BillOut])
async def list_bills(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[BillOut]:
    bills = (
        await session.scalars(
            select(Bill)
            .where(Bill.user_id == user.id)
            .order_by(Bill.created_at.desc())
            .limit(limit)
        )
    ).all()
    return [bill_out(bill) for bill in bills]


@router.get("/bills/{bill_id}", response_model=BillOut)
async def get_bill(
    bill_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> BillOut:
    bill = await session.get(Bill, bill_id)
    if bill is None or bill.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bill not found")
    return bill_out(bill)


@router.delete("/bills/{bill_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_bill(
    bill_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    bill = await session.get(Bill, bill_id)
    if bill is None or bill.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bill not found")
    storage.delete(bill.storage_key)
    await session.execute(delete(MonitoringAlert).where(MonitoringAlert.bill_id == bill_id))
    await session.delete(bill)
    await session.commit()


@router.get("/files/{key:path}")
async def download_file(key: str, expires: int = 0, signature: str = "") -> Response:
    if not verify_key_signature(key, expires, signature):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Invalid or expired download link")
    try:
        data = storage.read(key)
    except Exception:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "File not found") from None
    media_type = mimetypes.guess_type(key)[0] or "application/octet-stream"
    return Response(
        content=data,
        media_type=media_type,
        headers={
            "Content-Disposition": f'inline; filename="{Path(key).name}"',
            "Cache-Control": "private, max-age=300",
        },
    )
