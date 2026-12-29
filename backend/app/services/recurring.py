import datetime as dt

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import today
from ..models import Expense, Frequency, RecurringExpense
from .dates import add_months


def occurrence(start: dt.date, frequency: str, n: int) -> dt.date:
    # Always counted from the start date, so "the 31st" doesn't drift to the 28th after February.
    if frequency == Frequency.WEEKLY:
        return start + dt.timedelta(weeks=n)
    return add_months(start, n * (12 if frequency == Frequency.YEARLY else 1))


def next_on_or_after(start: dt.date, frequency: str, day: dt.date) -> dt.date:
    n = 0
    while (when := occurrence(start, frequency, n)) < day:
        n += 1
    return when


def post_due_expenses(db: Session, user_id: int) -> None:
    now = today()
    due = select(RecurringExpense).where(
        RecurringExpense.user_id == user_id, RecurringExpense.active, RecurringExpense.next_date <= now
    )
    if db.scalar(due.with_only_columns(RecurringExpense.id).limit(1)) is None:
        return
    # Row lock: two requests arriving together must not record the same payment twice.
    for rule in db.scalars(due.with_for_update()):
        while rule.next_date <= now:
            db.add(Expense(
                user_id=user_id, recurring_id=rule.id, title=rule.title, category=rule.category,
                amount=rule.amount, date=rule.next_date, notes="Added automatically",
            ))
            rule.next_date = next_on_or_after(rule.start_date, rule.frequency, rule.next_date + dt.timedelta(days=1))
    db.commit()
