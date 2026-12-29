"""All the sums behind the dashboard, budgets and reports. Every figure comes from the database."""
import datetime as dt
from decimal import Decimal

from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session

from ..config import today
from ..models import Category, Expense, Income, MonthlyBudget, SavingsContribution, SavingsGoal, User
from .dates import add_months, days_in_month, month_range
from .money import ZERO, format_money


def total(db: Session, model, user_id: int, start: dt.date | None = None, end: dt.date | None = None) -> Decimal:
    query = select(func.coalesce(func.sum(model.amount), 0)).where(model.user_id == user_id)
    if start:
        query = query.where(model.date >= start)
    if end:
        query = query.where(model.date < end)
    return Decimal(db.scalar(query))


def totals(db: Session, user_id: int, start: dt.date | None = None, end: dt.date | None = None) -> dict:
    income = total(db, Income, user_id, start, end)
    expenses = total(db, Expense, user_id, start, end)
    savings = total(db, SavingsContribution, user_id, start, end)
    return {"income": income, "expenses": expenses, "savings": savings, "balance": income - expenses - savings}


def grouped(db: Session, column, model, user_id: int, start: dt.date, end: dt.date) -> dict[str, Decimal]:
    rows = db.execute(
        select(column, func.sum(model.amount))
        .where(model.user_id == user_id, model.date >= start, model.date < end)
        .group_by(column)
    )
    return {key: Decimal(value) for key, value in rows}


def spending_by_category(db: Session, user_id: int, month: dt.date) -> dict[str, Decimal]:
    found = grouped(db, Expense.category, Expense, user_id, *month_range(month))
    return {c.value: found.get(c.value, ZERO) for c in Category}


def daily_spending(db: Session, user_id: int, month: dt.date) -> list[dict]:
    found = grouped(db, Expense.date, Expense, user_id, *month_range(month))
    days = (month.replace(day=d) for d in range(1, days_in_month(month) + 1))
    return [{"date": day, "amount": found.get(day, ZERO)} for day in days]


def monthly_series(db: Session, user_id: int, last_month: dt.date, months: int) -> list[dict]:
    first, end = add_months(last_month, 1 - months), add_months(last_month, 1)

    def by_month(model) -> dict[tuple[int, int], Decimal]:
        year, month = extract("year", model.date), extract("month", model.date)
        rows = db.execute(
            select(year, month, func.sum(model.amount))
            .where(model.user_id == user_id, model.date >= first, model.date < end)
            .group_by(year, month)
        )
        return {(int(y), int(m)): Decimal(v) for y, m, v in rows}

    income, expenses, savings = by_month(Income), by_month(Expense), by_month(SavingsContribution)
    result = []
    for i in range(months):
        month = add_months(first, i)
        key = (month.year, month.month)
        result.append({
            "month": month.strftime("%Y-%m"),
            "income": income.get(key, ZERO), "expenses": expenses.get(key, ZERO), "savings": savings.get(key, ZERO),
        })
    return result


def find_budget(db: Session, user_id: int, month: dt.date) -> MonthlyBudget | None:
    return db.scalar(select(MonthlyBudget).where(MonthlyBudget.user_id == user_id, MonthlyBudget.month == month))


def _status(spent: Decimal, amount: Decimal, threshold: int) -> str:
    if spent > amount:
        return "over"
    return "warning" if spent * 100 >= amount * threshold else "ok"


def _line(spent: Decimal, amount: Decimal, threshold: int) -> dict:
    return {
        "amount": amount, "spent": spent, "remaining": amount - spent,
        "percent": round(float(spent / amount * 100), 1), "status": _status(spent, amount, threshold),
    }


def budget_status(db: Session, user: User, month: dt.date) -> dict | None:
    budget = find_budget(db, user.id, month)
    if budget is None:
        return None
    spent = spending_by_category(db, user.id, month)
    limits = {c.category: c.amount for c in budget.categories}
    return {
        **_line(sum(spent.values(), ZERO), budget.amount, user.alert_threshold),
        "categories": [
            {"category": c.value, **_line(spent[c], limits[c], user.alert_threshold)} for c in Category if c in limits
        ],
        "unbudgeted": [{"category": c.value, "spent": spent[c]} for c in Category if c not in limits and spent[c]],
    }


def goal_list(db: Session, user_id: int, goal_id: int | None = None) -> list[dict]:
    query = (
        select(SavingsGoal, func.coalesce(func.sum(SavingsContribution.amount), 0))
        .outerjoin(SavingsContribution, SavingsContribution.goal_id == SavingsGoal.id)
        .where(SavingsGoal.user_id == user_id)
        .group_by(SavingsGoal.id)
        .order_by(SavingsGoal.id)
    )
    if goal_id is not None:
        query = query.where(SavingsGoal.id == goal_id)
    now, result = today(), []
    for goal, saved in db.execute(query):
        saved = Decimal(saved)
        remaining = max(goal.target_amount - saved, ZERO)
        needed = None
        if goal.target_date and goal.target_date > now and remaining:
            months = max((goal.target_date.year - now.year) * 12 + goal.target_date.month - now.month, 1)
            needed = (remaining / months).quantize(Decimal("0.01"))
        result.append({
            "id": goal.id, "name": goal.name, "target_amount": goal.target_amount, "target_date": goal.target_date,
            "color": goal.color, "saved": saved, "remaining": remaining,
            "percent": min(round(float(saved / goal.target_amount * 100), 1), 100.0), "monthly_needed": needed,
        })
    return result


def monthly_summary(db: Session, user: User, month: dt.date) -> list[str]:
    """A few plain sentences about the month."""
    start, end = month_range(month)
    now, prev = totals(db, user.id, start, end), totals(db, user.id, add_months(start, -1), start)
    if not now["income"] and not now["expenses"]:
        return []

    def money(value: Decimal) -> str:
        return format_money(value, user.currency)

    lines = []
    left = now["income"] - now["expenses"]
    if now["income"]:
        if left >= 0:
            lines.append(f"You spent {money(now['expenses'])} of the {money(now['income'])} you received, leaving {money(left)}.")
        else:
            lines.append(f"You spent {money(-left)} more than the {money(now['income'])} you received.")
    else:
        lines.append(f"You spent {money(now['expenses'])} and recorded no income.")

    if now["expenses"]:
        category, amount = max(spending_by_category(db, user.id, month).items(), key=lambda kv: kv[1])
        lines.append(f"{category} was your biggest category: {money(amount)}, {amount / now['expenses'] * 100:.0f}% of spending.")
    # A part-finished month can't be compared fairly with a full one.
    if prev["expenses"] and end <= today():
        change = (now["expenses"] - prev["expenses"]) / prev["expenses"] * 100
        if abs(change) >= 1:
            lines.append(f"Spending was {abs(change):.0f}% {'higher' if change > 0 else 'lower'} than the month before.")
    if now["savings"] > 0 and now["income"]:
        # More than 100% means older money was moved into a goal, so a share of this month's income means nothing.
        share = f", {now['savings'] / now['income'] * 100:.0f}% of your income" if now["savings"] <= now["income"] else ""
        lines.append(f"You saved {money(now['savings'])}{share}.")
    return lines
