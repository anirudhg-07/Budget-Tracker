import ssl
from collections.abc import Iterator

import certifi
from sqlalchemy import URL, create_engine, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings

LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}
# Hosts such as TiDB Cloud hand out strings that point at a system database. App data never goes there.
SYSTEM_DATABASES = {None, "", "sys", "mysql", "information_schema", "performance_schema"}
DEFAULT_DATABASE = "student_budget"


def connection_settings(address: str) -> tuple[URL, dict]:
    """Accept the connection string a host gives you (mysql://...), and always encrypt online connections."""
    url = make_url(address.strip()).set(drivername="mysql+pymysql", query={"charset": "utf8mb4"})
    if url.database in SYSTEM_DATABASES:
        url = url.set(database=DEFAULT_DATABASE)
    # Without these, a stalled network connection would wait forever.
    timeouts = {"connect_timeout": 10, "read_timeout": 30, "write_timeout": 30}
    if url.host in LOCAL_HOSTS:
        return url, timeouts
    return url, {**timeouts, "ssl": ssl.create_default_context(cafile=certifi.where())}


url, connect_args = connection_settings(settings.database_url)
engine = create_engine(
    url,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_recycle=300,
    isolation_level="READ COMMITTED",
)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db
