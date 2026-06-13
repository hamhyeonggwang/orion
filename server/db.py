"""데이터베이스 계층 (#9) — 슬라이스 A에서는 SQLite로 명령 로그.

나중에 PostgreSQL(+pgvector)로 승격 가능하도록 접근을 함수로 감싼다.
"""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from typing import Optional

DB_PATH = os.environ.get("ORION_DB", os.path.join(os.path.dirname(__file__), "orion.db"))


def _conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init() -> None:
    with _conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS commands (
                id      INTEGER PRIMARY KEY AUTOINCREMENT,
                ts      TEXT NOT NULL,
                text    TEXT NOT NULL,
                module  TEXT,
                reply   TEXT,
                source  TEXT
            )
            """
        )


def log_command(text: str, module: Optional[str], reply: str, source: str) -> int:
    with _conn() as conn:
        cur = conn.execute(
            "INSERT INTO commands (ts, text, module, reply, source) VALUES (?, ?, ?, ?, ?)",
            (datetime.now(timezone.utc).isoformat(), text, module, reply, source),
        )
        return int(cur.lastrowid)


def recent(limit: int = 20) -> list[dict]:
    with _conn() as conn:
        rows = conn.execute(
            "SELECT id, ts, text, module, reply, source FROM commands ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]
