from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from ..deps import DB, CurrentUser, owned
from ..filters import TransactionFilters
from ..models import Income, IncomeSource
from ..schemas import IncomeIn, IncomeOut, IncomePage

router = APIRouter(prefix="/income", tags=["Income"])


@router.get("", response_model=IncomePage)
def list_income(user: CurrentUser, db: DB, filters: Annotated[TransactionFilters, Query()], source: IncomeSource | None = None):
    where = filters.where(Income, user.id)
    if source:
        where.append(Income.source == source)
    by_source = dict(db.execute(select(Income.source, func.sum(Income.amount)).where(*where).group_by(Income.source)).all())
    return {
        "items": db.scalars(filters.page(select(Income).where(*where), Income)).all(),
        "count": db.scalar(select(func.count()).select_from(Income).where(*where)),
        "total": sum(by_source.values()), "by_source": by_source,
    }


@router.post("", response_model=IncomeOut, status_code=201)
def add_income(data: IncomeIn, user: CurrentUser, db: DB):
    item = Income(user_id=user.id, **data.model_dump())
    db.add(item)
    db.commit()
    return item


@router.put("/{item_id}", response_model=IncomeOut)
def edit_income(item_id: int, data: IncomeIn, user: CurrentUser, db: DB):
    item = owned(db, Income, item_id, user)
    for field, value in data.model_dump().items():
        setattr(item, field, value)
    db.commit()
    return item


@router.delete("/{item_id}", status_code=204)
def delete_income(item_id: int, user: CurrentUser, db: DB):
    db.delete(owned(db, Income, item_id, user))
    db.commit()
