import json
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.extraction.schema import BillExtraction
from app.models import Plan
from app.rag.embeddings import cosine, embed_texts, hash_embed

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"


def plan_document(plan: Plan) -> str:
    features = ", ".join(plan.features or [])
    return f"{plan.provider} {plan.name} {plan.category} {plan.monthly_price:.2f} usd per month {features}"


async def ensure_catalog(session: AsyncSession) -> int:
    count = (await session.scalar(select(func.count()).select_from(Plan))) or 0
    if count:
        return 0
    records = json.loads((DATA_DIR / "plans.json").read_text())
    documents = [
        f"{record['provider']} {record['name']} {record['category']} "
        f"{record['monthly_price']:.2f} usd per month {', '.join(record.get('features', []))}"
        for record in records
    ]
    embeddings = embed_texts(documents)
    for record, embedding in zip(records, embeddings, strict=True):
        session.add(Plan(**record, embedding=embedding))
    await session.commit()
    return len(records)


async def all_plans(session: AsyncSession, category: str | None = None) -> list[Plan]:
    statement = select(Plan)
    if category:
        statement = statement.where(Plan.category == category)
    return list((await session.scalars(statement)).all())


async def search_plans(
    session: AsyncSession,
    query: str,
    category: str | None = None,
    max_price: float | None = None,
    limit: int = 10,
) -> list[tuple[Plan, float]]:
    plans = await all_plans(session, category)
    if not query.strip():
        if max_price is not None:
            plans = [plan for plan in plans if plan.monthly_price <= max_price]
        plans.sort(key=lambda plan: (plan.category, plan.monthly_price))
        return [(plan, 0.0) for plan in plans[:limit]]
    query_tokens = feature_tokens(query)
    use_dense = settings.embedding_provider == "openai" and bool(settings.llm_api_key)
    query_vector = embed_texts([query])[0] if use_dense else None
    scored: list[tuple[Plan, float]] = []
    for plan in plans:
        if max_price is not None and plan.monthly_price > max_price:
            continue
        if use_dense and query_vector is not None:
            score = cosine(query_vector, plan.embedding or hash_embed(plan_document(plan)))
            if score < 0.15:
                continue
        else:
            overlap = len(query_tokens & feature_tokens(plan_document(plan)))
            if not overlap:
                continue
            score = round(overlap / max(len(query_tokens), 1) + overlap * 0.01, 4)
        scored.append((plan, score))
    scored.sort(key=lambda item: (item[1], -item[0].monthly_price), reverse=True)
    return scored[:limit]


def feature_tokens(text: str) -> set[str]:
    stop = {"the", "and", "for", "with", "per", "month", "monthly", "plan", "charge", "fee", "plus"}
    return {
        token
        for token in "".join(ch.lower() if ch.isalnum() else " " for ch in text).split()
        if token not in stop
    }


def compatible_plan(extraction: BillExtraction, plan: Plan) -> bool:
    """Keep comparisons honest: same service type, same provider for utilities, coverage intact."""
    current = (
        f"{extraction.provider_name} "
        + " ".join(item.description for item in extraction.line_items)
    ).lower()
    offer = f"{plan.provider} {plan.name} {' '.join(plan.features or [])}".lower()
    if extraction.category == "utility":
        return extraction.provider_name.split()[0].lower() in plan.provider.lower()
    if extraction.category == "telecom":
        if any(word in current for word in ("wireless", "mobile", "cellular")):
            if "mbps" in offer or "fiber" in offer:
                return False
            if not any(word in offer for word in ("5g", "mobile", "hotspot", "data")):
                return False
        elif any(word in current for word in ("fiber", "internet", "broadband", "cable")):
            if not any(word in offer for word in ("mbps", "fiber", "internet")):
                return False
        if "unlimited" in current and "unlimited" not in offer:
            return False
    if extraction.category == "subscription":
        if "stream" in current and "stream" not in offer:
            return False
        if "storage" in current and "storage" not in offer and "stream" not in current:
            return False
    if extraction.category == "insurance":
        if "auto" in current and "auto" not in offer and "bundle" not in offer:
            return False
        if "home" in current and "home" not in offer:
            return False
        if "health" in current and "health" not in offer:
            return False
    return True


async def plan_alternatives(
    session: AsyncSession, extraction: BillExtraction, benchmark_amount: float, limit: int = 3
) -> list[dict]:
    plans = await all_plans(session, extraction.category)
    reference_text = " ".join(
        f"{item.description} {item.usage or ''}" for item in extraction.line_items
    )
    reference_tokens = feature_tokens(reference_text)
    candidates = []
    for plan in plans:
        if plan.monthly_price >= benchmark_amount * 0.95:
            continue
        if not compatible_plan(extraction, plan):
            continue
        savings = round(benchmark_amount - plan.monthly_price, 2)
        if savings < 5:
            continue
        features_text = " ".join(plan.features or [])
        overlap = len(reference_tokens & feature_tokens(f"{plan.name} {features_text}"))
        score = round(savings / max(benchmark_amount, 1) + overlap * 0.03, 4)
        candidates.append(
            {
                "plan": plan,
                "monthly_savings": savings,
                "annual_savings": round(savings * 12, 2),
                "relevance": score,
            }
        )
    candidates.sort(key=lambda item: item["relevance"], reverse=True)
    return candidates[:limit]
