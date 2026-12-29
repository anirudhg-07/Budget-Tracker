import datetime as dt

from fastapi import APIRouter, Depends
from sqlalchemy.exc import IntegrityError
from typing import Annotated

from ..deps import DB, CurrentUser, parse_month
from ..models import CategoryBudget, MonthlyBudget, User
from ..schemas import BudgetIn
from ..services.advice import recommend_budget
from ..services.analytics import budget_status, find_budget
from ..services.dates import add_months
from ..services.serialize import jsonable_money

router = APIRouter(prefix="/budgets", tags=["Budgets"])
PathMonth = Annotated[dt.date, Depends(parse_month)]


def _limits(budget: MonthlyBudget | None) -> dict | None:
    return budget and {"amount": budget.amount, "categories": {c.category: c.amount for c in budget.categories}}


def _view(db, user: User, month: dt.date) -> dict:
    return jsonable_money({
        "month": month.strftime("%Y-%m"),
        "budget": budget_status(db, user, month),
        "previous": _limits(find_budget(db, user.id, add_months(month, -1))),
        "recommendation": recommend_budget(db, user, month),
    })


@router.get("/{month}")
def get_budget(month: PathMonth, user: CurrentUser, db: DB):
    return _view(db, user, month)


@router.put("/{month}")
def save_budget(month: PathMonth, data: BudgetIn, user: CurrentUser, db: DB):
    budget = find_budget(db, user.id, month)
    if budget is None:
        db.add(MonthlyBudget(user_id=user.id, month=month, amount=data.amount))
        try:
            db.commit()
        except IntegrityError:  # another tab created it a moment ago
            db.rollback()
        budget = find_budget(db, user.id, month)
    budget.amount = data.amount
    existing = {c.category: c for c in budget.categories}
    for category, amount in data.categories.items():
        if category in existing:
            existing.pop(category).amount = amount
        else:
            budget.categories.append(CategoryBudget(category=category, amount=amount))
    for removed in existing.values():
        budget.categories.remove(removed)
    db.commit()
    return _view(db, user, month)


@router.delete("/{month}", status_code=204)
def delete_budget(month: PathMonth, user: CurrentUser, db: DB):
    if budget := find_budget(db, user.id, month):
        db.delete(budget)
        db.commit()
