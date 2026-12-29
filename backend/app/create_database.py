"""Creates the app's database on the server if it isn't there yet. Used by scripts/setup-online-db.sh."""
from sqlalchemy import create_engine, text

from .database import connect_args, url

if __name__ == "__main__":
    server = create_engine(url.set(database=None), connect_args=connect_args)
    name = server.dialect.identifier_preparer.quote_identifier(url.database)
    with server.begin() as connection:
        connection.execute(text(f"CREATE DATABASE IF NOT EXISTS {name} CHARACTER SET utf8mb4"))
