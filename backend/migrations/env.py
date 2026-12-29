import os

from alembic import context
from sqlalchemy import create_engine

from app import models  # noqa: F401  registers the tables
from app.config import settings
from app.database import Base

engine = create_engine(os.environ.get("DATABASE_URL") or settings.database_url)
with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()
