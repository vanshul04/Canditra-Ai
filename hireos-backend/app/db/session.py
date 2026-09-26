"""Async SQLAlchemy session factory."""
from typing import Dict

from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


def _async_url(url: str) -> str:
    """Ensure Postgres URLs use the asyncpg driver."""
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+asyncpg://", 1)
    if url.startswith("postgresql://") and not url.startswith("postgresql+asyncpg://"):
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url

def _sync_url(url: str) -> str:
    """Convert async DB URL to its sync counterpart (for seed / create_all)."""
    if url.startswith("postgresql+asyncpg"):
        return url.replace("+asyncpg", "")
    if url.startswith("sqlite+aiosqlite"):
        return url.replace("+aiosqlite", "")
    # Handle render raw postgres URL just in case
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url

ASYNC_DB_URL = _async_url(settings.DATABASE_URL)

engine_kwargs: Dict[str, object] = {"echo": settings.DEBUG, "future": True}
if "postgres" in ASYNC_DB_URL:
    engine_kwargs.update(
        pool_size=settings.DATABASE_POOL_SIZE,
        max_overflow=settings.DATABASE_MAX_OVERFLOW,
    )

engine = create_async_engine(ASYNC_DB_URL, **engine_kwargs)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

# Synchronous engine/session for scripts (seed, create_all) where async is unnecessary.
_sync_engine = create_engine(
    _sync_url(settings.DATABASE_URL),
    connect_args={"check_same_thread": False} if "sqlite" in settings.DATABASE_URL else {},
    echo=settings.DEBUG,
    future=True,
)

SessionLocal = sessionmaker(
    bind=_sync_engine,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)


async def init_db():
    """Create all tables on startup (SQLite and PostgreSQL)."""
    # Import all models so their tables are registered on Base.metadata
    from app.models import user_v2  # noqa: F401
    from app.models import job       # noqa: F401
    from app.models import candidate # noqa: F401
    from app.models import interview # noqa: F401
    from app.models import assessment # noqa: F401
    from app.models import employee  # noqa: F401
    from app.models import payroll   # noqa: F401
    from app.models import agent_trace # noqa: F401
    from app.models import realtime_interview # noqa: F401
    from app.models import assessment_v2 # noqa: F401

    Base.metadata.create_all(bind=_sync_engine, checkfirst=True)
    
    # Safe incremental column additions for SQLite
    if "sqlite" in settings.DATABASE_URL:
        import sqlite3
        try:
            conn = sqlite3.connect("hireos.db")
            cursor = conn.cursor()
            cols = [
                ("candidates", "github_url", "VARCHAR"),
                ("candidates", "github_data", "JSON"),
                ("candidates", "interview_report", "JSON"),
                ("candidates", "workflow_status", "VARCHAR DEFAULT 'pending'"),
                ("assessment_submissions", "code_execution_results", "JSON"),
                ("realtime_interview_sessions", "interviewer_type", "VARCHAR DEFAULT 'MIXED'"),
                ("realtime_interview_sessions", "interviewer_persona", "VARCHAR DEFAULT 'Sarah - AI HR Manager'"),
                ("realtime_interview_sessions", "avatar_provider", "VARCHAR DEFAULT 'AnimatedAvatarProvider'"),
                ("realtime_interview_sessions", "current_stage", "VARCHAR DEFAULT 'INTRODUCTION'"),
                ("realtime_interview_sessions", "session_state_json", "JSON"),
                ("realtime_interview_sessions", "proctoring_config_json", "JSON"),
                ("realtime_interview_sessions", "recruiter_notes", "TEXT"),
            ]
            for table, col, col_type in cols:
                try:
                    cursor.execute(f"ALTER TABLE {table} ADD COLUMN {col} {col_type};")
                except Exception:
                    pass
            conn.commit()
            conn.close()
        except Exception as e:
            print("DB Column Migration notice:", e)

    print("Database initialized — all tables created")


class Base(DeclarativeBase):
    pass
