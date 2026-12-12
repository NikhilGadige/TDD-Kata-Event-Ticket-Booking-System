import re
from datetime import UTC, date, datetime, time
from decimal import Decimal
from typing import Annotated

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints, field_validator
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from booking.auth import AdminUser, SignedInUser, require_admin
from booking.database import BookingDatabase

router = APIRouter(prefix="/api/events", tags=["Events"])
MAX_SEATS = 2_147_483_647
Amount = Annotated[Decimal, Field(ge=0, le=1_000_000, decimal_places=2)]
PositiveSeats = Annotated[int, Field(strict=True, ge=1, le=MAX_SEATS)]
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
ShortLabel = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class EventDetails(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: ShortLabel
    name: Label
    venue: Label
    category: ShortLabel
    starts_at: AwareDatetime
    ticket_price: Amount

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value):
        return value.upper()

    @field_validator("category")
    @classmethod
    def normalize_category(cls, value):
        return value.casefold()


class NewEvent(EventDetails):
    seats_available: int = Field(strict=True, ge=0, le=MAX_SEATS)


class Event(BaseModel):
    id: str
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: float
    seats_available: int


class SeatAddition(BaseModel):
    model_config = ConfigDict(extra="forbid")
    seats: PositiveSeats


class EventSearch(BaseModel):
    name: Label | None = None
    venue: Label | None = None
    category: ShortLabel | None = None
    date_from: date | AwareDatetime | None = None
    date_to: date | AwareDatetime | None = None
    min_price: Amount | None = None
    max_price: Amount | None = None


def initialize_events(db):
    db.events.create_index("code", unique=True)
    db.events.create_index([("deleted", 1), ("starts_at", 1), ("_id", 1)])


def identify(value, resource):
    if not ObjectId.is_valid(value):
        raise HTTPException(404, f"{resource} not found.")
    return ObjectId(value)


def event_filter(event_id):
    return {"_id": identify(event_id, "Event"), "deleted": False}


def event_response(document):
    if document is None:
        raise HTTPException(404, "Event not found.")
    return Event(
        id=str(document["_id"]), ticket_price=document["price_cents"] / 100, **document,
    )


def cents(amount):
    return int(amount * 100)


def event_values(body):
    return {
        **body.model_dump(exclude={"ticket_price", "seats_available"}),
        "price_cents": cents(body.ticket_price),
    }


def date_boundary(value, clock_time):
    if isinstance(value, datetime):
        return value
    return datetime.combine(value, clock_time, tzinfo=UTC)


def search_filter(params):
    starts_at = {"$gt": datetime.now(UTC)}
    criteria = {"deleted": False, "starts_at": starts_at}
    if params.date_from:
        starts_at["$gte"] = date_boundary(params.date_from, time.min)
    if params.date_to:
        starts_at["$lte"] = date_boundary(params.date_to, time.max)
    if "$gte" in starts_at and "$lte" in starts_at and starts_at["$gte"] > starts_at["$lte"]:
        raise HTTPException(422, "The start of the date range must be on or before its end.")

    if params.min_price is not None and params.max_price is not None and params.min_price > params.max_price:
        raise HTTPException(422, "The minimum ticket price must be at most the maximum price.")
    prices = {
        operator: cents(value)
        for operator, value in (("$gte", params.min_price), ("$lte", params.max_price))
        if value is not None
    }
    if prices:
        criteria["price_cents"] = prices
    if params.category:
        criteria["category"] = params.category.casefold()
    for field in ("name", "venue"):
        if value := getattr(params, field):
            criteria[field] = {"$regex": re.escape(value), "$options": "i"}
    return criteria


def matching_events(db, criteria):
    records = db.events.find(
        criteria, {"bookings": 0},
    ).sort([("starts_at", 1), ("_id", 1)])
    return [event_response(document) for document in records]


@router.get("")
def list_events(db: BookingDatabase, user: SignedInUser, include_past: bool = False) -> list[Event]:
    if include_past:
        require_admin(user)
        return matching_events(db, {"deleted": False})
    return matching_events(db, search_filter(EventSearch()))


@router.get("/search")
def search_events(db: BookingDatabase, _user: SignedInUser, params: Annotated[EventSearch, Query()]) -> list[Event]:
    return matching_events(db, search_filter(params))


@router.post("", status_code=201)
def create_event(body: NewEvent, db: BookingDatabase, _admin: AdminUser) -> Event:
    document = {
        **event_values(body), "seats_available": body.seats_available,
        "capacity": body.seats_available, "deleted": False, "bookings": [],
    }
    try:
        db.events.insert_one(document)
    except DuplicateKeyError as error:
        raise HTTPException(409, "This event code is already in use.") from error
    return event_response(document)


@router.put("/{event_id}")
def update_event(event_id: str, body: EventDetails, db: BookingDatabase, _admin: AdminUser) -> Event:
    try:
        document = db.events.find_one_and_update(
            event_filter(event_id), {"$set": event_values(body)},
            projection={"bookings": 0}, return_document=ReturnDocument.AFTER,
        )
    except DuplicateKeyError as error:
        raise HTTPException(409, "This event code is already in use.") from error
    return event_response(document)


@router.delete("/{event_id}", status_code=204)
def delete_event(event_id: str, db: BookingDatabase, _admin: AdminUser) -> Response:
    result = db.events.update_one(event_filter(event_id), {"$set": {"deleted": True}})
    if not result.matched_count:
        raise HTTPException(404, "Event not found.")
    return Response(status_code=204)


@router.post("/{event_id}/add-seats")
def add_seats(event_id: str, body: SeatAddition, db: BookingDatabase, _admin: AdminUser) -> Event:
    events = db.events
    identity = event_filter(event_id)
    document = events.find_one_and_update(
        {**identity, "capacity": {"$lte": MAX_SEATS - body.seats}},
        {"$inc": {"seats_available": body.seats, "capacity": body.seats}},
        projection={"bookings": 0}, return_document=ReturnDocument.AFTER,
    )
    if document is None and events.find_one(identity, {"_id": 1}):
        raise HTTPException(409, "Adding these seats would exceed the maximum event capacity.")
    return event_response(document)
