"""Read-only Alembic checks against disposable SQLite, never the configured DB.

Reports exception type/line only because legacy migration files may contain
connection URLs. Run from a directory with no dotenv file.
"""
import os
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"

from alembic import command
from alembic.config import Config

backend = Path(__file__).resolve().parents[1]
config = Config(str(backend / "alembic.ini"))
config.set_main_option("script_location", str(backend / "migrations"))

if __name__ == "__main__":
    command.heads(config)
    try:
        command.current(config)
    except Exception as error:
        print(f"UNVERIFIED: Alembic current failed: {type(error).__name__}, line {getattr(error, 'lineno', 'unknown')}. No production database was accessed.")
        raise SystemExit(1) from None
    print("PASS: Alembic current completed against isolated SQLite.")
