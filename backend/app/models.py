"""Database tables. Money is DECIMAL(12,2), never a float, so totals are exact."""
import datetime as dt
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint, Date, DateTime, ForeignKey, Index, Numeric, String, UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Category(StrEnum):
    FOOD = "Food & Dining"
    TRANSPORT = "Transportation"
    SHOPPING = "Shopping"
    EDUCATION = "Education"
    ENTERTAINMENT = "Entertainment"
    PERSONAL = "Personal Care"
    OTHER = "Other Expenses"


class IncomeSource(StrEnum):
    POCKET_MONEY = "Pocket Money"
    JOB = "Part-time Job"
    SCHOLARSHIP = "Scholarship"
    OTHER = "Other Income"


class Frequency(StrEnum):
    WEEKLY = "weekly"
    MONTHLY = "monthly"
    YEARLY = "yearly"


Money = Numeric(12, 2)


class TimestampMixin:
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())


def owner() -> Mapped[int]:
    return mapped_column(ForeignKey("users.id", ondelete="CASCADE"))


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    # Bumped on password change, which signs out every other device.
    token_version: Mapped[int] = mapped_column(default=0)
    phone: Mapped[str] = mapped_column(String(20), default="")
    college: Mapped[str] = mapped_column(String(120), default="")
    course: Mapped[str] = mapped_column(String(120), default="")
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    alert_threshold: Mapped[int] = mapped_column(default=80)
    notify_budget: Mapped[bool] = mapped_column(default=True)
    notify_unusual: Mapped[bool] = mapped_column(default=True)
    notify_recurring: Mapped[bool] = mapped_column(default=True)
    notify_goals: Mapped[bool] = mapped_column(default=True)


class Income(TimestampMixin, Base):
    __tablename__ = "income"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_income_amount"),
        Index("ix_income_user_date", "user_id", "date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = owner()
    title: Mapped[str] = mapped_column(String(120))
    source: Mapped[str] = mapped_column(String(30))
    amount: Mapped[Decimal] = mapped_column(Money)
    date: Mapped[dt.date] = mapped_column(Date)
    notes: Mapped[str] = mapped_column(String(500), default="")


class RecurringExpense(TimestampMixin, Base):
    __tablename__ = "recurring_expenses"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_recurring_amount"),
        Index("ix_recurring_user_next", "user_id", "next_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = owner()
    title: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(30))
    amount: Mapped[Decimal] = mapped_column(Money)
    frequency: Mapped[str] = mapped_column(String(10))
    start_date: Mapped[dt.date] = mapped_column(Date)
    next_date: Mapped[dt.date] = mapped_column(Date)
    active: Mapped[bool] = mapped_column(default=True)


class Expense(TimestampMixin, Base):
    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_expense_amount"),
        Index("ix_expense_user_date", "user_id", "date"),
        Index("ix_expense_user_category_date", "user_id", "category", "date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = owner()
    recurring_id: Mapped[int | None] = mapped_column(ForeignKey("recurring_expenses.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(30))
    amount: Mapped[Decimal] = mapped_column(Money)
    date: Mapped[dt.date] = mapped_column(Date)
    notes: Mapped[str] = mapped_column(String(500), default="")


class MonthlyBudget(TimestampMixin, Base):
    __tablename__ = "monthly_budgets"
    __table_args__ = (
        UniqueConstraint("user_id", "month", name="uq_budget_user_month"),
        CheckConstraint("amount > 0", name="ck_budget_amount"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = owner()
    month: Mapped[dt.date] = mapped_column(Date)  # always the 1st of the month
    amount: Mapped[Decimal] = mapped_column(Money)
    categories: Mapped[list["CategoryBudget"]] = relationship(
        cascade="all, delete-orphan", passive_deletes=True, lazy="selectin"
    )


class CategoryBudget(Base):
    __tablename__ = "category_budgets"
    __table_args__ = (
        UniqueConstraint("budget_id", "category", name="uq_category_budget"),
        CheckConstraint("amount > 0", name="ck_category_budget_amount"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    budget_id: Mapped[int] = mapped_column(ForeignKey("monthly_budgets.id", ondelete="CASCADE"))
    category: Mapped[str] = mapped_column(String(30))
    amount: Mapped[Decimal] = mapped_column(Money)


class SavingsGoal(TimestampMixin, Base):
    __tablename__ = "savings_goals"
    __table_args__ = (
        CheckConstraint("target_amount > 0", name="ck_goal_target"),
        Index("ix_goal_user", "user_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = owner()
    name: Mapped[str] = mapped_column(String(80))
    target_amount: Mapped[Decimal] = mapped_column(Money)
    target_date: Mapped[dt.date | None] = mapped_column(Date)
    color: Mapped[str] = mapped_column(String(12), default="lavender")


class SavingsContribution(Base):
    """Money moved into (+) or out of (-) a goal. A goal's saved amount is the sum of these."""
    __tablename__ = "savings_contributions"
    __table_args__ = (
        CheckConstraint("amount <> 0", name="ck_contribution_amount"),
        Index("ix_contribution_user_date", "user_id", "date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = owner()
    goal_id: Mapped[int] = mapped_column(ForeignKey("savings_goals.id", ondelete="CASCADE"))
    amount: Mapped[Decimal] = mapped_column(Money)
    date: Mapped[dt.date] = mapped_column(Date)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now())


class LoginAttempt(Base):
    """Recent sign-in tries, used to block password guessing. Holds a hash, not the email or address."""
    __tablename__ = "login_attempts"
    __table_args__ = (Index("ix_login_attempt_key", "key"), Index("ix_login_attempt_created", "created_at"))

    id: Mapped[int] = mapped_column(primary_key=True)
    key: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime)
