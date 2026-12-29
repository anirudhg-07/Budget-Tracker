import calendar
import datetime as dt


def add_months(day: dt.date, months: int) -> dt.date:
    """31 Jan + 1 month = 28/29 Feb."""
    index = day.year * 12 + day.month - 1 + months
    year, month = divmod(index, 12)
    return dt.date(year, month + 1, min(day.day, calendar.monthrange(year, month + 1)[1]))


def month_range(month: dt.date) -> tuple[dt.date, dt.date]:
    """First day of the month and first day of the next one."""
    return month.replace(day=1), add_months(month.replace(day=1), 1)


def days_in_month(month: dt.date) -> int:
    return calendar.monthrange(month.year, month.month)[1]
