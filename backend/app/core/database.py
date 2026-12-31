"""SQLAlchemy engine and session management (SQLite local, PostgreSQL-ready)."""
from __future__ import annotations

from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings


raw_db_url = settings.database_url
# SQLAlchemy 2.x requires 'postgresql://' instead of legacy 'postgres://'
if raw_db_url.startswith("postgres://"):
    raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)

connect_args = (
    {"check_same_thread": False} if raw_db_url.startswith("sqlite") else {}
)

engine = create_engine(
    raw_db_url,
    connect_args=connect_args,
    pool_pre_ping=True,
    future=True,
)

if raw_db_url.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def get_db():
    """Yield a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create all database tables if they do not exist."""
    from app.models import entities  # noqa: F401

    Base.metadata.create_all(bind=engine)
