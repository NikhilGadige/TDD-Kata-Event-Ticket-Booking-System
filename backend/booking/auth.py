from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

import jwt
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, EmailStr, Field, TypeAdapter
from pymongo.errors import DuplicateKeyError
from booking.database import BookingDatabase

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
bearer = HTTPBearer(auto_error=False)
password_hash = PasswordHash.recommended()
dummy_hash = password_hash.hash("unused-placeholder-password")


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Registration(Credentials):
    password: str = Field(min_length=8, max_length=128)


class User(BaseModel):
    id: str
    email: EmailStr
    role: Literal["admin", "attendee"]


class Session(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: User


def public_user(document):
    return User(id=str(document["_id"]), email=document["email"], role=document["role"])


def initialize_users(db, settings):
    db.users.create_index("email", unique=True)
    if not settings.admin_email:
        return
    credentials = Registration(
        email=TypeAdapter(EmailStr).validate_python(settings.admin_email),
        password=settings.admin_password,
    )
    email = credentials.email.casefold()
    try:
        db.users.update_one(
            {"email": email},
            {"$setOnInsert": {"password_hash": password_hash.hash(credentials.password), "role": "admin"}},
            upsert=True,
        )
    except DuplicateKeyError:
        # A concurrent startup can insert the account first.
        pass
    if db.users.find_one({"email": email, "role": "admin"}) is None:
        raise RuntimeError("The configured administrator email belongs to an attendee.")


def unauthorized(detail):
    return HTTPException(401, detail, headers={"WWW-Authenticate": "Bearer"})


def current_user(
    request: Request,
    db: BookingDatabase,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    if credentials is None:
        raise unauthorized("Sign in to continue.")
    try:
        claims = jwt.decode(
            credentials.credentials, request.app.state.settings.jwt_secret,
            algorithms=["HS256"], options={"require": ["exp", "sub"]},
        )
        if not ObjectId.is_valid(claims["sub"]):
            raise jwt.InvalidTokenError()
    except jwt.InvalidTokenError as error:
        raise unauthorized("Invalid or expired session.") from error
    document = db.users.find_one({"_id": ObjectId(claims["sub"])})
    if document is None:
        raise unauthorized("Invalid or expired session.")
    return public_user(document)


SignedInUser = Annotated[User, Depends(current_user)]


def require_admin(user: SignedInUser) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Administrator access is required.")
    return user


AdminUser = Annotated[User, Depends(require_admin)]


@router.post("/register", status_code=201)
def register(body: Registration, db: BookingDatabase) -> User:
    users = db.users
    document = {
        "email": body.email.casefold(),
        "password_hash": password_hash.hash(body.password),
        "role": "attendee",
    }
    try:
        users.insert_one(document)
    except DuplicateKeyError as error:
        raise HTTPException(409, "An account already exists for this email.") from error
    return public_user(document)


@router.post("/login")
def login(body: Credentials, request: Request, db: BookingDatabase) -> Session:
    document = db.users.find_one({"email": body.email.casefold()})
    stored_hash = document["password_hash"] if document else dummy_hash
    if not password_hash.verify(body.password, stored_hash) or document is None:
        raise unauthorized("Invalid email or password.")
    user = public_user(document)
    now = datetime.now(UTC)
    token = jwt.encode(
        {"sub": user.id, "iat": now, "exp": now + timedelta(hours=2)},
        request.app.state.settings.jwt_secret, algorithm="HS256",
    )
    return Session(access_token=token, user=user)
