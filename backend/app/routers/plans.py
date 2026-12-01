from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Plan
from app.rag.catalog import search_plans
from app.schemas import PlanOut, PlanSearchItem, PlanSearchOut

router = APIRouter(prefix="/plans", tags=["plans"])


@router.get("", response_model=PlanSearchOut)
async def list_plans(
    q: str = Query(default="", max_length=200),
    category: str | None = Query(default=None),
    max_price: float | None = Query(default=None, ge=0),
    limit: int = Query(default=12, ge=1, le=60),
    session: AsyncSession = Depends(get_db),
) -> PlanSearchOut:
    results = await search_plans(session, q, category, max_price, limit)
    return PlanSearchOut(
        items=[
            PlanSearchItem(
                plan=PlanOut.model_validate(plan),
                relevance=score,
                monthly_savings=round(max_price - plan.monthly_price, 2) if max_price else None,
            )
            for plan, score in results
        ],
        query=q,
        category=category,
    )


@router.get("/{plan_id}", response_model=PlanOut)
async def get_plan(plan_id: str, session: AsyncSession = Depends(get_db)) -> PlanOut:
    plan = await session.get(Plan, plan_id)
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    return PlanOut.model_validate(plan)
