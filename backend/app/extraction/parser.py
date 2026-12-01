import re
from datetime import date, datetime

from app.extraction.schema import BillExtraction, LineItem

MONEY = r"\$?\s*([\d,]+\.\d{2})"
DATE_PATTERNS = [
    re.compile(r"(\d{4}-\d{2}-\d{2})"),
    re.compile(r"(\d{1,2}/\d{1,2}/\d{2,4})"),
    re.compile(r"([A-Z][a-z]{2,8}\s+\d{1,2},\s+\d{4})"),
]

CATEGORY_KEYWORDS = {
    "telecom": [
        "wireless",
        "mobile",
        "fiber",
        "internet",
        "cable",
        "telecom",
        "broadband",
        "cellular",
    ],
    "utility": ["power", "energy", "electric", "water", "gas", "utility", "electricity"],
    "insurance": ["insurance", "auto", "home", "health", "policy", "coverage", "assurance"],
    "subscription": ["subscription", "streaming", "saas", "membership", "software"],
}

OPTIONAL_KEYWORDS = [
    "protection",
    "add-on",
    "addon",
    "cloud storage",
    "roadside",
    "device",
    "support plan",
    "maintenance",
    "premium care",
    "extended warranty",
]

NON_RECURRING_KEYWORDS = [
    "activation",
    "installation",
    "setup",
    "one-time",
    "late fee",
    "returned payment",
    "paper bill",
    "overage",
    "reconnection",
]

FEE_WORDS = ["tax", "fee", "surcharge", "regulatory", "recovery", "excise", "vat"]
DISCOUNT_WORDS = ["discount", "credit", "coupon", "promotion"]

SKIP_WORDS = ["subtotal", "total", "amount due", "balance forward", "previous balance"]


def _to_money(raw: str) -> float:
    return float(raw.replace("$", "").replace(",", "").strip())


def _has_keyword(text: str, keywords: list[str]) -> bool:
    return any(re.search(rf"\b{re.escape(word)}", text) for word in keywords)


def _parse_date(raw: str) -> date | None:
    raw = raw.strip()
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y", "%b %d, %Y", "%B %d, %Y"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def _slug(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9 ]", " ", text.lower())
    stop = {"the", "and", "for", "with", "per", "month", "monthly", "plan", "charge", "fee"}
    tokens = [token for token in cleaned.split() if token and token not in stop]
    return "-".join(tokens[:5])


def mask_account(raw: str) -> str:
    digits = re.sub(r"[^A-Za-z0-9]", "", raw)
    if len(digits) <= 4:
        return f"****{digits}"
    return f"****{digits[-4:]}"


def infer_category(provider: str, text: str) -> str:
    haystack = f"{provider}\n{text}".lower()
    scores = {
        category: sum(1 for keyword in keywords if keyword in haystack)
        for category, keywords in CATEGORY_KEYWORDS.items()
    }
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "other"


def infer_kind(description: str, amount: float) -> str:
    lowered = description.lower()
    if amount < 0:
        return "credit"
    if any(word in lowered for word in DISCOUNT_WORDS):
        return "discount"
    if "tax" in lowered:
        return "tax"
    if any(word in lowered for word in FEE_WORDS):
        return "fee"
    return "charge"


