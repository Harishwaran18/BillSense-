from dataclasses import dataclass, field

from app.extraction.schema import BillExtraction, LineItem
from app.models import Plan

SEVERITY_PENALTY = {"critical": 20, "high": 12, "medium": 7, "low": 3}
FEE_KEYWORDS = {
    "late payment": "Late payment fees are avoidable and often refundable for a first offence.",
    "paper bill": "Paper bill fees disappear immediately with paperless billing.",
    "meter reading": "Meter reading fees are frequently unbundled errors; ask for removal.",
    "admin": "Administrative fees are often discretionary and negotiable.",
    "activation": "Activation fees are commonly waivable when you ask.",
    "reconnection": "Reconnection fees are negotiable for a first-time lapse.",
    "returned payment": "Ask for a one-time reversal of the returned payment fee.",
    "equipment rental": "Buying your own equipment usually pays back in under a year.",
    "regulatory recovery": "Regulatory recovery fees should be itemised and justified on request.",
}
UNLIMITED_MARKERS = ("unlimited", "flat rate", "all you can")


@dataclass
class FindingDraft:
    category: str
    severity: str
    title: str
    description: str
    recommended_action: str
    current_amount: float = 0.0
    projected_amount: float = 0.0
    monthly_savings: float = 0.0
    confidence: float = 0.85
    line_item_ref: int | None = None
    plan_id: str | None = None
    evidence: dict = field(default_factory=dict)


def _money(value: float) -> str:
    return f"${value:,.2f}"


def _severity_for_savings(savings: float, medium: float = 10, high: float = 25) -> str:
    if savings >= high:
        return "high"
    if savings >= medium:
        return "medium"
    return "low"


def check_arithmetic(bill_total: float, extraction: BillExtraction) -> list[FindingDraft]:
    computed = round(sum(item.amount for item in extraction.line_items), 2)
    if not extraction.line_items:
        return []
    difference = round(bill_total - computed, 2)
    if abs(difference) <= 0.02:
        return []
    severity = "high" if abs(difference) > max(10.0, bill_total * 0.05) else "medium"
    direction = "more" if difference > 0 else "less"
    return [
        FindingDraft(
            category="billing_error",
            severity=severity,
            title=f"Bill total is {_money(abs(difference))} {direction} than the line items",
            description=(
                f"The printed total is {_money(bill_total)}, but the itemised charges add up to "
                f"{_money(computed)}. Unexplained differences are the most common billing error."
            ),
            recommended_action=(
                "Call the provider, read them the line items, and ask for a corrected statement or credit "
                f"for {_money(abs(difference))}."
            ),
            current_amount=bill_total,
            projected_amount=computed,
            monthly_savings=max(difference, 0.0),
            confidence=0.97,
            evidence={
                "computed_total": computed,
                "printed_total": bill_total,
                "difference": difference,
            },
        )
    ]


def check_duplicates(extraction: BillExtraction) -> list[FindingDraft]:
    seen: dict[tuple[str, float], LineItem] = {}
    findings: list[FindingDraft] = []
    for item in extraction.line_items:
        if item.amount <= 0:
            continue
        key = (item.service_key or item.description.lower().strip(), round(item.amount, 2))
        if key in seen:
            findings.append(
                FindingDraft(
                    category="duplicate_charge",
                    severity=_severity_for_savings(item.amount, medium=5, high=20),
                    title=f"Duplicate charge: {item.description}",
                    description=(
                        f"'{item.description}' appears more than once at {_money(item.amount)}. "
                        "Duplicate billing is usually automatable to reverse once identified."
                    ),
                    recommended_action="Request a credit for the duplicate line and ask for a recurring-billing review.",
                    current_amount=item.amount,
                    projected_amount=0.0,
                    monthly_savings=item.amount,
                    confidence=0.9,
                    line_item_ref=item.index,
                    evidence={
                        "description": item.description,
                        "amount": item.amount,
                        "first_seen_index": seen[key].index,
                    },
                )
            )
        else:
            seen[key] = item
    return findings


