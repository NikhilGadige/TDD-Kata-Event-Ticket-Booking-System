from datetime import UTC, datetime
from typing import Literal

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict
from pymongo import ReturnDocument

from booking.auth import SignedInUser
from booking.events import PositiveSeats, event_filter, identify

router = APIRouter(prefix="/api", tags=["Bookings"])
FUTURE_EVENT = {"$expr": {"$gt": ["$starts_at", "$$NOW"]}}


class TicketRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tickets: PositiveSeats


class Booking(BaseModel):
    id: str
    user_id: str
    event_id: str
    event_name: str
    event_venue: str
    event_starts_at: datetime
    tickets: int
    total_price: float
    booked_at: datetime
    status: Literal["confirmed", "cancelled"]
    can_cancel: bool


def initialize_bookings(db):
    db.events.create_index("bookings.user_id", sparse=True)
    db.events.create_index("bookings._id", sparse=True)


def booking_response(event, booking):
    return Booking(
        id=str(booking["_id"]), user_id=str(booking["user_id"]), event_id=str(event["_id"]),
        event_name=booking["event_name"], event_venue=booking["event_venue"],
        event_starts_at=event["starts_at"], tickets=booking["tickets"],
        total_price=booking["total_cents"] / 100, booked_at=booking["booked_at"],
        status=booking["status"],
        can_cancel=booking["status"] == "confirmed" and event["starts_at"] > datetime.now(UTC),
    )


def selected_booking(booking_id):
    return {"starts_at": 1, "bookings": {"$elemMatch": {"_id": booking_id}}}


@router.post("/events/{event_id}/book", status_code=201)
def book_event(event_id: str, body: TicketRequest, request: Request, user: SignedInUser) -> Booking:
    events = request.app.state.db.events
    identity = event_filter(event_id)
    booking_id = ObjectId()
    tickets = body.tickets
    booking = {
        "_id": booking_id, "user_id": ObjectId(user.id), "tickets": tickets,
        "event_name": "$name", "event_venue": "$venue",
        "total_cents": {"$multiply": ["$price_cents", tickets]},
        "booked_at": "$$NOW", "status": "confirmed",
    }
    updated = events.find_one_and_update(
        {**identity, **FUTURE_EVENT, "seats_available": {"$gte": tickets}},
        [{"$set": {
            "seats_available": {"$subtract": ["$seats_available", tickets]},
            "bookings": {"$concatArrays": ["$bookings", [booking]]},
        }}],
        projection=selected_booking(booking_id), return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        event = events.find_one(identity, {"starts_at": 1})
        if event is None:
            raise HTTPException(404, "Event not found.")
        if event["starts_at"] <= datetime.now(UTC):
            raise HTTPException(409, "This event has already started.")
        raise HTTPException(409, "There are not enough seats available.")
    return booking_response(updated, updated["bookings"][0])


@router.get("/bookings/me")
def my_bookings(request: Request, user: SignedInUser) -> list[Booking]:
    owner = {"bookings.user_id": ObjectId(user.id)}
    records = request.app.state.db.events.aggregate([
        {"$match": owner},
        {"$project": {"bookings": 1, "starts_at": 1}},
        {"$unwind": "$bookings"},
        {"$match": owner},
        {"$sort": {"bookings.booked_at": -1, "bookings._id": -1}},
    ])
    return [booking_response(event, event["bookings"]) for event in records]


@router.post("/bookings/{booking_id}/cancel")
def cancel_booking(booking_id: str, request: Request, user: SignedInUser) -> Booking:
    events = request.app.state.db.events
    identity = identify(booking_id, "Booking")
    event = events.find_one({"bookings._id": identity}, selected_booking(identity))
    if event is None:
        raise HTTPException(404, "Booking not found.")
    booking = event["bookings"][0]
    if booking["user_id"] != ObjectId(user.id):
        raise HTTPException(403, "Only the booking owner can cancel this reservation.")
    updated = events.find_one_and_update(
        {
            "_id": event["_id"], **FUTURE_EVENT,
            "bookings": {"$elemMatch": {"_id": identity, "status": "confirmed"}},
        },
        {"$inc": {"seats_available": booking["tickets"]}, "$set": {"bookings.$.status": "cancelled"}},
        projection=selected_booking(identity), return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        current = events.find_one({"_id": event["_id"]}, selected_booking(identity))
        if current["bookings"][0]["status"] == "cancelled":
            raise HTTPException(409, "This booking has already been cancelled.")
        raise HTTPException(409, "Bookings can only be cancelled before the event starts.")
    return booking_response(updated, updated["bookings"][0])
