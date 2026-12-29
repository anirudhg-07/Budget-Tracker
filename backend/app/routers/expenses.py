from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from ..deps import DB, CurrentUser, Month, owned
from ..filters import TransactionFilters
from ..models import Category, Expense
from ..schemas import ExpenseIn, ExpenseOut, ExpensePage
from ..services.analytics import daily_spending

router = APIRouter(prefix="/expenses", tags=["Expenses"])


@router.get("", response_model=ExpensePage)
def list_expenses(user: CurrentUser, db: DB, filters: Annotated[TransactionFilters, Query()], category: Category | None = None):
    where = filters.where(Expense, user.id)
    if category:
        where.append(Expense.category == category)
    count, total = db.execute(select(func.count(), func.coalesce(func.sum(Expense.amount), 0)).where(*where)).one()
    return {"items": db.scalars(filters.page(select(Expense).where(*where), Expense)).all(), "count": count, "total": total}


@router.get("/daily")
def daily(user: CurrentUser, db: DB, month: Month):
    return [{"date": d["date"], "amount": float(d["amount"])} for d in daily_spending(db, user.id, month)]


@router.post("", response_model=ExpenseOut, status_code=201)
def add_expense(data: ExpenseIn, user: CurrentUser, db: DB):
    item = Expense(user_id=user.id, **data.model_dump())
    db.add(item)
    db.commit()
    return item


@router.put("/{item_id}", response_model=ExpenseOut)
def edit_expense(item_id: int, data: ExpenseIn, user: CurrentUser, db: DB):
    item = owned(db, Expense, item_id, user)
    for field, value in data.model_dump().items():
        setattr(item, field, value)
    db.commit()
    return item


@router.delete("/{item_id}", status_code=204)
def delete_expense(item_id: int, user: CurrentUser, db: DB):
    db.delete(owned(db, Expense, item_id, user))
    db.commit()
