from datetime import UTC, datetime

from app.extraction.llm import chat_completion
from app.models import Audit, Bill, Finding

TONE_OPENERS = {
    "firm": "I am writing to dispute charges on my account and to request a fair resolution.",
    "polite": "I hope you can help me resolve a few concerns with my latest bill.",
    "urgent": "I need this billing issue corrected before my next payment is due.",
}
TONE_CLOSERS = {
    "firm": "Please confirm the corrected amount and the actions taken in writing within 10 business days.",
    "polite": "Could you please confirm what you are able to do and follow up in writing?",
    "urgent": "Please reply within 48 hours so this does not escalate to a formal complaint.",
}


def _money(value: float) -> str:
    return f"${value:,.2f}"


def _finding_line(finding: Finding) -> str:
    return (
        f"- {finding.title} — {_money(finding.monthly_savings)}/month opportunity. "
        f"{finding.recommended_action}"
    )


def _facts(audit: Audit, bill: Bill, findings: list[Finding]) -> str:
    lines = [
        f"Provider: {bill.provider_name}",
        f"Account: {bill.account_number_masked or 'on file'}",
        f"Bill total: {_money(bill.total_amount)}",
        f"Category: {bill.category}",
        f"Audit grade: {audit.grade} (score {audit.score})",
        f"Identified monthly savings: {_money(audit.monthly_savings)}",
        "Findings:",
    ]
    lines.extend(_finding_line(finding) for finding in findings)
    return "\n".join(lines)


def negotiation_script(
    audit: Audit, bill: Bill, findings: list[Finding], tone: str = "firm"
) -> str:
    alternatives = []
    for finding in findings:
        if finding.category == "better_rate" and finding.evidence:
            alternatives = finding.evidence.get("alternatives", [])
            break
    better_rate = next((f for f in findings if f.category == "better_rate"), None)
    fee_findings = [f for f in findings if f.category in {"avoidable_fee", "billing_error"}]
    zombies = [f for f in findings if f.category == "zombie_subscription"]

    asks = []
    if better_rate and alternatives:
        best = alternatives[0]
        asks.append(
            f"Move my account to the {best['provider']} {best['name']} rate at "
            f"{_money(best['monthly_price'])}/month, or match that price on my current plan."
        )
    if fee_findings:
        asks.append("Reverse the following fees: " + "; ".join(f.title for f in fee_findings) + ".")
    if zombies:
        asks.append(
            "Remove these optional add-ons immediately: "
            + "; ".join(finding.title.split(":", 1)[-1].strip() for finding in zombies)
            + "."
        )
    if not asks:
        asks.append("Review my account for any available retention or loyalty rate.")

    body = [
        "Subject: Billing review and rate adjustment request",
        "",
        "To the billing team,",
        "",
        TONE_OPENERS.get(tone, TONE_OPENERS["firm"]),
        "",
        f"I reviewed my most recent {bill.provider_name} statement ({_money(bill.total_amount)}). "
        f"A line-by-line audit identified about {_money(audit.monthly_savings)} per month "
        f"({_money(audit.annual_savings)} per year) in errors or better available rates:",
        "",
    ]
    body.extend(_finding_line(finding) for finding in findings if finding.monthly_savings > 0)
    body.extend(["", "Specifically, I am asking you to:"])
    body.extend(f"{index}. {ask}" for index, ask in enumerate(asks, start=1))
    if alternatives:
        body.extend(
            [
                "",
                "For reference, the comparable published offers I found are:",
            ]
        )
        body.extend(
            f"- {alt['provider']} {alt['name']}: {_money(alt['monthly_price'])}/month "
            f"({', '.join(alt.get('features', [])[:3])})"
            for alt in alternatives[:3]
        )
    body.extend(
        [
            "",
            f"My target is a bill at or below {_money(max(bill.total_amount - audit.monthly_savings, 0))} "
            "per month going forward, with the disputed amounts credited on the next statement.",
            "",
            TONE_CLOSERS.get(tone, TONE_CLOSERS["firm"]),
            "",
            "Sincerely,",
            "[Your name]",
            f"[Phone] · Account {bill.account_number_masked or '[account number]'}",
        ]
    )
    return "\n".join(body)


def cancellation_letter(
    audit: Audit, bill: Bill, findings: list[Finding], tone: str = "firm"
) -> str:
    zombies = [finding for finding in findings if finding.category == "zombie_subscription"]
    targets = zombies or [finding for finding in findings if finding.category == "avoidable_fee"]
    service_lines = (
        "\n".join(
            f"- {finding.title.split(':', 1)[-1].strip()} ({_money(finding.monthly_savings)}/month)"
            for finding in targets
        )
        or "- All optional add-on services on this account"
    )
    today = datetime.now(UTC).strftime("%B %d, %Y")
    body = [
        "Subject: Cancellation of optional services and add-ons",
        "",
        today,
        "",
        f"{bill.provider_name} Customer Service",
        "",
        f"Account: {bill.account_number_masked or '[account number]'}",
        "",
        "To whom it may concern,",
        "",
        f"I am writing to cancel the following optional services on my {bill.provider_name} account, "
        "effective immediately:",
        "",
        service_lines,
        "",
        "These services should not appear on my next statement. If any charge after the cancellation "
        "date appears, please refund it and confirm the adjustment in writing.",
        "",
        "Please confirm receipt of this cancellation and the effective date by email. I am keeping a "
        "copy of this request for my records.",
        "",
        TONE_CLOSERS.get(tone, TONE_CLOSERS["firm"]),
        "",
        "Sincerely,",
        "[Your name]",
        f"[Phone] · Account {bill.account_number_masked or '[account number]'}",
    ]
    return "\n".join(body)


async def generate_artifact(
    kind: str, tone: str, audit: Audit, bill: Bill, findings: list[Finding]
) -> str:
    template = (
        negotiation_script(audit, bill, findings, tone)
        if kind == "negotiation_script"
        else cancellation_letter(audit, bill, findings, tone)
    )
    prompt = (
        f"Draft a ready-to-send {kind.replace('_', ' ')} email for a household bill. "
        f"Tone: {tone}. Use ONLY these verified facts and do not invent amounts, plan names, or policies. "
        "Keep it under 400 words, plain text, no markdown headings.\n\n"
        + _facts(audit, bill, findings)
    )
    generated = await chat_completion(
        "You are an expert consumer-billing negotiator. Return plain text email only.",
        prompt,
        max_tokens=900,
    )
    return generated.strip() if generated and len(generated.strip()) > 80 else template
