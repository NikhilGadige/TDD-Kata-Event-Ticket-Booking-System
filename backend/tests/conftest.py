import os
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient

from booking.main import create_app
from booking.settings import Settings


ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "admin-test-password"
USER_PASSWORD = "attendee-test-password"


@pytest.fixture
def client():
    uri = os.getenv("TEST_MONGODB_URI", "mongodb://127.0.0.1:27017")
    database = f"ticket_kata_test_{uuid4().hex}"
    settings = Settings(
        mongo_uri=uri,
        database_name=database,
        jwt_secret="test-secret-long-enough-for-hs256",
        admin_email=ADMIN_EMAIL,
        admin_password=ADMIN_PASSWORD,
    )
    with MongoClient(uri, serverSelectionTimeoutMS=3000) as mongo:
        mongo.admin.command("ping")
        try:
            with TestClient(create_app(settings)) as test_client:
                yield test_client
        finally:
            mongo.drop_database(database)


def bearer(client, email, password):
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def admin(client):
    return bearer(client, ADMIN_EMAIL, ADMIN_PASSWORD)


@pytest.fixture
def attendee(client):
    email = "attendee@example.com"
    response = client.post("/api/auth/register", json={"email": email, "password": USER_PASSWORD})
    assert response.status_code == 201, response.text
    return bearer(client, email, USER_PASSWORD)


def event_data(**overrides):
    return {
        "code": "JAZZ-101",
        "name": "Evening Jazz",
        "venue": "Orchard Hall",
        "category": "concert",
        "starts_at": (datetime.now(UTC) + timedelta(days=15)).isoformat(),
        "ticket_price": 24.95,
        "seats_available": 5,
        **overrides,
    }


def create_event(client, admin, **overrides):
    response = client.post("/api/events", json=event_data(**overrides), headers=admin)
    assert response.status_code == 201, response.text
    return response.json()
