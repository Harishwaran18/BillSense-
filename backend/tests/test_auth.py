def test_register_login_and_me(client):
    email = "flow-user@example.com"
    register = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "correct-horse-battery", "full_name": "Flow User"},
    )
    assert register.status_code == 201
    body = register.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == email
    assert body["user"]["tier"] == "free"
    assert body["user"]["free_audits_remaining"] == 1

    duplicate = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "correct-horse-battery"},
    )
    assert duplicate.status_code == 409

    wrong = client.post("/api/v1/auth/login", json={"email": email, "password": "bad-password"})
    assert wrong.status_code == 401

    login = client.post(
        "/api/v1/auth/login", json={"email": email, "password": "correct-horse-battery"}
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["full_name"] == "Flow User"

    update = client.patch("/api/v1/auth/me", json={"full_name": "Renamed"}, headers=headers)
    assert update.status_code == 200
    assert update.json()["full_name"] == "Renamed"


def test_protected_routes_require_auth(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/dashboard").status_code == 401
    assert client.get("/api/v1/audits").status_code == 401


def test_demo_session_creates_disposable_user(client):
    response = client.post("/api/v1/auth/demo")
    assert response.status_code == 201
    assert response.json()["user"]["email"].startswith("demo-")
    assert response.json()["user"]["tier"] == "free"
