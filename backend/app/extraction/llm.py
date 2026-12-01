import json
import logging

import httpx

from app.config import settings
from app.extraction.parser import parse_bill_text
from app.extraction.schema import BillExtraction

logger = logging.getLogger("billsense.extraction")

EXTRACTION_SYSTEM_PROMPT = """You are a meticulous document extraction engine for household bills.
Return ONLY a JSON object with this shape:
{
  "provider_name": string,
  "category": "telecom" | "utility" | "insurance" | "subscription" | "other",
  "currency": "USD",
  "account_number_masked": string | null,
  "period_start": "YYYY-MM-DD" | null,
  "period_end": "YYYY-MM-DD" | null,
  "total_amount": number,
  "stated_subtotal": number | null,
  "line_items": [
    {"index": int, "description": string, "quantity": number, "unit_price": number | null,
     "amount": number, "kind": "charge"|"tax"|"fee"|"discount"|"credit",
     "recurring": boolean, "optional": boolean, "service_key": string, "usage": string | null}
  ],
  "confidence": number between 0 and 1,
  "notes": [string]
}
Rules:
- Preserve every charge, credit, tax, and fee as a separate line item with the printed amount.
- Never invent line items. Use 0 for unknown amounts.
- Mask account numbers to the final 4 characters.
- Mark optional add-ons/protection plans as optional=true. Mark one-time charges as recurring=false.
"""


async def chat_completion(system: str, user: str, max_tokens: int = 3000) -> str | None:
    if settings.llm_provider != "openai" or not settings.llm_api_key:
        return None
    payload = {
        "model": settings.llm_model,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "temperature": 0,
        "max_tokens": max_tokens,
        "response_format": {"type": "json_object"},
    }
    try:
        async with httpx.AsyncClient(timeout=settings.llm_timeout_seconds) as client:
            response = await client.post(
                f"{settings.llm_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                json=payload,
            )
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"]
    except Exception as exc:
        logger.warning("LLM call failed: %s", exc)
        return None


async def extract_with_llm(text: str) -> BillExtraction:
    fallback = parse_bill_text(text)
    if settings.llm_provider != "openai" or not settings.llm_api_key:
        return fallback

    content = await chat_completion(EXTRACTION_SYSTEM_PROMPT, text[:20000])
    for attempt in range(2):
        if not content:
            break
        try:
            data = json.loads(content)
            data["source"] = "llm"
            extraction = BillExtraction.model_validate(data)
            if extraction.line_items:
                if extraction.total_amount <= 0:
                    extraction.total_amount = round(
                        sum(item.amount for item in extraction.line_items), 2
                    )
                return extraction
            break
        except Exception as exc:
            logger.warning("LLM extraction validation failed (attempt %s): %s", attempt + 1, exc)
            repair = (
                "The previous JSON failed validation with this error:\n"
                f"{exc}\n\nReturn corrected JSON only. Original content:\n{content[:12000]}"
            )
            content = await chat_completion(EXTRACTION_SYSTEM_PROMPT, repair)
    fallback.notes.append("LLM extraction unavailable; used deterministic parser")
    return fallback
