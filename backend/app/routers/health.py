from fastapi import APIRouter, Depends
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app import __version__
from app.config import settings
from app.db import get_db
from app.models import Plan
from app.schemas import HealthOut

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthOut)
async def health(session: AsyncSession = Depends(get_db)) -> HealthOut:
    database = "ok"
    plans = 0
    try:
        await session.execute(text("SELECT 1"))
        plans = (await session.scalar(select(func.count()).select_from(Plan))) or 0
    except Exception:
        database = "unavailable"
    return HealthOut(
        status="ok" if database == "ok" else "degraded",
        version=__version__,
        database=database,
        llm_provider=settings.llm_provider,
        ocr_provider=settings.ocr_provider,
        worker_mode=settings.worker_mode,
        plans=plans,
    )
