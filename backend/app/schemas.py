"""Request and response shapes. All input validation lives here."""
import datetime as dt
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import (
    AfterValidator, BaseModel, ConfigDict, EmailStr, Field, PlainSerializer, StringConstraints, model_validator,
)

from .config import today
from .models import Category, Frequency, IncomeSource

Amount = Annotated[Decimal, Field(gt=0, le=Decimal("99999999.99"), decimal_places=2)]
MoneyOut = Annotated[Decimal, PlainSerializer(float, return_type=float)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Email = Annotated[EmailStr, Field(max_length=255), AfterValidator(lambda v: v.lower())]


def _password(value: str) -> str:
    if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
        raise ValueError("Use at least one letter and one number")
    return value


def _entry_date(value: dt.date) -> dt.date:
    # One day of slack for students whose clock is ahead of the server's.
    if value > today() + dt.timedelta(days=1):
        raise ValueError("Date can't be in the future")
    if value.year < 2000:
        raise ValueError("Date is too far in the past")
    return value


NewPassword = Annotated[str, Field(min_length=8, max_length=128), AfterValidator(_password)]
EntryDate = Annotated[dt.date, AfterValidator(_entry_date)]
Currency = Literal["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD"]
GoalColor = Literal["pink", "lavender", "purple", "peach", "mint"]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- accounts ---
class RegisterIn(BaseModel):
    name: Name
    email: Email
    password: NewPassword


class LoginIn(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class UserOut(Out):
    id: int
    name: str
    email: str
    phone: str
    college: str
    course: str
    currency: str
    alert_threshold: int
    notify_budget: bool
    notify_unusual: bool
    notify_recurring: bool
    notify_goals: bool
    created_at: dt.datetime


class UserUpdate(BaseModel):
    name: Name | None = None
    email: Email | None = None
    phone: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^(\+?[0-9 \-]{7,20})?$")] | None = None
    college: ShortText | None = None
    course: ShortText | None = None
    currency: Currency | None = None
    alert_threshold: int | None = Field(None, ge=50, le=95)
    notify_budget: bool | None = None
    notify_unusual: bool | None = None
    notify_recurring: bool | None = None
    notify_goals: bool | None = None


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: NewPassword


class PasswordConfirm(BaseModel):
    password: str = Field(min_length=1, max_length=128)


# --- income & expenses ---
class IncomeIn(BaseModel):
    title: Title
    source: IncomeSource
    amount: Amount
    date: EntryDate
    notes: Notes = ""


class IncomeOut(Out):
    id: int
    title: str
    source: str
    amount: MoneyOut
    date: dt.date
    notes: str


class ExpenseIn(BaseModel):
    title: Title
    category: Category
    amount: Amount
    date: EntryDate
    notes: Notes = ""


class ExpenseOut(Out):
    id: int
    title: str
    category: str
    amount: MoneyOut
    date: dt.date
    notes: str
    recurring_id: int | None


class IncomePage(BaseModel):
    items: list[IncomeOut]
    count: int
    total: MoneyOut
    by_source: dict[str, MoneyOut]


class ExpensePage(BaseModel):
    items: list[ExpenseOut]
    count: int
    total: MoneyOut


class RecurringIn(BaseModel):
    title: Title
    category: Category
    amount: Amount
    frequency: Frequency
    start_date: dt.date
    active: bool = True

    @model_validator(mode="after")
    def reasonable_start(self):
        # Stops a typo such as 2006 from creating hundreds of past expenses.
        if abs((self.start_date - today()).days) > 366:
            raise ValueError("Start date must be within a year of today")
        return self


class RecurringOut(Out):
    id: int
    title: str
    category: str
    amount: MoneyOut
    frequency: str
    start_date: dt.date
    next_date: dt.date
    active: bool


# --- budgets ---
class BudgetIn(BaseModel):
    amount: Amount
    categories: dict[Category, Amount] = {}

    @model_validator(mode="after")
    def categories_fit(self):
        if sum(self.categories.values()) > self.amount:
            raise ValueError("Category budgets add up to more than the overall budget")
        return self


# --- goals ---
class GoalIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    target_amount: Amount
    target_date: dt.date | None = None
    color: GoalColor = "lavender"


class ContributionIn(BaseModel):
    amount: Amount
    kind: Literal["add", "withdraw"] = "add"


class ContributionOut(Out):
    id: int
    amount: MoneyOut
    date: dt.date


class GoalOut(BaseModel):
    id: int
    name: str
    target_amount: MoneyOut
    target_date: dt.date | None
    color: str
    saved: MoneyOut
    remaining: MoneyOut
    percent: float
    monthly_needed: MoneyOut | None
