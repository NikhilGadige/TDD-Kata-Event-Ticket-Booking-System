from datetime import UTC, datetime, timedelta

import jwt
import pytest

from conftest import create_event, event_data


def test_event_routes_require_valid_token(client, admin):
    moment = datetime.now(UTC) - timedelta(hours=1)
    expired = jwt.encode(
        {"sub": "111111111111111111111111", "exp": moment},
        "test-secret-long-enough-for-hs256", algorithm="HS256",
    )
    for path in ("/api/events", "/api/events/search"):
        assert client.get(path).status_code == 401
        assert client.get(path, headers={"Authorization": f"Bearer {expired}"}).status_code == 401
        assert client.get(path, headers=admin).status_code == 200


def test_attendees_cannot_manage_events(client, attendee):
    assert client.post("/api/events", json=event_data(), headers=attendee).status_code == 403
    path = "/api/events/111111111111111111111111"
    details = event_data()
    details.pop("seats_available")
    assert client.put(path, json=details, headers=attendee).status_code == 403
    assert client.delete(path, headers=attendee).status_code == 403
    assert client.post(f"{path}/add-seats", json={"seats": 2}, headers=attendee).status_code == 403


def test_admin_creates_updates_adds_seats_and_deletes_event(client, admin, attendee):
    event = create_event(client, admin)
    path = f"/api/events/{event['id']}"
    details = event_data(code="JAZZ-102", name="Late Night Jazz")
    details.pop("seats_available")
    update = client.put(path, json=details, headers=admin)
    assert update.status_code == 200
    assert update.json()["name"] == "Late Night Jazz"
    assert update.json()["id"] == event["id"]
    added = client.post(f"{path}/add-seats", json={"seats": 3}, headers=admin)
    assert added.status_code == 200
    assert added.json()["seats_available"] == 8
    assert client.delete(path, headers=admin).status_code == 204
    assert client.delete(path, headers=admin).status_code == 404
    assert client.get("/api/events", headers=attendee).json() == []


def test_event_code_is_unique_when_creating_and_updating(client, admin):
    first = create_event(client, admin)
    second = create_event(client, admin, code="SPORT-12")
    duplicate = client.post("/api/events", json=event_data(code=" jazz-101 "), headers=admin)
    assert duplicate.status_code == 409
    assert "code" in duplicate.json()["detail"].lower()
    details = event_data(code=first["code"])
    details.pop("seats_available")
    assert client.put(f"/api/events/{second['id']}", json=details, headers=admin).status_code == 409
    assert {event["code"] for event in client.get("/api/events", headers=admin).json()} == {"JAZZ-101", "SPORT-12"}


def test_lists_upcoming_and_filters_by_all_supported_fields(client, admin, attendee):
    now = datetime.now(UTC)
    first = create_event(client, admin, starts_at=(now + timedelta(days=7)).isoformat())
    second = create_event(
        client, admin, code="SPORT-12", name="Evening Derby", venue="Orchard Stadium",
        category="sports", ticket_price=40, starts_at=(now + timedelta(days=4)).isoformat(),
    )
    create_event(client, admin, code="OLD-12", starts_at=(now - timedelta(days=2)).isoformat())
    assert [item["id"] for item in client.get("/api/events", headers=attendee).json()] == [second["id"], first["id"]]
    params = {
        "name": "JAZZ", "venue": "hall", "category": "Concert",
        "min_price": 24.95, "max_price": 24.95,
        "date_from": first["starts_at"][:10], "date_to": first["starts_at"][:10],
    }
    result = client.get("/api/events/search", headers=attendee, params=params)
    assert result.status_code == 200
    assert [item["id"] for item in result.json()] == [first["id"]]
    assert client.get("/api/events/search", headers=attendee, params={"name": ".*"}).json() == []


def test_admin_can_manage_past_events_without_exposing_them_to_attendees(client, admin, attendee):
    event = create_event(client, admin, starts_at=(datetime.now(UTC) - timedelta(days=2)).isoformat())
    path = "/api/events?include_past=true"
    assert client.get("/api/events", headers=admin).json() == []
    assert client.get(path, headers=attendee).status_code == 403
    assert [item["id"] for item in client.get(path, headers=admin).json()] == [event["id"]]
    assert client.delete(f"/api/events/{event['id']}", headers=admin).status_code == 204
    assert client.get(path, headers=admin).json() == []


@pytest.mark.parametrize("params", [
    {"min_price": 8, "max_price": 2},
    {"date_from": "2099-04-01", "date_to": "2099-03-01"},
    {"min_price": -1},
])
def test_search_rejects_invalid_ranges(client, attendee, params):
    assert client.get("/api/events/search", headers=attendee, params=params).status_code == 422


def test_validation_preserves_seat_inventory(client, admin):
    event = create_event(client, admin)
    for seats in (0, -1, True, "2", 1.5):
        response = client.post(f"/api/events/{event['id']}/add-seats", json={"seats": seats}, headers=admin)
        assert response.status_code == 422
    response = client.post("/api/events", json=event_data(ticket_price=5.555), headers=admin)
    assert response.status_code == 422
    assert client.get("/api/events", headers=admin).json()[0]["seats_available"] == 5
