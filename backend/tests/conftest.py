import os
import uuid
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///./test_billsense.db")
os.environ.setdefault("WORKER_MODE", "inline")
os.environ.setdefault("JWT_SECRET", "test-secret")
os.environ.setdefault("SEED_ON_STARTUP", "true")
os.environ.setdefault("ALLOW_DEV_UPGRADE", "true")
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("LOG_LEVEL", "WARNING")

DB_PATH = Path(__file__).resolve().parent.parent / "test_billsense.db"
if DB_PATH.exists():
    DB_PATH.unlink()

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def user_headers(client):
    email = f"user-{uuid.uuid4().hex[:10]}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "correct-horse-battery", "full_name": "Test User"},
    )
    assert response.status_code == 201, response.text
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}", "email": email}


@pytest.fixture
def pro_headers(client, user_headers):
    response = client.post(
        "/api/v1/billing/checkout", json={"interval": "monthly"}, headers=user_headers
    )
    assert response.status_code == 200, response.text
    return user_headers


@pytest.fixture
def sample_audit(client, user_headers, sample_id="northwind_wireless"):
    response = client.post(
        "/api/v1/bills/demo", json={"sample_id": sample_id}, headers=user_headers
    )
    assert response.status_code == 202, response.text
    audit_id = response.json()["audit"]["id"]
    detail = client.get(f"/api/v1/audits/{audit_id}", headers=user_headers)
    assert detail.status_code == 200, detail.text
    return detail.json()