def check_invalid_fees(extraction: BillExtraction) -> list[FindingDraft]:
    findings: list[FindingDraft] = []
    unlimited = any(
        marker in item.description.lower() or marker in (item.usage or "").lower()
        for item in extraction.line_items
        for marker in UNLIMITED_MARKERS
    )
    for item in extraction.line_items:
        desc = item.description.lower()
        if item.amount <= 0:
            continue
        if "overage" in desc and unlimited:
            findings.append(
                FindingDraft(
                    category="billing_error",
                    severity="high",
                    title="Data overage charged on an unlimited plan",
                    description=(
                        f"{_money(item.amount)} in overage charges appear while the account also contains an "
                        "unlimited data plan. Overage on an unlimited line is an invalid charge."
                    ),
                    recommended_action="Dispute the overage charge and ask for a plan-to-billing audit.",
                    current_amount=item.amount,
                    projected_amount=0.0,
                    monthly_savings=item.amount,
                    confidence=0.95,
                    line_item_ref=item.index,
                    evidence={"rule": "overage_on_unlimited", "line": item.description},
                )
            )
            continue
        for keyword, rationale in FEE_KEYWORDS.items():
            if keyword in desc:
                findings.append(
                    FindingDraft(
                        category="avoidable_fee",
                        severity=_severity_for_savings(item.amount, medium=3, high=8),
                        title=f"Avoidable fee: {item.description}",
                        description=f"{rationale} This statement includes {_money(item.amount)} for it.",
                        recommended_action=f"Ask support to waive '{item.description}' and confirm in writing.",
                        current_amount=item.amount,
                        projected_amount=0.0,
                        monthly_savings=item.amount,
                        confidence=0.82,
                        line_item_ref=item.index,
                        evidence={
                            "rule": "avoidable_fee",
                            "keyword": keyword,
                            "line": item.description,
                        },
                    )
                )
                break
    return findings


def check_zombie_addons(extraction: BillExtraction) -> list[FindingDraft]:
    findings: list[FindingDraft] = []
    for item in extraction.line_items:
        if not item.optional or not item.recurring or item.amount <= 0:
            continue
        findings.append(
            FindingDraft(
                category="zombie_subscription",
                severity=_severity_for_savings(item.amount, medium=10, high=20),
                title=f"Low-value recurring add-on: {item.description}",
                description=(
                    f"'{item.description}' is an optional recurring charge of {_money(item.amount)} per month. "
                    "Optional add-ons are the most common zombie subscriptions on household bills."
                ),
                recommended_action=(
                    "Cancel the add-on unless you used it in the last 30 days. "
                    "The cancellation letter is ready below."
                ),
                current_amount=item.amount,
                projected_amount=0.0,
                monthly_savings=item.amount,
                confidence=0.78,
                line_item_ref=item.index,
                evidence={"rule": "optional_recurring_addon", "line": item.description},
            )
        )
    return findings


def core_monthly_spend(extraction: BillExtraction) -> tuple[float, LineItem | None]:
    recurring_charges = [
        item
        for item in extraction.line_items
        if item.recurring and item.kind == "charge" and item.amount > 0
    ]
    if not recurring_charges:
        return 0.0, None
    if extraction.category == "utility":
        return round(sum(item.amount for item in recurring_charges), 2), None
    primary = max(recurring_charges, key=lambda item: item.amount)
    return round(primary.amount, 2), primary


def check_better_rate(
    extraction: BillExtraction, plans: list[Plan], alternatives: list[dict]
) -> list[FindingDraft]:
    current, primary = core_monthly_spend(extraction)
    if not plans or not alternatives or current <= 0:
        return []
    guide = alternatives[0]
    plan: Plan = guide["plan"]
    savings = round(current - plan.monthly_price, 2)
    if savings < 5:
        return []
    same_provider = plan.provider.split()[0].lower() in extraction.provider_name.lower()
    features = ", ".join((plan.features or [])[:3]) or "comparable features"
    severity = _severity_for_savings(savings, medium=15, high=35)
    return [
        FindingDraft(
            category="better_rate",
            severity=severity,
            title=f"Switch to {plan.provider} {plan.name} and save {_money(savings)}/mo",
            description=(
                f"Your recurring spend on comparable service is {_money(current)} per month. "
                f"{plan.provider}'s {plan.name} is {_money(plan.monthly_price)}/month with {features}"
                f"{' (same provider, so no switching friction)' if same_provider else ''}."
            ),
            recommended_action=(
                f"Ask for the {plan.name} rate. If they refuse, mention the published price and request a "
                "retention offer before switching."
            ),
            current_amount=current,
            projected_amount=plan.monthly_price,
            monthly_savings=savings,
            confidence=0.84 if same_provider else 0.76,
            line_item_ref=primary.index if primary else None,
            plan_id=plan.id,
            evidence={
                "benchmark_monthly": current,
                "alternatives": [
                    {
                        "plan_id": alt["plan"].id,
                        "provider": alt["plan"].provider,
                        "name": alt["plan"].name,
                        "monthly_price": alt["plan"].monthly_price,
                        "monthly_savings": alt["monthly_savings"],
                        "features": alt["plan"].features,
                        "source_url": alt["plan"].source_url,
                    }
                    for alt in alternatives
                ],
            },
        )
    ]


