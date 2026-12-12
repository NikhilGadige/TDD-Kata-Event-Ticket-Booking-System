from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest

from conftest import USER_PASSWORD, bearer, create_event, event_data


def book(client, attendee, event, tickets):
    return client.post(f"/api/events/{event['id']}/book", json={"tickets": tickets}, headers=attendee)


def available(client, attendee):
    return client.get("/api/events", headers=attendee).json()[0]["seats_available"]


def my_bookings(client, attendee):
    response = client.get("/api/bookings/me", headers=attendee)
    assert response.status_code == 200, response.text
    return response.json()


def change_event(client, admin, event, **overrides):
    body = event_data(**overrides)
    body.pop("seats_available")
    response = client.put(f"/api/events/{event['id']}", json=body, headers=admin)
    assert response.status_code == 200, response.text


def test_booking_api_requires_authentication(client):
    assert client.get("/api/bookings/me").status_code == 401
    assert client.post("/api/events/invalid/book", json={"tickets": 1}).status_code == 401
    assert client.post("/api/bookings/invalid/cancel").status_code == 401


def test_books_tickets_and_keeps_the_original_price(client, admin, attendee):
    event = create_event(client, admin)
    result = book(client, attendee, event, 2)
    assert result.status_code == 201, result.text
    booking = result.json()
    assert booking["event_id"] == event["id"]
    assert booking["user_id"]
    assert booking["tickets"] == 2
    assert booking["total_price"] == 49.90
    assert booking["status"] == "confirmed"
    assert booking["booked_at"]
    assert available(client, attendee) == 3
    change_event(client, admin, event, ticket_price=35, name="Renamed event")
    history = my_bookings(client, attendee)
    assert history[0]["total_price"] == 49.90
    assert history[0]["event_name"] == "Evening Jazz"


@pytest.mark.parametrize("tickets", [0, -3, 1.5, 2.0, "2", True])
def test_invalid_ticket_count_leaves_inventory_and_history_intact(client, admin, attendee, tickets):
    event = create_event(client, admin)
    assert book(client, attendee, event, tickets).status_code == 422
    assert available(client, attendee) == 5
    assert not my_bookings(client, attendee)


def test_rejects_excess_tickets_and_events_that_started(client, admin, attendee):
    event = create_event(client, admin)
    response = book(client, attendee, event, 6)
    assert response.status_code == 409
    assert "seats" in response.json()["detail"].lower()
    assert available(client, attendee) == 5
    past = create_event(
        client, admin, code="PAST", starts_at=(datetime.now(UTC) - timedelta(days=1)).isoformat(),
    )
    assert book(client, attendee, past, 1).status_code == 409
    assert not my_bookings(client, attendee)


def test_only_owner_can_cancel_and_tickets_return_once(client, admin, attendee):
    event = create_event(client, admin)
    booking = book(client, attendee, event, 2).json()
    path = f"/api/bookings/{booking['id']}/cancel"
    email = "second@example.com"
    assert client.post("/api/auth/register", json={"email": email, "password": USER_PASSWORD}).status_code == 201
    other = bearer(client, email, USER_PASSWORD)
    assert not my_bookings(client, other)
    assert client.post(path, headers=other).status_code == 403
    assert client.post(path, headers=admin).status_code == 403
    assert available(client, attendee) == 3
    cancelled = client.post(path, headers=attendee)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert not cancelled.json()["can_cancel"]
    assert client.post(path, headers=attendee).status_code == 409
    assert available(client, attendee) == 5
    assert my_bookings(client, attendee)[0]["status"] == "cancelled"


def test_cannot_cancel_after_event_starts(client, admin, attendee):
    event = create_event(client, admin)
    booking = book(client, attendee, event, 2).json()
    change_event(client, admin, event, starts_at=(datetime.now(UTC) - timedelta(days=1)).isoformat())
    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=attendee).status_code == 409
    history = my_bookings(client, attendee)
    assert history[0]["status"] == "confirmed"
    assert not history[0]["can_cancel"]


def test_deleting_an_event_preserves_existing_booking_records(client, admin, attendee):
    event = create_event(client, admin)
    booking = book(client, attendee, event, 2).json()
    assert client.delete(f"/api/events/{event['id']}", headers=admin).status_code == 204
    assert book(client, attendee, event, 1).status_code == 404
    assert my_bookings(client, attendee)[0]["id"] == booking["id"]
    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=attendee).status_code == 200


def test_concurrent_booking_and_cancellation_keep_stock_consistent(client, admin, attendee):
    event = create_event(client, admin, seats_available=1)
    with ThreadPoolExecutor(max_workers=4) as pool:
        bookings = list(pool.map(lambda _: book(client, attendee, event, 1), range(4)))
        assert sorted(result.status_code for result in bookings) == [201, 409, 409, 409]
        assert available(client, attendee) == 0
        history = my_bookings(client, attendee)
        assert len(history) == 1
        path = f"/api/bookings/{history[0]['id']}/cancel"
        cancellations = list(pool.map(lambda _: client.post(path, headers=attendee), range(4)))
    assert sorted(result.status_code for result in cancellations) == [200, 409, 409, 409]
    assert available(client, attendee) == 1
