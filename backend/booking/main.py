from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pymongo import MongoClient

from booking import auth, events
from booking.settings import Settings


def create_app(settings: Settings | None = None):
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app):
        with MongoClient(settings.mongo_uri, tz_aware=True, serverSelectionTimeoutMS=5000) as mongo:
            mongo.admin.command("ping")
            app.state.db = mongo[settings.database_name]
            app.state.settings = settings
            auth.initialize_users(app.state.db, settings)
            events.initialize_events(app.state.db)
            yield

    app = FastAPI(title="Event Ticket Booking API", lifespan=lifespan)
    app.include_router(auth.router)
    app.include_router(events.router)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, error: RequestValidationError):
        details = [
            {"loc": issue["loc"], "msg": issue["msg"], "type": issue["type"]}
            for issue in error.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": details})

    return app
