from datetime import datetime, timedelta, timezone
from hashlib import sha256

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import HTTPException, Request, Response
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .config import ON_VERCEL, settings
from .models import LoginAttempt, User

COOKIE_NAME = "session"
_hasher = PasswordHasher()
# Checked when an email is unknown, so response time does not reveal which emails exist.
_DUMMY_HASH = _hasher.hash("no-such-user")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and password_hash is not None
    except (VerificationError, InvalidHashError):
        return False


def start_session(response: Response, user: User) -> None:
    expires = datetime.now(timezone.utc) + timedelta(days=settings.session_days)
    token = jwt.encode(
        {"sub": str(user.id), "ver": user.token_version, "exp": expires}, settings.secret_key, "HS256"
    )
    # HttpOnly: page scripts can't read it. SameSite=Lax: other sites can't post with it.
    response.set_cookie(
        COOKIE_NAME, token, max_age=settings.session_days * 86400,
        httponly=True, samesite="lax", secure=settings.cookie_secure,
    )


def end_session(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, httponly=True, samesite="lax", secure=settings.cookie_secure)


def read_session(token: str) -> tuple[int, int] | None:
    try:
        payload = jwt.decode(token, settings.secret_key, ["HS256"])
        return int(payload["sub"]), int(payload["ver"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


MAX_ATTEMPTS, WINDOW = 8, timedelta(minutes=15)


class LoginAttempts:
    """Blocks password guessing: 8 tries per email and address in 15 minutes.

    Kept in the database because online, each request may be handled by a different copy of the app.
    """

    def __init__(self, db: Session, request: Request, email: str):
        address = request.client.host if request.client else ""
        if ON_VERCEL:  # Vercel sets this header itself, so visitors can't fake it.
            address = request.headers.get("x-forwarded-for", address)
        self.db, self.key = db, sha256(f"{address}|{email}".encode()).hexdigest()

    def record(self) -> None:
        """Counted before the password is checked, so many guesses sent at once can't slip through."""
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        self.db.execute(delete(LoginAttempt).where(LoginAttempt.created_at < now - WINDOW))
        attempt = LoginAttempt(key=self.key, created_at=now)
        self.db.add(attempt)
        self.db.commit()
        count = self.db.scalar(select(func.count()).select_from(LoginAttempt).where(LoginAttempt.key == self.key))
        if count > MAX_ATTEMPTS:
            self.db.delete(attempt)
            self.db.commit()
            raise HTTPException(429, "Too many attempts. Please wait 15 minutes and try again.")

    def clear(self) -> None:
        self.db.execute(delete(LoginAttempt).where(LoginAttempt.key == self.key))
        self.db.commit()
