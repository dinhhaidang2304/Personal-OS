#!/usr/bin/env python3
"""Personal OS backend server powered by Python 3.12 stdlib + SQLite."""

from __future__ import annotations

import argparse
import base64
from contextlib import contextmanager
import calendar
from datetime import date, datetime, timedelta, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
from typing import Any, Iterator
from urllib.parse import parse_qs, unquote, urlparse
import urllib.error
import urllib.request
import uuid

import cloud_auth
import cover_search
import diary_migrator
import diary_store
import gcs_assets
import reviews_service
import storage_backend
import updater
import version as app_version

HOST = "127.0.0.1"
DEFAULT_PORT = 8765
if getattr(sys, "frozen", False):
    BASE_DIR = Path(sys.executable).resolve().parent
    RESOURCE_DIR = Path(getattr(sys, "_MEIPASS", BASE_DIR)).resolve()
else:
    BASE_DIR = Path(__file__).resolve().parent
    RESOURCE_DIR = BASE_DIR

TAILSCALE_V4_NET = ipaddress.ip_network("100.64.0.0/10")
TAILSCALE_V6_NET = ipaddress.ip_network("fd7a:115c:a1e0::/48")


def is_allowed_client_ip(client_ip: str) -> bool:
    """Allow only loopback or Tailscale CGNAT/ULA addresses."""
    if not client_ip:
        return False
    raw = client_ip.split("%", 1)[0].strip()
    try:
        addr = ipaddress.ip_address(raw)
    except ValueError:
        return False
    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        addr = addr.ipv4_mapped
    if addr.is_loopback:
        return True
    if isinstance(addr, ipaddress.IPv4Address):
        return addr in TAILSCALE_V4_NET
    return addr in TAILSCALE_V6_NET


def _find_tailscale_exe() -> str | None:
    found = shutil.which("tailscale")
    if found:
        return found
    win_default = Path(r"C:\Program Files\Tailscale\tailscale.exe")
    if win_default.is_file():
        return str(win_default)
    return None


def detect_tailscale_info(port: int) -> dict[str, Any]:
    """Detect local Tailscale CLI availability, IPv4 address, and MagicDNS name."""
    exe = _find_tailscale_exe()
    if not exe:
        return {
            "tailscale_installed": False,
            "tailscale_running": False,
            "tailscale_ip": None,
            "tailscale_dns": None,
            "tailscale_url": None,
        }

    creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform == "win32" else 0
    ts_ip: str | None = None
    ts_dns: str | None = None
    running = False

    try:
        res = subprocess.run(
            [exe, "ip", "-4"],
            capture_output=True,
            text=True,
            timeout=1.5,
            creationflags=creationflags,
        )
        if res.returncode == 0:
            for line in res.stdout.splitlines():
                cand = line.strip()
                if cand:
                    ts_ip = cand
                    running = True
                    break
    except (OSError, subprocess.TimeoutExpired):
        pass

    if running:
        try:
            st = subprocess.run(
                [exe, "status", "--json"],
                capture_output=True,
                text=True,
                timeout=1.5,
                creationflags=creationflags,
            )
            if st.returncode == 0 and st.stdout.strip():
                data = json.loads(st.stdout)
                self_node = data.get("Self") or {}
                dns_name = str(self_node.get("DNSName") or "").strip().rstrip(".")
                if dns_name:
                    ts_dns = dns_name
        except (OSError, subprocess.TimeoutExpired, json.JSONDecodeError, TypeError):
            pass

    return {
        "tailscale_installed": True,
        "tailscale_running": running,
        "tailscale_ip": ts_ip,
        "tailscale_dns": ts_dns,
        "tailscale_url": f"http://{ts_ip}:{port}" if ts_ip else None,
    }
PUBLIC_DIR = (RESOURCE_DIR / "public").resolve()
DEFAULT_DB_PATH = (BASE_DIR / "data" / "todo.db").resolve()

ALLOWED_THEMES = {"blue", "purple", "pink", "red", "green", "teal", "orange", "slate"}
ALLOWED_STATUSES = {"todo", "in_progress", "done"}
ALLOWED_PRIORITIES = {"none", "low", "medium", "high"}
ALLOWED_SMART_VIEWS = {"my-day", "important", "planned", "tasks", "weekly-report", "goals"}
ALLOWED_VIEW_MODES = {"list", "board", "calendar", "timeline"}
ALLOWED_SORT_BYS = {"default", "important", "priority", "due_date", "deadline", "title", "created_at"}
ALLOWED_GROUP_BYS = {"none", "priority", "due_date", "list", "status", "important"}
ALLOWED_RECURRENCE_TYPES = {"daily", "weekdays", "weekends", "weekly", "monthly", "monthly_nth", "yearly"}
ALLOWED_RECURRENCE_BASIS = {"schedule", "completion"}
ALLOWED_GOAL_STATUSES = {"active", "completed", "archived"}
ALLOWED_GOAL_AREAS = {"career", "health", "finance", "learning", "personal", "creative"}
ALLOWED_SUBGOAL_KINDS = {"project", "lifestyle"}
ALLOWED_HORIZON_TYPES = {"year", "quarter", "month"}
ALLOWED_CADENCE_PERIODS = {"week", "month"}
ALLOWED_REVIEW_PERIODS = {"week", "month", "quarter", "year"}
DEFAULT_LIFE_AREAS = [
    ("career", "Sự nghiệp", "💼", "blue"),
    ("health", "Sức khỏe", "🏃", "green"),
    ("finance", "Tài chính", "💰", "orange"),
    ("learning", "Học tập", "📚", "purple"),
    ("personal", "Cá nhân", "🌱", "teal"),
    ("creative", "Sáng tạo", "🎨", "pink"),
]
DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen"
ALLOWED_GEMINI_MODELS = [
    "gemini-4-hydrogen",
    "gemini-3.5-flash-lite",
    "gemini-4-neon",
]
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_HHMM_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")
KNOWN_TZ_OFFSETS = {
    "utc": 0,
    "gmt": 0,
    "etc/utc": 0,
    "etc/gmt": 0,
    "asia/ho_chi_minh": 7 * 60,
    "asia/saigon": 7 * 60,
    "asia/bangkok": 7 * 60,
    "asia/jakarta": 7 * 60,
    "asia/singapore": 8 * 60,
    "asia/shanghai": 8 * 60,
    "asia/taipei": 8 * 60,
    "asia/hong_kong": 8 * 60,
    "asia/tokyo": 9 * 60,
    "asia/seoul": 9 * 60,
    "asia/kolkata": 5 * 60 + 30,
    "asia/dubai": 4 * 60,
    "europe/london": 0,
    "europe/paris": 60,
    "europe/berlin": 60,
    "america/new_york": -5 * 60,
    "america/chicago": -6 * 60,
    "america/denver": -7 * 60,
    "america/los_angeles": -8 * 60,
    "australia/sydney": 10 * 60,
}
ICS_BYDAY_MAP = {"MO": 0, "TU": 1, "WE": 2, "TH": 3, "FR": 4, "SA": 5, "SU": 6}


def is_valid_view_key(view_key: str) -> bool:
    if view_key in ALLOWED_SMART_VIEWS:
        return True
    if view_key.startswith("list:") and len(view_key) > 5:
        return True
    return False
ALLOWED_BG_MIMES = {
    "image/png": ("png", "image/png"),
    "image/jpeg": ("jpg", "image/jpeg"),
    "image/jpg": ("jpg", "image/jpeg"),
    "image/webp": ("webp", "image/webp"),
    "image/gif": ("gif", "image/gif"),
}
MAX_BG_BYTES = 8 * 1024 * 1024

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".webmanifest": "application/manifest+json; charset=utf-8",
}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


@contextmanager
def get_connection(db_path: Path) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
    finally:
        conn.close()


