from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, field_validator

BillCategory = Literal["telecom", "utility", "insurance", "subscription", "other"]
LineKind = Literal["charge", "tax", "fee", "discount", "credit"]


class LineItem(BaseModel):
    index: int = 0
    description: str
    quantity: float = 1
    unit_price: float | None = None
    amount: float = 0.0
    kind: LineKind = "charge"
    recurring: bool = True
    optional: bool = False
    service_key: str | None = None
    usage: str | None = None

    @field_validator("amount", "unit_price", mode="before")
    @classmethod
    def coerce_number(cls, value):
        if value is None or isinstance(value, str) and not value.strip():
            return None
        if isinstance(value, str):
            return float(value.replace("$", "").replace(",", "").strip())
        return value

    @field_validator("quantity", mode="before")
    @classmethod
    def coerce_quantity(cls, value):
        if value in (None, ""):
            return 1
        return float(value) if isinstance(value, str) else value


class BillExtraction(BaseModel):
    provider_name: str = "Unknown provider"
    category: BillCategory = "other"
    currency: str = "USD"
    account_number_masked: str | None = None
    period_start: date | None = None
    period_end: date | None = None
    total_amount: float = 0.0
    stated_subtotal: float | None = None
    line_items: list[LineItem] = Field(default_factory=list)
    confidence: float = 0.0
    source: Literal["llm", "heuristic"] = "heuristic"
    notes: list[str] = Field(default_factory=list)

    @field_validator("total_amount", mode="before")
    @classmethod
    def coerce_total(cls, value):
        if value in (None, ""):
            return 0.0
        if isinstance(value, str):
            return float(value.replace("$", "").replace(",", "").strip())
        return value

    @field_validator("stated_subtotal", mode="before")
    @classmethod
    def coerce_subtotal(cls, value):
        if value in (None, ""):
            return None
        if isinstance(value, str):
            return float(value.replace("$", "").replace(",", "").strip())
        return value
