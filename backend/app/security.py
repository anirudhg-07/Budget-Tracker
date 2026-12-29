import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import HTTPException, Response

from .config import settings
from .models import User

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


class LoginLimiter:
    """Blocks password guessing: 8 failures per email and address in 15 minutes. In memory, per process."""

    def __init__(self, limit: int = 8, window: int = 900):
        self.limit, self.window = limit, window
        self.failures: dict[str, list[float]] = defaultdict(list)

    def check(self, key: str) -> None:
        cutoff = time.monotonic() - self.window
        recent = [t for t in self.failures.pop(key, []) if t > cutoff]
        if recent:
            self.failures[key] = recent
        if len(recent) >= self.limit:
            raise HTTPException(429, "Too many attempts. Please wait 15 minutes and try again.")

    def fail(self, key: str) -> None:
        self.failures[key].append(time.monotonic())

    def reset(self, key: str) -> None:
        self.failures.pop(key, None)


login_limiter = LoginLimiter()
