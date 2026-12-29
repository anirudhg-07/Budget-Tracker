import datetime as dt

from pydantic import BaseModel, Field


class TransactionFilters(BaseModel):
    """Search, date range and paging shared by the income and expense lists."""
    q: str = Field("", max_length=100)
    date_from: dt.date | None = None
    date_to: dt.date | None = None
    limit: int = Field(20, ge=1, le=100)
    offset: int = Field(0, ge=0)

    def where(self, model, user_id: int) -> list:
        rules = [model.user_id == user_id]
        if text := self.q.strip():
            rules.append(model.title.icontains(text, autoescape=True) | model.notes.icontains(text, autoescape=True))
        if self.date_from:
            rules.append(model.date >= self.date_from)
        if self.date_to:
            rules.append(model.date <= self.date_to)
        return rules

    def page(self, query, model):
        return query.order_by(model.date.desc(), model.id.desc()).limit(self.limit).offset(self.offset)
