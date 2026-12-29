from fastapi import APIRouter, HTTPException, Response
from sqlalchemy.exc import IntegrityError

from ..deps import DB, CurrentUser
from ..schemas import PasswordChange, PasswordConfirm, UserOut, UserUpdate
from ..security import end_session, hash_password, start_session, verify_password

router = APIRouter(prefix="/users/me", tags=["Profile & settings"])


@router.patch("", response_model=UserOut)
def update_profile(data: UserUpdate, user: CurrentUser, db: DB):
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(user, field, value)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "Another account already uses this email") from None
    return user


@router.post("/password", status_code=204)
def change_password(data: PasswordChange, user: CurrentUser, response: Response, db: DB):
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(data.new_password)
    user.token_version += 1
    db.commit()
    start_session(response, user)


@router.post("/delete", status_code=204)
def delete_account(data: PasswordConfirm, user: CurrentUser, response: Response, db: DB):
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(400, "Password is incorrect")
    db.delete(user)
    db.commit()
    end_session(response)