def check_fee_ratio(extraction: BillExtraction, bill_total: float) -> list[FindingDraft]:
    if bill_total <= 0:
        return []
    fees = sum(
        item.amount
        for item in extraction.line_items
        if item.kind in {"fee", "tax"} and item.amount > 0
    )
    ratio = fees / bill_total
    if ratio < 0.18:
        return []
    return [
        FindingDraft(
            category="fee_anomaly",
            severity="low" if ratio < 0.25 else "medium",
            title=f"Fees and taxes are {ratio:.0%} of your bill",
            description=(
                f"{_money(fees)} of the {_money(bill_total)} total is fees and taxes. "
                "Above 18% is a signal to request an itemised fee breakdown and benchmark the tariff."
            ),
            recommended_action="Request an itemised fee breakdown and compare against the provider's published tariff.",
            current_amount=fees,
            projected_amount=0.0,
            monthly_savings=0.0,
            confidence=0.7,
            evidence={"fees": round(fees, 2), "ratio": round(ratio, 3)},
        )
    ]


def evaluate_rules(
    extraction: BillExtraction, bill_total: float, plans: list[Plan], alternatives: list[dict]
) -> list[FindingDraft]:
    drafts: list[FindingDraft] = []
    drafts.extend(check_arithmetic(bill_total, extraction))
    drafts.extend(check_duplicates(extraction))
    drafts.extend(check_invalid_fees(extraction))
    drafts.extend(check_zombie_addons(extraction))
    drafts.extend(check_better_rate(extraction, plans, alternatives))
    drafts.extend(check_fee_ratio(extraction, bill_total))
    return drafts


def aggregate_savings(drafts: list[FindingDraft], bill_total: float) -> tuple[float, float]:
    """Avoid double-counting overlapping findings: keep the best saving per line item."""
    per_line: dict[int | None, float] = {}
    for draft in drafts:
        key = draft.line_item_ref
        per_line[key] = max(per_line.get(key, 0.0), draft.monthly_savings)
    total = round(sum(per_line.values()), 2)
    cap = round(bill_total * 0.8, 2) if bill_total else total
    monthly = min(total, cap) if cap else total
    return round(monthly, 2), round(monthly * 12, 2)


def score_and_grade(
    drafts: list[FindingDraft], monthly_savings: float, bill_total: float
) -> tuple[int, str]:
    penalty = sum(SEVERITY_PENALTY.get(draft.severity, 5) for draft in drafts)
    savings_ratio = (monthly_savings / bill_total) if bill_total else 0.0
    score = max(0, min(100, round(100 - penalty - savings_ratio * 25)))
    if score >= 90:
        grade = "A"
    elif score >= 78:
        grade = "B"
    elif score >= 65:
        grade = "C"
    elif score >= 50:
        grade = "D"
    else:
        grade = "F"
    return score, grade


def build_summary(
    drafts: list[FindingDraft],
    monthly: float,
    annual: float,
    provider: str,
    category: str,
    count: int,
) -> str:
    if not drafts:
        return (
            f"We reviewed your {provider} {category} bill and found no material billing errors or "
            "obvious savings. We will keep monitoring for rate changes."
        )
    biggest = max(drafts, key=lambda draft: draft.monthly_savings)
    return (
        f"We found {len(drafts)} issue{'s' if len(drafts) != 1 else ''} worth {_money(monthly)}/month "
        f"({_money(annual)}/year) on your {provider} {category} bill. The biggest opportunity: "
        f"{biggest.title.rstrip('.')}. {count} line item{'s' if count != 1 else ''} reviewed."
    )
