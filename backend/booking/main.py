from contextlib import asynccontextmanager

from fastapi import FastAPI
from pymongo import MongoClient

from booking.settings import Settings


def create_app(settings: Settings | None = None):
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app):
        with MongoClient(settings.mongo_uri, tz_aware=True, serverSelectionTimeoutMS=5000) as mongo:
            mongo.admin.command("ping")
            app.state.db = mongo[settings.database_name]
            app.state.settings = settings
            yield

    return FastAPI(title="Event Ticket Booking API", lifespan=lifespan)
