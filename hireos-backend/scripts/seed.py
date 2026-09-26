"""Seed script — creates initial admin user and sample data.
Run: python scripts/seed.py
"""
import asyncio, sys
sys.path.insert(0, ".")

from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from app.core.config import settings
from app.core.security import hash_password
from app.db.session import Base
from app.models.user_v2 import User, UserRole


async def seed():
    engine = create_async_engine(settings.DATABASE_URL, echo=False)
    async with engine.begin() as conn:
        # Only create the user table (avoid DB-specific types used by other models)
        await conn.run_sync(User.__table__.create, checkfirst=True)

    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with Session() as db:
        admin = User(
            email="admin@hireos.ai",
            full_name="HireOS Admin",
            hashed_password=hash_password("Admin@123"),
            role=UserRole.admin,
            is_active=True,
            is_verified=True,
        )
        db.add(admin)
        await db.commit()
    await engine.dispose()
    print("Database seeded! Admin: admin@hireos.ai / Admin@123")

if __name__ == "__main__":
    asyncio.run(seed())
