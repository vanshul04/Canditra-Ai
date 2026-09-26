"""
Migration: Add Candidate Portal columns to the candidates table.
Run once:  python migrate_portal.py
Safe to re-run — uses ADD COLUMN which is a no-op in SQLite if the column exists.
"""
import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "hireos.db")

COLUMNS = [
    ("portal_password_hash", "TEXT"),
    ("portal_status",        "TEXT DEFAULT 'none'"),
    ("attempt_count",        "INTEGER DEFAULT 0"),
    ("cheat_flags",          "TEXT DEFAULT '[]'"),
    ("interview_transcript", "TEXT"),
    ("interview_score",      "REAL"),
]

def add_column_if_missing(cursor, table: str, col_name: str, col_def: str):
    cursor.execute(f"PRAGMA table_info({table})")
    existing = {row[1] for row in cursor.fetchall()}
    if col_name not in existing:
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}")
        print(f"  + Added column: {col_name}")
    else:
        print(f"  ~ Already exists: {col_name}")

def run():
    print(f"Connecting to: {DB_PATH}")
    con = sqlite3.connect(DB_PATH)
    cur = con.cursor()
    print("Migrating 'candidates' table...")
    for col_name, col_def in COLUMNS:
        add_column_if_missing(cur, "candidates", col_name, col_def)
    con.commit()
    con.close()
    print("Migration complete ✓")

if __name__ == "__main__":
    run()
