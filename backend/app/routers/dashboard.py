from fastapi import APIRouter
from sqlalchemy import select

from ..deps import DB, CurrentUser, Month
from ..models import Expense, Income
from ..services.advice import smart_alerts
from ..services.analytics import (
    budget_status, daily_spending, goal_list, monthly_series, monthly_summary, spending_by_category, totals,
)
from ..services.dates import month_range
from ..services.serialize import jsonable_money

router = APIRouter(tags=["Dashboard"])


@router.get("/dashboard")
def dashboard(user: CurrentUser, db: DB, month: Month):
    start, end = month_range(month)

    def recent(model, kind: str, label: str) -> list[dict]:
        rows = db.scalars(
            select(model).where(model.user_id == user.id, model.date >= start, model.date < end)
            .order_by(model.date.desc(), model.id.desc()).limit(6)
        )
        return [{"id": r.id, "kind": kind, "title": r.title, "label": getattr(r, label), "amount": r.amount, "date": r.date, "created": r.created_at} for r in rows]

    transactions = recent(Income, "income", "source") + recent(Expense, "expense", "category")
    transactions.sort(key=lambda t: (t["date"], t["created"]), reverse=True)
    return jsonable_money({
        "month": month.strftime("%Y-%m"),
        "totals": totals(db, user.id),
        "month_totals": totals(db, user.id, start, end),
        "by_category": [{"category": c, "amount": a} for c, a in spending_by_category(db, user.id, month).items()],
        "daily": daily_spending(db, user.id, month),
        "series": monthly_series(db, user.id, month, 6),
        "recent": transactions[:6],
        "goals": goal_list(db, user.id),
        "budget": budget_status(db, user, month),
        "summary": monthly_summary(db, user, month),
    })


@router.get("/alerts")
def alerts(user: CurrentUser, db: DB):
    return smart_alerts(db, user)
