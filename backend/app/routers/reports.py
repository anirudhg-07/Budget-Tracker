import csv
import datetime as dt
import io
from typing import Annotated

from fastapi import APIRouter, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..deps import DB, CurrentUser, Month
from ..models import Expense, Income, SavingsContribution, SavingsGoal, User
from ..services.analytics import (
    budget_status, goal_list, grouped, monthly_series, monthly_summary, spending_by_category, totals,
)
from ..services.dates import month_range
from ..services.report_pdf import build_pdf
from ..services.serialize import jsonable_money

router = APIRouter(prefix="/reports", tags=["Reports"])


def report_data(db: Session, user: User, month: dt.date, months: int) -> dict:
    start, end = month_range(month)
    return {
        "month": month.strftime("%Y-%m"),
        "totals": totals(db, user.id, start, end),
        "income_by_source": [
            {"source": s, "amount": a}
            for s, a in sorted(grouped(db, Income.source, Income, user.id, start, end).items(), key=lambda kv: -kv[1])
        ],
        "by_category": [{"category": c, "amount": a} for c, a in spending_by_category(db, user.id, month).items()],
        "series": monthly_series(db, user.id, month, months),
        "goals": goal_list(db, user.id),
        "budget": budget_status(db, user, month),
        "summary": monthly_summary(db, user, month),
    }


def month_entries(db: Session, user: User, month: dt.date) -> list[tuple]:
    start, end = month_range(month)
    rows: list[tuple] = []
    for model, kind, label in ((Income, "Income", "source"), (Expense, "Expense", "category")):
        for r in db.scalars(select(model).where(model.user_id == user.id, model.date >= start, model.date < end)):
            rows.append((r.date, kind, r.title, getattr(r, label), r.amount, r.notes))
    saved = db.execute(
        select(SavingsContribution.date, SavingsGoal.name, SavingsContribution.amount).join(SavingsGoal)
        .where(SavingsContribution.user_id == user.id, SavingsContribution.date >= start, SavingsContribution.date < end)
    )
    rows += [(d, "Savings" if a > 0 else "Savings withdrawal", name, "Savings Goal", abs(a), "") for d, name, a in saved]
    return sorted(rows, key=lambda r: r[0])


@router.get("")
def report(user: CurrentUser, db: DB, month: Month, months: Annotated[int, Query(ge=3, le=12)] = 6):
    return jsonable_money(report_data(db, user, month, months))


def _download(content: bytes, media_type: str, filename: str) -> Response:
    return Response(content, media_type=media_type, headers={"Content-Disposition": f'attachment; filename="{filename}"'})


def _safe_cell(text: str) -> str:
    # A title such as "=SUM(...)" must open in Excel as text, not run as a formula.
    return f"'{text}" if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


@router.get("/csv")
def export_csv(user: CurrentUser, db: DB, month: Month):
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Date", "Type", "Title", "Category / Source", f"Amount ({user.currency})", "Notes"])
    for date, kind, title, label, amount, notes in month_entries(db, user, month):
        writer.writerow([date.isoformat(), kind, _safe_cell(title), label, f"{amount:.2f}", _safe_cell(notes)])
    # The BOM makes Excel read ₹ and other non-English text correctly.
    return _download(out.getvalue().encode("utf-8-sig"), "text/csv; charset=utf-8", f"budget-{month:%Y-%m}.csv")


@router.get("/pdf")
def export_pdf(user: CurrentUser, db: DB, month: Month):
    pdf = build_pdf(user, month, report_data(db, user, month, 6), month_entries(db, user, month))
    return _download(pdf, "application/pdf", f"budget-report-{month:%Y-%m}.pdf")