def parse_bill_text(text: str, source: str = "heuristic") -> BillExtraction:
    raw_lines = [line.rstrip() for line in text.splitlines()]
    lines = [line for line in raw_lines if line.strip()]
    if not lines:
        return BillExtraction(source=source, notes=["Document contained no readable text"])

    provider = "Unknown provider"
    for line in lines[:4]:
        lowered = line.lower()
        if not any(word in lowered for word in ("statement", "invoice", "bill", "account", "page")):
            provider = line.strip()[:160]
            break

    account_number = None
    account_match = re.search(
        r"account\s*(?:number|no\.?|#)?\s*:?\s*([A-Za-z0-9\-*]{4,})", text, re.I
    )
    if account_match:
        account_number = mask_account(account_match.group(1))

    period_start = period_end = None
    period_match = re.search(
        r"(?:service\s+period|billing\s+period|period)\s*:?\s*(.+?)\s+(?:to|through|–|-)\s*(.+)",
        text,
        re.I,
    )
    if period_match:
        period_start = _parse_date(period_match.group(1).strip())
        period_end = _parse_date(period_match.group(2).strip())
    if period_start is None or period_end is None:
        found = []
        for pattern in DATE_PATTERNS:
            found.extend(pattern.findall(text))
        parsed = [value for value in (_parse_date(item) for item in found) if value]
        if len(parsed) >= 2:
            period_start, period_end = parsed[0], parsed[1]

    stated_subtotal = None
    subtotal_match = re.search(rf"subtotal\s*:?\s*{MONEY}", text, re.I)
    if subtotal_match:
        stated_subtotal = _to_money(subtotal_match.group(1))

    total_amount = 0.0
    total_matches = re.findall(
        rf"(?:total\s+(?:due|amount|charges)|amount\s+due)\s*:?\s*{MONEY}", text, re.I
    )
    if total_matches:
        total_amount = _to_money(total_matches[-1])
    else:
        generic = re.findall(rf"total\s*:?\s*{MONEY}", text, re.I)
        if generic:
            total_amount = _to_money(generic[-1])

    line_items: list[LineItem] = []
    item_pattern = re.compile(
        r"^(?P<desc>[A-Za-z0-9][A-Za-z0-9 &/().,'+\-]*?)\s{2,}"
        r"(?P<qty>\d+(?:\.\d+)?)\s+"
        r"(?P<unit>-?[\d,]+\.\d{2})\s+"
        r"(?P<amount>-?[\d,]+\.\d{2})\s*$"
    )
    simple_pattern = re.compile(
        r"^(?P<desc>[A-Za-z0-9][A-Za-z0-9 &/().,'+\-]*?)\s{2,}(?P<amount>-?[\d,]+\.\d{2})\s*$"
    )

    for line in lines:
        lowered = line.lower()
        if any(word in lowered for word in SKIP_WORDS):
            continue
        match = item_pattern.match(line)
        if match:
            description = match.group("desc").strip()
            quantity = float(match.group("qty"))
            unit_price = _to_money(match.group("unit"))
            amount = _to_money(match.group("amount"))
        else:
            match = simple_pattern.match(line)
            if not match:
                continue
            description = match.group("desc").strip()
            quantity = 1.0
            unit_price = None
            amount = _to_money(match.group("amount"))
        if len(description) < 3 or not re.search(r"[A-Za-z]", description):
            continue
        kind = infer_kind(description, amount)
        line_items.append(
            LineItem(
                index=len(line_items),
                description=description,
                quantity=quantity,
                unit_price=unit_price,
                amount=amount,
                kind=kind,
                recurring=not _has_keyword(description.lower(), NON_RECURRING_KEYWORDS),
                optional=_has_keyword(description.lower(), OPTIONAL_KEYWORDS),
                service_key=_slug(description),
            )
        )

    computed = round(sum(item.amount for item in line_items), 2)
    confidence = 0.25
    if line_items:
        confidence += 0.3
    if total_amount:
        confidence += 0.2
    if period_start and period_end:
        confidence += 0.15
    if stated_subtotal is not None and abs(stated_subtotal - computed) <= 0.02:
        confidence += 0.1
    notes = []
    if not line_items:
        notes.append("No line items could be parsed; manual review required")
    if total_amount and line_items and abs(computed - total_amount) > 0.02:
        notes.append(f"Line items total {computed:.2f} but bill total is {total_amount:.2f}")

    return BillExtraction(
        provider_name=provider,
        category=infer_category(provider, text),
        account_number_masked=account_number,
        period_start=period_start,
        period_end=period_end,
        total_amount=total_amount or computed,
        stated_subtotal=stated_subtotal,
        line_items=line_items,
        confidence=round(min(confidence, 0.99), 2),
        source=source,  # type: ignore[arg-type]
        notes=notes,
    )
