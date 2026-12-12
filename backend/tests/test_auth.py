import jwt

from conftest import ADMIN_EMAIL, ADMIN_PASSWORD, USER_PASSWORD


def test_register_then_login_issues_signed_attendee_token(client):
    registration = client.post("/api/auth/register", json={
        "email": "Person@Example.com", "password": USER_PASSWORD,
    })
    assert registration.status_code == 201
    assert registration.json()["email"] == "person@example.com"
    assert registration.json()["role"] == "attendee"
    assert "password_hash" not in registration.json()
    login = client.post("/api/auth/login", json={
        "email": "person@example.com", "password": USER_PASSWORD,
    })
    assert login.status_code == 200
    assert login.json()["token_type"] == "bearer"
    claims = jwt.decode(
        login.json()["access_token"], "test-secret-long-enough-for-hs256",
        algorithms=["HS256"], options={"require": ["exp", "sub"]},
    )
    assert claims["sub"] == registration.json()["id"]


def test_duplicate_registration_is_case_insensitive(client):
    payload = {"email": "first@example.com", "password": USER_PASSWORD}
    assert client.post("/api/auth/register", json=payload).status_code == 201
    payload["email"] = "First@example.com"
    assert client.post("/api/auth/register", json=payload).status_code == 409


def test_invalid_registration_and_credentials(client):
    assert client.post("/api/auth/register", json={"email": "broken", "password": "x"}).status_code == 422
    for email in (ADMIN_EMAIL, "missing@example.com"):
        response = client.post("/api/auth/login", json={"email": email, "password": "wrong"})
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid email or password."


def test_admin_is_bootstrapped_and_registration_cannot_set_role(client):
    login = client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "admin"
    response = client.post("/api/auth/register", json={
        "email": "person@example.com", "password": USER_PASSWORD, "role": "admin",
    })
    assert response.status_code == 422
