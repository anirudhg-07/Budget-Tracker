import datetime as dt
import re
from typing import Annotated, TypeVar

from fastapi import Cookie, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .config import today
from .database import get_db
from .models import User
from .security import COOKIE_NAME, read_session
from .services.recurring import post_due_expenses

DB = Annotated[Session, Depends(get_db)]
T = TypeVar("T")


def current_user(db: DB, session: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None) -> User:
    claims = read_session(session) if session else None
    user = db.get(User, claims[0]) if claims else None
    if user is None or user.token_version != claims[1]:
        raise HTTPException(401, "Please log in to continue")
    # Recurring expenses are recorded as soon as the student next opens the app.
    post_due_expenses(db, user.id)
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def parse_month(month: str) -> dt.date:
    if not re.fullmatch(r"20\d\d-(0[1-9]|1[0-2])", month):
        raise HTTPException(422, "Month must look like 2026-01")
    return dt.date.fromisoformat(f"{month}-01")


def month_query(month: Annotated[str | None, Query()] = None) -> dt.date:
    return parse_month(month) if month else today().replace(day=1)


Month = Annotated[dt.date, Depends(month_query)]


def owned(db: Session, model: type[T], item_id: int, user: User) -> T:
    """Fetch a record only if it belongs to this user. Others' records look like they don't exist."""
    item = db.get(model, item_id)
    if item is None or item.user_id != user.id:
        raise HTTPException(404, "That record no longer exists")
    return item
