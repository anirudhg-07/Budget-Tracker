"""Smart alerts and budget recommendations."""
import datetime as dt
from decimal import ROUND_UP, Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import today
from ..models import Category, Expense, Income, RecurringExpense, User
from .analytics import budget_status, goal_list, grouped, spending_by_category, total
from .dates import add_months, days_in_month, month_range
from .money import ZERO, format_money

# Used only until a student has a month of real spending to learn from.
STARTER_SPLIT = {
    Category.FOOD: 30, Category.TRANSPORT: 15, Category.EDUCATION: 20, Category.SHOPPING: 10,
    Category.ENTERTAINMENT: 10, Category.PERSONAL: 7, Category.OTHER: 8,
}


def smart_alerts(db: Session, user: User) -> list[dict]:
    now = today()
    month = now.replace(day=1)
    alerts: list[dict] = []

    def money(value: Decimal) -> str:
        return format_money(value, user.currency)

    def add(level: str, title: str, message: str, link: str) -> None:
        alerts.append({"level": level, "title": title, "message": message, "link": link})

    if user.notify_budget and (budget := budget_status(db, user, month)):
        for name, link, line in [("Monthly budget", "/budgets", budget)] + [
            (c["category"], "/budgets", c) for c in budget["categories"]
        ]:
            if line["status"] == "over":
                add("danger", f"{name} is over", f"You are {money(-line['remaining'])} past your {money(line['amount'])} limit.", link)
            elif line["status"] == "warning":
                add("warning", f"{name} is {line['percent']:.0f}% used", f"{money(line['remaining'])} left until the month ends.", link)
        # Early in the month one purchase would skew the forecast.
        if budget["status"] == "ok" and now.day >= 7:
            forecast = budget["spent"] / now.day * days_in_month(now)
            if forecast > budget["amount"]:
                add("warning", "Spending a little fast", f"At this pace you'll reach {money(forecast.quantize(Decimal(1)))} by month end. Your budget is {money(budget['amount'])}.", "/budgets")

    if user.notify_unusual:
        past = grouped(db, Expense.category, Expense, user.id, add_months(month, -3), month)
        first = db.scalar(select(Expense.date).where(Expense.user_id == user.id).order_by(Expense.date).limit(1))
        if past and first:
            months = min(max((month.year - first.year) * 12 + month.month - first.month, 1), 3)
            for category, spent in spending_by_category(db, user.id, month).items():
                usual = past.get(category, ZERO) / months
                if usual and spent > usual * Decimal("1.4"):
                    add("info", f"{category} is higher than usual", f"{money(spent)} so far. You usually spend about {money(usual.quantize(Decimal(1)))} a month.", "/expenses")

    if user.notify_recurring:
        upcoming = db.scalars(select(RecurringExpense).where(
            RecurringExpense.user_id == user.id, RecurringExpense.active,
            RecurringExpense.next_date <= now + dt.timedelta(days=3),
        ).order_by(RecurringExpense.next_date))
        for rule in upcoming:
            days = (rule.next_date - now).days
            add("info", f"{rule.title} is due {'tomorrow' if days == 1 else f'in {days} days'}", f"{money(rule.amount)} will be added to {rule.category}.", "/expenses?tab=recurring")

    if user.notify_goals:
        for goal in goal_list(db, user.id):
            if not goal["remaining"]:
                add("success", f"{goal['name']} is fully funded", f"You saved all {money(goal['target_amount'])}.", "/goals")
            elif goal["target_date"] and goal["target_date"] <= now + dt.timedelta(days=14):
                when = "has passed" if goal["target_date"] < now else "is close"
                add("warning", f"{goal['name']}: target date {when}", f"{money(goal['remaining'])} still to save.", "/goals")

    order = {"danger": 0, "warning": 1, "info": 2, "success": 3}
    return sorted(alerts, key=lambda a: order[a["level"]])


def recommend_budget(db: Session, user: User, month: dt.date) -> dict | None:
    """Suggest limits from the last three full months, or from income when there is no history."""
    def round_up(value: Decimal) -> Decimal:
        return (value / 50).quantize(Decimal(1), ROUND_UP) * 50

    start = add_months(month, -3)
    history = grouped(db, Expense.category, Expense, user.id, start, month)
    income_now = total(db, Income, user.id, *month_range(month))
    past_income = total(db, Income, user.id, start, month)

    if history:
        first = db.scalar(select(Expense.date).where(Expense.user_id == user.id, Expense.date >= start).order_by(Expense.date).limit(1))
        months = (month.year - first.year) * 12 + month.month - first.month
        amounts = {c.value: history.get(c.value, ZERO) / months for c in Category}
        income = income_now or past_income / months
        spending = sum(amounts.values())
        basis = f"Based on your average spending over the last {months} month{'s' if months > 1 else ''}"
        ceiling = income * Decimal("0.8")
        if income and spending > ceiling:
            amounts = {c: a * ceiling / spending for c, a in amounts.items()}
            basis += ", trimmed so you can still save 20% of your income"
    elif income_now:
        spendable = income_now * Decimal("0.8")
        amounts = {c.value: spendable * share / 100 for c, share in STARTER_SPLIT.items()}
        basis = "A starter plan that uses 80% of this month's income and saves 20%"
    else:
        return None

    categories = {c: round_up(a) for c, a in amounts.items() if a}
    return {"amount": sum(categories.values()), "categories": categories, "basis": basis + "."}
