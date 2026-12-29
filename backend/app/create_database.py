"""Creates the app's database on the server if it isn't there yet. Used by scripts/setup-online-db.sh."""
from sqlalchemy import create_engine, text

from .database import connect_args, url

if __name__ == "__main__":
    # An empty name connects to the server itself. (SQLAlchemy ignores None here and keeps the old name.)
    server = create_engine(url.set(database=""), connect_args=connect_args)
    name = server.dialect.identifier_preparer.quote_identifier(url.database)
    with server.begin() as connection:
        connection.execute(text(f"CREATE DATABASE IF NOT EXISTS {name} CHARACTER SET utf8mb4"))
