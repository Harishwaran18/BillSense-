import pytest

from app.audit.rules import aggregate_savings, evaluate_rules, score_and_grade
from app.extraction.parser import parse_bill_text
from app.rag.catalog import feature_tokens


def test_plan_search_is_semantic_and_filtered(client):
    response = client.get(
        "/api/v1/plans", params={"q": "unlimited mobile data", "category": "telecom"}
    )
    assert response.status_code == 200
    items = response.json()["items"]
    assert items
    assert all(item["plan"]["category"] == "telecom" for item in items)
    assert any("unlimited" in " ".join(item["plan"]["features"]).lower() for item in items[:3])


def test_plan_search_price_filter(client):
    response = client.get("/api/v1/plans", params={"max_price": 45, "limit": 50})
    assert response.status_code == 200
    assert all(item["plan"]["monthly_price"] <= 45 for item in response.json()["items"])


def test_feature_tokens_remove_noise():
    tokens = feature_tokens("Unlimited Plus Plan for the month")
    assert "unlimited" in tokens
    assert "plan" not in tokens
    assert "monthly" not in tokens


def test_aggregate_savings_does_not_double_count():
    from app.audit.rules import FindingDraft

    drafts = [
        FindingDraft("a", "high", "t", "d", "a", monthly_savings=10, line_item_ref=0),
        FindingDraft("b", "medium", "t", "d", "a", monthly_savings=4, line_item_ref=0),
        FindingDraft("c", "low", "t", "d", "a", monthly_savings=5, line_item_ref=1),
    ]
    monthly, annual = aggregate_savings(drafts, bill_total=100)
    assert monthly == 15
    assert annual == 180


def test_parse_and_rules_on_sample():
    from pathlib import Path

    text = (
        Path(__file__).resolve().parent.parent / "data" / "samples" / "northwind_wireless.txt"
    ).read_text()
    extraction = parse_bill_text(text)
    assert extraction.total_amount == pytest.approx(157.86)
    assert len(extraction.line_items) == 8
    drafts = evaluate_rules(extraction, extraction.total_amount, [], [])
    categories = {draft.category for draft in drafts}
    assert {"billing_error", "duplicate_charge", "zombie_subscription"} <= categories
    score, grade = score_and_grade(drafts, 50, extraction.total_amount)
    assert 0 <= score <= 100
    assert grade in {"A", "B", "C", "D", "F"}


def test_plan_search_excludes_unrelated_services(client):
    response = client.get("/api/v1/plans", params={"q": "unlimited mobile data"})
    assert response.status_code == 200
    categories = {item["plan"]["category"] for item in response.json()["items"]}
    assert categories == {"telecom"}


def test_mobile_comparison_excludes_home_internet():
    from pathlib import Path
    from types import SimpleNamespace

    from app.extraction.parser import parse_bill_text
    from app.rag.catalog import compatible_plan

    text = (
        Path(__file__).resolve().parent.parent / "data" / "samples" / "northwind_wireless.txt"
    ).read_text()
    extraction = parse_bill_text(text)

    mobile = SimpleNamespace(
        provider="Halo Mobile", name="Halo Unlimited", features=["unlimited data", "5g"]
    )
    fiber = SimpleNamespace(
        provider="Vertex Fiber", name="500 Mbps Fiber", features=["500 mbps", "unlimited data"]
    )
    assert compatible_plan(extraction, mobile) is True
    assert compatible_plan(extraction, fiber) is False
