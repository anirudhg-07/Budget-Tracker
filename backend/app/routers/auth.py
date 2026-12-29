from fastapi import APIRouter, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..deps import DB, CurrentUser
from ..models import User
from ..schemas import LoginIn, RegisterIn, UserOut
from ..security import end_session, hash_password, login_limiter, start_session, verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserOut, status_code=201)
def register(data: RegisterIn, response: Response, db: DB):
    user = User(name=data.name, email=data.email, password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "An account with this email already exists") from None
    db.refresh(user)
    start_session(response, user)
    return user


@router.post("/login", response_model=UserOut)
def login(data: LoginIn, request: Request, response: Response, db: DB):
    key = f"{request.client.host if request.client else ''}|{data.email}"
    login_limiter.check(key)
    user = db.scalar(select(User).where(User.email == data.email))
    if not verify_password(data.password, user.password_hash if user else None):
        login_limiter.fail(key)
        raise HTTPException(400, "Email or password is incorrect")
    login_limiter.reset(key)
    start_session(response, user)
    return user


@router.post("/logout", status_code=204)
def logout(response: Response):
    end_session(response)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user