def init_db(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with get_connection(db_path) as conn:
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS folders (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                collapsed INTEGER NOT NULL DEFAULT 0,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS lists (
                id TEXT PRIMARY KEY,
                folder_id TEXT NULL REFERENCES folders(id) ON DELETE SET NULL,
                name TEXT NOT NULL,
                icon TEXT NOT NULL DEFAULT '☰',
                theme TEXT NOT NULL DEFAULT 'blue',
                background TEXT NULL,
                archived INTEGER NOT NULL DEFAULT 0,
                archived_at TEXT NULL,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS view_prefs (
                view_key TEXT PRIMARY KEY,
                background TEXT NULL,
                view_mode TEXT NULL,
                sort_by TEXT NULL,
                group_by TEXT NULL,
                filter_by TEXT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS life_areas (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                icon TEXT NOT NULL DEFAULT '🎯',
                color TEXT NOT NULL DEFAULT 'blue',
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS wheel_reviews (
                id TEXT PRIMARY KEY,
                period_type TEXT NOT NULL,
                period_key TEXT NOT NULL,
                scores_json TEXT NOT NULL DEFAULT '{}',
                wins TEXT NOT NULL DEFAULT '',
                improvements TEXT NOT NULL DEFAULT '',
                lessons TEXT NOT NULL DEFAULT '',
                action_items_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(period_type, period_key)
            );

            CREATE TABLE IF NOT EXISTS year_visions (
                year INTEGER PRIMARY KEY,
                north_star TEXT NOT NULL DEFAULT '',
                subtitle TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS goals (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                why TEXT NOT NULL DEFAULT '',
                area TEXT NOT NULL DEFAULT 'personal',
                year INTEGER NOT NULL DEFAULT 2027,
                icon TEXT NOT NULL DEFAULT '🎯',
                color TEXT NOT NULL DEFAULT 'blue',
                cover_image TEXT DEFAULT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sub_goals (
                id TEXT PRIMARY KEY,
                goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
                kind TEXT NOT NULL DEFAULT 'project',
                title TEXT NOT NULL,
                horizon_type TEXT NOT NULL DEFAULT 'year',
                horizon_quarter INTEGER NULL,
                horizon_month INTEGER NULL,
                target_date TEXT NULL,
                metric_target REAL NULL,
                metric_current REAL NOT NULL DEFAULT 0,
                metric_unit TEXT NOT NULL DEFAULT '',
                cadence_target INTEGER NULL,
                cadence_period TEXT NULL,
                current_level TEXT NOT NULL DEFAULT '',
                completed INTEGER NOT NULL DEFAULT 0,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS goal_checkins (
                id TEXT PRIMARY KEY,
                sub_goal_id TEXT NOT NULL REFERENCES sub_goals(id) ON DELETE CASCADE,
                checkin_date TEXT NOT NULL,
                count INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                UNIQUE(sub_goal_id, checkin_date)
            );

            CREATE TABLE IF NOT EXISTS external_calendars (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                ics_url TEXT NOT NULL,
                color TEXT NOT NULL DEFAULT 'blue',
                enabled INTEGER NOT NULL DEFAULT 1,
                last_synced_at TEXT NULL,
                last_error TEXT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS external_events (
                id TEXT PRIMARY KEY,
                calendar_id TEXT NOT NULL REFERENCES external_calendars(id) ON DELETE CASCADE,
                uid TEXT NOT NULL,
                title TEXT NOT NULL,
                start_date TEXT NOT NULL,
                end_date TEXT NOT NULL,
                start_time TEXT NULL,
                end_time TEXT NULL,
                all_day INTEGER NOT NULL DEFAULT 0,
                location TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY,
                list_id TEXT NULL REFERENCES lists(id) ON DELETE CASCADE,
                goal_id TEXT NULL REFERENCES goals(id) ON DELETE SET NULL,
                sub_goal_id TEXT NULL REFERENCES sub_goals(id) ON DELETE SET NULL,
                title TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'todo',
                completed INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT NULL,
                important INTEGER NOT NULL DEFAULT 0,
                priority TEXT NOT NULL DEFAULT 'none',
                my_day_date TEXT NULL,
                start_date TEXT NULL,
                end_date TEXT NULL,
                due_date TEXT NULL,
                deadline TEXT NULL,
                remind_at TEXT NULL,
                reminders TEXT NULL,
                duration_minutes INTEGER NULL,
                scheduled_time TEXT NULL,
                recurrence TEXT NULL,
                note TEXT NOT NULL DEFAULT '',
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS steps (
                id TEXT PRIMARY KEY,
                task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                deadline TEXT NULL,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_tasks_list_id ON tasks(list_id);
            CREATE INDEX IF NOT EXISTS idx_tasks_my_day ON tasks(my_day_date);
            CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
            CREATE INDEX IF NOT EXISTS idx_steps_task_id ON steps(task_id);
            """
        )
        # Safe automatic migration for legacy v1/v2/v3/v4 databases
        pref_cols = {row["name"] for row in conn.execute("PRAGMA table_info(view_prefs)").fetchall()}
        if "view_mode" not in pref_cols:
            conn.execute("ALTER TABLE view_prefs ADD COLUMN view_mode TEXT NULL;")
        if "sort_by" not in pref_cols:
            conn.execute("ALTER TABLE view_prefs ADD COLUMN sort_by TEXT NULL;")
        if "group_by" not in pref_cols:
            conn.execute("ALTER TABLE view_prefs ADD COLUMN group_by TEXT NULL;")
        if "filter_by" not in pref_cols:
            conn.execute("ALTER TABLE view_prefs ADD COLUMN filter_by TEXT NULL;")

        list_cols = {row["name"] for row in conn.execute("PRAGMA table_info(lists)").fetchall()}
        if "folder_id" not in list_cols:
            conn.execute("ALTER TABLE lists ADD COLUMN folder_id TEXT NULL REFERENCES folders(id) ON DELETE SET NULL;")
        if "background" not in list_cols:
            conn.execute("ALTER TABLE lists ADD COLUMN background TEXT NULL;")
        if "archived" not in list_cols:
            conn.execute("ALTER TABLE lists ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;")
        if "archived_at" not in list_cols:
            conn.execute("ALTER TABLE lists ADD COLUMN archived_at TEXT NULL;")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_lists_folder_id ON lists(folder_id);")

        step_cols = {row["name"] for row in conn.execute("PRAGMA table_info(steps)").fetchall()}
        if "deadline" not in step_cols:
            conn.execute("ALTER TABLE steps ADD COLUMN deadline TEXT NULL;")

        goal_cols = {row["name"] for row in conn.execute("PRAGMA table_info(goals)").fetchall()}
        if "cover_image" not in goal_cols:
            conn.execute("ALTER TABLE goals ADD COLUMN cover_image TEXT DEFAULT NULL;")

        subgoal_cols = {row["name"] for row in conn.execute("PRAGMA table_info(sub_goals)").fetchall()}
        if "current_level" not in subgoal_cols:
            conn.execute("ALTER TABLE sub_goals ADD COLUMN current_level TEXT NOT NULL DEFAULT '';")

        cols = {row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()}
        if "status" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN status TEXT NOT NULL DEFAULT 'todo';")
            conn.execute("UPDATE tasks SET status = 'done' WHERE completed = 1;")
        if "start_date" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN start_date TEXT NULL;")
        if "end_date" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN end_date TEXT NULL;")
            conn.execute("UPDATE tasks SET end_date = due_date WHERE due_date IS NOT NULL;")
        if "deadline" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN deadline TEXT NULL;")
        if "duration_minutes" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN duration_minutes INTEGER NULL;")
        if "priority" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'none';")
        if "remind_at" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN remind_at TEXT NULL;")
        if "reminders" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN reminders TEXT NULL;")
        if "recurrence" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN recurrence TEXT NULL;")
        if "scheduled_time" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN scheduled_time TEXT NULL;")
        if "goal_id" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN goal_id TEXT NULL REFERENCES goals(id) ON DELETE SET NULL;")
        if "sub_goal_id" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN sub_goal_id TEXT NULL REFERENCES sub_goals(id) ON DELETE SET NULL;")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_start_date ON tasks(start_date);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_end_date ON tasks(end_date);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(deadline);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_goal_id ON tasks(goal_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_sub_goal_id ON tasks(sub_goal_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_sub_goals_goal_id ON sub_goals(goal_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_goal_checkins_sg ON goal_checkins(sub_goal_id, checkin_date);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_wheel_reviews_period ON wheel_reviews(period_type, period_key);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_ext_events_cal ON external_events(calendar_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_ext_events_dates ON external_events(start_date, end_date);")

        # Seed default 6 life areas exactly once (never respawn if user later deletes them)
        seeded = conn.execute("SELECT value FROM app_settings WHERE key = 'life_areas_seeded'").fetchone()
        if seeded is None:
            existing_areas = conn.execute("SELECT COUNT(*) AS c FROM life_areas").fetchone()["c"]
            ts_seed = now_iso()
            if existing_areas == 0:
                for pos, (aid, aname, aicon, acolor) in enumerate(DEFAULT_LIFE_AREAS):
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO life_areas (id, name, icon, color, position, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (aid, aname, aicon, acolor, pos, ts_seed, ts_seed),
                    )
            conn.execute(
                """
                INSERT INTO app_settings (key, value, updated_at) VALUES ('life_areas_seeded', '1', ?)
                ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = excluded.updated_at
                """,
                (ts_seed,),
            )
        diary_store.init_diary_schema(conn)
        conn.commit()


def row_to_folder(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "collapsed": bool(row["collapsed"]),
        "position": int(row["position"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def row_to_list(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "folder_id": row["folder_id"],
        "name": row["name"],
        "icon": row["icon"],
        "theme": row["theme"],
        "background": row["background"],
        "archived": bool(row["archived"]),
        "archived_at": row["archived_at"],
        "position": int(row["position"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def row_to_step(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "task_id": row["task_id"],
        "title": row["title"],
        "completed": bool(row["completed"]),
        "deadline": row["deadline"],
        "position": int(row["position"]),
        "created_at": row["created_at"],
    }


def parse_duration_minutes(val: Any) -> int | None:
    if val is None:
        return None
    if isinstance(val, bool) or not isinstance(val, int):
        try:
            if isinstance(val, bool):
                raise ValueError
            parsed = int(val)
        except (TypeError, ValueError) as exc:
            raise ApiError(HTTPStatus.BAD_REQUEST, "duration_minutes must be a positive integer or null") from exc
    else:
        parsed = val
    if parsed < 1:
        raise ApiError(HTTPStatus.BAD_REQUEST, "duration_minutes must be >= 1")
    return parsed


def normalize_recurrence(val: Any) -> dict[str, Any] | None:
    """Validate and normalize a structured recurrence rule dict (or JSON string)."""
    if val is None or val == "":
        return None
    if isinstance(val, str):
        try:
            val = json.loads(val)
        except json.JSONDecodeError as exc:
            raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence must be valid JSON or an object") from exc
    if not isinstance(val, dict):
        raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence must be an object or null")

    rtype = str(val.get("type") or "").strip().lower()
    if rtype not in ALLOWED_RECURRENCE_TYPES:
        raise ApiError(HTTPStatus.BAD_REQUEST, f"Invalid recurrence type: {rtype}")

    try:
        interval = int(val.get("interval", 1))
    except (TypeError, ValueError) as exc:
        raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence.interval must be a positive integer") from exc
    if interval < 1 or interval > 365:
        raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence.interval must be between 1 and 365")

    basis = str(val.get("basis") or "schedule").strip().lower()
    if basis not in ALLOWED_RECURRENCE_BASIS:
        basis = "schedule"

    rule: dict[str, Any] = {
        "type": rtype,
        "interval": interval,
        "basis": basis,
    }

    if rtype == "weekly" and val.get("weekdays") is not None:
        raw_days = val.get("weekdays")
        if not isinstance(raw_days, list):
            raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence.weekdays must be a list")
        cleaned_days = sorted({int(d) for d in raw_days if isinstance(d, int) and not isinstance(d, bool) and 0 <= d <= 6})
        if cleaned_days:
            rule["weekdays"] = cleaned_days

    if rtype in {"monthly", "yearly"} and val.get("day_of_month") is not None:
        dom = int(val["day_of_month"])
        if dom != -1 and not (1 <= dom <= 31):
            raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence.day_of_month must be 1..31 or -1")
        rule["day_of_month"] = dom

    if rtype == "yearly" and val.get("month") is not None:
        mo = int(val["month"])
        if not (1 <= mo <= 12):
            raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence.month must be 1..12")
        rule["month"] = mo

    if rtype == "monthly_nth":
        nth = int(val.get("nth", 1))
        nth_wd = int(val.get("nth_weekday", 1))
        if nth not in {1, 2, 3, 4, -1} or not (0 <= nth_wd <= 6):
            raise ApiError(HTTPStatus.BAD_REQUEST, "Invalid monthly_nth recurrence parameters")
        rule["nth"] = nth
        rule["nth_weekday"] = nth_wd

    start = val.get("start")
    if start is not None and str(start).strip():
        start_s = str(start).strip()
        if not ISO_DATE_RE.match(start_s):
            raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence.start must be YYYY-MM-DD")
        rule["start"] = start_s

    until = val.get("until")
    if until is not None and str(until).strip():
        until_s = str(until).strip()
        if not ISO_DATE_RE.match(until_s):
            raise ApiError(HTTPStatus.BAD_REQUEST, "recurrence.until must be YYYY-MM-DD")
        rule["until"] = until_s

    text = val.get("text")
    if text is not None and str(text).strip():
        rule["text"] = str(text).strip()[:120]

    return rule


def serialize_recurrence(val: Any) -> str | None:
    norm = normalize_recurrence(val)
    if norm is None:
        return None
    return json.dumps(norm, ensure_ascii=False, separators=(",", ":"))


def deserialize_recurrence(raw: Any) -> dict[str, Any] | None:
    if not raw:
        return None
    if isinstance(raw, dict):
        return raw
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, dict) else None
    except (json.JSONDecodeError, TypeError):
        return None


def _parse_iso_date(iso: str | None) -> date | None:
    if not iso or not ISO_DATE_RE.match(str(iso).strip()):
        return None
    try:
        y, m, d = (int(p) for p in str(iso).strip().split("-"))
        return date(y, m, d)
    except ValueError:
        return None


def _py_to_js_day(dt: date) -> int:
    # Python Monday=0..Sunday=6 -> JS Sunday=0, Monday=1..Saturday=6
    return (dt.weekday() + 1) % 7


def _js_to_mon_offset(js_day: int) -> int:
    # Monday=0 .. Sunday=6
    return 6 if js_day == 0 else js_day - 1


def _add_months(year: int, month: int, delta_months: int) -> tuple[int, int]:
    total = (year * 12 + (month - 1)) + delta_months
    return total // 12, (total % 12) + 1


def _nth_weekday_in_month(year: int, month: int, nth: int, js_weekday: int) -> date:
    py_wd = (js_weekday - 1) % 7
    last_day = calendar.monthrange(year, month)[1]
    if nth == -1:
        d = date(year, month, last_day)
        diff = (d.weekday() - py_wd) % 7
        return d - timedelta(days=diff)
    first = date(year, month, 1)
    diff = (py_wd - first.weekday()) % 7
    day_num = 1 + diff + (nth - 1) * 7
    if day_num > last_day:
        day_num -= 7
    return date(year, month, day_num)


def _step_recurrence_once(rule: dict[str, Any], base: date) -> date:
    rtype = rule["type"]
    interval = max(1, int(rule.get("interval", 1)))

    if rtype == "daily":
        return base + timedelta(days=interval)

    if rtype == "weekdays":
        cand = base + timedelta(days=1)
        while cand.weekday() >= 5:  # Sat=5, Sun=6
            cand += timedelta(days=1)
        return cand

    if rtype == "weekends":
        cand = base + timedelta(days=1)
        while cand.weekday() < 5:
            cand += timedelta(days=1)
        return cand

    if rtype == "weekly":
        weekdays = rule.get("weekdays")
        if weekdays:
            sorted_mon_offsets = sorted({_js_to_mon_offset(int(d)) for d in weekdays})
            cur_offset = base.weekday()  # Mon=0..Sun=6
            for off in sorted_mon_offsets:
                if off > cur_offset:
                    return base + timedelta(days=(off - cur_offset))
            monday_of_cur = base - timedelta(days=cur_offset)
            next_monday = monday_of_cur + timedelta(weeks=interval)
            return next_monday + timedelta(days=sorted_mon_offsets[0])
        return base + timedelta(weeks=interval)

    if rtype == "monthly":
        ny, nm = _add_months(base.year, base.month, interval)
        max_d = calendar.monthrange(ny, nm)[1]
        dom = rule.get("day_of_month")
        if dom == -1:
            return date(ny, nm, max_d)
        target_d = int(dom) if dom is not None else base.day
        return date(ny, nm, min(target_d, max_d))

    if rtype == "monthly_nth":
        ny, nm = _add_months(base.year, base.month, interval)
        nth = int(rule.get("nth", 1))
        nth_wd = int(rule.get("nth_weekday", _py_to_js_day(base)))
        return _nth_weekday_in_month(ny, nm, nth, nth_wd)

    if rtype == "yearly":
        ny = base.year + interval
        nm = int(rule.get("month") or base.month)
        max_d = calendar.monthrange(ny, nm)[1]
        dom = rule.get("day_of_month")
        target_d = max_d if dom == -1 else (int(dom) if dom is not None else base.day)
        return date(ny, nm, min(target_d, max_d))

    return base + timedelta(days=1)


def compute_next_recurrence_date(
    rule: dict[str, Any],
    scheduled_date_iso: str | None,
    completed_date_iso: str | None = None,
) -> str | None:
    """Compute next occurrence YYYY-MM-DD (or None if past rule.until)."""
    comp_dt = _parse_iso_date(completed_date_iso) or date.today()
    sched_dt = _parse_iso_date(scheduled_date_iso)
    basis = rule.get("basis", "schedule")

    if basis == "completion" or sched_dt is None:
        next_dt = _step_recurrence_once(rule, comp_dt)
    else:
        next_dt = _step_recurrence_once(rule, sched_dt)
        if sched_dt < comp_dt:
            # Overdue scheduled task: advance until strictly after completion date (Todoist behavior)
            guard = 0
            while next_dt <= comp_dt and guard < 500:
                next_dt = _step_recurrence_once(rule, next_dt)
                guard += 1

    start_dt = _parse_iso_date(rule.get("start"))
    if start_dt is not None and next_dt < start_dt:
        next_dt = start_dt

    until_dt = _parse_iso_date(rule.get("until"))
    if until_dt is not None and next_dt > until_dt:
        return None
    return next_dt.isoformat()


def row_to_sub_goal(row: sqlite3.Row, checkins: list[str] | None = None) -> dict[str, Any]:
    return {
        "id": row["id"],
        "goal_id": row["goal_id"],
        "kind": row["kind"] if row["kind"] in ALLOWED_SUBGOAL_KINDS else "project",
        "title": row["title"],
        "horizon_type": row["horizon_type"] if row["horizon_type"] in ALLOWED_HORIZON_TYPES else "year",
        "horizon_quarter": int(row["horizon_quarter"]) if row["horizon_quarter"] is not None else None,
        "horizon_month": int(row["horizon_month"]) if row["horizon_month"] is not None else None,
        "target_date": row["target_date"],
        "metric_target": float(row["metric_target"]) if row["metric_target"] is not None else None,
        "metric_current": float(row["metric_current"]) if row["metric_current"] is not None else 0.0,
        "metric_unit": row["metric_unit"] or "",
        "cadence_target": int(row["cadence_target"]) if row["cadence_target"] is not None else None,
        "cadence_period": row["cadence_period"] if row["cadence_period"] in ALLOWED_CADENCE_PERIODS else None,
        "current_level": str(row["current_level"] or "") if "current_level" in row.keys() else "",
        "completed": bool(row["completed"]),
        "position": int(row["position"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "checkins": sorted(checkins) if checkins is not None else [],
    }


def row_to_life_area(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "icon": row["icon"] or "🎯",
        "color": row["color"] if row["color"] in ALLOWED_THEMES else "blue",
        "position": int(row["position"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def row_to_wheel_review(row: sqlite3.Row) -> dict[str, Any]:
    try:
        scores = json.loads(row["scores_json"] or "{}")
        if not isinstance(scores, dict):
            scores = {}
    except (json.JSONDecodeError, TypeError):
        scores = {}
    try:
        action_items = json.loads(row["action_items_json"] or "[]")
        if not isinstance(action_items, list):
            action_items = []
    except (json.JSONDecodeError, TypeError):
        action_items = []
    keys = set(row.keys())
    try:
        prev_focus_review = json.loads(row["prev_focus_review_json"] or "[]") if "prev_focus_review_json" in keys else []
        if not isinstance(prev_focus_review, list):
            prev_focus_review = []
    except (json.JSONDecodeError, TypeError):
        prev_focus_review = []
    try:
        next_focus = json.loads(row["next_focus_json"] or "[]") if "next_focus_json" in keys else []
        if not isinstance(next_focus, list):
            next_focus = []
    except (json.JSONDecodeError, TypeError):
        next_focus = []
    ai_draft: dict[str, Any] | None = None
    if "ai_draft_json" in keys and row["ai_draft_json"]:
        try:
            parsed_ai = json.loads(row["ai_draft_json"])
            if isinstance(parsed_ai, dict):
                ai_draft = parsed_ai
        except (json.JSONDecodeError, TypeError):
            ai_draft = None
    return {
        "id": row["id"],
        "period_type": row["period_type"],
        "period_key": row["period_key"],
        "scores": scores,
        "wins": row["wins"] or "",
        "improvements": row["improvements"] or "",
        "lessons": row["lessons"] or "",
        "action_items": action_items,
        "highlights_md": (row["highlights_md"] or "") if "highlights_md" in keys else "",
        "lessons_md": (row["lessons_md"] or "") if "lessons_md" in keys else "",
        "prev_focus_review": prev_focus_review,
        "next_focus": next_focus,
        "use_custom_scores": bool(row["use_custom_scores"]) if "use_custom_scores" in keys else True,
        "ai_draft": ai_draft,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def fetch_all_life_areas(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM life_areas ORDER BY position ASC, created_at ASC").fetchall()
    return [row_to_life_area(r) for r in rows]


def fetch_all_wheel_reviews(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM wheel_reviews ORDER BY period_type ASC, period_key DESC").fetchall()
    return [row_to_wheel_review(r) for r in rows]


def row_to_year_vision(row: sqlite3.Row) -> dict[str, Any]:
    ns = row["north_star"] or ""
    sub = row["subtitle"] or ""
    return {
        "year": int(row["year"]),
        "north_star": ns,
        "subtitle": sub,
        "updated_at": row["updated_at"],
        "exists": bool(ns.strip() or sub.strip()),
    }


def fetch_year_vision(conn: sqlite3.Connection, year: int) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM year_visions WHERE year = ?", (int(year),)).fetchone()
    if row is None:
        return {
            "year": int(year),
            "north_star": "",
            "subtitle": "",
            "updated_at": "",
            "exists": False,
        }
    return row_to_year_vision(row)


def fetch_all_year_visions(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    rows = conn.execute("SELECT * FROM year_visions ORDER BY year DESC").fetchall()
    return {str(int(r["year"])): row_to_year_vision(r) for r in rows}


def row_to_goal(
    row: sqlite3.Row,
    sub_goals: list[dict[str, Any]] | None = None,
    linked_notes_count: int = 0,
) -> dict[str, Any]:
    return {
        "id": row["id"],
        "title": row["title"],
        "why": row["why"] or "",
        "area": str(row["area"] or ""),
        "year": int(row["year"]),
        "icon": row["icon"] or "🎯",
        "color": row["color"] if row["color"] in ALLOWED_THEMES else "blue",
        "cover_image": row["cover_image"] if "cover_image" in row.keys() and row["cover_image"] else None,
        "status": row["status"] if row["status"] in ALLOWED_GOAL_STATUSES else "active",
        "position": int(row["position"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "linked_notes_count": int(linked_notes_count),
        "sub_goals": sub_goals if sub_goals is not None else [],
    }


def fetch_sub_goal_with_checkins(conn: sqlite3.Connection, sub_goal_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM sub_goals WHERE id = ?", (sub_goal_id,)).fetchone()
    if row is None:
        return None
    c_rows = conn.execute(
        "SELECT checkin_date FROM goal_checkins WHERE sub_goal_id = ? ORDER BY checkin_date ASC",
        (sub_goal_id,),
    ).fetchall()
    return row_to_sub_goal(row, [r["checkin_date"] for r in c_rows])


def fetch_goal_with_children(conn: sqlite3.Connection, goal_id: str) -> dict[str, Any] | None:
    g_row = conn.execute("SELECT * FROM goals WHERE id = ?", (goal_id,)).fetchone()
    if g_row is None:
        return None
    sg_rows = conn.execute(
        "SELECT * FROM sub_goals WHERE goal_id = ? ORDER BY position ASC, created_at ASC",
        (goal_id,),
    ).fetchall()
    sg_ids = [r["id"] for r in sg_rows]
    checkins_by_sg: dict[str, list[str]] = {}
    if sg_ids:
        placeholders = ",".join("?" for _ in sg_ids)
        c_rows = conn.execute(
            f"SELECT sub_goal_id, checkin_date FROM goal_checkins WHERE sub_goal_id IN ({placeholders}) ORDER BY checkin_date ASC",
            tuple(sg_ids),
        ).fetchall()
        for c in c_rows:
            checkins_by_sg.setdefault(c["sub_goal_id"], []).append(c["checkin_date"])
    cnt_row = conn.execute(
        "SELECT COUNT(*) AS c FROM diary_notes WHERE linked_goal_id = ?",
        (goal_id,),
    ).fetchone()
    notes_cnt = int(cnt_row["c"]) if cnt_row else 0
    return row_to_goal(
        g_row,
        [row_to_sub_goal(sg, checkins_by_sg.get(sg["id"], [])) for sg in sg_rows],
        linked_notes_count=notes_cnt,
    )


def fetch_all_goals_with_children(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    g_rows = conn.execute("SELECT * FROM goals ORDER BY year DESC, position ASC, created_at ASC").fetchall()
    sg_rows = conn.execute("SELECT * FROM sub_goals ORDER BY position ASC, created_at ASC").fetchall()
    c_rows = conn.execute("SELECT sub_goal_id, checkin_date FROM goal_checkins ORDER BY checkin_date ASC").fetchall()
    n_rows = conn.execute(
        "SELECT linked_goal_id, COUNT(*) AS c FROM diary_notes WHERE linked_goal_id IS NOT NULL GROUP BY linked_goal_id"
    ).fetchall()
    notes_cnt_by_goal = {r["linked_goal_id"]: int(r["c"]) for r in n_rows}
    checkins_by_sg: dict[str, list[str]] = {}
    for c in c_rows:
        checkins_by_sg.setdefault(c["sub_goal_id"], []).append(c["checkin_date"])
    sgs_by_goal: dict[str, list[dict[str, Any]]] = {}
    for sg in sg_rows:
        sgs_by_goal.setdefault(sg["goal_id"], []).append(row_to_sub_goal(sg, checkins_by_sg.get(sg["id"], [])))
    return [
        row_to_goal(g, sgs_by_goal.get(g["id"], []), linked_notes_count=notes_cnt_by_goal.get(g["id"], 0))
        for g in g_rows
    ]


def row_to_task(row: sqlite3.Row, steps: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    return {
        "id": row["id"],
        "list_id": row["list_id"],
        "goal_id": row["goal_id"],
        "sub_goal_id": row["sub_goal_id"],
        "title": row["title"],
        "status": row["status"],
        "completed": bool(row["completed"]),
        "completed_at": row["completed_at"],
        "important": bool(row["important"]),
        "priority": row["priority"] if row["priority"] in ALLOWED_PRIORITIES else "none",
        "my_day_date": row["my_day_date"],
        "start_date": row["start_date"],
        "end_date": row["end_date"],
        "due_date": row["due_date"],
        "deadline": row["deadline"],
        "remind_at": row["remind_at"],
        "reminders": storage_backend.deserialize_reminders(row["reminders"]) if "reminders" in row.keys() else None,
        "duration_minutes": int(row["duration_minutes"]) if row["duration_minutes"] is not None else None,
        "scheduled_time": row["scheduled_time"],
        "recurrence": deserialize_recurrence(row["recurrence"]),
        "note": row["note"],
        "position": int(row["position"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "steps": steps if steps is not None else [],
    }


def fetch_task_with_steps(conn: sqlite3.Connection, task_id: str) -> dict[str, Any] | None:
    task_row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    if task_row is None:
        return None
    step_rows = conn.execute(
        "SELECT * FROM steps WHERE task_id = ? ORDER BY position ASC, created_at ASC",
        (task_id,),
    ).fetchall()
    return row_to_task(task_row, [row_to_step(s) for s in step_rows])


def _mask_api_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 10:
        return "****"
    return f"{key[:6]}...{key[-4:]}"


def _get_ai_config_state(conn: sqlite3.Connection) -> dict[str, Any]:
    rows = conn.execute(
        "SELECT key, value FROM app_settings WHERE key IN ('gemini_api_key', 'gemini_model')"
    ).fetchall()
    kv = {r["key"]: r["value"] for r in rows}
    db_key = (kv.get("gemini_api_key") or "").strip()
    env_key = (os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "").strip()
    effective_key = db_key or env_key
    source = "settings" if db_key else ("env" if env_key else "none")
    raw_model = (kv.get("gemini_model") or "").strip()
    model = raw_model if raw_model in ALLOWED_GEMINI_MODELS else DEFAULT_GEMINI_MODEL
    return {
        "configured": bool(effective_key),
        "key_masked": _mask_api_key(effective_key),
        "source": source,
        "model": model,
        "allowed_models": list(ALLOWED_GEMINI_MODELS),
        "_api_key": effective_key,
    }


def _call_gemini_structured(
    api_key: str,
    model: str,
    input_text: str,
    system_instruction: str | None = None,
    json_schema: dict[str, Any] | None = None,
) -> Any:
    try:
        from google import genai
    except ImportError as exc:
        raise ApiError(
            HTTPStatus.INTERNAL_SERVER_ERROR,
            "google-genai SDK is not installed (run: pip install -U google-genai)",
        ) from exc

    try:
        client = genai.Client(api_key=api_key)
        kwargs: dict[str, Any] = {
            "model": model,
            "input": input_text,
            "store": False,
        }
        if system_instruction:
            kwargs["system_instruction"] = system_instruction
        if json_schema is not None:
            kwargs["response_format"] = {
                "type": "text",
                "mime_type": "application/json",
                "schema": json_schema,
            }
        interaction = client.interactions.create(**kwargs)
        output_text = (getattr(interaction, "output_text", None) or "").strip()
        if not output_text:
            raise ApiError(HTTPStatus.BAD_GATEWAY, "Empty response from Gemini API")
        if json_schema is not None:
            try:
                return json.loads(output_text)
            except json.JSONDecodeError as exc:
                raise ApiError(HTTPStatus.BAD_GATEWAY, "Gemini returned invalid JSON") from exc
        return output_text
    except ApiError:
        raise
    except Exception as exc:
        msg = str(exc)
        if api_key and api_key in msg:
            msg = msg.replace(api_key, "***")
        raise ApiError(HTTPStatus.BAD_GATEWAY, f"Gemini API error: {msg}") from exc


def _mask_ics_url(url: str) -> str:
    if not url:
        return ""
    try:
        parsed = urlparse(url)
        host = parsed.netloc or ""
        path = parsed.path or ""
        if len(path) > 22:
            path = f"{path[:10]}...{path[-10:]}"
        return f"{parsed.scheme}://{host}{path}"
    except Exception:
        return "***"


def normalize_scheduled_time(val: Any) -> str | None:
    if val is None or val == "":
        return None
    s = str(val).strip()
    if not TIME_HHMM_RE.match(s):
        raise ApiError(HTTPStatus.BAD_REQUEST, "scheduled_time must be HH:MM (24h) or null")
    return s


def _unfold_ics_lines(raw_text: str) -> list[str]:
    raw_text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    out: list[str] = []
    for line in raw_text.split("\n"):
        if line.startswith((" ", "\t")) and out:
            out[-1] += line[1:]
        else:
            out.append(line)
    return out


def _unescape_ics_text(val: str) -> str:
    return (
        val.replace("\\n", "\n")
        .replace("\\N", "\n")
        .replace("\\,", ",")
        .replace("\\;", ";")
        .replace("\\\\", "\\")
        .strip()
    )


def _parse_ics_prop(line: str) -> tuple[str, dict[str, str], str] | None:
    if ":" not in line:
        return None
    left, value = line.split(":", 1)
    parts = left.split(";")
    name = parts[0].strip().upper()
    params: dict[str, str] = {}
    for p in parts[1:]:
        if "=" in p:
            pk, pv = p.split("=", 1)
            params[pk.strip().upper()] = pv.strip().strip('"')
    return name, params, value.strip()


def _parse_tz_offset_str(raw: str) -> timedelta | None:
    m = re.match(r"^([+-])(\d{2})(\d{2})$", raw.strip())
    if not m:
        return None
    sign = 1 if m.group(1) == "+" else -1
    return timedelta(minutes=sign * (int(m.group(2)) * 60 + int(m.group(3))))


def _local_tz() -> timezone:
    env_tz = (os.environ.get("APP_TIMEZONE") or "").strip()
    if env_tz:
        low = env_tz.lower()
        if low in KNOWN_TZ_OFFSETS:
            return timezone(timedelta(minutes=KNOWN_TZ_OFFSETS[low]))
        m = re.match(r"^([+-])(\d{1,2}):?(\d{2})$", env_tz)
        if m:
            sign = 1 if m.group(1) == "+" else -1
            return timezone(timedelta(minutes=sign * (int(m.group(2)) * 60 + int(m.group(3)))))
        if "ho_chi_minh" in low or "saigon" in low or "bangkok" in low or "indochina" in low or "se asia" in low:
            return timezone(timedelta(hours=7))
    return datetime.now().astimezone().tzinfo or timezone.utc


def _resolve_ics_tz(tzid: str | None, vtz_offsets: dict[str, timedelta]) -> Any:
    if not tzid:
        return _local_tz()
    key = tzid.strip().strip('"')
    if key in vtz_offsets:
        return timezone(vtz_offsets[key])
    low = key.lower()
    if low in KNOWN_TZ_OFFSETS:
        return timezone(timedelta(minutes=KNOWN_TZ_OFFSETS[low]))
    # Check partial match like "Indochina Time" or "SE Asia Standard Time"
    if "ho_chi_minh" in low or "saigon" in low or "bangkok" in low or "indochina" in low or "se asia" in low:
        return timezone(timedelta(hours=7))
    return _local_tz()


def _parse_ics_dt(value: str, params: dict[str, str], vtz_offsets: dict[str, timedelta]) -> tuple[datetime | date, bool] | None:
    val = value.strip()
    if not val:
        return None
    is_date = params.get("VALUE", "").upper() == "DATE" or (len(val) == 8 and val.isdigit())
    if is_date:
        m = re.match(r"^(\d{4})(\d{2})(\d{2})", val)
        if not m:
            return None
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3))), True
        except ValueError:
            return None

    m = re.match(r"^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$", val, re.IGNORECASE)
    if not m:
        return None
    y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
    hh, mm, ss = int(m.group(4)), int(m.group(5)), int(m.group(6) or 0)
    is_utc = bool(m.group(7))
    try:
        if is_utc:
            dt = datetime(y, mo, d, hh, mm, ss, tzinfo=timezone.utc).astimezone(_local_tz())
        else:
            tz = _resolve_ics_tz(params.get("TZID"), vtz_offsets)
            dt = datetime(y, mo, d, hh, mm, ss, tzinfo=tz).astimezone(_local_tz())
        return dt, False
    except ValueError:
        return None


def _parse_ics_duration(raw: str) -> timedelta | None:
    m = re.match(r"^(-)?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$", raw.strip(), re.IGNORECASE)
    if not m:
        return None
    sign = -1 if m.group(1) else 1
    weeks = int(m.group(2) or 0)
    days = int(m.group(3) or 0)
    hours = int(m.group(4) or 0)
    mins = int(m.group(5) or 0)
    secs = int(m.group(6) or 0)
    return sign * timedelta(weeks=weeks, days=days, hours=hours, minutes=mins, seconds=secs)


def _parse_rrule_dict(raw: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for pair in raw.split(";"):
        if "=" in pair:
            k, v = pair.split("=", 1)
            out[k.strip().upper()] = v.strip().upper()
    return out


def _expand_ics_event_occurrences(
    ev: dict[str, Any],
    win_start: date,
    win_end: date,
    vtz_offsets: dict[str, timedelta],
) -> list[dict[str, Any]]:
    dt_start_obj, all_day = ev["dtstart"]
    duration: timedelta = ev["duration"]
    rrule_raw: str | None = ev.get("rrule")
    exdates: set[date] = ev.get("exdates", set())

    def emit(occ_start: datetime | date) -> dict[str, Any] | None:
        occ_date = occ_start if isinstance(occ_start, date) and not isinstance(occ_start, datetime) else occ_start.date()
        if occ_date in exdates:
            return None
        if all_day:
            s_d = occ_date
            span_days = max(1, duration.days if duration else 1)
            e_d = s_d + timedelta(days=span_days - 1)
            if e_d < win_start or s_d > win_end:
                return None
            return {
                "uid": ev["uid"],
                "title": ev["title"],
                "start_date": s_d.isoformat(),
                "end_date": e_d.isoformat(),
                "start_time": None,
                "end_time": None,
                "all_day": True,
                "location": ev["location"],
                "description": ev["description"],
            }
        else:
            assert isinstance(occ_start, datetime)
            occ_end = occ_start + (duration if duration and duration.total_seconds() > 0 else timedelta(hours=1))
            s_d = occ_start.date()
            # If event ends strictly at 00:00 of the next day, treat end_date as same day with 23:59
            if occ_end.date() > s_d and occ_end.hour == 0 and occ_end.minute == 0:
                e_d = occ_end.date() - timedelta(days=1)
                e_time = "23:59"
            else:
                e_d = occ_end.date()
                e_time = f"{occ_end.hour:02d}:{occ_end.minute:02d}"
            if e_d < win_start or s_d > win_end:
                return None
            return {
                "uid": ev["uid"],
                "title": ev["title"],
                "start_date": s_d.isoformat(),
                "end_date": e_d.isoformat(),
                "start_time": f"{occ_start.hour:02d}:{occ_start.minute:02d}",
                "end_time": e_time,
                "all_day": False,
                "location": ev["location"],
                "description": ev["description"],
            }

    if not rrule_raw:
        item = emit(dt_start_obj)
        return [item] if item else []

    rrule = _parse_rrule_dict(rrule_raw)
    freq = rrule.get("FREQ", "")
    if freq not in {"DAILY", "WEEKLY", "MONTHLY", "YEARLY"}:
        item = emit(dt_start_obj)
        return [item] if item else []

    try:
        interval = max(1, int(rrule.get("INTERVAL", "1")))
    except ValueError:
        interval = 1

    count_limit: int | None = None
    if "COUNT" in rrule:
        try:
            count_limit = max(1, int(rrule["COUNT"]))
        except ValueError:
            count_limit = None

    until_date: date | None = None
    if "UNTIL" in rrule:
        parsed_u = _parse_ics_dt(rrule["UNTIL"], {}, vtz_offsets)
        if parsed_u:
            u_obj, _ = parsed_u
            until_date = u_obj.date() if isinstance(u_obj, datetime) else u_obj

    byday_list: list[int] = []
    if "BYDAY" in rrule:
        for tok in rrule["BYDAY"].split(","):
            m = re.match(r"^(-?\d+)?(MO|TU|WE|TH|FR|SA|SU)$", tok.strip())
            if m:
                byday_list.append(ICS_BYDAY_MAP[m.group(2)])
        byday_list = sorted(set(byday_list))

    base_date = dt_start_obj if isinstance(dt_start_obj, date) and not isinstance(dt_start_obj, datetime) else dt_start_obj.date()
    base_time = (dt_start_obj.hour, dt_start_obj.minute, dt_start_obj.second, dt_start_obj.tzinfo) if isinstance(dt_start_obj, datetime) else None

    def make_occ(d_obj: date) -> datetime | date:
        if base_time is None:
            return d_obj
        return datetime(d_obj.year, d_obj.month, d_obj.day, base_time[0], base_time[1], base_time[2], tzinfo=base_time[3])

    results: list[dict[str, Any]] = []
    emitted_count = 0
    max_iters = 1500
    iters = 0

    def try_add(d_obj: date) -> bool:
        nonlocal emitted_count
        if until_date is not None and d_obj > until_date:
            return False
        if count_limit is not None and emitted_count >= count_limit:
            return False
        emitted_count += 1
        if d_obj >= win_start and d_obj <= win_end:
            item = emit(make_occ(d_obj))
            if item:
                results.append(item)
        return d_obj <= win_end

    if freq == "DAILY":
        cur = base_date
        while iters < max_iters:
            iters += 1
            if until_date and cur > until_date:
                break
            if count_limit and emitted_count >= count_limit:
                break
            if cur > win_end:
                break
            if cur >= win_start - timedelta(days=2):
                try_add(cur)
            else:
                emitted_count += 1
            cur += timedelta(days=interval)

    elif freq == "WEEKLY":
        target_days = byday_list if byday_list else [base_date.weekday()]
        week_monday = base_date - timedelta(days=base_date.weekday())
        while iters < max_iters:
            iters += 1
            if week_monday > win_end:
                break
            if until_date and week_monday > until_date:
                break
            if count_limit and emitted_count >= count_limit:
                break
            stop = False
            for wd in target_days:
                cand = week_monday + timedelta(days=wd)
                if cand < base_date:
                    continue
                if until_date and cand > until_date:
                    stop = True
                    break
                if count_limit and emitted_count >= count_limit:
                    stop = True
                    break
                if cand > win_end:
                    stop = True
                    break
                try_add(cand)
            if stop:
                break
            week_monday += timedelta(weeks=interval)

    elif freq == "MONTHLY":
        y, mo = base_date.year, base_date.month
        target_dom = base_date.day
        if "BYMONTHDAY" in rrule:
            try:
                target_dom = int(rrule["BYMONTHDAY"].split(",")[0])
            except ValueError:
                pass
        while iters < max_iters:
            iters += 1
            max_d = calendar.monthrange(y, mo)[1]
            d_num = max_d if target_dom == -1 else min(max(1, target_dom), max_d)
            cand = date(y, mo, d_num)
            if cand > win_end or (until_date and cand > until_date) or (count_limit and emitted_count >= count_limit):
                break
            if cand >= base_date:
                try_add(cand)
            ny, nmo = _add_months(y, mo, interval)
            y, mo = ny, nmo

    elif freq == "YEARLY":
        y = base_date.year
        while iters < max_iters:
            iters += 1
            max_d = calendar.monthrange(y, base_date.month)[1]
            cand = date(y, base_date.month, min(base_date.day, max_d))
            if cand > win_end or (until_date and cand > until_date) or (count_limit and emitted_count >= count_limit):
                break
            if cand >= base_date:
                try_add(cand)
            y += interval

    return results


def parse_ics_events(ics_text: str, win_start: date, win_end: date) -> list[dict[str, Any]]:
    lines = _unfold_ics_lines(ics_text)
    vtz_offsets: dict[str, timedelta] = {}
    raw_events: list[dict[str, Any]] = []

    in_vtz = False
    cur_tzid: str | None = None
    in_event = False
    cur_props: dict[str, list[tuple[dict[str, str], str]]] = {}

    for line in lines:
        upper = line.strip().upper()
        if upper == "BEGIN:VTIMEZONE":
            in_vtz = True
            cur_tzid = None
            continue
        if upper == "END:VTIMEZONE":
            in_vtz = False
            cur_tzid = None
            continue
        if in_vtz:
            prop = _parse_ics_prop(line)
            if prop:
                pname, _, pval = prop
                if pname == "TZID":
                    cur_tzid = pval.strip('"')
                elif pname == "TZOFFSETTO" and cur_tzid:
                    off = _parse_tz_offset_str(pval)
                    if off is not None and cur_tzid not in vtz_offsets:
                        vtz_offsets[cur_tzid] = off
            continue

        if upper == "BEGIN:VEVENT":
            in_event = True
            cur_props = {}
            continue
        if upper == "END:VEVENT" and in_event:
            in_event = False
            status_vals = cur_props.get("STATUS")
            if status_vals and status_vals[0][1].upper() == "CANCELLED":
                continue
            dtstart_vals = cur_props.get("DTSTART")
            if not dtstart_vals:
                continue
            dtstart = _parse_ics_dt(dtstart_vals[0][1], dtstart_vals[0][0], vtz_offsets)
            if not dtstart:
                continue
            dt_s_obj, all_day = dtstart
            duration: timedelta = timedelta(days=1) if all_day else timedelta(hours=1)
            dtend_vals = cur_props.get("DTEND")
            dur_vals = cur_props.get("DURATION")
            if dtend_vals:
                parsed_end = _parse_ics_dt(dtend_vals[0][1], dtend_vals[0][0], vtz_offsets)
                if parsed_end:
                    dt_e_obj, _ = parsed_end
                    if all_day and isinstance(dt_e_obj, date) and isinstance(dt_s_obj, date):
                        duration = dt_e_obj - dt_s_obj
                    elif isinstance(dt_e_obj, datetime) and isinstance(dt_s_obj, datetime):
                        duration = dt_e_obj - dt_s_obj
            elif dur_vals:
                p_dur = _parse_ics_duration(dur_vals[0][1])
                if p_dur is not None:
                    duration = p_dur

            exdates: set[date] = set()
            for ex_params, ex_val in cur_props.get("EXDATE", []):
                for tok in ex_val.split(","):
                    pe = _parse_ics_dt(tok, ex_params, vtz_offsets)
                    if pe:
                        obj, _ = pe
                        exdates.add(obj.date() if isinstance(obj, datetime) else obj)

            uid = (cur_props.get("UID", [({}, "")])[0][1] or str(uuid.uuid4())).strip()
            summary = _unescape_ics_text(cur_props.get("SUMMARY", [({}, "(No title)")])[0][1]) or "(No title)"
            loc = _unescape_ics_text(cur_props.get("LOCATION", [({}, "")])[0][1])
            desc = _unescape_ics_text(cur_props.get("DESCRIPTION", [({}, "")])[0][1])[:500]
            rrule = cur_props.get("RRULE", [({}, None)])[0][1]
            has_rec_id = "RECURRENCE-ID" in cur_props

            raw_events.append({
                "uid": uid,
                "title": summary,
                "location": loc,
                "description": desc,
                "dtstart": dtstart,
                "duration": duration,
                "rrule": rrule,
                "exdates": exdates,
                "has_rec_id": has_rec_id,
            })
            continue
        if in_event:
            prop = _parse_ics_prop(line)
            if prop:
                pname, pparams, pval = prop
                cur_props.setdefault(pname, []).append((pparams, pval))

    expanded: list[dict[str, Any]] = []
    # Deduplicate overridden recurring instances (RECURRENCE-ID takes precedence)
    override_keys: set[tuple[str, str]] = set()
    for ev in raw_events:
        if ev["has_rec_id"]:
            for occ in _expand_ics_event_occurrences(ev, win_start, win_end, vtz_offsets):
                override_keys.add((occ["uid"], occ["start_date"]))
                expanded.append(occ)
    for ev in raw_events:
        if ev["has_rec_id"]:
            continue
        for occ in _expand_ics_event_occurrences(ev, win_start, win_end, vtz_offsets):
            if (occ["uid"], occ["start_date"]) in override_keys:
                continue
            expanded.append(occ)

    expanded.sort(key=lambda e: (e["start_date"], 0 if e["all_day"] else 1, e["start_time"] or "", e["title"]))
    return expanded


def row_to_external_calendar(row: sqlite3.Row, event_count: int = 0) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "url_masked": _mask_ics_url(row["ics_url"]),
        "color": row["color"] if row["color"] in ALLOWED_THEMES else "blue",
        "enabled": bool(row["enabled"]),
        "last_synced_at": row["last_synced_at"],
        "last_error": row["last_error"],
        "event_count": event_count,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def fetch_all_external_calendars(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM external_calendars ORDER BY created_at ASC").fetchall()
    cnt_rows = conn.execute(
        "SELECT calendar_id, COUNT(*) AS c FROM external_events GROUP BY calendar_id"
    ).fetchall()
    counts = {r["calendar_id"]: int(r["c"]) for r in cnt_rows}
    return [row_to_external_calendar(r, counts.get(r["id"], 0)) for r in rows]


def sync_external_calendar_by_id(conn: sqlite3.Connection, cal_id: str, ics_text_override: str | None = None) -> dict[str, Any]:
    return storage_backend._sqlite_sync_external_calendar(
        conn,
        cal_id,
        parse_ics_events,
        ics_text_override=ics_text_override,
    )


def _get_unsplash_access_key(conn: sqlite3.Connection) -> str:
    row = conn.execute("SELECT value FROM app_settings WHERE key = 'unsplash_access_key'").fetchone()
    return str(row["value"] or "").strip() if row else ""


def fetch_bootstrap_data(conn: sqlite3.Connection) -> dict[str, Any]:
    folder_rows = conn.execute(
        "SELECT * FROM folders ORDER BY position ASC, created_at ASC"
    ).fetchall()
    list_rows = conn.execute(
        "SELECT * FROM lists ORDER BY position ASC, created_at ASC"
    ).fetchall()
    task_rows = conn.execute(
        "SELECT * FROM tasks ORDER BY position ASC, created_at DESC"
    ).fetchall()
    step_rows = conn.execute(
        "SELECT * FROM steps ORDER BY position ASC, created_at ASC"
    ).fetchall()

    steps_by_task: dict[str, list[dict[str, Any]]] = {}
    for s in step_rows:
        steps_by_task.setdefault(s["task_id"], []).append(row_to_step(s))

    pref_rows = conn.execute("SELECT view_key, background, view_mode, sort_by, group_by, filter_by FROM view_prefs").fetchall()
    view_prefs = {r["view_key"]: r["background"] for r in pref_rows if r["background"] is not None}
    view_settings = {}
    for r in pref_rows:
        fb = storage_backend.normalize_filter_by(r["filter_by"])
        if r["view_mode"] is not None or r["sort_by"] is not None or r["group_by"] is not None or fb is not None:
            view_settings[r["view_key"]] = {
                "view_mode": r["view_mode"],
                "sort_by": r["sort_by"],
                "group_by": r["group_by"],
                "filter_by": fb,
            }

    today_iso = date.today().isoformat()
    today_day = conn.execute(
        "SELECT primary_quadrant, note_count FROM diary_days WHERE date = ?",
        (today_iso,),
    ).fetchone()
    starred_cnt = conn.execute(
        "SELECT COUNT(*) AS c FROM diary_notes WHERE is_starred = 1 OR trim(lesson_text) != ''"
    ).fetchone()["c"]
    total_days = conn.execute(
        "SELECT COUNT(*) AS c FROM diary_days WHERE note_count > 0"
    ).fetchone()["c"]

    return {
        "folders": [row_to_folder(f) for f in folder_rows],
        "lists": [row_to_list(r) for r in list_rows],
        "tasks": [row_to_task(t, steps_by_task.get(t["id"], [])) for t in task_rows],
        "goals": fetch_all_goals_with_children(conn),
        "year_visions": fetch_all_year_visions(conn),
        "life_areas": fetch_all_life_areas(conn),
        "wheel_reviews": fetch_all_wheel_reviews(conn),
        "external_calendars": fetch_all_external_calendars(conn),
        "view_prefs": view_prefs,
        "view_settings": view_settings,
        "has_unsplash_key": bool(_get_unsplash_access_key(conn)),
        "diary_meta": {
            "today": today_iso,
            "today_quadrant": (today_day["primary_quadrant"] or "") if today_day else "",
            "today_note_count": int(today_day["note_count"]) if today_day else 0,
            "starred_count": int(starred_cnt),
            "total_days": int(total_days),
            "custom_emotions": diary_store.get_custom_emotions(conn),
        },
    }


ApiError = storage_backend.StoreError


class TodoHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(
        self,
        server_address: tuple[str, int],
        db_path: Path,
        public_dir: Path = PUBLIC_DIR,
        tailscale_only: bool = False,
        diary15_dir: Path | None = None,
        *,
        storage: storage_backend.StorageBackend | None = None,
        storage_backend_name: str | None = None,
        owner_uid: str | None = None,
        firestore_client: Any = None,
        asset_store: gcs_assets.AssetStore | None = None,
        gcs_bucket_name: str | None = None,
        gcs_client: Any = None,
        app_mode: str | None = None,
        cloud_auth_manager: cloud_auth.CloudAuthManager | None = None,
    ) -> None:
        self.db_path = Path(db_path).resolve()
        self.public_dir = Path(public_dir).resolve()
        self.tailscale_only = bool(tailscale_only)
        self.diary15_dir = Path(diary15_dir).resolve() if diary15_dir else diary_migrator.DEFAULT_DIARY15_DIR
        self.is_cloud_mode = cloud_auth.is_cloud_mode(app_mode) or (cloud_auth_manager is not None)
        if self.is_cloud_mode:
            self.cloud_auth: cloud_auth.CloudAuthManager | None = (
                cloud_auth_manager if cloud_auth_manager is not None else cloud_auth.CloudAuthManager()
            )
        else:
            self.cloud_auth = None
        self.storage = storage or storage_backend.create_storage_backend(
            db_path=self.db_path,
            ics_parser=parse_ics_events,
            backend=storage_backend_name,
            owner_uid=owner_uid,
            firestore_client=firestore_client,
        )
        self.storage.init()
        is_demo_mode = str(app_mode or os.environ.get("APP_MODE") or "").strip().lower() == "demo"
        if not self.is_cloud_mode and not is_demo_mode:
            self.updater: updater.UpdateManager | None = updater.UpdateManager(
                db_path=self.db_path,
                app_dir=BASE_DIR,
            )
        else:
            self.updater = None
        if asset_store is not None:
            self.asset_store = asset_store
        else:
            effective_uid = owner_uid or getattr(self.storage, "owner_uid", None)
            use_gcs = (
                gcs_client is not None
                or bool(gcs_bucket_name)
                or (self.storage.is_cloud and bool(os.environ.get("GCS_BUCKET_NAME", "").strip()))
            )
            self.asset_store = gcs_assets.create_asset_store(
                db_path=self.db_path,
                backend="gcs" if use_gcs else "local",
                bucket_name=gcs_bucket_name,
                owner_uid=effective_uid,
                gcs_client=gcs_client,
            )
        super().__init__(server_address, TodoRequestHandler)


class TodoRequestHandler(BaseHTTPRequestHandler):
    server: TodoHTTPServer

    def log_message(self, format: str, *args: Any) -> None:
        # Suppress noisy default stderr logs unless debugging
        pass

    def _send_json(
        self,
        status: int,
        payload: Any,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if getattr(self.server, "is_cloud_mode", False):
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict[str, Any]:
        raw_len = self.headers.get("Content-Length")
        if not raw_len:
            return {}
        try:
            length = int(raw_len)
        except ValueError as exc:
            raise ApiError(HTTPStatus.BAD_REQUEST, "Invalid Content-Length") from exc
        if length > 14 * 1024 * 1024:
            raise ApiError(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "Payload too large")
        raw = self.rfile.read(length)
        if not raw:
            return {}
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ApiError(HTTPStatus.BAD_REQUEST, "Invalid JSON payload") from exc
        if not isinstance(data, dict):
            raise ApiError(HTTPStatus.BAD_REQUEST, "JSON body must be an object")
        return data

    def _serve_static(self, raw_path: str) -> None:
        rel_path = unquote(raw_path.lstrip("/"))
        if not rel_path:
            rel_path = "index.html"
        target = (self.server.public_dir / rel_path).resolve()
        try:
            target.relative_to(self.server.public_dir)
        except ValueError:
            self.send_error(HTTPStatus.FORBIDDEN, "Forbidden")
            return

        if target.is_dir():
            target = (target / "index.html").resolve()

        if not target.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return

        content_type = CONTENT_TYPES.get(target.suffix.lower())
        if not content_type:
            guessed, _ = mimetypes.guess_type(str(target))
            content_type = guessed or "application/octet-stream"

        data = target.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        if target.name == "sw.js":
            self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def _send_asset_bytes(self, data: bytes, content_type: str) -> None:
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        if getattr(self.server, "is_cloud_mode", False) or self.server.storage.is_cloud:
            self.send_header("Cache-Control", "private, max-age=3600")
            self.send_header("Vary", "Authorization, Cookie")
            self.send_header("X-Content-Type-Options", "nosniff")
        else:
            self.send_header("Cache-Control", "public, max-age=31536000")
        self.end_headers()
        self.wfile.write(data)

    def _handle_api(self, method: str, path: str, query: dict[str, list[str]]) -> None:
        parts = [p for p in path.split("/") if p]
        store = self.server.storage
        is_cloud_mode = bool(getattr(self.server, "is_cloud_mode", False))
        auth_mgr = getattr(self.server, "cloud_auth", None)
        client_id = (self.headers.get("X-Client-Id") or "").strip()[:120] or None
        # parts starts with "api"
        try:
            # --- Public Minimal Endpoints (No Auth Required) ---
            if method == "GET" and path == "/api/health":
                if is_cloud_mode or store.is_cloud:
                    self._send_json(HTTPStatus.OK, {"status": "ok", "backend": store.backend_name})
                else:
                    self._send_json(HTTPStatus.OK, {"status": "ok", "db": str(self.server.db_path)})
                return

            if method == "GET" and path == "/api/auth/config":
                if is_cloud_mode and auth_mgr is not None:
                    self._send_json(HTTPStatus.OK, auth_mgr.get_public_config(auth_enabled=True))
                else:
                    self._send_json(HTTPStatus.OK, {"auth_enabled": False, "app_mode": "local"})
                return

            # --- Cloud Auth Session Lifecycle ---
            if method == "POST" and path == "/api/auth/session":
                if not is_cloud_mode or auth_mgr is None:
                    raise ApiError(HTTPStatus.NOT_FOUND, "Cloud authentication is not enabled")
                has_hdr, bearer_tok = cloud_auth.extract_bearer_token(self.headers)
                if has_hdr:
                    if not bearer_tok:
                        raise cloud_auth.AuthError(
                            HTTPStatus.UNAUTHORIZED,
                            "Invalid Authorization header",
                            "invalid_auth_header",
                        )
                    id_token = bearer_tok
                else:
                    payload = self._read_json_body()
                    id_token = str(payload.get("id_token") or "").strip()
                    if not id_token:
                        raise cloud_auth.AuthError(
                            HTTPStatus.UNAUTHORIZED,
                            "Authentication token is required",
                            "auth_required",
                        )
                user, set_cookie = auth_mgr.create_session(id_token)
                self._send_json(
                    HTTPStatus.OK,
                    {"authenticated": True, "user": user.to_public_dict()},
                    extra_headers={"Set-Cookie": set_cookie},
                )
                return

            if method == "POST" and path == "/api/auth/logout":
                if not is_cloud_mode or auth_mgr is None:
                    raise ApiError(HTTPStatus.NOT_FOUND, "Cloud authentication is not enabled")
                payload = self._read_json_body()
                revoke = bool(payload.get("revoke", False))
                clear_cookie, revoked = auth_mgr.logout(self.headers, revoke=revoke)
                self._send_json(
                    HTTPStatus.OK,
                    {"ok": True, "revoked": revoked},
                    extra_headers={"Set-Cookie": clear_cookie},
                )
                return

            # --- Layer 2 Auth Middleware Gate (All Remaining /api/* Routes) ---
            auth_user: cloud_auth.AuthUser | None = None
            if is_cloud_mode:
                if auth_mgr is None:
                    raise cloud_auth.AuthError(
                        HTTPStatus.SERVICE_UNAVAILABLE,
                        "Cloud authentication is not configured",
                        "auth_misconfigured",
                    )
                auth_user = auth_mgr.authenticate_request(method, self.headers)

            if method == "GET" and path == "/api/auth/me":
                if is_cloud_mode and auth_user is not None:
                    self._send_json(
                        HTTPStatus.OK,
                        {"authenticated": True, "auth_enabled": True, "user": auth_user.to_public_dict()},
                    )
                else:
                    self._send_json(HTTPStatus.OK, {"authenticated": False, "auth_enabled": False})
                return

            if method == "GET" and path == "/api/sync-state":
                self._send_json(HTTPStatus.OK, store.get_sync_state())
                return

            if method == "GET" and path == "/api/network-info":
                if is_cloud_mode:
                    self._send_json(
                        HTTPStatus.OK,
                        {
                            "app_mode": "cloud",
                            "tailscale_installed": False,
                            "tailscale_running": False,
                            "tailscale_ip": None,
                            "tailscale_dns": None,
                            "tailscale_url": None,
                            "tailscale_only": False,
                        },
                    )
                    return
                info = detect_tailscale_info(self.server.server_port)
                info["host"] = str(self.server.server_address[0])
                info["port"] = int(self.server.server_port)
                info["tailscale_only"] = bool(getattr(self.server, "tailscale_only", False))
                self._send_json(HTTPStatus.OK, info)
                return

            if path == "/api/update/status" and method == "GET":
                upd = getattr(self.server, "updater", None)
                if upd is None or is_cloud_mode:
                    self._send_json(
                        HTTPStatus.OK,
                        {
                            "enabled": False,
                            "current_version": app_version.APP_VERSION,
                            "configured": False,
                            "can_self_update": False,
                            "state": "idle",
                            "update_available": False,
                            "release": None,
                        },
                    )
                    return
                data = upd.get_status()
                data["enabled"] = True
                self._send_json(HTTPStatus.OK, data)
                return

            if path == "/api/update/check" and method == "POST":
                upd = getattr(self.server, "updater", None)
                if upd is None or is_cloud_mode:
                    raise ApiError(HTTPStatus.NOT_FOUND, "Local updater is not enabled in cloud/demo mode")
                payload = self._read_json_body() if int(self.headers.get("Content-Length") or "0") > 0 else {}
                force_check = bool(payload.get("force", False))
                data = upd.check_for_updates(force=force_check)
                data["enabled"] = True
                self._send_json(HTTPStatus.OK, data)
                return

            if path == "/api/update/apply" and method == "POST":
                upd = getattr(self.server, "updater", None)
                if upd is None or is_cloud_mode:
                    raise ApiError(HTTPStatus.NOT_FOUND, "Local updater is not enabled in cloud/demo mode")
                try:
                    data = upd.start_update(
                        on_before_exit=lambda: threading.Thread(
                            target=self.server.shutdown,
                            daemon=True,
                            name="personal-os-update-shutdown",
                        ).start()
                    )
                except ValueError as exc:
                    raise ApiError(HTTPStatus.BAD_REQUEST, str(exc)) from exc
                data["enabled"] = True
                self._send_json(HTTPStatus.ACCEPTED, data)
                return

            if path == "/api/settings":
                if method == "GET":
                    self._send_json(HTTPStatus.OK, store.get_settings())
                    return

                if method in ("PATCH", "PUT"):
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_settings(payload, client_id=client_id))
                    return

            if path == "/api/ai/config":
                if method == "GET":
                    cfg = dict(store.get_ai_config())
                    cfg.pop("_api_key", None)
                    self._send_json(HTTPStatus.OK, cfg)
                    return

                if method == "PATCH":
                    payload = self._read_json_body()
                    cfg = dict(store.update_ai_config(payload, client_id=client_id))
                    cfg.pop("_api_key", None)
                    self._send_json(HTTPStatus.OK, cfg)
                    return

            if path == "/api/ai/test" and method == "POST":
                payload = self._read_json_body()
                cfg = store.get_ai_config()
                override_key = str(payload.get("api_key") or "").strip()
                if (is_cloud_mode or store.is_cloud) and override_key:
                    raise ApiError(
                        HTTPStatus.FORBIDDEN,
                        "Gemini API key is managed via Secret Manager in cloud mode",
                    )
                api_key = override_key or cfg["_api_key"]
                if not api_key:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Gemini API key is not configured")
                model = str(payload.get("model") or cfg["model"]).strip()
                if model not in ALLOWED_GEMINI_MODELS:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Unsupported Gemini model")
                reply = _call_gemini_structured(api_key, model, "Reply briefly with OK.")
                self._send_json(HTTPStatus.OK, {"ok": True, "model": model, "reply": str(reply)[:80]})
                return

            if path == "/api/ai/parse-tasks" and method == "POST":
                payload = self._read_json_body()
                raw_text = str(payload.get("text") or "").strip()
                if not raw_text:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Input text is required")
                if len(raw_text) > 8000:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Input text is too long (max 8000 chars)")
                lang = "en" if payload.get("lang") == "en" else "vi"
                today_str = str(payload.get("today") or now_iso()[:10]).strip()
                if not ISO_DATE_RE.match(today_str):
                    today_str = now_iso()[:10]

                cfg = store.get_ai_config()
                lists_ctx = store.list_lists_brief()
                if not cfg["_api_key"]:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Gemini API key is not configured")

                valid_list_ids = {r["id"] for r in lists_ctx}
                schema = {
                    "type": "object",
                    "properties": {
                        "tasks": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "title": {"type": "string"},
                                    "list_id": {"type": ["string", "null"]},
                                    "priority": {"type": "string", "enum": ["none", "low", "medium", "high"]},
                                    "important": {"type": "boolean"},
                                    "start_date": {"type": ["string", "null"]},
                                    "end_date": {"type": ["string", "null"]},
                                    "deadline": {"type": ["string", "null"]},
                                    "duration_minutes": {"type": ["integer", "null"]},
                                    "note": {"type": "string"},
                                    "steps": {"type": "array", "items": {"type": "string"}},
                                },
                                "required": ["title"],
                            },
                        }
                    },
                    "required": ["tasks"],
                }
                sys_prompt = (
                    "You extract actionable to-do tasks from messy notes/chat messages for a personal task manager. "
                    f"Today's date is {today_str}. Match existing list_id values ONLY when clearly relevant from this list catalog: "
                    f"{json.dumps(lists_ctx, ensure_ascii=False)}. Otherwise set list_id to null. "
                    "Use YYYY-MM-DD for dates, integers for duration_minutes, and keep titles concise in the user's language "
                    f"({'English' if lang == 'en' else 'Vietnamese'})."
                )
                ai_out = _call_gemini_structured(
                    cfg["_api_key"],
                    cfg["model"],
                    raw_text,
                    system_instruction=sys_prompt,
                    json_schema=schema,
                )
                raw_tasks = ai_out.get("tasks") if isinstance(ai_out, dict) else []
                sanitized: list[dict[str, Any]] = []
                for item in (raw_tasks or [])[:20]:
                    if not isinstance(item, dict):
                        continue
                    title = str(item.get("title") or "").strip()[:300]
                    if not title:
                        continue
                    lid = item.get("list_id")
                    lid = str(lid) if lid in valid_list_ids else None
                    prio = str(item.get("priority") or "none").lower()
                    if prio not in ALLOWED_PRIORITIES:
                        prio = "none"
                    s_date = str(item.get("start_date") or "")
                    e_date = str(item.get("end_date") or "")
                    dl = str(item.get("deadline") or "")
                    dur = parse_duration_minutes(item.get("duration_minutes"))
                    steps_in = item.get("steps") or []
                    clean_steps = [
                        str(st).strip()[:200]
                        for st in steps_in[:10]
                        if isinstance(st, str) and st.strip()
                    ]
                    sanitized.append(
                        {
                            "title": title,
                            "list_id": lid,
                            "priority": prio,
                            "important": bool(item.get("important", False)),
                            "start_date": s_date if ISO_DATE_RE.match(s_date) else None,
                            "end_date": e_date if ISO_DATE_RE.match(e_date) else None,
                            "deadline": dl if ISO_DATE_RE.match(dl) else None,
                            "duration_minutes": dur,
                            "note": str(item.get("note") or "").strip()[:2000],
                            "steps": clean_steps,
                        }
                    )
                self._send_json(HTTPStatus.OK, {"tasks": sanitized})
                return

            if path == "/api/ai/breakdown" and method == "POST":
                payload = self._read_json_body()
                task_id = str(payload.get("task_id") or "").strip()
                if not task_id:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "task_id is required")
                lang = "en" if payload.get("lang") == "en" else "vi"
                cfg = store.get_ai_config()
                task = store.get_task(task_id)
                if task is None:
                    raise ApiError(HTTPStatus.NOT_FOUND, "Task not found")
                if not cfg["_api_key"]:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Gemini API key is not configured")

                schema = {
                    "type": "object",
                    "properties": {
                        "steps": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "title": {"type": "string"},
                                    "deadline": {"type": ["string", "null"]},
                                },
                                "required": ["title"],
                            },
                        }
                    },
                    "required": ["steps"],
                }
                existing_titles = [s["title"] for s in task.get("steps") or []]
                prompt = (
                    f"Task title: {task['title']}\n"
                    f"Notes: {task.get('note') or '(none)'}\n"
                    f"Task start_date: {task.get('start_date') or '(none)'}, end_date: {task.get('end_date') or '(none)'}, deadline: {task.get('deadline') or '(none)'}\n"
                    f"Existing steps (do NOT repeat): {json.dumps(existing_titles, ensure_ascii=False)}\n"
                    f"Suggest 3 to 6 concrete, ordered subtasks in {'English' if lang == 'en' else 'Vietnamese'}. "
                    "Only set step deadline (YYYY-MM-DD) when task has a deadline/date range, and never exceed task deadline."
                )
                ai_out = _call_gemini_structured(
                    cfg["_api_key"],
                    cfg["model"],
                    prompt,
                    system_instruction="You break tasks into practical, minimal checklist steps.",
                    json_schema=schema,
                )
                raw_steps = ai_out.get("steps") if isinstance(ai_out, dict) else []
                clean_steps: list[dict[str, Any]] = []
                task_dl = task.get("deadline")
                for st in (raw_steps or [])[:8]:
                    if not isinstance(st, dict):
                        continue
                    st_title = str(st.get("title") or "").strip()[:200]
                    if not st_title:
                        continue
                    st_dl = str(st.get("deadline") or "")
                    dl_val = st_dl if ISO_DATE_RE.match(st_dl) else None
                    if dl_val and task_dl and dl_val > task_dl:
                        dl_val = task_dl
                    clean_steps.append({"title": st_title, "deadline": dl_val})
                self._send_json(HTTPStatus.OK, {"task_id": task_id, "steps": clean_steps})
                return

            if path == "/api/ai/weekly-summary" and method == "POST":
                payload = self._read_json_body()
                lang = "en" if payload.get("lang") == "en" else "vi"
                cfg = store.get_ai_config()
                if not cfg["_api_key"]:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Gemini API key is not configured")
                schema = {
                    "type": "object",
                    "properties": {"summary": {"type": "string"}},
                    "required": ["summary"],
                }
                prompt = (
                    f"Week: {payload.get('week_start')} to {payload.get('week_end')}\n"
                    f"Stats: {json.dumps(payload.get('stats') or {}, ensure_ascii=False)}\n"
                    f"Completed tasks: {json.dumps((payload.get('completed_titles') or [])[:40], ensure_ascii=False)}\n"
                    f"Overdue/Upcoming deadlines: {json.dumps((payload.get('upcoming_titles') or [])[:25], ensure_ascii=False)}\n"
                    f"Goal & Lifestyle progress this week: {json.dumps((payload.get('goal_highlights') or [])[:15], ensure_ascii=False)}\n"
                    f"Write a concise, practical weekly review in {'English' if lang == 'en' else 'Vietnamese'} using 3-5 short Markdown bullet points "
                    "(key wins, goal & lifestyle momentum, focus distribution, and upcoming priority advice)."
                )
                ai_out = _call_gemini_structured(
                    cfg["_api_key"],
                    cfg["model"],
                    prompt,
                    system_instruction="You write concise, encouraging productivity summaries.",
                    json_schema=schema,
                )
                summary = str((ai_out or {}).get("summary") or "").strip()
                self._send_json(HTTPStatus.OK, {"summary": summary})
                return

            if path == "/api/ai/goal-roadmap" and method == "POST":
                payload = self._read_json_body()
                goal_id = str(payload.get("goal_id") or "").strip()
                lang = "en" if payload.get("lang") == "en" else "vi"
                cfg = store.get_ai_config()
                goal = store.get_goal(goal_id) if goal_id else None
                if not cfg["_api_key"]:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Gemini API key is not configured")
                if goal is None:
                    raise ApiError(HTTPStatus.NOT_FOUND, "Goal not found")
                existing_titles = [sg["title"] for sg in goal.get("sub_goals") or []]
                schema = {
                    "type": "object",
                    "properties": {
                        "sub_goals": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "kind": {"type": "string", "enum": ["project", "lifestyle"]},
                                    "title": {"type": "string"},
                                    "horizon_type": {"type": "string", "enum": ["year", "quarter", "month"]},
                                    "horizon_quarter": {"type": ["integer", "null"]},
                                    "horizon_month": {"type": ["integer", "null"]},
                                    "metric_target": {"type": ["number", "null"]},
                                    "metric_unit": {"type": ["string", "null"]},
                                    "cadence_target": {"type": ["integer", "null"]},
                                    "cadence_period": {"type": ["string", "null"], "enum": ["week", "month", None]},
                                },
                                "required": ["kind", "title"],
                            },
                        }
                    },
                    "required": ["sub_goals"],
                }
                prompt = (
                    f"Goal for {goal['year']}: {goal['title']}\n"
                    f"Why / Motivation: {goal['why'] or 'N/A'}\n"
                    f"Area: {goal['area']}\n"
                    f"Existing sub-goals (do NOT duplicate): {json.dumps(existing_titles, ensure_ascii=False)}\n"
                    f"Generate a practical {goal['year']} roadmap in {'English' if lang == 'en' else 'Vietnamese'} with:\n"
                    "- 3 to 4 concrete 'project' milestone sub-goals distributed across quarters Q1-Q4 (set horizon_type='quarter', horizon_quarter=1..4, and optional metric_target + metric_unit if measurable).\n"
                    "- 1 to 2 sustainable 'lifestyle' habit sub-goals (set horizon_type='year', cadence_target like 3..5, cadence_period='week' or 'month').\n"
                    "Keep titles crisp, actionable, and inspiring."
                )
                ai_out = _call_gemini_structured(
                    cfg["_api_key"],
                    cfg["model"],
                    prompt,
                    system_instruction="You design realistic annual goal roadmaps balancing quarterly milestones and weekly lifestyle habits.",
                    json_schema=schema,
                )
                raw_sgs = ai_out.get("sub_goals") if isinstance(ai_out, dict) else []
                clean_sgs: list[dict[str, Any]] = []
                for item in (raw_sgs or [])[:8]:
                    if not isinstance(item, dict):
                        continue
                    sg_title = str(item.get("title") or "").strip()[:200]
                    if not sg_title:
                        continue
                    kind = item.get("kind") if item.get("kind") in ALLOWED_SUBGOAL_KINDS else "project"
                    h_type = item.get("horizon_type") if item.get("horizon_type") in ALLOWED_HORIZON_TYPES else ("year" if kind == "lifestyle" else "quarter")
                    hq = item.get("horizon_quarter")
                    hm = item.get("horizon_month")
                    hq_val = int(hq) if isinstance(hq, int) and 1 <= hq <= 4 else (1 if h_type == "quarter" else None)
                    hm_val = int(hm) if isinstance(hm, int) and 1 <= hm <= 12 else None
                    mt = item.get("metric_target")
                    mt_val = float(mt) if isinstance(mt, (int, float)) and mt > 0 and kind == "project" else None
                    mu_val = str(item.get("metric_unit") or "").strip()[:30] if mt_val is not None else ""
                    ct = item.get("cadence_target")
                    cp = item.get("cadence_period") if item.get("cadence_period") in ALLOWED_CADENCE_PERIODS else "week"
                    ct_val = max(1, min(31, int(ct))) if isinstance(ct, int) and ct >= 1 and kind == "lifestyle" else (3 if kind == "lifestyle" else None)
                    clean_sgs.append({
                        "kind": kind,
                        "title": sg_title,
                        "horizon_type": h_type,
                        "horizon_quarter": hq_val if h_type == "quarter" else None,
                        "horizon_month": hm_val if h_type == "month" else None,
                        "metric_target": mt_val,
                        "metric_unit": mu_val,
                        "cadence_target": ct_val,
                        "cadence_period": cp if kind == "lifestyle" else None,
                    })
                self._send_json(HTTPStatus.OK, {"goal_id": goal_id, "sub_goals": clean_sgs})
                return

            if path == "/api/ai/wheel-suggestions" and method == "POST":
                payload = self._read_json_body()
                lang = "en" if payload.get("lang") == "en" else "vi"
                cfg = store.get_ai_config()
                areas = store.list_life_areas()
                if not cfg["_api_key"]:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Gemini API key is not configured")
                valid_area_ids = {a["id"] for a in areas}
                schema = {
                    "type": "object",
                    "properties": {
                        "suggestions": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "kind": {"type": "string", "enum": ["task", "project", "lifestyle"]},
                                    "area_id": {"type": ["string", "null"]},
                                    "title": {"type": "string"},
                                    "reason": {"type": "string"},
                                    "cadence_target": {"type": ["integer", "null"]},
                                },
                                "required": ["kind", "title"],
                            },
                        }
                    },
                    "required": ["suggestions"],
                }
                prompt = (
                    f"Wheel of Life review ({payload.get('period_type')} {payload.get('period_key')}):\n"
                    f"Scores & notes: {json.dumps(payload.get('scores') or {}, ensure_ascii=False)}\n"
                    f"Previous period scores: {json.dumps(payload.get('prev_scores') or {}, ensure_ascii=False)}\n"
                    f"Wins: {str(payload.get('wins') or '')[:400]}\n"
                    f"Improvements: {str(payload.get('improvements') or '')[:400]}\n"
                    f"Lessons: {str(payload.get('lessons') or '')[:400]}\n"
                    f"Available life area IDs: {json.dumps([{'id': a['id'], 'name': a['name']} for a in areas], ensure_ascii=False)}\n"
                    f"Suggest 3 to 5 concrete, high-leverage next-period action items in {'English' if lang == 'en' else 'Vietnamese'}, focusing on the lowest-scoring or declining areas.\n"
                    "Use kind='task' for immediate actionable next tasks, kind='project' for a milestone, or kind='lifestyle' for a recurring habit (with cadence_target per week)."
                )
                ai_out = _call_gemini_structured(
                    cfg["_api_key"],
                    cfg["model"],
                    prompt,
                    system_instruction="You are a thoughtful life & productivity coach giving concise, actionable Wheel of Life recommendations.",
                    json_schema=schema,
                )
                raw_items = ai_out.get("suggestions") if isinstance(ai_out, dict) else []
                clean_items: list[dict[str, Any]] = []
                for item in (raw_items or [])[:6]:
                    if not isinstance(item, dict):
                        continue
                    s_title = str(item.get("title") or "").strip()[:200]
                    if not s_title:
                        continue
                    kind = item.get("kind") if item.get("kind") in {"task", "project", "lifestyle"} else "task"
                    aid = str(item.get("area_id") or "").strip()
                    if aid not in valid_area_ids:
                        aid = None
                    ct = item.get("cadence_target")
                    ct_val = max(1, min(7, int(ct))) if kind == "lifestyle" and isinstance(ct, int) and ct >= 1 else (3 if kind == "lifestyle" else None)
                    clean_items.append({
                        "kind": kind,
                        "area_id": aid,
                        "title": s_title,
                        "reason": str(item.get("reason") or "").strip()[:200],
                        "cadence_target": ct_val,
                    })
                self._send_json(HTTPStatus.OK, {"suggestions": clean_items})
                return

            if method == "GET" and path == "/api/bootstrap":
                self._send_json(HTTPStatus.OK, store.fetch_bootstrap())
                return

            if method == "GET" and path == "/api/export":
                export_payload = store.export_backup()
                headers: dict[str, str] = {}
                if query.get("download", ["0"])[0] == "1":
                    headers["Content-Disposition"] = 'attachment; filename="personal-os-backup.json"'
                self._send_json(HTTPStatus.OK, export_payload, extra_headers=headers)
                return

            if method == "POST" and path == "/api/import":
                payload = self._read_json_body()
                result = store.import_backup(payload, client_id=client_id)
                self._send_json(HTTPStatus.OK, result)
                return

            # /api/folders
            if parts == ["api", "folders"] and method == "POST":
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_folder(payload, client_id=client_id))
                return

            # /api/folders/<id>
            if len(parts) == 3 and parts[:2] == ["api", "folders"]:
                folder_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_folder(folder_id, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_folder(folder_id, client_id=client_id))
                    return

            # /api/lists
            if parts == ["api", "lists"] and method == "POST":
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_list(payload, client_id=client_id))
                return

            # /api/lists/<id>
            if len(parts) == 3 and parts[:2] == ["api", "lists"]:
                list_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_list(list_id, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_list(list_id, client_id=client_id))
                    return

            # /api/view-prefs/<view_key>
            if len(parts) == 3 and parts[:2] == ["api", "view-prefs"] and method == "PATCH":
                view_key = unquote(parts[2])
                payload = self._read_json_body()
                self._send_json(HTTPStatus.OK, store.update_view_pref(view_key, payload, client_id=client_id))
                return

            # /api/view-settings/<view_key>
            if len(parts) == 3 and parts[:2] == ["api", "view-settings"] and method == "PATCH":
                view_key = unquote(parts[2])
                payload = self._read_json_body()
                self._send_json(HTTPStatus.OK, store.update_view_settings(view_key, payload, client_id=client_id))
                return

            # /api/backgrounds
            if parts == ["api", "backgrounds"] and method == "POST":
                payload = self._read_json_body()
                data_url = str(payload.get("data_url", ""))
                res = self.server.asset_store.save_background_data_url(data_url)
                self._send_json(HTTPStatus.CREATED, res)
                return

            # /api/backgrounds/<filename>
            if len(parts) == 3 and parts[:2] == ["api", "backgrounds"] and method == "GET":
                raw_name = unquote(parts[2])
                data, ctype = self.server.asset_store.get_bytes("backgrounds", raw_name)
                self._send_asset_bytes(data, ctype)
                return

            # /api/tasks
            if parts == ["api", "tasks"] and method == "POST":
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_task(payload, client_id=client_id))
                return

            # /api/tasks/<id>
            if len(parts) == 3 and parts[:2] == ["api", "tasks"]:
                task_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_task(task_id, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_task(task_id, client_id=client_id))
                    return

            # /api/tasks/<id>/complete-recurring
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "tasks" and parts[3] == "complete-recurring" and method == "POST":
                task_id = parts[2]
                payload = self._read_json_body()
                self._send_json(HTTPStatus.OK, store.complete_recurring_task(task_id, payload, client_id=client_id))
                return

            # /api/tasks/<id>/complete-forever
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "tasks" and parts[3] == "complete-forever" and method == "POST":
                task_id = parts[2]
                payload = self._read_json_body()
                self._send_json(HTTPStatus.OK, store.complete_recurring_forever(task_id, payload, client_id=client_id))
                return

            # /api/tasks/<id>/restore-recurring
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "tasks" and parts[3] == "restore-recurring" and method == "POST":
                task_id = parts[2]
                payload = self._read_json_body()
                self._send_json(HTTPStatus.OK, store.restore_recurring_task(task_id, payload, client_id=client_id))
                return

            # /api/year-visions/<year>
            if len(parts) == 3 and parts[:2] == ["api", "year-visions"]:
                try:
                    yr = int(unquote(parts[2]).strip())
                except (TypeError, ValueError) as exc:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Year must be an integer") from exc
                if not (2020 <= yr <= 2100):
                    raise ApiError(HTTPStatus.BAD_REQUEST, "Year out of range")
                if method == "GET":
                    self._send_json(HTTPStatus.OK, store.get_year_vision(yr))
                    return
                if method in ("PUT", "POST", "PATCH"):
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.upsert_year_vision(yr, payload, client_id=client_id))
                    return

            # GET /api/goals/cover-search?q=...&page=1
            if parts == ["api", "goals", "cover-search"] and method == "GET":
                q_str = (query.get("q") or [""])[0].strip()
                try:
                    pg = int((query.get("page") or ["1"])[0] or "1")
                except ValueError:
                    pg = 1
                try:
                    pp = int((query.get("per_page") or ["15"])[0] or "15")
                except ValueError:
                    pp = 15
                u_key = store.get_unsplash_access_key()
                res = cover_search.search_cover_images(q_str, page=pg, per_page=pp, unsplash_key=u_key or None)
                self._send_json(HTTPStatus.OK, res)
                return

            # POST /api/goals/assets/from-url
            if parts == ["api", "goals", "assets", "from-url"] and method == "POST":
                payload = self._read_json_body()
                url_in = str(payload.get("url") or "").strip()
                fb_in = str(payload.get("fallback_url") or "").strip() or None
                dl_loc = str(payload.get("download_location") or "").strip() or None
                yr = payload.get("year") or date.today().year
                u_key = store.get_unsplash_access_key()
                saved = cover_search.download_cover_image(
                    self.server.db_path,
                    url=url_in,
                    fallback_url=fb_in,
                    year=yr,
                    download_location=dl_loc,
                    unsplash_key=u_key or None,
                    asset_store=self.server.asset_store,
                )
                self._send_json(HTTPStatus.CREATED, saved)
                return

            # POST /api/goals/assets
            if parts == ["api", "goals", "assets"] and method == "POST":
                payload = self._read_json_body()
                yr = payload.get("year") or date.today().year
                goal_id_hint = payload.get("goal_id")
                data_url = str(payload.get("data_url") or "")
                saved = diary_store.save_goal_asset(
                    self.server.db_path,
                    yr,
                    goal_id_hint,
                    data_url,
                    asset_store=self.server.asset_store,
                )
                self._send_json(HTTPStatus.CREATED, saved)
                return

            # GET / DELETE /api/goals/assets/<rel_path...>
            if len(parts) >= 4 and parts[:3] == ["api", "goals", "assets"]:
                rel_path = "/".join(unquote(p) for p in parts[3:])
                if method == "GET":
                    data, ctype = diary_store.read_goal_asset(
                        self.server.db_path,
                        rel_path,
                        asset_store=self.server.asset_store,
                    )
                    self._send_asset_bytes(data, ctype)
                    return
                if method == "DELETE":
                    with self._diary_db_or_store() as target_db:
                        res = diary_store.delete_goal_asset_explicit(
                            target_db,
                            self.server.db_path,
                            rel_path,
                            asset_store=self.server.asset_store,
                            client_id=client_id,
                        )
                    self._send_json(HTTPStatus.OK, res)
                    return

            # /api/goals
            if parts == ["api", "goals"] and method == "POST":
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_goal(payload, client_id=client_id))
                return

            # GET /api/goals/<id>/notes
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "goals" and parts[3] == "notes" and method == "GET":
                goal_id = parts[2]
                notes = store.get_goal_notes(goal_id)
                self._send_json(HTTPStatus.OK, {"goal_id": goal_id, "notes": notes})
                return

            # /api/goals/<id>
            if len(parts) == 3 and parts[:2] == ["api", "goals"]:
                goal_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    goal, old_cover = store.update_goal(goal_id, payload, client_id=client_id)
                    if old_cover and store.is_cloud and not store.is_goal_cover_in_use(old_cover):
                        self.server.asset_store.delete("goal_assets", old_cover)
                    self._send_json(HTTPStatus.OK, goal)
                    return
                if method == "DELETE":
                    res, old_cover = store.delete_goal(goal_id, client_id=client_id)
                    if old_cover and store.is_cloud and not store.is_goal_cover_in_use(old_cover):
                        self.server.asset_store.delete("goal_assets", old_cover)
                    self._send_json(HTTPStatus.OK, res)
                    return

            # /api/sub-goals (convenience POST accepting goal_id in body)
            if parts == ["api", "sub-goals"] and method == "POST":
                payload = self._read_json_body()
                goal_id = str(payload.get("goal_id") or "").strip()
                if not goal_id:
                    raise ApiError(HTTPStatus.BAD_REQUEST, "goal_id is required")
                self._send_json(HTTPStatus.CREATED, store.create_sub_goal(goal_id, payload, client_id=client_id))
                return

            # /api/goals/<id>/sub-goals
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "goals" and parts[3] == "sub-goals" and method == "POST":
                goal_id = parts[2]
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_sub_goal(goal_id, payload, client_id=client_id))
                return

            # /api/sub-goals/<id>
            if len(parts) == 3 and parts[:2] == ["api", "sub-goals"]:
                sg_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_sub_goal(sg_id, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_sub_goal(sg_id, client_id=client_id))
                    return

            # /api/sub-goals/<id>/checkin
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "sub-goals" and parts[3] == "checkin" and method == "POST":
                sg_id = parts[2]
                payload = self._read_json_body()
                self._send_json(HTTPStatus.OK, store.toggle_sub_goal_checkin(sg_id, payload, client_id=client_id))
                return

            # /api/life-areas
            if parts == ["api", "life-areas"] and method == "POST":
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_life_area(payload, client_id=client_id))
                return

            # /api/life-areas/<id>
            if len(parts) == 3 and parts[:2] == ["api", "life-areas"]:
                area_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_life_area(area_id, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_life_area(area_id, client_id=client_id))
                    return

            # /api/wheel-reviews/<period_type>/<period_key>
            if len(parts) == 4 and parts[:2] == ["api", "wheel-reviews"]:
                p_type = unquote(parts[2]).strip().lower()
                raw_p_key = unquote(parts[3]).strip()
                if method in ("PUT", "POST", "PATCH"):
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.upsert_wheel_review(p_type, raw_p_key, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_wheel_review(p_type, raw_p_key, client_id=client_id))
                    return

            # /api/reviews/* (Phase 2: Cascading Periodic Reviews, Rollup, AI Prompt/Draft)
            if parts == ["api", "reviews", "ai-prompt"] and method == "POST":
                payload = self._read_json_body()
                p_type = str(payload.get("period_type") or "").strip().lower()
                p_key = str(payload.get("period_key") or "").strip()
                lang = str(payload.get("lang") or "vi").strip().lower()
                with self._diary_db_or_store() as target_db:
                    res = reviews_service.build_ai_prompt(target_db, p_type, p_key, lang=lang)
                self._send_json(HTTPStatus.OK, res)
                return

            if parts == ["api", "reviews", "ai-draft"] and method == "POST":
                payload = self._read_json_body()
                p_type = str(payload.get("period_type") or "").strip().lower()
                p_key = str(payload.get("period_key") or "").strip()
                lang = str(payload.get("lang") or "vi").strip().lower()
                ai_cfg = store.get_ai_config()
                with self._diary_db_or_store() as target_db:
                    res = reviews_service.generate_ai_draft(
                        target_db,
                        p_type,
                        p_key,
                        lang,
                        ai_cfg,
                        _call_gemini_structured,
                        client_id=client_id,
                    )
                self._send_json(HTTPStatus.OK, res)
                return

            if len(parts) == 4 and parts[:2] == ["api", "reviews"]:
                p_type = unquote(parts[2]).strip().lower()
                p_key = unquote(parts[3]).strip()
                if method == "GET":
                    with self._diary_db_or_store() as target_db:
                        res = reviews_service.get_review_bundle(target_db, p_type, p_key)
                    self._send_json(HTTPStatus.OK, res)
                    return
                if method in ("PUT", "POST", "PATCH"):
                    payload = self._read_json_body()
                    with self._diary_db_or_store() as target_db:
                        res = reviews_service.save_review(target_db, p_type, p_key, payload, client_id=client_id)
                    self._send_json(HTTPStatus.OK, res)
                    return

            # /api/tasks/<target_id>/absorb-task
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "tasks" and parts[3] == "absorb-task" and method == "POST":
                target_id = parts[2]
                payload = self._read_json_body()
                source_id = str(payload.get("source_task_id") or "").strip()
                self._send_json(HTTPStatus.OK, store.absorb_task_as_step(target_id, source_id, client_id=client_id))
                return

            # /api/tasks/<task_id>/steps
            if len(parts) == 4 and parts[0] == "api" and parts[1] == "tasks" and parts[3] == "steps" and method == "POST":
                task_id = parts[2]
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_step(task_id, payload, client_id=client_id))
                return

            # /api/steps/<id>
            if len(parts) == 3 and parts[:2] == ["api", "steps"]:
                step_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_step(step_id, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_step(step_id, client_id=client_id))
                    return

            # /api/calendars (External iCal 1-way sync for Workspace & Personal Google Calendars)
            if parts == ["api", "calendars"] and method == "GET":
                self._send_json(HTTPStatus.OK, {"calendars": store.list_external_calendars()})
                return

            if parts == ["api", "calendars"] and method == "POST":
                payload = self._read_json_body()
                self._send_json(HTTPStatus.CREATED, store.create_external_calendar(payload, client_id=client_id))
                return

            if parts == ["api", "calendars", "sync-all"] and method == "POST":
                self._send_json(HTTPStatus.OK, store.sync_all_external_calendars(client_id=client_id))
                return

            if len(parts) == 4 and parts[:2] == ["api", "calendars"] and parts[3] == "sync" and method == "POST":
                cal_id = parts[2]
                self._send_json(HTTPStatus.OK, store.sync_external_calendar(cal_id, client_id=client_id))
                return

            if len(parts) == 3 and parts[:2] == ["api", "calendars"]:
                cal_id = parts[2]
                if method == "PATCH":
                    payload = self._read_json_body()
                    self._send_json(HTTPStatus.OK, store.update_external_calendar(cal_id, payload, client_id=client_id))
                    return
                if method == "DELETE":
                    self._send_json(HTTPStatus.OK, store.delete_external_calendar(cal_id, client_id=client_id))
                    return

            if parts == ["api", "calendar-events"] and method == "GET":
                start_q = (query.get("start") or [""])[0].strip()
                end_q = (query.get("end") or [""])[0].strip()
                if not ISO_DATE_RE.match(start_q) or not ISO_DATE_RE.match(end_q):
                    today_d = date.today()
                    start_q = (today_d - timedelta(days=14)).isoformat()
                    end_q = (today_d + timedelta(days=45)).isoformat()
                self._send_json(HTTPStatus.OK, store.get_calendar_events(start_q, end_q))
                return

            # /api/diary/* (Modular Reflection Journal & 15. Diary Migrator)
            if len(parts) >= 2 and parts[:2] == ["api", "diary"]:
                self._handle_diary_api(method, parts, query)
                return

            raise ApiError(HTTPStatus.NOT_FOUND, "API endpoint not found")
        except cloud_auth.AuthError as err:
            extra_hdrs = {"WWW-Authenticate": "Bearer"} if err.status == HTTPStatus.UNAUTHORIZED else None
            self._send_json(err.status, {"error": err.message, "code": err.code}, extra_headers=extra_hdrs)
        except cover_search.CoverSearchError as err:
            self._send_json(err.status, {"error": err.message})
        except gcs_assets.AssetError as err:
            self._send_json(err.status, {"error": err.message})
        except diary_store.DiaryApiError as err:
            self._send_json(err.status, {"error": err.message})
        except ApiError as err:
            self._send_json(err.status, {"error": err.message})
        except Exception as exc:
            if getattr(self.server, "is_cloud_mode", False):
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "Internal server error"})
            else:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Internal server error: {exc}"})

    @contextmanager
    def _diary_db_or_store(self) -> Iterator[Any]:
        if self.server.storage.is_cloud:
            yield self.server.storage
            return
        with get_connection(self.server.db_path) as conn:
            yield conn

    def _handle_diary_api(self, method: str, parts: list[str], query: dict[str, list[str]]) -> None:
        client_id = (self.headers.get("X-Client-Id") or "").strip() or None

        # GET /api/diary/month?month=YYYY-MM
        if parts == ["api", "diary", "month"] and method == "GET":
            month_q = (query.get("month") or [date.today().strftime("%Y-%m")])[0].strip()
            with self._diary_db_or_store() as target_db:
                res = diary_store.get_month_summary(target_db, month_q)
            self._send_json(HTTPStatus.OK, res)
            return

        # GET / PUT / POST / DELETE /api/diary/day/<YYYY-MM-DD>
        if len(parts) == 4 and parts[:3] == ["api", "diary", "day"]:
            date_str = unquote(parts[3]).strip()
            if method == "GET":
                with self._diary_db_or_store() as target_db:
                    res = diary_store.get_day_bundle(target_db, date_str)
                self._send_json(HTTPStatus.OK, res)
                return
            if method in ("PUT", "POST"):
                payload = self._read_json_body()
                with self._diary_db_or_store() as target_db:
                    res = diary_store.save_day_notes(
                        target_db,
                        self.server.db_path,
                        date_str,
                        payload,
                        asset_store=self.server.asset_store,
                        client_id=client_id,
                    )
                self._send_json(HTTPStatus.OK, res)
                return
            if method == "DELETE":
                with self._diary_db_or_store() as target_db:
                    res = diary_store.delete_day_notes(
                        target_db,
                        self.server.db_path,
                        date_str,
                        asset_store=self.server.asset_store,
                        client_id=client_id,
                    )
                self._send_json(HTTPStatus.OK, res)
                return

        # POST /api/diary/notes
        if parts == ["api", "diary", "notes"] and method == "POST":
            payload = self._read_json_body()
            with self._diary_db_or_store() as target_db:
                res = diary_store.create_single_note(target_db, payload, client_id=client_id)
            self._send_json(HTTPStatus.CREATED if res.get("saved") else HTTPStatus.OK, res)
            return

        # PATCH / DELETE /api/diary/notes/<id>
        if len(parts) == 4 and parts[:3] == ["api", "diary", "notes"]:
            note_id = unquote(parts[3]).strip()
            if method == "PATCH":
                payload = self._read_json_body()
                with self._diary_db_or_store() as target_db:
                    res = diary_store.update_single_note(
                        target_db,
                        self.server.db_path,
                        note_id,
                        payload,
                        asset_store=self.server.asset_store,
                        client_id=client_id,
                    )
                self._send_json(HTTPStatus.OK, res)
                return
            if method == "DELETE":
                with self._diary_db_or_store() as target_db:
                    res = diary_store.delete_single_note(
                        target_db,
                        self.server.db_path,
                        note_id,
                        asset_store=self.server.asset_store,
                        client_id=client_id,
                    )
                self._send_json(HTTPStatus.OK, res)
                return

        # GET /api/diary/lessons?q=...&area=...&quadrant=...
        if parts == ["api", "diary", "lessons"] and method == "GET":
            q = (query.get("q") or [""])[0]
            area = (query.get("area") or [""])[0]
            quadrant = (query.get("quadrant") or [""])[0]
            with self._diary_db_or_store() as target_db:
                res = diary_store.query_lessons(target_db, q=q, area=area, quadrant=quadrant)
            self._send_json(HTTPStatus.OK, res)
            return

        # GET /api/diary/year-pixels?year=YYYY
        if parts == ["api", "diary", "year-pixels"] and method == "GET":
            year_q = (query.get("year") or [str(date.today().year)])[0]
            with self._diary_db_or_store() as target_db:
                res = diary_store.get_year_pixels(target_db, year_q)
            self._send_json(HTTPStatus.OK, res)
            return

        # GET / POST /api/diary/custom-emotions
        if parts == ["api", "diary", "custom-emotions"]:
            if method == "GET":
                with self._diary_db_or_store() as target_db:
                    items = diary_store.get_custom_emotions(target_db)
                self._send_json(HTTPStatus.OK, {"custom_emotions": items})
                return
            if method == "POST":
                payload = self._read_json_body()
                with self._diary_db_or_store() as target_db:
                    created = diary_store.add_custom_emotion(target_db, payload, client_id=client_id)
                self._send_json(HTTPStatus.CREATED, created)
                return

        # POST /api/diary/assets
        if parts == ["api", "diary", "assets"] and method == "POST":
            payload = self._read_json_body()
            date_str = str(payload.get("date") or date.today().isoformat()).strip()
            data_url = str(payload.get("data_url") or "")
            saved = diary_store.save_diary_asset(
                self.server.db_path,
                date_str,
                data_url,
                asset_store=self.server.asset_store,
            )
            self._send_json(HTTPStatus.CREATED, saved)
            return

        # GET / DELETE /api/diary/assets/<rel_path...>
        if len(parts) >= 4 and parts[:3] == ["api", "diary", "assets"]:
            rel_path = "/".join(unquote(p) for p in parts[3:])
            if method == "GET":
                data, ctype = diary_store.read_diary_asset(
                    self.server.db_path,
                    rel_path,
                    asset_store=self.server.asset_store,
                )
                self._send_asset_bytes(data, ctype)
                return
            if method == "DELETE":
                with self._diary_db_or_store() as target_db:
                    res = diary_store.delete_diary_asset_explicit(
                        target_db,
                        self.server.db_path,
                        rel_path,
                        asset_store=self.server.asset_store,
                        client_id=client_id,
                    )
                self._send_json(HTTPStatus.OK, res)
                return

        # GET /api/diary/search?q=...
        if parts == ["api", "diary", "search"] and method == "GET":
            q = (query.get("q") or [""])[0]
            with self._diary_db_or_store() as target_db:
                res = reviews_service.search_diary_and_reviews(target_db, q)
            self._send_json(HTTPStatus.OK, res)
            return

        # GET /api/diary/export-zip
        if parts == ["api", "diary", "export-zip"] and method == "GET":
            with self._diary_db_or_store() as target_db:
                zip_bytes, filename = reviews_service.export_diary_zip_bytes(
                    target_db,
                    self.server.db_path,
                    asset_store=self.server.asset_store,
                )
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
            self.send_header("Content-Length", str(len(zip_bytes)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(zip_bytes)
            return

        # GET /api/diary/migrate/preview & POST /api/diary/migrate/run
        if len(parts) >= 3 and parts[:3] == ["api", "diary", "migrate"]:
            if getattr(self.server, "is_cloud_mode", False) or self.server.storage.is_cloud:
                raise ApiError(
                    HTTPStatus.FORBIDDEN,
                    "Local Diary 15 migrator is disabled in cloud mode",
                )

        if parts == ["api", "diary", "migrate", "preview"] and method == "GET":
            with get_connection(self.server.db_path) as conn:
                res = diary_migrator.preview_migration(conn, self.server.diary15_dir)
            self._send_json(HTTPStatus.OK, res)
            return

        if parts == ["api", "diary", "migrate", "run"] and method == "POST":
            payload = self._read_json_body()
            selected_keys = payload.get("selected_goal_keys")
            if selected_keys is not None and not isinstance(selected_keys, list):
                raise ApiError(HTTPStatus.BAD_REQUEST, "selected_goal_keys must be a list or null")
            with get_connection(self.server.db_path) as conn:
                res = diary_migrator.run_migration(
                    conn,
                    self.server.db_path,
                    self.server.diary15_dir,
                    selected_goal_keys=selected_keys,
                )
            self._send_json(HTTPStatus.OK, res)
            return

        raise ApiError(HTTPStatus.NOT_FOUND, "Diary API endpoint not found")

    def _enforce_client_ip_guard(self) -> bool:
        if getattr(self.server, "tailscale_only", False):
            client_ip = self.client_address[0] if self.client_address else ""
            if not is_allowed_client_ip(client_ip):
                self._send_json(
                    HTTPStatus.FORBIDDEN,
                    {"error": "Access allowed only from localhost or Tailscale"},
                )
                return False
        return True

    def do_GET(self) -> None:
        if not self._enforce_client_ip_guard():
            return
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("GET", parsed.path, parse_qs(parsed.query))
            return
        self._serve_static(parsed.path)

    def do_POST(self) -> None:
        if not self._enforce_client_ip_guard():
            return
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("POST", parsed.path, parse_qs(parsed.query))
            return
        self.send_error(HTTPStatus.METHOD_NOT_ALLOWED, "Method Not Allowed")

    def do_PATCH(self) -> None:
        if not self._enforce_client_ip_guard():
            return
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("PATCH", parsed.path, parse_qs(parsed.query))
            return
        self.send_error(HTTPStatus.METHOD_NOT_ALLOWED, "Method Not Allowed")

    def do_PUT(self) -> None:
        if not self._enforce_client_ip_guard():
            return
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("PUT", parsed.path, parse_qs(parsed.query))
            return
        self.send_error(HTTPStatus.METHOD_NOT_ALLOWED, "Method Not Allowed")

    def do_DELETE(self) -> None:
        if not self._enforce_client_ip_guard():
            return
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("DELETE", parsed.path, parse_qs(parsed.query))
            return
        self.send_error(HTTPStatus.METHOD_NOT_ALLOWED, "Method Not Allowed")


def create_server(
    host: str = HOST,
    port: int = DEFAULT_PORT,
    db_path: Path | str = DEFAULT_DB_PATH,
    public_dir: Path | str = PUBLIC_DIR,
    tailscale_only: bool = False,
    diary15_dir: Path | str | None = None,
    *,
    storage: storage_backend.StorageBackend | None = None,
    storage_backend_name: str | None = None,
    owner_uid: str | None = None,
    firestore_client: Any = None,
    asset_store: gcs_assets.AssetStore | None = None,
    gcs_bucket_name: str | None = None,
    gcs_client: Any = None,
    app_mode: str | None = None,
    cloud_auth_manager: cloud_auth.CloudAuthManager | None = None,
) -> TodoHTTPServer:
    return TodoHTTPServer(
        (host, port),
        Path(db_path),
        Path(public_dir),
        tailscale_only=tailscale_only,
        diary15_dir=Path(diary15_dir) if diary15_dir else None,
        storage=storage,
        storage_backend_name=storage_backend_name,
        owner_uid=owner_uid,
        firestore_client=firestore_client,
        asset_store=asset_store,
        gcs_bucket_name=gcs_bucket_name,
        gcs_client=gcs_client,
        app_mode=app_mode,
        cloud_auth_manager=cloud_auth_manager,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run Personal OS HTTP & SQLite server.")
    parser.add_argument("--host", default=HOST, help=f"Bind host (default: {HOST})")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help=f"Bind port (default: {DEFAULT_PORT})")
    parser.add_argument("--db", default=str(DEFAULT_DB_PATH), help=f"SQLite DB path (default: {DEFAULT_DB_PATH})")
    parser.add_argument(
        "--tailscale-only",
        action="store_true",
        help="Allow only loopback and Tailscale IP ranges (100.64.0.0/10, fd7a:115c:a1e0::/48).",
    )
    args = parser.parse_args(argv)

    server = create_server(args.host, args.port, Path(args.db), tailscale_only=args.tailscale_only)
    if sys.stdout is not None:
        print(f"Personal OS running at http://{args.host}:{server.server_port} (db: {server.db_path})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
