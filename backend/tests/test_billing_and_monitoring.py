import hashlib
import hmac
import json
import time

from app.config import settings


def test_free_audit_quota_and_upgrade(client, user_headers):
    first = client.post(
        "/api/v1/bills/demo", json={"sample_id": "northwind_wireless"}, headers=user_headers
    )
    assert first.status_code == 202

    blocked = client.post(
        "/api/v1/bills/demo", json={"sample_id": "metro_power"}, headers=user_headers
    )
    assert blocked.status_code == 402
    error = blocked.json()["detail"]
    assert error["code"] == "free_audit_exhausted"
    assert error["upgrade_url"] == "/pricing"

    status_before = client.get("/api/v1/billing/status", headers=user_headers).json()
    assert status_before["tier"] == "free"
    assert status_before["free_audits_remaining"] == 0

    checkout = client.post(
        "/api/v1/billing/checkout", json={"interval": "annual"}, headers=user_headers
    )
    assert checkout.status_code == 200
    assert checkout.json()["mode"] == "mock"

    status_after = client.get("/api/v1/billing/status", headers=user_headers).json()
    assert status_after["tier"] == "pro"
    assert status_after["monitoring_enabled"] is True
    assert status_after["subscription_renews_at"]

    allowed = client.post(
        "/api/v1/bills/demo", json={"sample_id": "metro_power"}, headers=user_headers
    )
    assert allowed.status_code == 202


def test_monitoring_requires_pro_and_creates_alerts(client, pro_headers):
    free = client.post(
        "/api/v1/auth/register",
        json={"email": "free-monitor@example.com", "password": "correct-horse-battery"},
    )
    free_headers = {"Authorization": f"Bearer {free.json()['access_token']}"}
    denied = client.post("/api/v1/monitoring/toggle", json={"enabled": True}, headers=free_headers)
    assert denied.status_code == 402

    created = client.post(
        "/api/v1/bills/demo", json={"sample_id": "northwind_wireless"}, headers=pro_headers
    )
    assert created.status_code == 202

    enabled = client.post("/api/v1/monitoring/toggle", json={"enabled": True}, headers=pro_headers)
    assert enabled.status_code == 200
    assert enabled.json()["enabled"] is True

    scan = client.post("/api/v1/monitoring/scan", headers=pro_headers)
    assert scan.status_code == 202

    listed = client.get("/api/v1/monitoring/alerts?unread_only=true", headers=pro_headers)
    assert listed.status_code == 200
    alerts = listed.json()
    assert len(alerts) >= 1
    alert_id = alerts[0]["id"]
    read = client.post(
        f"/api/v1/monitoring/alerts/{alert_id}/read", json={"read": True}, headers=pro_headers
    )
    assert read.status_code == 200
    assert read.json()["read"] is True

    bill_id = client.get("/api/v1/bills", headers=pro_headers).json()[0]["id"]
    deleted = client.delete(f"/api/v1/bills/{bill_id}", headers=pro_headers)
    assert deleted.status_code == 204
    remaining = client.get("/api/v1/monitoring/alerts", headers=pro_headers).json()
    assert remaining == []


def test_stripe_webhook_signature_and_upgrade(client, monkeypatch):
    monkeypatch.setattr(settings, "stripe_webhook_secret", "whsec_test_secret")
    email = "webhook-user@example.com"
    registered = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "correct-horse-battery"}
    )
    user_id = registered.json()["user"]["id"]
    payload = json.dumps(
        {
            "type": "checkout.session.completed",
            "data": {"object": {"client_reference_id": user_id, "customer": "cus_test_123"}},
        }
    ).encode()

    invalid = client.post(
        "/api/v1/billing/webhook", content=payload, headers={"stripe-signature": "t=1,v1=bad"}
    )
    assert invalid.status_code == 400

    timestamp = int(time.time())
    signature = hmac.new(
        b"whsec_test_secret", f"{timestamp}.".encode() + payload, hashlib.sha256
    ).hexdigest()
    valid = client.post(
        "/api/v1/billing/webhook",
        content=payload,
        headers={"stripe-signature": f"t={timestamp},v1={signature}"},
    )
    assert valid.status_code == 200
    token = registered.json()["access_token"]
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).json()
    assert me["tier"] == "pro"
