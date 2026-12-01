from urllib.parse import urlparse

import pytest


def test_full_audit_flow_and_documents(client, user_headers):
    response = client.post(
        "/api/v1/bills/demo", json={"sample_id": "northwind_wireless"}, headers=user_headers
    )
    assert response.status_code == 202
    created = response.json()
    audit_id = created["audit"]["id"]
    assert created["audit"]["status"] == "completed"
    assert created["poll_url"].endswith(audit_id)

    detail = client.get(f"/api/v1/audits/{audit_id}", headers=user_headers)
    assert detail.status_code == 200
    audit = detail.json()
    assert audit["status"] == "completed"
    assert audit["grade"] in {"A", "B", "C", "D", "F"}
    assert audit["trace_id"]
    assert audit["bill"]["provider_name"] == "NORTHWIND WIRELESS"
    assert audit["bill"]["total_amount"] == pytest.approx(157.86)
    assert audit["monthly_savings"] > 0
    assert audit["annual_savings"] == pytest.approx(audit["monthly_savings"] * 12, abs=0.01)
    assert audit["findings_count"] == len(audit["findings"])
    assert audit["line_items"], "line-item diff must be present"
    assert any(item["status"] == "savings" for item in audit["line_items"])

    categories = {finding["category"] for finding in audit["findings"]}
    assert {"billing_error", "duplicate_charge", "zombie_subscription", "better_rate"} <= categories
    better = next(finding for finding in audit["findings"] if finding["category"] == "better_rate")
    assert better["evidence"]["alternatives"]
    assert better["plan_id"]

    script = client.post(
        f"/api/v1/audits/{audit_id}/artifacts",
        json={"kind": "negotiation_script", "tone": "firm"},
        headers=user_headers,
    )
    assert script.status_code == 201
    body = script.json()["body"]
    assert "NORTHWIND WIRELESS" in body
    assert "Subject:" in body

    letter = client.post(
        f"/api/v1/audits/{audit_id}/artifacts",
        json={"kind": "cancellation_letter", "tone": "polite"},
        headers=user_headers,
    )
    assert letter.status_code == 201
    assert "cancel" in letter.json()["body"].lower()

    artifacts = client.get(f"/api/v1/audits/{audit_id}/artifacts", headers=user_headers)
    assert artifacts.status_code == 200
    assert len(artifacts.json()) == 2

    export = client.get(f"/api/v1/audits/{audit_id}/export", headers=user_headers)
    assert export.status_code == 200
    assert export.text.startswith("# BillSense audit")
    assert "## Findings" in export.text
    assert "attachment" in export.headers["content-disposition"]

    dashboard = client.get("/api/v1/dashboard", headers=user_headers)
    assert dashboard.status_code == 200
    stats = dashboard.json()["stats"]
    assert stats["bills_audited"] == 1
    assert stats["total_monthly_savings"] == pytest.approx(audit["monthly_savings"], abs=0.01)


@pytest.mark.parametrize(
    ("sample_id", "expected_category"),
    [
        ("metro_power", "utility"),
        ("shieldsure_auto", "insurance"),
        ("streambox", "subscription"),
    ],
)
def test_categories_produce_findings(client, pro_headers, sample_id, expected_category):
    response = client.post("/api/v1/bills/demo", json={"sample_id": sample_id}, headers=pro_headers)
    assert response.status_code == 202
    audit_id = response.json()["audit"]["id"]
    audit = client.get(f"/api/v1/audits/{audit_id}", headers=pro_headers).json()
    assert audit["bill"]["category"] == expected_category
    assert audit["findings_count"] >= 2
    assert audit["monthly_savings"] > 0


def test_signed_download_and_tamper_rejection(client, user_headers):
    created = client.post(
        "/api/v1/bills/demo", json={"sample_id": "streambox"}, headers=user_headers
    )
    assert created.status_code == 202
    signed_url = created.json()["bill"]["signed_url"]
    path = urlparse(signed_url).path + "?" + urlparse(signed_url).query
    download = client.get(path)
    assert download.status_code == 200
    assert b"STREAMBOX" in download.content

    tampered = client.get(path.replace("signature=", "signature=deadbeef"))
    assert tampered.status_code == 403


def test_audit_ownership_is_enforced(client, user_headers):
    created = client.post(
        "/api/v1/bills/demo", json={"sample_id": "metro_power"}, headers=user_headers
    )
    audit_id = created.json()["audit"]["id"]

    other = client.post(
        "/api/v1/auth/register",
        json={"email": "intruder@example.com", "password": "correct-horse-battery"},
    )
    other_headers = {"Authorization": f"Bearer {other.json()['access_token']}"}
    assert client.get(f"/api/v1/audits/{audit_id}", headers=other_headers).status_code == 404
    assert client.get(f"/api/v1/audits/{audit_id}/export", headers=other_headers).status_code == 404


def test_unsupported_upload_is_rejected(client, user_headers):
    empty = client.post(
        "/api/v1/bills",
        files={"file": ("bill.pdf", b"", "application/pdf")},
        headers=user_headers,
    )
    assert empty.status_code == 400
    unsupported = client.post(
        "/api/v1/bills",
        files={"file": ("bill.exe", b"not a bill", "application/x-msdownload")},
        headers=user_headers,
    )
    assert unsupported.status_code == 415
