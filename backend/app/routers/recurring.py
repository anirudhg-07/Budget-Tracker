import datetime as dt

from fastapi import APIRouter
from sqlalchemy import func, select

from ..config import today
from ..deps import DB, CurrentUser, owned
from ..models import Expense, RecurringExpense
from ..schemas import RecurringIn, RecurringOut
from ..services.recurring import next_on_or_after, post_due_expenses

router = APIRouter(prefix="/recurring", tags=["Recurring expenses"])


@router.get("", response_model=list[RecurringOut])
def list_recurring(user: CurrentUser, db: DB):
    return db.scalars(
        select(RecurringExpense).where(RecurringExpense.user_id == user.id)
        .order_by(RecurringExpense.active.desc(), RecurringExpense.next_date)
    ).all()


@router.post("", response_model=RecurringOut, status_code=201)
def add_recurring(data: RecurringIn, user: CurrentUser, db: DB):
    rule = RecurringExpense(user_id=user.id, next_date=data.start_date, **data.model_dump())
    db.add(rule)
    db.commit()
    post_due_expenses(db, user.id)
    return rule


@router.put("/{rule_id}", response_model=RecurringOut)
def edit_recurring(rule_id: int, data: RecurringIn, user: CurrentUser, db: DB):
    rule = owned(db, RecurringExpense, rule_id, user)
    schedule_changed = (rule.start_date, rule.frequency) != (data.start_date, data.frequency)
    resumed = data.active and not rule.active
    for field, value in data.model_dump().items():
        setattr(rule, field, value)
    if schedule_changed or resumed:
        # Continue after the last recorded payment. A paused rule never back-fills the gap.
        last = db.scalar(select(func.max(Expense.date)).where(Expense.recurring_id == rule.id))
        earliest = last + dt.timedelta(days=1) if last else data.start_date
        if resumed or last:
            earliest = max(earliest, today())
        rule.next_date = next_on_or_after(data.start_date, data.frequency, earliest)
    db.commit()
    post_due_expenses(db, user.id)
    return rule


@router.delete("/{rule_id}", status_code=204)
def delete_recurring(rule_id: int, user: CurrentUser, db: DB):
    db.delete(owned(db, RecurringExpense, rule_id, user))
    db.commit()
