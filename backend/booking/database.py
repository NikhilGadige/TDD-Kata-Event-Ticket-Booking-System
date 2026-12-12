from typing import Annotated, Any

from fastapi import Depends, Request
from pymongo.database import Database


def get_database(request: Request) -> Database[dict[str, Any]]:
    return request.app.state.db


BookingDatabase = Annotated[Database[dict[str, Any]], Depends(get_database)]
