from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from ..config import today
from ..deps import DB, CurrentUser, owned
from ..models import SavingsContribution, SavingsGoal, User
from ..schemas import ContributionIn, ContributionOut, GoalIn, GoalOut
from ..services.analytics import goal_list, totals
from ..services.money import format_money

router = APIRouter(prefix="/goals", tags=["Savings goals"])


@router.get("", response_model=list[GoalOut])
def list_goals(user: CurrentUser, db: DB):
    return goal_list(db, user.id)


@router.post("", response_model=GoalOut, status_code=201)
def add_goal(data: GoalIn, user: CurrentUser, db: DB):
    goal = SavingsGoal(user_id=user.id, **data.model_dump())
    db.add(goal)
    db.commit()
    return goal_list(db, user.id, goal.id)[0]


@router.put("/{goal_id}", response_model=GoalOut)
def edit_goal(goal_id: int, data: GoalIn, user: CurrentUser, db: DB):
    goal = owned(db, SavingsGoal, goal_id, user)
    for field, value in data.model_dump().items():
        setattr(goal, field, value)
    db.commit()
    return goal_list(db, user.id, goal_id)[0]


@router.delete("/{goal_id}", status_code=204)
def delete_goal(goal_id: int, user: CurrentUser, db: DB):
    """Its contributions go too, so the saved money returns to the available balance."""
    db.delete(owned(db, SavingsGoal, goal_id, user))
    db.commit()


@router.get("/{goal_id}/contributions", response_model=list[ContributionOut])
def history(goal_id: int, user: CurrentUser, db: DB):
    owned(db, SavingsGoal, goal_id, user)
    return db.scalars(
        select(SavingsContribution).where(SavingsContribution.goal_id == goal_id)
        .order_by(SavingsContribution.created_at.desc(), SavingsContribution.id.desc()).limit(50)
    ).all()


@router.post("/{goal_id}/contributions", response_model=GoalOut, status_code=201)
def move_money(goal_id: int, data: ContributionIn, user: CurrentUser, db: DB):
    owned(db, SavingsGoal, goal_id, user)
    # One at a time per student, so two quick clicks can't move the same money twice.
    db.execute(select(User.id).where(User.id == user.id).with_for_update())
    if data.kind == "add":
        limit, where = totals(db, user.id)["balance"], "available. Add income first or choose a smaller amount"
    else:
        limit, where = goal_list(db, user.id, goal_id)[0]["saved"], "in this goal"
    if data.amount > limit:
        raise HTTPException(400, f"You have {format_money(max(limit, 0), user.currency)} {where}.")
    signed = data.amount if data.kind == "add" else -data.amount
    db.add(SavingsContribution(user_id=user.id, goal_id=goal_id, amount=signed, date=today()))
    db.commit()
    return goal_list(db, user.id, goal_id)[0]
