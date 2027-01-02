#!/usr/bin/env python3
"""Storage abstraction layer for Personal OS (SQLite local & Cloud Firestore).

Provides:
- StoreError (shared HTTP-status exception, aliased as server.ApiError)
- Shared domain constants, validation helpers, and pure Recurrence Engine
- StorageBackend abstract interface
- SqliteBackend (default local-first implementation, 100% backward-compatible)
- create_storage_backend() factory reading STORAGE_BACKEND=sqlite|firestore
"""

from __future__ import annotations

from abc import ABC, abstractmethod
import calendar
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from http import HTTPStatus
import json
import os
from pathlib import Path
import re
import sqlite3
from typing import Any, Callable, Iterator
from urllib.parse import urlparse
import urllib.request
import uuid

import diary_store
import reviews_service

# ---------------------------------------------------------------------------
# Shared Domain Constants
# ---------------------------------------------------------------------------

ALLOWED_THEMES = {"blue", "purple", "pink", "red", "green", "teal", "orange", "slate"}
ALLOWED_STATUSES = {"todo", "in_progress", "done"}
ALLOWED_PRIORITIES = {"none", "low", "medium", "high"}
ALLOWED_SMART_VIEWS = {"my-day", "important", "planned", "tasks", "calendar", "projects", "weekly-report", "goals"}
ALLOWED_VIEW_MODES = {"list", "board", "calendar", "timeline"}
ALLOWED_SORT_BYS = {"default", "important", "priority", "due_date", "deadline", "title", "created_at"}
ALLOWED_GROUP_BYS = {"none", "priority", "due_date", "list", "status", "important"}
ALLOWED_FILTER_PRIORITIES = {"all", "high", "medium", "low", "none"}
ALLOWED_FILTER_STATUSES = {"all", "incomplete", "in_progress", "completed"}
ALLOWED_FILTER_DUES = {"all", "overdue", "today", "has_date", "no_date"}


def normalize_filter_by(raw: Any) -> dict[str, Any] | None:
    if raw is None:
        return None
    if isinstance(raw, str):
        raw_s = raw.strip()
        if not raw_s:
            return None
        try:
            raw = json.loads(raw_s)
        except Exception:
            return None
    if not isinstance(raw, dict):
        return None
    out: dict[str, Any] = {}
    pr = raw.get("priority")
    if isinstance(pr, str) and pr in ALLOWED_FILTER_PRIORITIES and pr != "all":
        out["priority"] = pr
    st = raw.get("status")
    if isinstance(st, str) and st in ALLOWED_FILTER_STATUSES and st != "all":
        out["status"] = st
    du = raw.get("due")
    if isinstance(du, str) and du in ALLOWED_FILTER_DUES and du != "all":
        out["due"] = du
    for bk in ("important", "recurring", "has_deadline"):
        if bool(raw.get(bk)):
            out[bk] = True
    return out or None
ALLOWED_RECURRENCE_TYPES = {"daily", "weekdays", "weekends", "weekly", "monthly", "monthly_nth", "yearly"}
ALLOWED_RECURRENCE_BASIS = {"schedule", "completion"}
ALLOWED_GOAL_STATUSES = {"active", "completed", "archived", "deferred"}
ALLOWED_GOAL_AREAS = {"career", "health", "finance", "learning", "personal", "creative"}
ALLOWED_SUBGOAL_KINDS = {"project", "lifestyle"}
ALLOWED_HORIZON_TYPES = {"year", "quarter", "month"}
ALLOWED_CADENCE_PERIODS = {"week", "month"}
ALLOWED_REVIEW_PERIODS = {"week", "month", "quarter", "year"}
ALLOWED_MIT_RANKS = {1, 2, 3}
ALLOWED_FOCUS_TIERS = {"must_win", "maintenance"}
ALLOWED_LOOKBACK_MODES = {"full_year", "mid_year"}
LOOKBACK_TEXT_KEYS = ("moments", "gratitude", "lessons", "wins", "redo")
ALLOWED_COACHING_PROMPT_SCOPES = {
    "life_canvas_lookback",
    "life_canvas_ahead",
    "daily_close",
    "daily_wrapup",
    "weekly_review",
    "weekly_plan",
}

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


class StoreError(Exception):
    """Domain/storage exception carrying an HTTP status code."""

    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = int(status)
        self.message = message


# ---------------------------------------------------------------------------
# Pure Helpers & Recurrence Engine (Shared by SQLite & Firestore Backends)
# ---------------------------------------------------------------------------

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def is_valid_view_key(view_key: str) -> bool:
    if view_key in ALLOWED_SMART_VIEWS:
        return True
    if view_key.startswith("list:") and len(view_key) > 5:
        return True
    return False


def parse_duration_minutes(val: Any) -> int | None:
    if val is None:
        return None
    if isinstance(val, bool) or not isinstance(val, int):
        try:
            if isinstance(val, bool):
                raise ValueError
            parsed = int(val)
        except (TypeError, ValueError) as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "duration_minutes must be a positive integer or null") from exc
    else:
        parsed = val
    if parsed < 1:
        raise StoreError(HTTPStatus.BAD_REQUEST, "duration_minutes must be >= 1")
    return parsed


def normalize_scheduled_time(val: Any) -> str | None:
    if val is None or val == "":
        return None
    s = str(val).strip()
    if not TIME_HHMM_RE.match(s):
        raise StoreError(HTTPStatus.BAD_REQUEST, "scheduled_time must be HH:MM (24h) or null")
    return s


def empty_lookback() -> dict[str, Any]:
    return {
        "mode": "full_year",
        "moments": "",
        "gratitude": "",
        "lessons": "",
        "wins": "",
        "redo": "",
        "custom_answers": {},
    }


def normalize_focus_areas(raw: Any) -> list[str]:
    if raw is None or raw == "":
        return []
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "focus_areas must be an array") from exc
    if not isinstance(raw, list):
        raise StoreError(HTTPStatus.BAD_REQUEST, "focus_areas must be an array")
    out: list[str] = []
    seen: set[str] = set()
    for item in raw:
        if item is None or isinstance(item, (dict, list, bool)):
            continue
        aid = str(item).strip()[:80]
        if not aid or aid in seen:
            continue
        seen.add(aid)
        out.append(aid)
        if len(out) >= 12:
            break
    return out


def deserialize_focus_areas(raw: Any) -> list[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw) if isinstance(raw, str) else raw
        return normalize_focus_areas(parsed) if isinstance(parsed, list) else []
    except Exception:
        return []


def normalize_area_resources(raw: Any) -> dict[str, str]:
    if raw is None or raw == "":
        return {}
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "area_resources must be an object") from exc
    if not isinstance(raw, dict):
        raise StoreError(HTTPStatus.BAD_REQUEST, "area_resources must be an object")
    out: dict[str, str] = {}
    for k, v in raw.items():
        aid = str(k or "").strip()[:80]
        if not aid or v is None:
            continue
        txt = str(v).replace("\r\n", "\n").strip()[:1000]
        if txt:
            out[aid] = txt
        if len(out) >= 32:
            break
    return out


def deserialize_area_resources(raw: Any) -> dict[str, str]:
    if not raw:
        return {}
    try:
        parsed = json.loads(raw) if isinstance(raw, str) else raw
        return normalize_area_resources(parsed) if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def normalize_lookback(raw: Any, existing: dict[str, Any] | None = None) -> dict[str, Any]:
    base = empty_lookback()
    if isinstance(existing, dict):
        base["mode"] = "mid_year" if existing.get("mode") == "mid_year" else "full_year"
        for k in LOOKBACK_TEXT_KEYS:
            base[k] = str(existing.get(k) or "").replace("\r\n", "\n")[:4000]
        if isinstance(existing.get("custom_answers"), dict):
            base["custom_answers"] = {
                str(ck).strip()[:80]: str(cv or "").replace("\r\n", "\n")[:4000]
                for ck, cv in list(existing["custom_answers"].items())[:30]
                if str(ck).strip()
            }
    if raw is None or raw == "":
        return empty_lookback()
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "lookback must be an object") from exc
    if not isinstance(raw, dict):
        raise StoreError(HTTPStatus.BAD_REQUEST, "lookback must be an object")

    if "mode" in raw:
        m = str(raw.get("mode") or "full_year").strip().lower()
        base["mode"] = m if m in ALLOWED_LOOKBACK_MODES else "full_year"
    for k in LOOKBACK_TEXT_KEYS:
        if k in raw:
            base[k] = str(raw.get(k) or "").replace("\r\n", "\n")[:4000]
    if "custom_answers" in raw:
        ca_raw = raw.get("custom_answers")
        if ca_raw is None:
            base["custom_answers"] = {}
        elif not isinstance(ca_raw, dict):
            raise StoreError(HTTPStatus.BAD_REQUEST, "lookback.custom_answers must be an object")
        else:
            clean_ca: dict[str, str] = {}
            for ck, cv in ca_raw.items():
                cid = str(ck or "").strip()[:80]
                if not cid:
                    continue
                txt = str(cv or "").replace("\r\n", "\n")[:4000]
                if txt.strip():
                    clean_ca[cid] = txt
                if len(clean_ca) >= 30:
                    break
            base["custom_answers"] = clean_ca
    return base


def deserialize_lookback(raw: Any) -> dict[str, Any]:
    if not raw:
        return empty_lookback()
    try:
        parsed = json.loads(raw) if isinstance(raw, str) else raw
        return normalize_lookback(parsed) if isinstance(parsed, dict) else empty_lookback()
    except Exception:
        return empty_lookback()


def year_vision_has_content(
    north_star: str,
    subtitle: str,
    focus_areas: list[str],
    area_resources: dict[str, str],
    lookback: dict[str, Any],
) -> bool:
    if north_star.strip() or subtitle.strip():
        return True
    if focus_areas:
        return True
    if any(str(v).strip() for v in area_resources.values()):
        return True
    for k in LOOKBACK_TEXT_KEYS:
        if str(lookback.get(k) or "").strip():
            return True
    ca = lookback.get("custom_answers")
    if isinstance(ca, dict) and any(str(v).strip() for v in ca.values()):
        return True
    return False


def _parse_mit_date_strict(val: Any) -> str | None:
    if val is None or val == "":
        return None
    s = str(val).strip()
    if parse_iso_date_opt(s) is None:
        raise StoreError(HTTPStatus.BAD_REQUEST, "mit_date must be a valid YYYY-MM-DD date or null")
    return s


def _parse_mit_rank_strict(val: Any) -> int | None:
    if val is None or val == "":
        return None
    if isinstance(val, bool):
        raise StoreError(HTTPStatus.BAD_REQUEST, "mit_rank must be 1, 2, 3, or null")
    try:
        rk = int(val)
    except (TypeError, ValueError) as exc:
        raise StoreError(HTTPStatus.BAD_REQUEST, "mit_rank must be 1, 2, 3, or null") from exc
    if rk not in ALLOWED_MIT_RANKS:
        raise StoreError(HTTPStatus.BAD_REQUEST, "mit_rank must be 1, 2, 3, or null")
    return rk


def resolve_mit_fields(
    payload: dict[str, Any],
    *,
    existing_date: str | None = None,
    existing_rank: int | None = None,
    is_create: bool = False,
) -> tuple[str | None, int | None]:
    has_date = "mit_date" in payload
    has_rank = "mit_rank" in payload
    if not has_date and not has_rank:
        return existing_date, existing_rank

    if has_date:
        mit_date = _parse_mit_date_strict(payload.get("mit_date"))
        if mit_date is None:
            # Rule: when mit_date is None, always force mit_rank = None
            return None, None
        if has_rank:
            mit_rank = _parse_mit_rank_strict(payload.get("mit_rank"))
            if mit_rank is None:
                raise StoreError(HTTPStatus.BAD_REQUEST, "mit_rank (1..3) is required when mit_date is set")
            return mit_date, mit_rank
        if not is_create and existing_rank in ALLOWED_MIT_RANKS:
            return mit_date, int(existing_rank)
        raise StoreError(HTTPStatus.BAD_REQUEST, "mit_rank (1..3) is required when mit_date is set")

    # Only mit_rank was sent
    mit_rank = _parse_mit_rank_strict(payload.get("mit_rank"))
    if mit_rank is None:
        return None, None
    if not is_create and existing_date and parse_iso_date_opt(existing_date) is not None:
        return existing_date, mit_rank
    raise StoreError(HTTPStatus.BAD_REQUEST, "mit_date (YYYY-MM-DD) is required when mit_rank is set")


def sanitize_mit_for_import(raw_date: Any, raw_rank: Any) -> tuple[str | None, int | None]:
    try:
        d = _parse_mit_date_strict(raw_date)
        r = _parse_mit_rank_strict(raw_rank)
    except StoreError:
        return None, None
    if d is None or r is None:
        return None, None
    return d, r


def _sanitize_prompt_tree(val: Any, depth: int = 0) -> Any:
    if depth > 4:
        return None
    if val is None or isinstance(val, bool):
        return val
    if isinstance(val, (int, float)):
        return val
    if isinstance(val, str):
        return val.replace("\r\n", "\n")[:1000]
    if isinstance(val, list):
        out_list = []
        for item in val[:40]:
            cleaned = _sanitize_prompt_tree(item, depth + 1)
            if cleaned is not None:
                out_list.append(cleaned)
        return out_list
    if isinstance(val, dict):
        out_dict: dict[str, Any] = {}
        for k, v in list(val.items())[:40]:
            key = str(k or "").strip()[:80]
            if not key:
                continue
            out_dict[key] = _sanitize_prompt_tree(v, depth + 1)
        return out_dict
    return str(val)[:1000]


def normalize_coaching_prompts(
    raw: Any,
    *,
    existing: dict[str, Any] | None = None,
    merge_scopes: bool = False,
) -> dict[str, Any]:
    if raw is None:
        return {}
    if isinstance(raw, str):
        if not raw.strip():
            return {}
        try:
            raw = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "coaching_prompts must be a JSON object") from exc
    if not isinstance(raw, dict):
        raise StoreError(HTTPStatus.BAD_REQUEST, "coaching_prompts must be an object")
    if not raw:
        return {}

    out: dict[str, Any] = dict(existing) if (merge_scopes and isinstance(existing, dict)) else {}
    for scope, cfg in raw.items():
        sc = str(scope or "").strip()
        if sc not in ALLOWED_COACHING_PROMPT_SCOPES:
            raise StoreError(HTTPStatus.BAD_REQUEST, f"Unsupported coaching_prompts scope: {sc}")
        if cfg is None:
            out.pop(sc, None)
            continue
        if not isinstance(cfg, (dict, list)):
            raise StoreError(HTTPStatus.BAD_REQUEST, f"coaching_prompts.{sc} must be an object or array")
        cleaned = _sanitize_prompt_tree(cfg, 1)
        if cleaned == {} or cleaned == []:
            out.pop(sc, None)
        else:
            out[sc] = cleaned
    return out


def deserialize_coaching_prompts(raw: Any) -> dict[str, Any]:
    if not raw:
        return {}
    try:
        parsed = json.loads(raw) if isinstance(raw, str) else raw
        if not isinstance(parsed, dict):
            return {}
        out: dict[str, Any] = {}
        for scope, cfg in parsed.items():
            sc = str(scope or "").strip()
            if sc in ALLOWED_COACHING_PROMPT_SCOPES and isinstance(cfg, (dict, list)):
                out[sc] = _sanitize_prompt_tree(cfg, 1)
        return out
    except Exception:
        return {}


MAX_TASK_REMINDERS = 10
MAX_REMINDER_OFFSET_MINUTES = 43200  # 30 days
REMINDER_AT_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}")


def normalize_reminders(val: Any) -> list[dict[str, Any]] | None:
    """Validate and normalize a list of Todoist-style reminder objects."""
    if val is None or val == "":
        return None
    if isinstance(val, str):
        try:
            val = json.loads(val)
        except json.JSONDecodeError as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid reminders JSON") from exc
    if not isinstance(val, list):
        raise StoreError(HTTPStatus.BAD_REQUEST, "reminders must be an array or null")
    if len(val) == 0:
        return None
    if len(val) > MAX_TASK_REMINDERS:
        raise StoreError(HTTPStatus.BAD_REQUEST, f"Maximum {MAX_TASK_REMINDERS} reminders per task")

    deduped: list[dict[str, Any]] = []
    seen: set[tuple[str, Any]] = set()
    for item in val:
        if not isinstance(item, dict):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Each reminder must be an object")
        rtype = str(item.get("type") or "").strip().lower()
        rid = str(item.get("id") or "").strip()[:64] or uuid.uuid4().hex[:12]
        if rtype == "relative":
            raw_offset = item.get("offset_minutes")
            if isinstance(raw_offset, bool) or raw_offset is None:
                raise StoreError(HTTPStatus.BAD_REQUEST, "relative reminder requires offset_minutes")
            try:
                offset = int(raw_offset)
            except (TypeError, ValueError) as exc:
                raise StoreError(HTTPStatus.BAD_REQUEST, "offset_minutes must be an integer") from exc
            if offset < 0 or offset > MAX_REMINDER_OFFSET_MINUTES:
                raise StoreError(
                    HTTPStatus.BAD_REQUEST,
                    f"offset_minutes must be between 0 and {MAX_REMINDER_OFFSET_MINUTES}",
                )
            key = ("relative", offset)
            if key in seen:
                continue
            seen.add(key)
            deduped.append({"id": rid, "type": "relative", "offset_minutes": offset})
        elif rtype == "absolute":
            raw_at = str(item.get("at") or "").strip()
            if not REMINDER_AT_RE.match(raw_at):
                raise StoreError(HTTPStatus.BAD_REQUEST, "absolute reminder 'at' must be YYYY-MM-DDTHH:MM")
            at = raw_at[:16]
            try:
                datetime.strptime(at, "%Y-%m-%dT%H:%M")
            except ValueError as exc:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid absolute reminder date/time") from exc
            key = ("absolute", at)
            if key in seen:
                continue
            seen.add(key)
            deduped.append({"id": rid, "type": "absolute", "at": at})
        else:
            raise StoreError(HTTPStatus.BAD_REQUEST, "reminder.type must be 'relative' or 'absolute'")

    if not deduped:
        return None
    deduped.sort(key=lambda r: (0, int(r["offset_minutes"])) if r["type"] == "relative" else (1, str(r["at"])))
    return deduped


def serialize_reminders(val: Any) -> str | None:
    norm = normalize_reminders(val)
    if norm is None:
        return None
    return json.dumps(norm, ensure_ascii=False, separators=(",", ":"))


def deserialize_reminders(raw: Any) -> list[dict[str, Any]] | None:
    if not raw:
        return None
    if isinstance(raw, list):
        return raw if raw else None
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, list) and parsed else None
    except (json.JSONDecodeError, TypeError):
        return None


def resolve_single_reminder_at(
    reminder: dict[str, Any],
    *,
    start_date: str | None = None,
    end_date: str | None = None,
    due_date: str | None = None,
    deadline: str | None = None,
    scheduled_time: str | None = None,
) -> str | None:
    rtype = reminder.get("type")
    if rtype == "absolute":
        raw_at = str(reminder.get("at") or "").strip()
        return raw_at[:16] if REMINDER_AT_RE.match(raw_at) else None
    if rtype == "relative":
        anchor_date = start_date or end_date or due_date or deadline
        if not anchor_date or not scheduled_time:
            return None
        d_s = str(anchor_date).strip()[:10]
        t_s = str(scheduled_time).strip()[:5]
        if not ISO_DATE_RE.match(d_s) or not TIME_HHMM_RE.match(t_s):
            return None
        try:
            anchor_dt = datetime.strptime(f"{d_s}T{t_s}", "%Y-%m-%dT%H:%M")
            offset = int(reminder.get("offset_minutes", 0))
            return (anchor_dt - timedelta(minutes=offset)).strftime("%Y-%m-%dT%H:%M")
        except (ValueError, TypeError):
            return None
    return None


def compute_primary_remind_at(
    reminders: list[dict[str, Any]] | None,
    *,
    start_date: str | None = None,
    end_date: str | None = None,
    due_date: str | None = None,
    deadline: str | None = None,
    scheduled_time: str | None = None,
) -> str | None:
    if not reminders:
        return None
    resolved: list[str] = []
    for rem in reminders:
        at = resolve_single_reminder_at(
            rem,
            start_date=start_date,
            end_date=end_date,
            due_date=due_date,
            deadline=deadline,
            scheduled_time=scheduled_time,
        )
        if at:
            resolved.append(at)
    return min(resolved) if resolved else None


def shift_reminders_date(reminders: list[dict[str, Any]] | None, next_iso: str) -> list[dict[str, Any]] | None:
    if not reminders:
        return None
    shifted: list[dict[str, Any]] = []
    for rem in reminders:
        copy = dict(rem)
        if copy.get("type") == "absolute" and copy.get("at"):
            raw_at = str(copy["at"])
            if "T" in raw_at:
                copy["at"] = f"{next_iso}T{raw_at.split('T', 1)[1][:5]}"
        shifted.append(copy)
    return shifted


def normalize_recurrence(val: Any) -> dict[str, Any] | None:
    """Validate and normalize a structured recurrence rule dict (or JSON string)."""
    if val is None or val == "":
        return None
    if isinstance(val, str):
        try:
            val = json.loads(val)
        except json.JSONDecodeError as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence must be valid JSON or an object") from exc
    if not isinstance(val, dict):
        raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence must be an object or null")

    rtype = str(val.get("type") or "").strip().lower()
    if rtype not in ALLOWED_RECURRENCE_TYPES:
        raise StoreError(HTTPStatus.BAD_REQUEST, f"Invalid recurrence type: {rtype}")

    try:
        interval = int(val.get("interval", 1))
    except (TypeError, ValueError) as exc:
        raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence.interval must be a positive integer") from exc
    if interval < 1 or interval > 365:
        raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence.interval must be between 1 and 365")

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
            raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence.weekdays must be a list")
        cleaned_days = sorted(
            {int(d) for d in raw_days if isinstance(d, int) and not isinstance(d, bool) and 0 <= d <= 6}
        )
        if cleaned_days:
            rule["weekdays"] = cleaned_days

    if rtype in {"monthly", "yearly"} and val.get("day_of_month") is not None:
        dom = int(val["day_of_month"])
        if dom != -1 and not (1 <= dom <= 31):
            raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence.day_of_month must be 1..31 or -1")
        rule["day_of_month"] = dom

    if rtype == "yearly" and val.get("month") is not None:
        mo = int(val["month"])
        if not (1 <= mo <= 12):
            raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence.month must be 1..12")
        rule["month"] = mo

    if rtype == "monthly_nth":
        nth = int(val.get("nth", 1))
        nth_wd = int(val.get("nth_weekday", 1))
        if nth not in {1, 2, 3, 4, -1} or not (0 <= nth_wd <= 6):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid monthly_nth recurrence parameters")
        rule["nth"] = nth
        rule["nth_weekday"] = nth_wd

    start = val.get("start")
    if start is not None and str(start).strip():
        start_s = str(start).strip()
        if not ISO_DATE_RE.match(start_s):
            raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence.start must be YYYY-MM-DD")
        rule["start"] = start_s

    until = val.get("until")
    if until is not None and str(until).strip():
        until_s = str(until).strip()
        if not ISO_DATE_RE.match(until_s):
            raise StoreError(HTTPStatus.BAD_REQUEST, "recurrence.until must be YYYY-MM-DD")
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


def parse_iso_date_opt(iso: str | None) -> date | None:
    if not iso or not ISO_DATE_RE.match(str(iso).strip()):
        return None
    try:
        y, m, d = (int(p) for p in str(iso).strip().split("-"))
        return date(y, m, d)
    except ValueError:
        return None


def _py_to_js_day(dt: date) -> int:
    return (dt.weekday() + 1) % 7


def _js_to_mon_offset(js_day: int) -> int:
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
        while cand.weekday() >= 5:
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
            cur_offset = base.weekday()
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
    comp_dt = parse_iso_date_opt(completed_date_iso) or date.today()
    sched_dt = parse_iso_date_opt(scheduled_date_iso)
    basis = rule.get("basis", "schedule")

    if basis == "completion" or sched_dt is None:
        next_dt = _step_recurrence_once(rule, comp_dt)
    else:
        next_dt = _step_recurrence_once(rule, sched_dt)
        if sched_dt < comp_dt:
            guard = 0
            while next_dt <= comp_dt and guard < 500:
                next_dt = _step_recurrence_once(rule, next_dt)
                guard += 1

    start_dt = parse_iso_date_opt(rule.get("start"))
    if start_dt is not None and next_dt < start_dt:
        next_dt = start_dt

    until_dt = parse_iso_date_opt(rule.get("until"))
    if until_dt is not None and next_dt > until_dt:
        return None
    return next_dt.isoformat()


def mask_api_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 10:
        return "****"
    return f"{key[:6]}...{key[-4:]}"


def mask_ics_url(url: str) -> str:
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


def parse_external_calendars_env(raw_json: str | None = None) -> list[dict[str, Any]]:
    """Parse EXTERNAL_CALENDARS_JSON mounted from Google Cloud Secret Manager.

    Expected JSON array items:
      {"id": "work", "name": "Work", "color": "blue", "enabled": true, "ics_url": "https://..."}
    """
    raw = os.environ.get("EXTERNAL_CALENDARS_JSON", "[]") if raw_json is None else raw_json
    raw_s = str(raw or "").strip()
    if not raw_s:
        return []
    try:
        parsed = json.loads(raw_s)
    except (json.JSONDecodeError, TypeError):
        return []
    if not isinstance(parsed, list):
        return []

    out: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for idx, item in enumerate(parsed):
        if not isinstance(item, dict):
            continue
        ics_url = str(item.get("ics_url") or "").strip()
        if not ics_url.startswith(("https://", "http://")):
            continue
        cid = str(item.get("id") or f"cal-{idx + 1}").strip()[:80]
        if not cid or cid in seen_ids:
            continue
        seen_ids.add(cid)
        name = str(item.get("name") or cid).strip()[:80] or cid
        color = str(item.get("color") or "blue").strip().lower()
        if color not in ALLOWED_THEMES:
            color = "blue"
        out.append(
            {
                "id": cid,
                "name": name,
                "color": color,
                "enabled": bool(item.get("enabled", True)),
                "ics_url": ics_url,
            }
        )
    return out


def fetch_ics_text_from_url(url: str) -> str:
    clean = str(url or "").strip()
    if not clean.startswith(("https://", "http://")):
        raise ValueError("Calendar URL must start with https:// or http://")
    req = urllib.request.Request(clean, headers={"User-Agent": "PersonalOS-iCalSync/1.0"})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=15) as resp:
        raw_bytes = resp.read(12 * 1024 * 1024)
    return raw_bytes.decode("utf-8", errors="replace")


# ---------------------------------------------------------------------------
# Abstract Storage Backend Interface
# ---------------------------------------------------------------------------

class StorageBackend(ABC):
    """Repository interface for Personal OS core data storage."""

    backend_name: str = "base"
    is_cloud: bool = False

    @abstractmethod
    def init(self) -> None:
        """Initialize storage schema / seed default life areas exactly once."""

    @abstractmethod
    def get_sync_state(self) -> dict[str, Any]:
        """Return multi-device sync revision metadata."""

    @abstractmethod
    def touch_sync_state(self, domain: str, client_id: str | None = None) -> None:
        """Record a mutation so other connected devices refresh."""

    # Settings & AI Config
    @abstractmethod
    def get_settings(self) -> dict[str, Any]: ...

    @abstractmethod
    def update_settings(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def get_unsplash_access_key(self) -> str: ...

    @abstractmethod
    def get_ai_config(self) -> dict[str, Any]: ...

    @abstractmethod
    def update_ai_config(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    # Bootstrap, Export, Import (Backup v11)
    @abstractmethod
    def fetch_bootstrap(self) -> dict[str, Any]: ...

    @abstractmethod
    def export_backup(self) -> dict[str, Any]: ...

    @abstractmethod
    def import_backup(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    # Folders
    @abstractmethod
    def create_folder(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_folder(self, folder_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_folder(self, folder_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    # Lists
    @abstractmethod
    def list_lists_brief(self) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_list(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_list(self, list_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_list(self, list_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    # View Prefs & View Settings
    @abstractmethod
    def update_view_pref(self, view_key: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_view_settings(self, view_key: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    # Tasks, Recurrence, Absorb & Steps
    @abstractmethod
    def get_task(self, task_id: str) -> dict[str, Any] | None: ...

    @abstractmethod
    def create_task(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_task(self, task_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def complete_recurring_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def complete_recurring_forever(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def restore_recurring_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def absorb_task_as_step(self, target_id: str, source_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def create_step(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_step(self, step_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_step(self, step_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    # Year Visions, Goals, Sub-goals & Check-ins
    @abstractmethod
    def get_year_vision(self, year: int) -> dict[str, Any]: ...

    @abstractmethod
    def upsert_year_vision(self, year: int, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def get_goal(self, goal_id: str) -> dict[str, Any] | None: ...

    @abstractmethod
    def get_goal_notes(self, goal_id: str) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_goal(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_goal(self, goal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> tuple[dict[str, Any], str | None]: ...

    @abstractmethod
    def delete_goal(self, goal_id: str, *, client_id: str | None = None) -> tuple[dict[str, Any], str | None]: ...

    @abstractmethod
    def is_goal_cover_in_use(self, rel_path: str) -> bool: ...

    @abstractmethod
    def create_sub_goal(self, goal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_sub_goal(self, sg_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_sub_goal(self, sg_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def toggle_sub_goal_checkin(self, sg_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    # Life Areas & Wheel Reviews
    @abstractmethod
    def list_life_areas(self) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_life_area(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_life_area(self, area_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_life_area(self, area_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def upsert_wheel_review(self, period_type: str, period_key: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_wheel_review(self, period_type: str, period_key: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    # External Calendars & Events
    @abstractmethod
    def list_external_calendars(self) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_external_calendar(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def update_external_calendar(self, cal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def delete_external_calendar(self, cal_id: str, *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def sync_external_calendar(
        self,
        cal_id: str,
        *,
        ics_text_override: str | None = None,
        client_id: str | None = None,
    ) -> dict[str, Any]: ...

    @abstractmethod
    def sync_all_external_calendars(self, *, client_id: str | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def get_calendar_events(self, start_date: str, end_date: str) -> dict[str, Any]: ...


# ---------------------------------------------------------------------------
# SQLite Local-First Implementation (Default)
# ---------------------------------------------------------------------------

@contextmanager
def sqlite_connection(db_path: Path) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
    finally:
        conn.close()


def init_sqlite_db(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite_connection(db_path) as conn:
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
                focus_areas_json TEXT NOT NULL DEFAULT '[]',
                area_resources_json TEXT NOT NULL DEFAULT '{}',
                lookback_json TEXT NOT NULL DEFAULT '{}',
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
                mit_date TEXT NULL,
                mit_rank INTEGER NULL,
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

        yv_cols = {row["name"] for row in conn.execute("PRAGMA table_info(year_visions)").fetchall()}
        if "focus_areas_json" not in yv_cols:
            conn.execute("ALTER TABLE year_visions ADD COLUMN focus_areas_json TEXT NOT NULL DEFAULT '[]';")
        if "area_resources_json" not in yv_cols:
            conn.execute("ALTER TABLE year_visions ADD COLUMN area_resources_json TEXT NOT NULL DEFAULT '{}';")
        if "lookback_json" not in yv_cols:
            conn.execute("ALTER TABLE year_visions ADD COLUMN lookback_json TEXT NOT NULL DEFAULT '{}';")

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
        if "mit_date" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN mit_date TEXT NULL;")
        if "mit_rank" not in cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN mit_rank INTEGER NULL;")

        conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_mit_date ON tasks(mit_date);")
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

        # Seed default 6 life areas exactly once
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


# Row serializers for SQLite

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


def compute_synced_habit_task_title(
    task_title: str,
    old_sg_title: str,
    new_sg_title: str,
    old_level: str,
    new_level: str,
) -> str:
    cur = str(task_title or "").strip()
    old_t = str(old_sg_title or "").strip()
    new_t = str(new_sg_title or "").strip() or old_t
    old_lv = str(old_level or "").strip()
    new_lv = str(new_level or "").strip()

    if old_lv == new_lv and old_t == new_t:
        return cur

    base = cur
    if old_lv:
        for sep in (" — ", " - "):
            suffix = f"{sep}{old_lv}"
            if base.endswith(suffix):
                base = base[: -len(suffix)].rstrip()
                break

    if base == old_t:
        base = new_t

    if new_lv:
        if base.endswith(f" — {new_lv}"):
            return base
        return f"{base} — {new_lv}"
    return base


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


def row_to_year_vision(row: sqlite3.Row) -> dict[str, Any]:
    keys = set(row.keys())
    ns = row["north_star"] or ""
    sub = row["subtitle"] or ""
    focus_areas = deserialize_focus_areas(row["focus_areas_json"]) if "focus_areas_json" in keys else []
    area_resources = deserialize_area_resources(row["area_resources_json"]) if "area_resources_json" in keys else {}
    lookback = deserialize_lookback(row["lookback_json"]) if "lookback_json" in keys else empty_lookback()
    return {
        "year": int(row["year"]),
        "north_star": ns,
        "subtitle": sub,
        "focus_areas": focus_areas,
        "area_resources": area_resources,
        "lookback": lookback,
        "updated_at": row["updated_at"],
        "exists": year_vision_has_content(ns, sub, focus_areas, area_resources, lookback),
    }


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


def row_to_task(row: sqlite3.Row, steps: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    keys = set(row.keys())
    raw_mit_date = row["mit_date"] if "mit_date" in keys else None
    raw_mit_rank = row["mit_rank"] if "mit_rank" in keys else None
    mit_date, mit_rank = sanitize_mit_for_import(raw_mit_date, raw_mit_rank)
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
        "reminders": deserialize_reminders(row["reminders"]) if "reminders" in keys else None,
        "duration_minutes": int(row["duration_minutes"]) if row["duration_minutes"] is not None else None,
        "scheduled_time": row["scheduled_time"],
        "recurrence": deserialize_recurrence(row["recurrence"]),
        "mit_date": mit_date,
        "mit_rank": mit_rank,
        "note": row["note"],
        "position": int(row["position"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "steps": steps if steps is not None else [],
    }


def row_to_external_calendar(row: sqlite3.Row, event_count: int = 0) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "url_masked": mask_ics_url(row["ics_url"]),
        "color": row["color"] if row["color"] in ALLOWED_THEMES else "blue",
        "enabled": bool(row["enabled"]),
        "last_synced_at": row["last_synced_at"],
        "last_error": row["last_error"],
        "event_count": event_count,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _sqlite_fetch_task_with_steps(conn: sqlite3.Connection, task_id: str) -> dict[str, Any] | None:
    task_row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    if task_row is None:
        return None
    step_rows = conn.execute(
        "SELECT * FROM steps WHERE task_id = ? ORDER BY position ASC, created_at ASC",
        (task_id,),
    ).fetchall()
    return row_to_task(task_row, [row_to_step(s) for s in step_rows])


def _sqlite_fetch_sub_goal_with_checkins(conn: sqlite3.Connection, sub_goal_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM sub_goals WHERE id = ?", (sub_goal_id,)).fetchone()
    if row is None:
        return None
    c_rows = conn.execute(
        "SELECT checkin_date FROM goal_checkins WHERE sub_goal_id = ? ORDER BY checkin_date ASC",
        (sub_goal_id,),
    ).fetchall()
    return row_to_sub_goal(row, [r["checkin_date"] for r in c_rows])


def _sqlite_fetch_goal_with_children(conn: sqlite3.Connection, goal_id: str) -> dict[str, Any] | None:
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


def _sqlite_fetch_all_goals_with_children(conn: sqlite3.Connection) -> list[dict[str, Any]]:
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


def _sqlite_fetch_all_life_areas(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM life_areas ORDER BY position ASC, created_at ASC").fetchall()
    return [row_to_life_area(r) for r in rows]


def _sqlite_fetch_all_wheel_reviews(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM wheel_reviews ORDER BY period_type ASC, period_key DESC").fetchall()
    return [row_to_wheel_review(r) for r in rows]


def _sqlite_fetch_year_vision(conn: sqlite3.Connection, year: int) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM year_visions WHERE year = ?", (int(year),)).fetchone()
    if row is None:
        return {
            "year": int(year),
            "north_star": "",
            "subtitle": "",
            "focus_areas": [],
            "area_resources": {},
            "lookback": empty_lookback(),
            "updated_at": "",
            "exists": False,
        }
    return row_to_year_vision(row)


def _sqlite_fetch_all_year_visions(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    rows = conn.execute("SELECT * FROM year_visions ORDER BY year DESC").fetchall()
    return {str(int(r["year"])): row_to_year_vision(r) for r in rows}


def _sqlite_fetch_all_external_calendars(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM external_calendars ORDER BY created_at ASC").fetchall()
    cnt_rows = conn.execute(
        "SELECT calendar_id, COUNT(*) AS c FROM external_events GROUP BY calendar_id"
    ).fetchall()
    counts = {r["calendar_id"]: int(r["c"]) for r in cnt_rows}
    return [row_to_external_calendar(r, counts.get(r["id"], 0)) for r in rows]


def _sqlite_get_unsplash_key(conn: sqlite3.Connection) -> str:
    row = conn.execute("SELECT value FROM app_settings WHERE key = 'unsplash_access_key'").fetchone()
    return str(row["value"] or "").strip() if row else ""


def _sqlite_get_coaching_prompts(conn: sqlite3.Connection) -> dict[str, Any]:
    row = conn.execute("SELECT value FROM app_settings WHERE key = 'coaching_prompts'").fetchone()
    return deserialize_coaching_prompts(row["value"]) if row else {}


def _sqlite_get_ai_config(conn: sqlite3.Connection) -> dict[str, Any]:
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
        "key_masked": mask_api_key(effective_key),
        "source": source,
        "model": model,
        "allowed_models": list(ALLOWED_GEMINI_MODELS),
        "_api_key": effective_key,
    }


def _sqlite_fetch_bootstrap(conn: sqlite3.Connection) -> dict[str, Any]:
    folder_rows = conn.execute("SELECT * FROM folders ORDER BY position ASC, created_at ASC").fetchall()
    list_rows = conn.execute("SELECT * FROM lists ORDER BY position ASC, created_at ASC").fetchall()
    task_rows = conn.execute("SELECT * FROM tasks ORDER BY position ASC, created_at DESC").fetchall()
    step_rows = conn.execute("SELECT * FROM steps ORDER BY position ASC, created_at ASC").fetchall()

    steps_by_task: dict[str, list[dict[str, Any]]] = {}
    for s in step_rows:
        steps_by_task.setdefault(s["task_id"], []).append(row_to_step(s))

    pref_rows = conn.execute("SELECT view_key, background, view_mode, sort_by, group_by, filter_by FROM view_prefs").fetchall()
    view_prefs = {r["view_key"]: r["background"] for r in pref_rows if r["background"] is not None}
    view_settings = {}
    for r in pref_rows:
        fb = normalize_filter_by(r["filter_by"])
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
        "goals": _sqlite_fetch_all_goals_with_children(conn),
        "year_visions": _sqlite_fetch_all_year_visions(conn),
        "life_areas": _sqlite_fetch_all_life_areas(conn),
        "wheel_reviews": _sqlite_fetch_all_wheel_reviews(conn),
        "external_calendars": _sqlite_fetch_all_external_calendars(conn),
        "view_prefs": view_prefs,
        "view_settings": view_settings,
        "has_unsplash_key": bool(_sqlite_get_unsplash_key(conn)),
        "coaching_prompts": _sqlite_get_coaching_prompts(conn),
        "diary_meta": {
            "today": today_iso,
            "today_quadrant": (today_day["primary_quadrant"] or "") if today_day else "",
            "today_note_count": int(today_day["note_count"]) if today_day else 0,
            "starred_count": int(starred_cnt),
            "total_days": int(total_days),
            "custom_emotions": diary_store.get_custom_emotions(conn),
        },
    }


def _sqlite_sync_external_calendar(
    conn: sqlite3.Connection,
    cal_id: str,
    ics_parser: Callable[[str, date, date], list[dict[str, Any]]],
    ics_text_override: str | None = None,
) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM external_calendars WHERE id = ?", (cal_id,)).fetchone()
    if row is None:
        raise StoreError(HTTPStatus.NOT_FOUND, "External calendar not found")

    ts = now_iso()
    try:
        if ics_text_override is not None:
            raw_text = ics_text_override
        else:
            raw_text = fetch_ics_text_from_url(str(row["ics_url"] or ""))

        if "BEGIN:VCALENDAR" not in raw_text.upper():
            raise ValueError("URL did not return a valid iCal (.ics) calendar")

        today_d = date.today()
        win_start = today_d - timedelta(days=60)
        win_end = today_d + timedelta(days=365)
        events = ics_parser(raw_text, win_start, win_end)

        conn.execute("DELETE FROM external_events WHERE calendar_id = ?", (cal_id,))
        conn.executemany(
            """
            INSERT INTO external_events (
                id, calendar_id, uid, title, start_date, end_date, start_time, end_time, all_day, location, description
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    str(uuid.uuid4()),
                    cal_id,
                    ev["uid"],
                    ev["title"],
                    ev["start_date"],
                    ev["end_date"],
                    ev["start_time"],
                    ev["end_time"],
                    1 if ev["all_day"] else 0,
                    ev["location"],
                    ev["description"],
                )
                for ev in events
            ],
        )
        conn.execute(
            "UPDATE external_calendars SET last_synced_at = ?, last_error = NULL, updated_at = ? WHERE id = ?",
            (ts, ts, cal_id),
        )
        conn.commit()
    except Exception as exc:
        err_msg = str(exc)[:260]
        conn.execute(
            "UPDATE external_calendars SET last_error = ?, updated_at = ? WHERE id = ?",
            (err_msg, ts, cal_id),
        )
        conn.commit()

    updated = conn.execute("SELECT * FROM external_calendars WHERE id = ?", (cal_id,)).fetchone()
    cnt = conn.execute("SELECT COUNT(*) AS c FROM external_events WHERE calendar_id = ?", (cal_id,)).fetchone()["c"]
    return row_to_external_calendar(updated, int(cnt))


class SqliteBackend(StorageBackend):
    """Local SQLite WAL implementation of StorageBackend."""

    backend_name = "sqlite"
    is_cloud = False

    def __init__(
        self,
        db_path: Path | str,
        ics_parser: Callable[[str, date, date], list[dict[str, Any]]],
    ) -> None:
        self.db_path = Path(db_path).resolve()
        self._ics_parser = ics_parser

    def _conn(self) -> Iterator[sqlite3.Connection]:
        return sqlite_connection(self.db_path)

    def init(self) -> None:
        init_sqlite_db(self.db_path)

    def get_sync_state(self) -> dict[str, Any]:
        return {"revision": 0, "domain": "", "updated_at": "", "last_client_id": ""}

    def touch_sync_state(self, domain: str, client_id: str | None = None) -> None:
        return None

    # --- Settings & AI Config ---

    def get_settings(self) -> dict[str, Any]:
        with self._conn() as conn:
            has_u = bool(_sqlite_get_unsplash_key(conn))
            prompts = _sqlite_get_coaching_prompts(conn)
        return {"has_unsplash_key": has_u, "coaching_prompts": prompts}

    def update_settings(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            if "unsplash_access_key" in payload:
                raw_k = payload.get("unsplash_access_key")
                clean_k = str(raw_k).strip() if raw_k is not None else ""
                if clean_k:
                    conn.execute(
                        """
                        INSERT INTO app_settings (key, value, updated_at)
                        VALUES ('unsplash_access_key', ?, ?)
                        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                        """,
                        (clean_k, ts),
                    )
                else:
                    conn.execute("DELETE FROM app_settings WHERE key = 'unsplash_access_key'")
            if "coaching_prompts" in payload:
                cur_prompts = _sqlite_get_coaching_prompts(conn)
                raw_cp = payload.get("coaching_prompts")
                next_prompts = normalize_coaching_prompts(raw_cp, existing=cur_prompts, merge_scopes=True)
                if next_prompts:
                    cp_json = json.dumps(next_prompts, ensure_ascii=False, separators=(",", ":"))
                    conn.execute(
                        """
                        INSERT INTO app_settings (key, value, updated_at)
                        VALUES ('coaching_prompts', ?, ?)
                        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                        """,
                        (cp_json, ts),
                    )
                else:
                    conn.execute("DELETE FROM app_settings WHERE key = 'coaching_prompts'")
            conn.commit()
            has_u = bool(_sqlite_get_unsplash_key(conn))
            prompts = _sqlite_get_coaching_prompts(conn)
        return {"has_unsplash_key": has_u, "coaching_prompts": prompts}

    def get_unsplash_access_key(self) -> str:
        with self._conn() as conn:
            return _sqlite_get_unsplash_key(conn)

    def get_ai_config(self) -> dict[str, Any]:
        with self._conn() as conn:
            return _sqlite_get_ai_config(conn)

    def update_ai_config(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            if "api_key" in payload:
                raw_key = payload.get("api_key")
                clean_key = str(raw_key).strip() if raw_key is not None else ""
                if clean_key:
                    conn.execute(
                        """
                        INSERT INTO app_settings (key, value, updated_at)
                        VALUES ('gemini_api_key', ?, ?)
                        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                        """,
                        (clean_key, ts),
                    )
                else:
                    conn.execute("DELETE FROM app_settings WHERE key = 'gemini_api_key'")
            if "model" in payload:
                m = str(payload.get("model") or "").strip()
                if m not in ALLOWED_GEMINI_MODELS:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Unsupported Gemini model")
                conn.execute(
                    """
                    INSERT INTO app_settings (key, value, updated_at)
                    VALUES ('gemini_model', ?, ?)
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                    """,
                    (m, ts),
                )
            conn.commit()
            return _sqlite_get_ai_config(conn)

    # --- Bootstrap, Export, Import ---

    def fetch_bootstrap(self) -> dict[str, Any]:
        with self._conn() as conn:
            return _sqlite_fetch_bootstrap(conn)

    def export_backup(self) -> dict[str, Any]:
        with self._conn() as conn:
            data = _sqlite_fetch_bootstrap(conn)
            diary_backup = diary_store.export_diary_backup_data(conn)
        return {
            "version": 12,
            "exported_at": now_iso(),
            "folders": data["folders"],
            "lists": data["lists"],
            "tasks": data["tasks"],
            "goals": data["goals"],
            "year_visions": data["year_visions"],
            "life_areas": data["life_areas"],
            "wheel_reviews": data["wheel_reviews"],
            "view_prefs": data["view_prefs"],
            "view_settings": data["view_settings"],
            "coaching_prompts": data["coaching_prompts"],
            "diary_days": diary_backup["diary_days"],
            "diary_notes": diary_backup["diary_notes"],
            "diary_custom_emotions": diary_backup["diary_custom_emotions"],
        }

    def import_backup(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        folders_in = payload.get("folders") or []
        lists_in = payload.get("lists")
        tasks_in = payload.get("tasks")
        goals_in = payload.get("goals") or []
        life_areas_in = payload.get("life_areas")
        wheel_reviews_in = payload.get("wheel_reviews") or []
        view_prefs_in = payload.get("view_prefs") or {}
        view_settings_in = payload.get("view_settings") or {}
        if (
            not isinstance(folders_in, list)
            or not isinstance(lists_in, list)
            or not isinstance(tasks_in, list)
            or not isinstance(goals_in, list)
            or (life_areas_in is not None and not isinstance(life_areas_in, list))
            or not isinstance(wheel_reviews_in, list)
        ):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Backup JSON must contain 'lists' and 'tasks' arrays")
        mode = payload.get("mode", "replace")
        if mode not in ("replace", "merge"):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid import mode")

        ts = now_iso()
        with self._conn() as conn:
            conn.execute("BEGIN")
            if mode == "replace":
                conn.execute("DELETE FROM steps")
                conn.execute("DELETE FROM tasks")
                conn.execute("DELETE FROM goal_checkins")
                conn.execute("DELETE FROM sub_goals")
                conn.execute("DELETE FROM goals")
                conn.execute("DELETE FROM year_visions")
                conn.execute("DELETE FROM wheel_reviews")
                if life_areas_in is not None:
                    conn.execute("DELETE FROM life_areas")
                conn.execute("DELETE FROM lists")
                conn.execute("DELETE FROM folders")
                conn.execute("DELETE FROM view_prefs")
                conn.execute("DELETE FROM app_settings WHERE key = 'coaching_prompts'")

            if "coaching_prompts" in payload and payload.get("coaching_prompts") is not None:
                cur_cp = _sqlite_get_coaching_prompts(conn) if mode == "merge" else {}
                raw_cp = payload.get("coaching_prompts")
                if isinstance(raw_cp, dict):
                    clean_cp = deserialize_coaching_prompts({**cur_cp, **raw_cp})
                    if clean_cp:
                        conn.execute(
                            """
                            INSERT INTO app_settings (key, value, updated_at)
                            VALUES ('coaching_prompts', ?, ?)
                            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                            """,
                            (json.dumps(clean_cp, ensure_ascii=False, separators=(",", ":")), ts),
                        )

            if isinstance(life_areas_in, list):
                for a_idx, a in enumerate(life_areas_in):
                    if not isinstance(a, dict):
                        continue
                    a_name = str(a.get("name") or "").strip()
                    if not a_name:
                        continue
                    a_id = str(a.get("id") or uuid.uuid4())
                    a_icon = str(a.get("icon") or "🎯").strip()[:8] or "🎯"
                    a_color = str(a.get("color") or "blue")
                    if a_color not in ALLOWED_THEMES:
                        a_color = "blue"
                    a_pos = int(a.get("position", a_idx))
                    conn.execute(
                        """
                        INSERT OR REPLACE INTO life_areas (id, name, icon, color, position, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (a_id, a_name, a_icon, a_color, a_pos, str(a.get("created_at") or ts), str(a.get("updated_at") or ts)),
                    )

            for wr in wheel_reviews_in:
                if not isinstance(wr, dict):
                    continue
                p_type = str(wr.get("period_type") or "").strip().lower()
                p_key = str(wr.get("period_key") or "").strip()
                if p_type not in ALLOWED_REVIEW_PERIODS or not p_key:
                    continue
                wr_id = str(wr.get("id") or uuid.uuid4())
                s_json = json.dumps(wr.get("scores") if isinstance(wr.get("scores"), dict) else {}, ensure_ascii=False)
                ai_json = json.dumps(wr.get("action_items") if isinstance(wr.get("action_items"), list) else [], ensure_ascii=False)
                pfr_json = json.dumps(wr.get("prev_focus_review") if isinstance(wr.get("prev_focus_review"), list) else [], ensure_ascii=False)
                nf_list = reviews_service._sanitize_focus_list(wr.get("next_focus")) if isinstance(wr.get("next_focus"), list) else []
                nf_json = json.dumps(nf_list, ensure_ascii=False)
                use_custom = 1 if wr.get("use_custom_scores", True) else 0
                ad_val = wr.get("ai_draft")
                ad_json = json.dumps(ad_val, ensure_ascii=False) if isinstance(ad_val, dict) else None
                conn.execute(
                    """
                    INSERT OR REPLACE INTO wheel_reviews (
                        id, period_type, period_key, scores_json, wins, improvements, lessons,
                        action_items_json, highlights_md, lessons_md, prev_focus_review_json,
                        next_focus_json, use_custom_scores, ai_draft_json, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        wr_id,
                        p_type,
                        p_key,
                        s_json,
                        str(wr.get("wins") or ""),
                        str(wr.get("improvements") or "")[:20000],
                        str(wr.get("lessons") or ""),
                        ai_json,
                        str(wr.get("highlights_md") or ""),
                        str(wr.get("lessons_md") or ""),
                        pfr_json,
                        nf_json,
                        use_custom,
                        ad_json,
                        str(wr.get("created_at") or ts),
                        str(wr.get("updated_at") or ts),
                    ),
                )

            if isinstance(view_prefs_in, dict):
                for vk, bg_val in view_prefs_in.items():
                    if vk in ALLOWED_SMART_VIEWS:
                        bg_str = str(bg_val) if bg_val is not None else None
                        conn.execute(
                            """
                            INSERT INTO view_prefs (view_key, background, updated_at)
                            VALUES (?, ?, ?)
                            ON CONFLICT(view_key) DO UPDATE SET
                                background = excluded.background,
                                updated_at = excluded.updated_at
                            """,
                            (vk, bg_str, ts),
                        )

            if isinstance(view_settings_in, dict):
                for vk, cfg in view_settings_in.items():
                    if not is_valid_view_key(str(vk)) or not isinstance(cfg, dict):
                        continue
                    vm = cfg.get("view_mode")
                    sb = cfg.get("sort_by")
                    gb = cfg.get("group_by")
                    fb = normalize_filter_by(cfg.get("filter_by"))
                    vm_val = str(vm) if vm in ALLOWED_VIEW_MODES else None
                    sb_val = str(sb) if sb in ALLOWED_SORT_BYS else None
                    gb_val = str(gb) if gb in ALLOWED_GROUP_BYS else None
                    fb_json = json.dumps(fb, ensure_ascii=False) if fb else None
                    conn.execute(
                        """
                        INSERT INTO view_prefs (view_key, view_mode, sort_by, group_by, filter_by, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?)
                        ON CONFLICT(view_key) DO UPDATE SET
                            view_mode = excluded.view_mode,
                            sort_by = excluded.sort_by,
                            group_by = excluded.group_by,
                            filter_by = excluded.filter_by,
                            updated_at = excluded.updated_at
                        """,
                        (str(vk), vm_val, sb_val, gb_val, fb_json, ts),
                    )

            inserted_folders = 0
            valid_folder_ids: set[str] = set()
            if mode == "merge":
                for row in conn.execute("SELECT id FROM folders").fetchall():
                    valid_folder_ids.add(row["id"])

            for idx, f_item in enumerate(folders_in):
                if not isinstance(f_item, dict):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Each folder item must be an object")
                f_name = str(f_item.get("name", "")).strip()
                if not f_name:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Folder name cannot be empty")
                f_id = str(f_item.get("id") or uuid.uuid4())
                f_coll = 1 if bool(f_item.get("collapsed", False)) else 0
                f_pos = int(f_item.get("position", idx))
                f_cat = str(f_item.get("created_at") or ts)
                f_uat = str(f_item.get("updated_at") or ts)
                conn.execute(
                    """
                    INSERT OR REPLACE INTO folders (id, name, collapsed, position, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (f_id, f_name, f_coll, f_pos, f_cat, f_uat),
                )
                valid_folder_ids.add(f_id)
                inserted_folders += 1

            inserted_lists = 0
            valid_list_ids: set[str] = set()
            if mode == "merge":
                for row in conn.execute("SELECT id FROM lists").fetchall():
                    valid_list_ids.add(row["id"])

            for idx, item in enumerate(lists_in):
                if not isinstance(item, dict):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Each list item must be an object")
                name = str(item.get("name", "")).strip()
                if not name:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "List name cannot be empty")
                list_id = str(item.get("id") or uuid.uuid4())
                folder_id = item.get("folder_id")
                if folder_id is not None:
                    folder_id = str(folder_id)
                    if folder_id not in valid_folder_ids:
                        folder_id = None
                icon = str(item.get("icon") or "☰")[:8]
                theme = str(item.get("theme") or "blue")
                if theme not in ALLOWED_THEMES:
                    theme = "blue"
                background = str(item["background"]) if item.get("background") is not None else None
                archived = 1 if item.get("archived") else 0
                raw_arch_at = item.get("archived_at")
                archived_at = (str(raw_arch_at) if raw_arch_at else ts) if archived else None
                pos = int(item.get("position", idx))
                c_at = str(item.get("created_at") or ts)
                u_at = str(item.get("updated_at") or ts)
                conn.execute(
                    """
                    INSERT OR REPLACE INTO lists (id, folder_id, name, icon, theme, background, archived, archived_at, position, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (list_id, folder_id, name, icon, theme, background, archived, archived_at, pos, c_at, u_at),
                )
                valid_list_ids.add(list_id)
                inserted_lists += 1

            valid_goal_ids: set[str] = set()
            valid_subgoal_ids: set[str] = set()
            if mode == "merge":
                for row in conn.execute("SELECT id FROM goals").fetchall():
                    valid_goal_ids.add(row["id"])
                for row in conn.execute("SELECT id FROM sub_goals").fetchall():
                    valid_subgoal_ids.add(row["id"])

            for g_idx, g in enumerate(goals_in):
                if not isinstance(g, dict):
                    continue
                g_title = str(g.get("title") or "").strip()
                if not g_title:
                    continue
                g_id = str(g.get("id") or uuid.uuid4())
                g_why = str(g.get("why") or "")
                g_area = str(g.get("area") or "").strip()[:80]
                g_year = int(g.get("year") or 2027)
                g_icon = str(g.get("icon") or "🎯").strip()[:8] or "🎯"
                g_color = str(g.get("color") or "blue")
                if g_color not in ALLOWED_THEMES:
                    g_color = "blue"
                g_status = str(g.get("status") or "active")
                if g_status not in ALLOWED_GOAL_STATUSES:
                    g_status = "active"
                raw_cov = g.get("cover_image")
                g_cover = None
                if isinstance(raw_cov, str) and raw_cov.strip():
                    try:
                        g_cover = diary_store._clean_rel_asset_path(raw_cov)
                    except diary_store.DiaryApiError:
                        g_cover = None
                g_pos = int(g.get("position", g_idx))
                g_cat = str(g.get("created_at") or ts)
                g_uat = str(g.get("updated_at") or ts)
                conn.execute(
                    """
                    INSERT OR REPLACE INTO goals (
                        id, title, why, area, year, icon, color, cover_image, status, position, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (g_id, g_title, g_why, g_area, g_year, g_icon, g_color, g_cover, g_status, g_pos, g_cat, g_uat),
                )
                valid_goal_ids.add(g_id)
                for sg_idx, sg in enumerate(g.get("sub_goals") or []):
                    if not isinstance(sg, dict):
                        continue
                    sg_title = str(sg.get("title") or "").strip()
                    if not sg_title:
                        continue
                    sg_id = str(sg.get("id") or uuid.uuid4())
                    sg_kind = sg.get("kind") if sg.get("kind") in ALLOWED_SUBGOAL_KINDS else "project"
                    sg_ht = sg.get("horizon_type") if sg.get("horizon_type") in ALLOWED_HORIZON_TYPES else "year"
                    sg_hq = int(sg["horizon_quarter"]) if sg.get("horizon_quarter") is not None else None
                    sg_hm = int(sg["horizon_month"]) if sg.get("horizon_month") is not None else None
                    sg_td = str(sg["target_date"]) if sg.get("target_date") else None
                    sg_mt = float(sg["metric_target"]) if sg.get("metric_target") is not None else None
                    sg_mc = float(sg.get("metric_current") or 0)
                    sg_mu = str(sg.get("metric_unit") or "")
                    sg_ct = int(sg["cadence_target"]) if sg.get("cadence_target") is not None else None
                    sg_cp = sg.get("cadence_period") if sg.get("cadence_period") in ALLOWED_CADENCE_PERIODS else None
                    sg_cl = str(sg.get("current_level") or "").strip()[:80]
                    sg_comp = 1 if bool(sg.get("completed", False)) else 0
                    sg_pos = int(sg.get("position", sg_idx))
                    sg_cat = str(sg.get("created_at") or ts)
                    sg_uat = str(sg.get("updated_at") or ts)
                    conn.execute(
                        """
                        INSERT OR REPLACE INTO sub_goals (
                            id, goal_id, kind, title, horizon_type, horizon_quarter, horizon_month,
                            target_date, metric_target, metric_current, metric_unit,
                            cadence_target, cadence_period, current_level, completed, position, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            sg_id, g_id, sg_kind, sg_title, sg_ht, sg_hq, sg_hm,
                            sg_td, sg_mt, sg_mc, sg_mu, sg_ct, sg_cp, sg_cl, sg_comp, sg_pos, sg_cat, sg_uat,
                        ),
                    )
                    valid_subgoal_ids.add(sg_id)
                    for c_date in (sg.get("checkins") or []):
                        c_str = str(c_date).strip()
                        if ISO_DATE_RE.match(c_str):
                            conn.execute(
                                """
                                INSERT OR IGNORE INTO goal_checkins (id, sub_goal_id, checkin_date, count, created_at)
                                VALUES (?, ?, ?, 1, ?)
                                """,
                                (str(uuid.uuid4()), sg_id, c_str, ts),
                            )

            inserted_tasks = 0
            for idx, t in enumerate(tasks_in):
                if not isinstance(t, dict):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Each task item must be an object")
                title = str(t.get("title", "")).strip()
                if not title:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Task title cannot be empty")
                task_id = str(t.get("id") or uuid.uuid4())
                list_id = t.get("list_id")
                if list_id is not None:
                    list_id = str(list_id)
                    if list_id not in valid_list_ids:
                        list_id = None
                goal_id = t.get("goal_id")
                if goal_id is not None:
                    goal_id = str(goal_id)
                    if goal_id not in valid_goal_ids:
                        goal_id = None
                sub_goal_id = t.get("sub_goal_id")
                if sub_goal_id is not None:
                    sub_goal_id = str(sub_goal_id)
                    if sub_goal_id not in valid_subgoal_ids:
                        sub_goal_id = None
                completed = 1 if bool(t.get("completed", False)) else 0
                raw_status = t.get("status")
                if raw_status in ALLOWED_STATUSES:
                    status = raw_status
                    completed = 1 if status == "done" else 0
                else:
                    status = "done" if completed else "todo"
                completed_at = t.get("completed_at")
                if completed and not completed_at:
                    completed_at = ts
                if not completed:
                    completed_at = None
                important = 1 if bool(t.get("important", False)) else 0
                raw_prio = str(t.get("priority") or "none").lower()
                priority = raw_prio if raw_prio in ALLOWED_PRIORITIES else "none"
                my_day_date = t.get("my_day_date")
                start_date = t.get("start_date")
                end_date = t.get("end_date") if "end_date" in t else t.get("due_date")
                deadline = t.get("deadline")
                reminders = normalize_reminders(t.get("reminders")) if t.get("reminders") is not None else None
                reminders_json = json.dumps(reminders, ensure_ascii=False, separators=(",", ":")) if reminders else None
                remind_at = str(t["remind_at"]) if t.get("remind_at") is not None else None
                due_date = t.get("due_date") if t.get("due_date") is not None else (end_date or deadline)
                duration_minutes = parse_duration_minutes(t.get("duration_minutes"))
                scheduled_time = normalize_scheduled_time(t.get("scheduled_time"))
                if reminders and remind_at is None:
                    remind_at = compute_primary_remind_at(
                        reminders,
                        start_date=start_date,
                        end_date=end_date,
                        due_date=due_date,
                        deadline=deadline,
                        scheduled_time=scheduled_time,
                    )
                recurrence_json = serialize_recurrence(t.get("recurrence"))
                mit_date, mit_rank = sanitize_mit_for_import(t.get("mit_date"), t.get("mit_rank"))
                if mit_date is not None and mit_rank is not None:
                    conn.execute(
                        "UPDATE tasks SET mit_date = NULL, mit_rank = NULL WHERE mit_date = ? AND mit_rank = ? AND id != ?",
                        (mit_date, mit_rank, task_id),
                    )
                note = str(t.get("note") or "")
                pos = int(t.get("position", idx))
                c_at = str(t.get("created_at") or ts)
                u_at = str(t.get("updated_at") or ts)
                conn.execute(
                    """
                    INSERT OR REPLACE INTO tasks (
                        id, list_id, goal_id, sub_goal_id, title, status, completed, completed_at,
                        important, priority, my_day_date, start_date, end_date, due_date,
                        deadline, remind_at, reminders, duration_minutes, scheduled_time, recurrence,
                        mit_date, mit_rank, note, position, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        task_id, list_id, goal_id, sub_goal_id, title, status, completed, completed_at,
                        important, priority, my_day_date, start_date, end_date, due_date,
                        deadline, remind_at, reminders_json, duration_minutes, scheduled_time, recurrence_json,
                        mit_date, mit_rank, note, pos, c_at, u_at,
                    ),
                )
                inserted_tasks += 1

                steps_in = t.get("steps") or []
                if not isinstance(steps_in, list):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Task 'steps' must be an array")
                conn.execute("DELETE FROM steps WHERE task_id = ?", (task_id,))
                for s_idx, s in enumerate(steps_in):
                    if not isinstance(s, dict):
                        raise StoreError(HTTPStatus.BAD_REQUEST, "Each step must be an object")
                    s_title = str(s.get("title", "")).strip()
                    if not s_title:
                        continue
                    s_id = str(s.get("id") or uuid.uuid4())
                    s_comp = 1 if bool(s.get("completed", False)) else 0
                    s_dl = str(s["deadline"]) if s.get("deadline") is not None else None
                    s_pos = int(s.get("position", s_idx))
                    s_cat = str(s.get("created_at") or ts)
                    conn.execute(
                        """
                        INSERT INTO steps (id, task_id, title, completed, deadline, position, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (s_id, task_id, s_title, s_comp, s_dl, s_pos, s_cat),
                    )

            yv_in = payload.get("year_visions")
            yv_items: list[dict[str, Any]] = []
            if isinstance(yv_in, dict):
                for k_yr, v_obj in yv_in.items():
                    if isinstance(v_obj, dict):
                        item_copy = dict(v_obj)
                        item_copy.setdefault("year", k_yr)
                        yv_items.append(item_copy)
            elif isinstance(yv_in, list):
                yv_items = [x for x in yv_in if isinstance(x, dict)]
            for yv in yv_items:
                try:
                    yr_int = int(yv.get("year"))
                except (TypeError, ValueError):
                    continue
                if not (2020 <= yr_int <= 2100):
                    continue
                ns_txt = str(yv.get("north_star") or "").strip()[:300]
                sub_txt = str(yv.get("subtitle") or "").strip()[:500]
                fa_list = deserialize_focus_areas(yv.get("focus_areas"))
                ar_dict = deserialize_area_resources(yv.get("area_resources"))
                lb_dict = deserialize_lookback(yv.get("lookback"))
                yv_uat = str(yv.get("updated_at") or ts)
                conn.execute(
                    """
                    INSERT OR REPLACE INTO year_visions (
                        year, north_star, subtitle, focus_areas_json, area_resources_json, lookback_json, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        yr_int,
                        ns_txt,
                        sub_txt,
                        json.dumps(fa_list, ensure_ascii=False, separators=(",", ":")),
                        json.dumps(ar_dict, ensure_ascii=False, separators=(",", ":")),
                        json.dumps(lb_dict, ensure_ascii=False, separators=(",", ":")),
                        yv_uat,
                    ),
                )

            diary_counts = diary_store.import_diary_backup_data(conn, payload, mode=mode)
            conn.commit()

        return {
            "folders_count": inserted_folders,
            "lists_count": inserted_lists,
            "tasks_count": inserted_tasks,
            "diary_days_count": diary_counts["diary_days_count"],
            "diary_notes_count": diary_counts["diary_notes_count"],
        }

    # --- Folders ---

    def create_folder(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Folder name is required")
        collapsed = 1 if bool(payload.get("collapsed", False)) else 0
        folder_id = str(uuid.uuid4())
        ts = now_iso()
        with self._conn() as conn:
            max_pos_row = conn.execute("SELECT COALESCE(MAX(position), -1) AS m FROM folders").fetchone()
            position = int(payload.get("position", int(max_pos_row["m"]) + 1))
            conn.execute(
                """
                INSERT INTO folders (id, name, collapsed, position, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (folder_id, name, collapsed, position, ts, ts),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM folders WHERE id = ?", (folder_id,)).fetchone()
        return row_to_folder(row)

    def update_folder(self, folder_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            existing = conn.execute("SELECT * FROM folders WHERE id = ?", (folder_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Folder not found")
            updates: list[str] = []
            values: list[Any] = []
            if "name" in payload:
                name = str(payload["name"]).strip()
                if not name:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Folder name cannot be empty")
                updates.append("name = ?")
                values.append(name)
            if "collapsed" in payload:
                updates.append("collapsed = ?")
                values.append(1 if bool(payload["collapsed"]) else 0)
            if "position" in payload:
                updates.append("position = ?")
                values.append(int(payload["position"]))
            updates.append("updated_at = ?")
            values.append(now_iso())
            values.append(folder_id)
            conn.execute(f"UPDATE folders SET {', '.join(updates)} WHERE id = ?", tuple(values))
            conn.commit()
            row = conn.execute("SELECT * FROM folders WHERE id = ?", (folder_id,)).fetchone()
        return row_to_folder(row)

    def delete_folder(self, folder_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            conn.execute("BEGIN")
            conn.execute("UPDATE lists SET folder_id = NULL WHERE folder_id = ?", (folder_id,))
            cur = conn.execute("DELETE FROM folders WHERE id = ?", (folder_id,))
            conn.commit()
            if cur.rowcount == 0:
                raise StoreError(HTTPStatus.NOT_FOUND, "Folder not found")
        return {"deleted": folder_id}

    # --- Lists ---

    def list_lists_brief(self) -> list[dict[str, Any]]:
        with self._conn() as conn:
            rows = conn.execute("SELECT id, name FROM lists ORDER BY position ASC, created_at ASC").fetchall()
        return [{"id": r["id"], "name": r["name"]} for r in rows]

    def create_list(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise StoreError(HTTPStatus.BAD_REQUEST, "List name is required")
        folder_id = payload.get("folder_id")
        if folder_id is not None:
            folder_id = str(folder_id)
        icon = str(payload.get("icon") or "☰").strip()[:8] or "☰"
        theme = str(payload.get("theme") or "blue")
        if theme not in ALLOWED_THEMES:
            theme = "blue"
        background = str(payload["background"]) if payload.get("background") is not None else None
        archived = 1 if payload.get("archived") else 0
        list_id = str(uuid.uuid4())
        ts = now_iso()
        archived_at = ts if archived else None

        with self._conn() as conn:
            if folder_id is not None:
                if conn.execute("SELECT id FROM folders WHERE id = ?", (folder_id,)).fetchone() is None:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target folder does not exist")
            max_pos_row = conn.execute("SELECT COALESCE(MAX(position), -1) AS m FROM lists").fetchone()
            position = int(payload.get("position", int(max_pos_row["m"]) + 1))
            conn.execute(
                """
                INSERT INTO lists (id, folder_id, name, icon, theme, background, archived, archived_at, position, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (list_id, folder_id, name, icon, theme, background, archived, archived_at, position, ts, ts),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM lists WHERE id = ?", (list_id,)).fetchone()
        return row_to_list(row)

    def update_list(self, list_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            existing = conn.execute("SELECT * FROM lists WHERE id = ?", (list_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "List not found")
            updates: list[str] = []
            values: list[Any] = []
            if "name" in payload:
                name = str(payload["name"]).strip()
                if not name:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "List name cannot be empty")
                updates.append("name = ?")
                values.append(name)
            if "folder_id" in payload:
                new_folder_id = payload["folder_id"]
                if new_folder_id is not None:
                    new_folder_id = str(new_folder_id)
                    if conn.execute("SELECT id FROM folders WHERE id = ?", (new_folder_id,)).fetchone() is None:
                        raise StoreError(HTTPStatus.BAD_REQUEST, "Target folder does not exist")
                updates.append("folder_id = ?")
                values.append(new_folder_id)
            if "icon" in payload:
                icon = str(payload["icon"] or "☰").strip()[:8] or "☰"
                updates.append("icon = ?")
                values.append(icon)
            if "theme" in payload:
                theme = str(payload["theme"] or "blue")
                if theme not in ALLOWED_THEMES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid theme")
                updates.append("theme = ?")
                values.append(theme)
            if "background" in payload:
                bg = payload["background"]
                updates.append("background = ?")
                values.append(str(bg) if bg is not None else None)
            if "archived" in payload:
                is_arch = bool(payload["archived"])
                updates.append("archived = ?")
                values.append(1 if is_arch else 0)
                updates.append("archived_at = ?")
                values.append((existing["archived_at"] or now_iso()) if is_arch else None)
            if "position" in payload:
                updates.append("position = ?")
                values.append(int(payload["position"]))
            updates.append("updated_at = ?")
            values.append(now_iso())
            values.append(list_id)
            conn.execute(f"UPDATE lists SET {', '.join(updates)} WHERE id = ?", tuple(values))
            conn.commit()
            row = conn.execute("SELECT * FROM lists WHERE id = ?", (list_id,)).fetchone()
        return row_to_list(row)

    def delete_list(self, list_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            cur = conn.execute("DELETE FROM lists WHERE id = ?", (list_id,))
            if cur.rowcount == 0:
                raise StoreError(HTTPStatus.NOT_FOUND, "List not found")
            conn.execute("DELETE FROM view_prefs WHERE view_key = ?", (f"list:{list_id}",))
            conn.commit()
        return {"deleted": list_id}

    # --- View Prefs & View Settings ---

    def update_view_pref(self, view_key: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        if view_key not in ALLOWED_SMART_VIEWS:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid smart view key")
        bg = payload.get("background")
        bg_val = str(bg) if bg is not None else None
        ts = now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO view_prefs (view_key, background, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(view_key) DO UPDATE SET
                    background = excluded.background,
                    updated_at = excluded.updated_at
                """,
                (view_key, bg_val, ts),
            )
            conn.commit()
        return {"view_key": view_key, "background": bg_val}

    def update_view_settings(self, view_key: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        if not is_valid_view_key(view_key):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid view key")
        has_vm = "view_mode" in payload
        has_sb = "sort_by" in payload
        has_gb = "group_by" in payload
        has_fb = "filter_by" in payload
        vm_val = None
        sb_val = None
        gb_val = None
        fb_val = None
        if has_vm:
            raw_vm = payload.get("view_mode")
            if raw_vm is not None:
                if str(raw_vm) not in ALLOWED_VIEW_MODES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid view_mode")
                vm_val = str(raw_vm)
        if has_sb:
            raw_sb = payload.get("sort_by")
            if raw_sb is not None:
                if str(raw_sb) not in ALLOWED_SORT_BYS:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid sort_by")
                sb_val = str(raw_sb)
        if has_gb:
            raw_gb = payload.get("group_by")
            if raw_gb is not None:
                if str(raw_gb) not in ALLOWED_GROUP_BYS:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid group_by")
                gb_val = str(raw_gb)
        if has_fb:
            raw_fb = payload.get("filter_by")
            if raw_fb is not None and not isinstance(raw_fb, dict):
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid filter_by")
            fb_val = normalize_filter_by(raw_fb)

        ts = now_iso()
        with self._conn() as conn:
            existing = conn.execute(
                "SELECT view_mode, sort_by, group_by, filter_by FROM view_prefs WHERE view_key = ?",
                (view_key,),
            ).fetchone()
            final_vm = vm_val if has_vm else (existing["view_mode"] if existing else None)
            final_sb = sb_val if has_sb else (existing["sort_by"] if existing else None)
            final_gb = gb_val if has_gb else (existing["group_by"] if existing else None)
            final_fb = fb_val if has_fb else (normalize_filter_by(existing["filter_by"]) if existing else None)
            final_fb_json = json.dumps(final_fb, ensure_ascii=False) if final_fb else None
            conn.execute(
                """
                INSERT INTO view_prefs (view_key, view_mode, sort_by, group_by, filter_by, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(view_key) DO UPDATE SET
                    view_mode = excluded.view_mode,
                    sort_by = excluded.sort_by,
                    group_by = excluded.group_by,
                    filter_by = excluded.filter_by,
                    updated_at = excluded.updated_at
                """,
                (view_key, final_vm, final_sb, final_gb, final_fb_json, ts),
            )
            conn.commit()
        return {
            "view_key": view_key,
            "view_mode": final_vm,
            "sort_by": final_sb,
            "group_by": final_gb,
            "filter_by": final_fb,
        }

    # --- Tasks, Recurrence, Absorb & Steps ---

    def get_task(self, task_id: str) -> dict[str, Any] | None:
        with self._conn() as conn:
            return _sqlite_fetch_task_with_steps(conn, task_id)

    def create_task(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        title = str(payload.get("title", "")).strip()
        if not title:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Task title is required")
        list_id = str(payload["list_id"]) if payload.get("list_id") is not None else None
        goal_id = str(payload["goal_id"]) if payload.get("goal_id") is not None else None
        sub_goal_id = str(payload["sub_goal_id"]) if payload.get("sub_goal_id") is not None else None
        important = 1 if bool(payload.get("important", False)) else 0
        raw_prio = payload.get("priority", "none")
        priority = str("none" if raw_prio is None else raw_prio).lower()
        if priority not in ALLOWED_PRIORITIES:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task priority")
        raw_status = payload.get("status")
        if raw_status is not None:
            if raw_status not in ALLOWED_STATUSES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task status")
            status = raw_status
            completed = 1 if status == "done" else 0
        else:
            completed = 1 if bool(payload.get("completed", False)) else 0
            status = "done" if completed else "todo"
        my_day_date = payload.get("my_day_date")
        start_date = payload.get("start_date")
        deadline = payload.get("deadline")
        end_date = payload.get("end_date") if "end_date" in payload else payload.get("due_date")
        due_date = payload.get("due_date") if "due_date" in payload else (end_date if end_date is not None else deadline)
        duration_minutes = parse_duration_minutes(payload.get("duration_minutes"))
        scheduled_time = normalize_scheduled_time(payload.get("scheduled_time"))
        reminders = normalize_reminders(payload.get("reminders")) if "reminders" in payload else None
        reminders_json = json.dumps(reminders, ensure_ascii=False, separators=(",", ":")) if reminders else None
        if "reminders" in payload and "remind_at" not in payload:
            remind_at = compute_primary_remind_at(
                reminders,
                start_date=start_date,
                end_date=end_date,
                due_date=due_date,
                deadline=deadline,
                scheduled_time=scheduled_time,
            )
        else:
            remind_at = str(payload["remind_at"]) if payload.get("remind_at") is not None else None
        recurrence_json = serialize_recurrence(payload.get("recurrence"))
        mit_date, mit_rank = resolve_mit_fields(payload, is_create=True)
        note = str(payload.get("note") or "")
        task_id = str(uuid.uuid4())
        ts = now_iso()
        completed_at = ts if completed else None

        with self._conn() as conn:
            if list_id is not None:
                if conn.execute("SELECT id FROM lists WHERE id = ?", (list_id,)).fetchone() is None:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target list does not exist")
            if sub_goal_id is not None:
                sg_row = conn.execute("SELECT id, goal_id FROM sub_goals WHERE id = ?", (sub_goal_id,)).fetchone()
                if sg_row is None:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target sub-goal does not exist")
                goal_id = sg_row["goal_id"]
            elif goal_id is not None:
                if conn.execute("SELECT id FROM goals WHERE id = ?", (goal_id,)).fetchone() is None:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target goal does not exist")
            if mit_date is not None and mit_rank is not None:
                conn.execute(
                    "UPDATE tasks SET mit_date = NULL, mit_rank = NULL, updated_at = ? WHERE mit_date = ? AND mit_rank = ?",
                    (ts, mit_date, mit_rank),
                )
            min_pos_row = conn.execute("SELECT COALESCE(MIN(position), 0) AS m FROM tasks").fetchone()
            position = int(payload.get("position", int(min_pos_row["m"]) - 1))
            conn.execute(
                """
                INSERT INTO tasks (
                    id, list_id, goal_id, sub_goal_id, title, status, completed, completed_at,
                    important, priority, my_day_date, start_date, end_date, due_date,
                    deadline, remind_at, reminders, duration_minutes, scheduled_time, recurrence,
                    mit_date, mit_rank, note, position, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    task_id, list_id, goal_id, sub_goal_id, title, status, completed, completed_at,
                    important, priority, my_day_date, start_date, end_date, due_date,
                    deadline, remind_at, reminders_json, duration_minutes, scheduled_time, recurrence_json,
                    mit_date, mit_rank, note, position, ts, ts,
                ),
            )
            conn.commit()
            task = _sqlite_fetch_task_with_steps(conn, task_id)
        return task  # type: ignore[return-value]

    def update_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            existing = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
            updates: list[str] = []
            values: list[Any] = []
            ts = now_iso()

            if "title" in payload:
                title = str(payload["title"]).strip()
                if not title:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Task title cannot be empty")
                updates.append("title = ?")
                values.append(title)

            if "list_id" in payload:
                new_list_id = payload["list_id"]
                if new_list_id is not None:
                    new_list_id = str(new_list_id)
                    if conn.execute("SELECT id FROM lists WHERE id = ?", (new_list_id,)).fetchone() is None:
                        raise StoreError(HTTPStatus.BAD_REQUEST, "Target list does not exist")
                updates.append("list_id = ?")
                values.append(new_list_id)

            if "status" in payload:
                new_status = str(payload["status"])
                if new_status not in ALLOWED_STATUSES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task status")
                updates.append("status = ?")
                values.append(new_status)
                if new_status == "done":
                    updates.append("completed = ?")
                    values.append(1)
                    updates.append("completed_at = ?")
                    values.append(existing["completed_at"] or ts)
                else:
                    updates.append("completed = ?")
                    values.append(0)
                    updates.append("completed_at = ?")
                    values.append(None)
            elif "completed" in payload:
                new_comp = 1 if bool(payload["completed"]) else 0
                updates.append("completed = ?")
                values.append(new_comp)
                updates.append("completed_at = ?")
                values.append(ts if new_comp else None)
                if new_comp:
                    updates.append("status = ?")
                    values.append("done")
                elif existing["status"] == "done":
                    updates.append("status = ?")
                    values.append("todo")

            if "important" in payload:
                updates.append("important = ?")
                values.append(1 if bool(payload["important"]) else 0)

            if "priority" in payload:
                raw_prio = payload["priority"]
                prio = str(raw_prio if raw_prio is not None else "none").lower()
                if prio not in ALLOWED_PRIORITIES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task priority")
                updates.append("priority = ?")
                values.append(prio)

            new_reminders = deserialize_reminders(existing["reminders"]) if "reminders" in existing.keys() else None
            reminders_changed = False
            if "reminders" in payload:
                new_reminders = normalize_reminders(payload["reminders"])
                reminders_changed = True
                updates.append("reminders = ?")
                values.append(json.dumps(new_reminders, ensure_ascii=False, separators=(",", ":")) if new_reminders else None)
            elif "remind_at" in payload and payload["remind_at"] is None:
                new_reminders = None
                updates.append("reminders = ?")
                values.append(None)

            explicit_remind_at = "remind_at" in payload
            if explicit_remind_at:
                val = payload["remind_at"]
                updates.append("remind_at = ?")
                values.append(str(val) if val is not None else None)

            if "my_day_date" in payload:
                val = payload["my_day_date"]
                updates.append("my_day_date = ?")
                values.append(str(val) if val is not None else None)

            new_start_date = existing["start_date"]
            if "start_date" in payload:
                val = payload["start_date"]
                new_start_date = str(val) if val is not None else None
                updates.append("start_date = ?")
                values.append(new_start_date)

            new_deadline = existing["deadline"]
            if "deadline" in payload:
                val = payload["deadline"]
                new_deadline = str(val) if val is not None else None
                updates.append("deadline = ?")
                values.append(new_deadline)

            new_end_date = existing["end_date"]
            new_due_date = existing["due_date"]
            if "end_date" in payload:
                val = payload["end_date"]
                new_end_date = str(val) if val is not None else None
                updates.append("end_date = ?")
                values.append(new_end_date)
                if "due_date" not in payload:
                    new_due_date = new_end_date if new_end_date is not None else new_deadline
                    updates.append("due_date = ?")
                    values.append(new_due_date)

            if "due_date" in payload:
                val = payload["due_date"]
                new_due_date = str(val) if val is not None else None
                updates.append("due_date = ?")
                values.append(new_due_date)
                if "end_date" not in payload:
                    new_end_date = new_due_date
                    updates.append("end_date = ?")
                    values.append(new_due_date)
            elif "deadline" in payload and "end_date" not in payload and new_end_date is None:
                new_due_date = new_deadline
                updates.append("due_date = ?")
                values.append(new_deadline)

            if "duration_minutes" in payload:
                updates.append("duration_minutes = ?")
                values.append(parse_duration_minutes(payload["duration_minutes"]))

            new_scheduled_time = existing["scheduled_time"]
            if "scheduled_time" in payload:
                new_scheduled_time = normalize_scheduled_time(payload["scheduled_time"])
                updates.append("scheduled_time = ?")
                values.append(new_scheduled_time)

            schedule_changed = any(k in payload for k in ("start_date", "end_date", "due_date", "deadline", "scheduled_time"))
            if not explicit_remind_at and (reminders_changed or (schedule_changed and new_reminders)):
                recomputed = compute_primary_remind_at(
                    new_reminders,
                    start_date=new_start_date,
                    end_date=new_end_date,
                    due_date=new_due_date,
                    deadline=new_deadline,
                    scheduled_time=new_scheduled_time,
                )
                updates.append("remind_at = ?")
                values.append(recomputed)

            if "recurrence" in payload:
                updates.append("recurrence = ?")
                values.append(serialize_recurrence(payload["recurrence"]))

            if "mit_date" in payload or "mit_rank" in payload:
                ex_keys = set(existing.keys())
                cur_md, cur_mr = sanitize_mit_for_import(
                    existing["mit_date"] if "mit_date" in ex_keys else None,
                    existing["mit_rank"] if "mit_rank" in ex_keys else None,
                )
                new_mit_date, new_mit_rank = resolve_mit_fields(
                    payload,
                    existing_date=cur_md,
                    existing_rank=cur_mr,
                    is_create=False,
                )
                if new_mit_date is not None and new_mit_rank is not None:
                    conn.execute(
                        "UPDATE tasks SET mit_date = NULL, mit_rank = NULL, updated_at = ? WHERE mit_date = ? AND mit_rank = ? AND id != ?",
                        (ts, new_mit_date, new_mit_rank, task_id),
                    )
                updates.append("mit_date = ?")
                values.append(new_mit_date)
                updates.append("mit_rank = ?")
                values.append(new_mit_rank)

            if "sub_goal_id" in payload:
                new_sg = payload["sub_goal_id"]
                if new_sg is not None:
                    new_sg = str(new_sg)
                    sg_row = conn.execute("SELECT id, goal_id FROM sub_goals WHERE id = ?", (new_sg,)).fetchone()
                    if sg_row is None:
                        raise StoreError(HTTPStatus.BAD_REQUEST, "Target sub-goal does not exist")
                    updates.append("sub_goal_id = ?")
                    values.append(new_sg)
                    updates.append("goal_id = ?")
                    values.append(sg_row["goal_id"])
                else:
                    updates.append("sub_goal_id = ?")
                    values.append(None)
                    if "goal_id" in payload:
                        new_g = payload["goal_id"]
                        if new_g is not None:
                            new_g = str(new_g)
                            if conn.execute("SELECT id FROM goals WHERE id = ?", (new_g,)).fetchone() is None:
                                raise StoreError(HTTPStatus.BAD_REQUEST, "Target goal does not exist")
                        updates.append("goal_id = ?")
                        values.append(new_g)
            elif "goal_id" in payload:
                new_g = payload["goal_id"]
                if new_g is not None:
                    new_g = str(new_g)
                    if conn.execute("SELECT id FROM goals WHERE id = ?", (new_g,)).fetchone() is None:
                        raise StoreError(HTTPStatus.BAD_REQUEST, "Target goal does not exist")
                updates.append("goal_id = ?")
                values.append(new_g)
                if new_g != existing["goal_id"]:
                    updates.append("sub_goal_id = ?")
                    values.append(None)

            if "note" in payload:
                updates.append("note = ?")
                values.append(str(payload["note"] or ""))

            if "position" in payload:
                updates.append("position = ?")
                values.append(int(payload["position"]))

            updates.append("updated_at = ?")
            values.append(ts)
            values.append(task_id)

            conn.execute(f"UPDATE tasks SET {', '.join(updates)} WHERE id = ?", tuple(values))
            conn.commit()
            task = _sqlite_fetch_task_with_steps(conn, task_id)
        return task  # type: ignore[return-value]

    def delete_task(self, task_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            cur = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
            conn.commit()
            if cur.rowcount == 0:
                raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
        return {"deleted": task_id}

    def complete_recurring_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        completed_date = payload.get("today")
        ts = now_iso()
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
            if row is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
            rule = deserialize_recurrence(row["recurrence"])
            if not rule:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Task does not have a recurrence rule")

            step_rows = conn.execute("SELECT id, completed FROM steps WHERE task_id = ?", (task_id,)).fetchall()
            completed_step_ids = [s["id"] for s in step_rows if s["completed"]]

            old_reminders = deserialize_reminders(row["reminders"]) if "reminders" in row.keys() else None
            row_keys = set(row.keys())
            old_mit_date, old_mit_rank = sanitize_mit_for_import(
                row["mit_date"] if "mit_date" in row_keys else None,
                row["mit_rank"] if "mit_rank" in row_keys else None,
            )
            previous_state: dict[str, Any] = {
                "start_date": row["start_date"],
                "end_date": row["end_date"],
                "due_date": row["due_date"],
                "remind_at": row["remind_at"],
                "reminders": old_reminders,
                "my_day_date": row["my_day_date"],
                "mit_date": old_mit_date,
                "mit_rank": old_mit_rank,
                "status": row["status"],
                "completed": bool(row["completed"]),
                "completed_at": row["completed_at"],
                "completed_step_ids": completed_step_ids,
            }

            current_due = row["end_date"] or row["due_date"] or row["start_date"]
            next_iso = compute_next_recurrence_date(rule, current_due, completed_date)

            if next_iso is None:
                conn.execute(
                    "UPDATE tasks SET status = 'done', completed = 1, completed_at = ?, updated_at = ? WHERE id = ?",
                    (ts, ts, task_id),
                )
                conn.commit()
                updated_task = _sqlite_fetch_task_with_steps(conn, task_id)
                return {
                    "task": updated_task,
                    "advanced": False,
                    "next_date": None,
                    "previous": previous_state,
                }

            new_start = next_iso
            new_end = next_iso
            old_start_dt = parse_iso_date_opt(row["start_date"])
            old_end_dt = parse_iso_date_opt(row["end_date"] or row["due_date"])
            next_dt = parse_iso_date_opt(next_iso)
            if old_start_dt and old_end_dt and next_dt and old_end_dt > old_start_dt:
                span_days = (old_end_dt - old_start_dt).days
                new_start = (next_dt - timedelta(days=span_days)).isoformat()
                new_end = next_iso
            elif not row["start_date"]:
                new_start = None

            new_reminders = shift_reminders_date(old_reminders, next_iso) if old_reminders else None
            new_reminders_json = (
                json.dumps(new_reminders, ensure_ascii=False, separators=(",", ":"))
                if new_reminders
                else None
            )
            if new_reminders:
                new_remind_at = compute_primary_remind_at(
                    new_reminders,
                    start_date=new_start,
                    end_date=new_end,
                    due_date=new_end,
                    deadline=row["deadline"],
                    scheduled_time=row["scheduled_time"],
                )
            else:
                new_remind_at = row["remind_at"]
                if new_remind_at and "T" in str(new_remind_at):
                    time_part = str(new_remind_at).split("T", 1)[1]
                    new_remind_at = f"{next_iso}T{time_part}"
                elif new_remind_at and ISO_DATE_RE.match(str(new_remind_at)):
                    new_remind_at = next_iso

            today_ref = str(completed_date) if completed_date and ISO_DATE_RE.match(str(completed_date)) else date.today().isoformat()
            auto_checkin_sg: str | None = None
            if row["sub_goal_id"]:
                sg_row = conn.execute("SELECT id, kind FROM sub_goals WHERE id = ?", (row["sub_goal_id"],)).fetchone()
                if sg_row and sg_row["kind"] == "lifestyle":
                    cur_ci = conn.execute(
                        """
                        INSERT OR IGNORE INTO goal_checkins (id, sub_goal_id, checkin_date, count, created_at)
                        VALUES (?, ?, ?, 1, ?)
                        """,
                        (str(uuid.uuid4()), sg_row["id"], today_ref, ts),
                    )
                    if cur_ci.rowcount > 0:
                        auto_checkin_sg = sg_row["id"]
            previous_state["auto_checkin_sub_goal_id"] = auto_checkin_sg
            previous_state["auto_checkin_date"] = today_ref if auto_checkin_sg else None

            new_my_day = row["my_day_date"]
            if new_my_day and next_iso > today_ref:
                new_my_day = None

            conn.execute(
                """
                UPDATE tasks
                SET status = 'todo',
                    completed = 0,
                    completed_at = NULL,
                    start_date = ?,
                    end_date = ?,
                    due_date = ?,
                    remind_at = ?,
                    reminders = ?,
                    my_day_date = ?,
                    mit_date = NULL,
                    mit_rank = NULL,
                    updated_at = ?
                WHERE id = ?
                """,
                (new_start, new_end, new_end, new_remind_at, new_reminders_json, new_my_day, ts, task_id),
            )
            conn.execute("UPDATE steps SET completed = 0 WHERE task_id = ?", (task_id,))
            conn.commit()
            updated_task = _sqlite_fetch_task_with_steps(conn, task_id)
            updated_sg = _sqlite_fetch_sub_goal_with_checkins(conn, auto_checkin_sg) if auto_checkin_sg else None

        return {
            "task": updated_task,
            "advanced": True,
            "next_date": next_iso,
            "previous": previous_state,
            "sub_goal": updated_sg,
        }

    def complete_recurring_forever(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        completed_date = payload.get("today")
        ts = now_iso()
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
            if row is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
            rule = deserialize_recurrence(row["recurrence"])
            if not rule:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Task does not have a recurrence rule")

            step_rows = conn.execute("SELECT id, completed FROM steps WHERE task_id = ?", (task_id,)).fetchall()
            completed_step_ids = [s["id"] for s in step_rows if s["completed"]]

            row_keys_f = set(row.keys())
            old_mit_date_f, old_mit_rank_f = sanitize_mit_for_import(
                row["mit_date"] if "mit_date" in row_keys_f else None,
                row["mit_rank"] if "mit_rank" in row_keys_f else None,
            )
            previous_state: dict[str, Any] = {
                "start_date": row["start_date"],
                "end_date": row["end_date"],
                "due_date": row["due_date"],
                "remind_at": row["remind_at"],
                "reminders": deserialize_reminders(row["reminders"]) if "reminders" in row.keys() else None,
                "my_day_date": row["my_day_date"],
                "mit_date": old_mit_date_f,
                "mit_rank": old_mit_rank_f,
                "status": row["status"],
                "completed": bool(row["completed"]),
                "completed_at": row["completed_at"],
                "recurrence": rule,
                "completed_step_ids": completed_step_ids,
            }

            today_ref = str(completed_date) if completed_date and ISO_DATE_RE.match(str(completed_date)) else date.today().isoformat()
            auto_checkin_sg: str | None = None
            if not row["completed"] and row["sub_goal_id"]:
                sg_row = conn.execute("SELECT id, kind FROM sub_goals WHERE id = ?", (row["sub_goal_id"],)).fetchone()
                if sg_row and sg_row["kind"] == "lifestyle":
                    cur_ci = conn.execute(
                        """
                        INSERT OR IGNORE INTO goal_checkins (id, sub_goal_id, checkin_date, count, created_at)
                        VALUES (?, ?, ?, 1, ?)
                        """,
                        (str(uuid.uuid4()), sg_row["id"], today_ref, ts),
                    )
                    if cur_ci.rowcount > 0:
                        auto_checkin_sg = sg_row["id"]
            previous_state["auto_checkin_sub_goal_id"] = auto_checkin_sg
            previous_state["auto_checkin_date"] = today_ref if auto_checkin_sg else None

            done_at = row["completed_at"] or ts
            conn.execute(
                """
                UPDATE tasks
                SET status = 'done',
                    completed = 1,
                    completed_at = ?,
                    recurrence = NULL,
                    updated_at = ?
                WHERE id = ?
                """,
                (done_at, ts, task_id),
            )
            conn.commit()
            updated_task = _sqlite_fetch_task_with_steps(conn, task_id)
            updated_sg = _sqlite_fetch_sub_goal_with_checkins(conn, auto_checkin_sg) if auto_checkin_sg else None

        return {
            "task": updated_task,
            "previous": previous_state,
            "sub_goal": updated_sg,
        }

    def restore_recurring_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            if conn.execute("SELECT id FROM tasks WHERE id = ?", (task_id,)).fetchone() is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
            prev_status = str(payload.get("status") or "todo")
            if prev_status not in ALLOWED_STATUSES:
                prev_status = "todo"
            prev_comp = 1 if bool(payload.get("completed", False)) else 0
            set_clauses = [
                "status = ?",
                "completed = ?",
                "completed_at = ?",
                "start_date = ?",
                "end_date = ?",
                "due_date = ?",
                "remind_at = ?",
                "my_day_date = ?",
                "updated_at = ?",
            ]
            params: list[Any] = [
                prev_status,
                prev_comp,
                payload.get("completed_at"),
                payload.get("start_date"),
                payload.get("end_date"),
                payload.get("due_date"),
                payload.get("remind_at"),
                payload.get("my_day_date"),
                ts,
            ]
            if "reminders" in payload:
                set_clauses.append("reminders = ?")
                params.append(serialize_reminders(payload["reminders"]))
            if "recurrence" in payload:
                set_clauses.append("recurrence = ?")
                params.append(serialize_recurrence(payload["recurrence"]))
            if "mit_date" in payload or "mit_rank" in payload:
                r_md, r_mr = sanitize_mit_for_import(payload.get("mit_date"), payload.get("mit_rank"))
                if r_md is not None and r_mr is not None:
                    conn.execute(
                        "UPDATE tasks SET mit_date = NULL, mit_rank = NULL, updated_at = ? WHERE mit_date = ? AND mit_rank = ? AND id != ?",
                        (ts, r_md, r_mr, task_id),
                    )
                set_clauses.append("mit_date = ?")
                params.append(r_md)
                set_clauses.append("mit_rank = ?")
                params.append(r_mr)
            params.append(task_id)
            conn.execute(f"UPDATE tasks SET {', '.join(set_clauses)} WHERE id = ?", tuple(params))

            step_ids = payload.get("completed_step_ids") or []
            if isinstance(step_ids, list) and step_ids:
                placeholders = ",".join("?" for _ in step_ids)
                conn.execute(
                    f"UPDATE steps SET completed = 1 WHERE task_id = ? AND id IN ({placeholders})",
                    tuple([task_id, *[str(sid) for sid in step_ids]]),
                )
            reverted_sg_id = payload.get("auto_checkin_sub_goal_id")
            reverted_ci_date = payload.get("auto_checkin_date")
            if reverted_sg_id and reverted_ci_date:
                conn.execute(
                    "DELETE FROM goal_checkins WHERE sub_goal_id = ? AND checkin_date = ?",
                    (str(reverted_sg_id), str(reverted_ci_date)),
                )
            conn.commit()
            updated_task = _sqlite_fetch_task_with_steps(conn, task_id)
        return updated_task  # type: ignore[return-value]

    def absorb_task_as_step(self, target_id: str, source_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        src_id = str(source_id or "").strip()
        if not src_id:
            raise StoreError(HTTPStatus.BAD_REQUEST, "source_task_id is required")
        if src_id == target_id:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Cannot absorb a task into itself")
        ts = now_iso()
        with self._conn() as conn:
            target_row = conn.execute("SELECT * FROM tasks WHERE id = ?", (target_id,)).fetchone()
            if target_row is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Target task not found")
            source_row = conn.execute("SELECT * FROM tasks WHERE id = ?", (src_id,)).fetchone()
            if source_row is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Source task not found")

            source_steps = conn.execute(
                "SELECT * FROM steps WHERE task_id = ? ORDER BY position ASC, created_at ASC",
                (src_id,),
            ).fetchall()
            max_pos_row = conn.execute(
                "SELECT COALESCE(MAX(position), -1) AS m FROM steps WHERE task_id = ?",
                (target_id,),
            ).fetchone()
            next_pos = int(max_pos_row["m"]) + 1

            src_deadline = source_row["deadline"] or source_row["end_date"] or source_row["due_date"]
            conn.execute(
                """
                INSERT INTO steps (id, task_id, title, completed, deadline, position, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (str(uuid.uuid4()), target_id, source_row["title"], int(source_row["completed"]), src_deadline, next_pos, ts),
            )
            next_pos += 1

            for s in source_steps:
                child_title = str(s["title"]).strip()
                if not child_title.startswith("↳ "):
                    child_title = f"↳ {child_title}"
                conn.execute(
                    """
                    INSERT INTO steps (id, task_id, title, completed, deadline, position, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (str(uuid.uuid4()), target_id, child_title, int(s["completed"]), s["deadline"], next_pos, ts),
                )
                next_pos += 1

            src_note = (source_row["note"] or "").strip()
            if src_note:
                tgt_note = target_row["note"] or ""
                sep = "\n\n---\n" if tgt_note.strip() else ""
                merged_note = f"{tgt_note}{sep}**{source_row['title']}**\n{src_note}"
                conn.execute("UPDATE tasks SET note = ? WHERE id = ?", (merged_note, target_id))

            conn.execute("DELETE FROM tasks WHERE id = ?", (src_id,))
            conn.execute("UPDATE tasks SET updated_at = ? WHERE id = ?", (ts, target_id))
            conn.commit()
            updated_target = _sqlite_fetch_task_with_steps(conn, target_id)
        return {"task": updated_target, "removed_task_id": src_id}

    def create_step(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        title = str(payload.get("title", "")).strip()
        if not title:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Step title is required")
        deadline = str(payload["deadline"]) if payload.get("deadline") is not None else None
        step_id = str(uuid.uuid4())
        ts = now_iso()
        with self._conn() as conn:
            if conn.execute("SELECT id FROM tasks WHERE id = ?", (task_id,)).fetchone() is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
            max_pos_row = conn.execute(
                "SELECT COALESCE(MAX(position), -1) AS m FROM steps WHERE task_id = ?",
                (task_id,),
            ).fetchone()
            position = int(payload.get("position", int(max_pos_row["m"]) + 1))
            conn.execute(
                """
                INSERT INTO steps (id, task_id, title, completed, deadline, position, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (step_id, task_id, title, 0, deadline, position, ts),
            )
            conn.execute("UPDATE tasks SET updated_at = ? WHERE id = ?", (ts, task_id))
            conn.commit()
            row = conn.execute("SELECT * FROM steps WHERE id = ?", (step_id,)).fetchone()
        return row_to_step(row)

    def update_step(self, step_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            existing = conn.execute("SELECT * FROM steps WHERE id = ?", (step_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Step not found")
            updates: list[str] = []
            values: list[Any] = []
            if "title" in payload:
                title = str(payload["title"]).strip()
                if not title:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Step title cannot be empty")
                updates.append("title = ?")
                values.append(title)
            if "completed" in payload:
                updates.append("completed = ?")
                values.append(1 if bool(payload["completed"]) else 0)
            if "deadline" in payload:
                val = payload["deadline"]
                updates.append("deadline = ?")
                values.append(str(val) if val is not None else None)
            if "position" in payload:
                updates.append("position = ?")
                values.append(int(payload["position"]))
            if updates:
                values.append(step_id)
                conn.execute(f"UPDATE steps SET {', '.join(updates)} WHERE id = ?", tuple(values))
                conn.execute("UPDATE tasks SET updated_at = ? WHERE id = ?", (ts, existing["task_id"]))
                conn.commit()
            row = conn.execute("SELECT * FROM steps WHERE id = ?", (step_id,)).fetchone()
        return row_to_step(row)

    def delete_step(self, step_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            existing = conn.execute("SELECT task_id FROM steps WHERE id = ?", (step_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Step not found")
            conn.execute("DELETE FROM steps WHERE id = ?", (step_id,))
            conn.execute("UPDATE tasks SET updated_at = ? WHERE id = ?", (ts, existing["task_id"]))
            conn.commit()
        return {"deleted": step_id}

    # --- Year Visions, Goals, Sub-goals & Check-ins ---

    def get_year_vision(self, year: int) -> dict[str, Any]:
        with self._conn() as conn:
            return _sqlite_fetch_year_vision(conn, year)

    def upsert_year_vision(self, year: int, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        yr = int(year)
        ts = now_iso()
        with self._conn() as conn:
            cur = _sqlite_fetch_year_vision(conn, yr)
            ns = (
                str(payload.get("north_star") or "").strip()[:300]
                if "north_star" in payload
                else cur["north_star"]
            )
            sub = (
                str(payload.get("subtitle") or "").strip()[:500]
                if "subtitle" in payload
                else cur["subtitle"]
            )
            focus_areas = (
                normalize_focus_areas(payload.get("focus_areas"))
                if "focus_areas" in payload
                else cur["focus_areas"]
            )
            area_resources = (
                normalize_area_resources(payload.get("area_resources"))
                if "area_resources" in payload
                else cur["area_resources"]
            )
            lookback = (
                normalize_lookback(payload.get("lookback"), existing=cur["lookback"])
                if "lookback" in payload
                else cur["lookback"]
            )
            fa_json = json.dumps(focus_areas, ensure_ascii=False, separators=(",", ":"))
            ar_json = json.dumps(area_resources, ensure_ascii=False, separators=(",", ":"))
            lb_json = json.dumps(lookback, ensure_ascii=False, separators=(",", ":"))
            conn.execute(
                """
                INSERT INTO year_visions (
                    year, north_star, subtitle, focus_areas_json, area_resources_json, lookback_json, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(year) DO UPDATE SET
                    north_star = excluded.north_star,
                    subtitle = excluded.subtitle,
                    focus_areas_json = excluded.focus_areas_json,
                    area_resources_json = excluded.area_resources_json,
                    lookback_json = excluded.lookback_json,
                    updated_at = excluded.updated_at
                """,
                (yr, ns, sub, fa_json, ar_json, lb_json, ts),
            )
            conn.commit()
            return _sqlite_fetch_year_vision(conn, yr)

    def get_goal(self, goal_id: str) -> dict[str, Any] | None:
        with self._conn() as conn:
            return _sqlite_fetch_goal_with_children(conn, goal_id)

    def get_goal_notes(self, goal_id: str) -> list[dict[str, Any]]:
        with self._conn() as conn:
            if conn.execute("SELECT id FROM goals WHERE id = ?", (goal_id,)).fetchone() is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Goal not found")
            return diary_store.get_notes_by_goal(conn, goal_id)

    def create_goal(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        title = str(payload.get("title") or "").strip()
        if not title:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Goal title is required")
        why = str(payload.get("why") or "").strip()[:500]
        area = str(payload.get("area") or "").strip()[:80]
        try:
            year = int(payload.get("year") or 2027)
        except (TypeError, ValueError) as exc:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Goal year must be an integer") from exc
        if not (2020 <= year <= 2100):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Goal year out of range")
        icon = str(payload.get("icon") or "🎯").strip()[:8] or "🎯"
        color = str(payload.get("color") or "blue").strip().lower()
        if color not in ALLOWED_THEMES:
            color = "blue"
        raw_cov = payload.get("cover_image")
        cover_image = (
            diary_store._clean_rel_asset_path(raw_cov)
            if isinstance(raw_cov, str) and raw_cov.strip()
            else None
        )
        status = str(payload.get("status") or "active").strip().lower()
        if status not in ALLOWED_GOAL_STATUSES:
            status = "active"
        goal_id = str(uuid.uuid4())
        ts = now_iso()
        with self._conn() as conn:
            max_pos = conn.execute("SELECT COALESCE(MAX(position), -1) AS m FROM goals").fetchone()["m"]
            pos = int(payload.get("position", int(max_pos) + 1))
            conn.execute(
                """
                INSERT INTO goals (id, title, why, area, year, icon, color, cover_image, status, position, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (goal_id, title, why, area, year, icon, color, cover_image, status, pos, ts, ts),
            )
            conn.commit()
            goal = _sqlite_fetch_goal_with_children(conn, goal_id)
        return goal  # type: ignore[return-value]

    def update_goal(self, goal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> tuple[dict[str, Any], str | None]:
        ts = now_iso()
        old_cover_to_clean: str | None = None
        with self._conn() as conn:
            existing = conn.execute("SELECT * FROM goals WHERE id = ?", (goal_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Goal not found")
            updates: list[str] = []
            values: list[Any] = []
            if "title" in payload:
                title = str(payload["title"] or "").strip()
                if not title:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Goal title cannot be empty")
                updates.append("title = ?")
                values.append(title)
            if "why" in payload:
                updates.append("why = ?")
                values.append(str(payload["why"] or "").strip()[:500])
            if "area" in payload:
                updates.append("area = ?")
                values.append(str(payload["area"] or "").strip()[:80])
            if "year" in payload:
                year = int(payload["year"])
                if not (2020 <= year <= 2100):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Goal year out of range")
                updates.append("year = ?")
                values.append(year)
            if "icon" in payload:
                updates.append("icon = ?")
                values.append(str(payload["icon"] or "🎯").strip()[:8] or "🎯")
            if "color" in payload:
                color = str(payload["color"] or "blue").strip().lower()
                if color not in ALLOWED_THEMES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid goal color")
                updates.append("color = ?")
                values.append(color)
            if "cover_image" in payload:
                raw_cov = payload["cover_image"]
                new_cov = (
                    diary_store._clean_rel_asset_path(raw_cov)
                    if isinstance(raw_cov, str) and raw_cov.strip()
                    else None
                )
                prev_cov = existing["cover_image"] if "cover_image" in existing.keys() else None
                if prev_cov and prev_cov != new_cov:
                    old_cover_to_clean = prev_cov
                updates.append("cover_image = ?")
                values.append(new_cov)
            if "status" in payload:
                st = str(payload["status"] or "active").strip().lower()
                if st not in ALLOWED_GOAL_STATUSES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid goal status")
                updates.append("status = ?")
                values.append(st)
            if "position" in payload:
                updates.append("position = ?")
                values.append(int(payload["position"]))
            updates.append("updated_at = ?")
            values.append(ts)
            values.append(goal_id)
            conn.execute(f"UPDATE goals SET {', '.join(updates)} WHERE id = ?", tuple(values))
            conn.commit()
            if old_cover_to_clean:
                diary_store.cleanup_orphan_goal_assets(conn, self.db_path, {old_cover_to_clean})
            goal = _sqlite_fetch_goal_with_children(conn, goal_id)
        return goal, old_cover_to_clean  # type: ignore[return-value]

    def delete_goal(self, goal_id: str, *, client_id: str | None = None) -> tuple[dict[str, Any], str | None]:
        with self._conn() as conn:
            existing = conn.execute("SELECT id, cover_image FROM goals WHERE id = ?", (goal_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Goal not found")
            old_cov = existing["cover_image"]
            conn.execute("UPDATE diary_notes SET linked_goal_id = NULL WHERE linked_goal_id = ?", (goal_id,))
            conn.execute("DELETE FROM goals WHERE id = ?", (goal_id,))
            conn.commit()
            if old_cov:
                diary_store.cleanup_orphan_goal_assets(conn, self.db_path, {old_cov})
        return {"deleted": goal_id}, old_cov

    def is_goal_cover_in_use(self, rel_path: str) -> bool:
        norm = str(rel_path or "").strip().replace("\\", "/").lstrip("/")
        if not norm:
            return False
        with self._conn() as conn:
            row = conn.execute("SELECT 1 FROM goals WHERE cover_image = ? LIMIT 1", (norm,)).fetchone()
        return row is not None

    def create_sub_goal(self, goal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        title = str(payload.get("title") or "").strip()
        if not title:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Sub-goal title is required")
        kind = str(payload.get("kind") or "project").strip().lower()
        if kind not in ALLOWED_SUBGOAL_KINDS:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Sub-goal kind must be 'project' or 'lifestyle'")
        horizon_type = str(payload.get("horizon_type") or ("year" if kind == "lifestyle" else "quarter")).strip().lower()
        if horizon_type not in ALLOWED_HORIZON_TYPES:
            horizon_type = "year"
        hq = payload.get("horizon_quarter")
        hm = payload.get("horizon_month")
        hq_val = int(hq) if hq is not None and 1 <= int(hq) <= 4 else (1 if horizon_type == "quarter" else None)
        hm_val = int(hm) if hm is not None and 1 <= int(hm) <= 12 else (1 if horizon_type == "month" else None)
        if horizon_type != "quarter":
            hq_val = None
        if horizon_type != "month":
            hm_val = None
        td = payload.get("target_date")
        td_val = str(td).strip() if td and ISO_DATE_RE.match(str(td).strip()) else None
        mt = payload.get("metric_target")
        mt_val = float(mt) if mt is not None and float(mt) > 0 else None
        mc_val = float(payload.get("metric_current") or 0)
        mu_val = str(payload.get("metric_unit") or "").strip()[:30]
        ct = payload.get("cadence_target")
        cp = str(payload.get("cadence_period") or "week").strip().lower()
        if cp not in ALLOWED_CADENCE_PERIODS:
            cp = "week"
        ct_val = max(1, min(31, int(ct))) if kind == "lifestyle" and ct is not None else (3 if kind == "lifestyle" else None)
        cp_val = cp if kind == "lifestyle" else None
        cl_val = str(payload.get("current_level") or "").strip()[:80] if kind == "lifestyle" else ""

        sg_id = str(uuid.uuid4())
        ts = now_iso()
        with self._conn() as conn:
            if conn.execute("SELECT id FROM goals WHERE id = ?", (goal_id,)).fetchone() is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Parent goal not found")
            max_pos = conn.execute("SELECT COALESCE(MAX(position), -1) AS m FROM sub_goals WHERE goal_id = ?", (goal_id,)).fetchone()["m"]
            pos = int(payload.get("position", int(max_pos) + 1))
            conn.execute(
                """
                INSERT INTO sub_goals (
                    id, goal_id, kind, title, horizon_type, horizon_quarter, horizon_month,
                    target_date, metric_target, metric_current, metric_unit,
                    cadence_target, cadence_period, current_level, completed, position, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
                """,
                (sg_id, goal_id, kind, title, horizon_type, hq_val, hm_val, td_val, mt_val, mc_val, mu_val, ct_val, cp_val, cl_val, pos, ts, ts),
            )
            conn.execute("UPDATE goals SET updated_at = ? WHERE id = ?", (ts, goal_id))
            conn.commit()
            sg = _sqlite_fetch_sub_goal_with_checkins(conn, sg_id)
        return sg  # type: ignore[return-value]

    def update_sub_goal(self, sg_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            existing = conn.execute("SELECT * FROM sub_goals WHERE id = ?", (sg_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Sub-goal not found")
            old_title = str(existing["title"] or "")
            old_level = str(existing["current_level"] or "") if "current_level" in existing.keys() else ""
            new_title = old_title
            new_level = old_level
            final_kind = str(existing["kind"] or "project")
            updates: list[str] = []
            values: list[Any] = []
            if "title" in payload:
                title = str(payload["title"] or "").strip()
                if not title:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Sub-goal title cannot be empty")
                updates.append("title = ?")
                values.append(title)
                new_title = title
            if "kind" in payload:
                k = str(payload["kind"] or "").strip().lower()
                if k not in ALLOWED_SUBGOAL_KINDS:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid sub-goal kind")
                updates.append("kind = ?")
                values.append(k)
                final_kind = k
            if "horizon_type" in payload:
                ht = str(payload["horizon_type"] or "year").strip().lower()
                if ht not in ALLOWED_HORIZON_TYPES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid horizon_type")
                updates.append("horizon_type = ?")
                values.append(ht)
                if ht != "quarter" and "horizon_quarter" not in payload:
                    updates.append("horizon_quarter = ?")
                    values.append(None)
                if ht != "month" and "horizon_month" not in payload:
                    updates.append("horizon_month = ?")
                    values.append(None)
            if "horizon_quarter" in payload:
                hq = payload["horizon_quarter"]
                updates.append("horizon_quarter = ?")
                values.append(int(hq) if hq is not None and 1 <= int(hq) <= 4 else None)
            if "horizon_month" in payload:
                hm = payload["horizon_month"]
                updates.append("horizon_month = ?")
                values.append(int(hm) if hm is not None and 1 <= int(hm) <= 12 else None)
            if "target_date" in payload:
                td = payload["target_date"]
                updates.append("target_date = ?")
                values.append(str(td).strip() if td and ISO_DATE_RE.match(str(td).strip()) else None)
            if "metric_target" in payload:
                mt = payload["metric_target"]
                updates.append("metric_target = ?")
                values.append(float(mt) if mt is not None and float(mt) > 0 else None)
            if "metric_current" in payload:
                updates.append("metric_current = ?")
                values.append(max(0.0, float(payload["metric_current"] or 0)))
            if "metric_unit" in payload:
                updates.append("metric_unit = ?")
                values.append(str(payload["metric_unit"] or "").strip()[:30])
            if "cadence_target" in payload:
                ct = payload["cadence_target"]
                updates.append("cadence_target = ?")
                values.append(max(1, min(31, int(ct))) if ct is not None else None)
            if "cadence_period" in payload:
                cp = payload["cadence_period"]
                updates.append("cadence_period = ?")
                values.append(str(cp) if cp in ALLOWED_CADENCE_PERIODS else None)
            if "current_level" in payload:
                cl = str(payload["current_level"] or "").strip()[:80]
                updates.append("current_level = ?")
                values.append(cl)
                new_level = cl
            if "completed" in payload:
                updates.append("completed = ?")
                values.append(1 if bool(payload["completed"]) else 0)
            if "position" in payload:
                updates.append("position = ?")
                values.append(int(payload["position"]))
            updates.append("updated_at = ?")
            values.append(ts)
            values.append(sg_id)
            conn.execute(f"UPDATE sub_goals SET {', '.join(updates)} WHERE id = ?", tuple(values))
            if final_kind == "lifestyle" and (old_level != new_level or old_title != new_title):
                linked_task = conn.execute(
                    """
                    SELECT id, title FROM tasks
                    WHERE sub_goal_id = ? AND completed = 0
                    ORDER BY CASE WHEN recurrence IS NOT NULL THEN 0 ELSE 1 END, updated_at DESC, created_at DESC
                    LIMIT 1
                    """,
                    (sg_id,),
                ).fetchone()
                if linked_task is not None:
                    synced_title = compute_synced_habit_task_title(
                        linked_task["title"],
                        old_title,
                        new_title,
                        old_level,
                        new_level,
                    )
                    if synced_title and synced_title != linked_task["title"]:
                        conn.execute(
                            "UPDATE tasks SET title = ?, updated_at = ? WHERE id = ?",
                            (synced_title, ts, linked_task["id"]),
                        )
            conn.execute("UPDATE goals SET updated_at = ? WHERE id = ?", (ts, existing["goal_id"]))
            conn.commit()
            sg = _sqlite_fetch_sub_goal_with_checkins(conn, sg_id)
        return sg  # type: ignore[return-value]

    def delete_sub_goal(self, sg_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            existing = conn.execute("SELECT goal_id FROM sub_goals WHERE id = ?", (sg_id,)).fetchone()
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Sub-goal not found")
            conn.execute("DELETE FROM sub_goals WHERE id = ?", (sg_id,))
            conn.execute("UPDATE goals SET updated_at = ? WHERE id = ?", (now_iso(), existing["goal_id"]))
            conn.commit()
        return {"deleted": sg_id}

    def toggle_sub_goal_checkin(self, sg_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        c_date = str(payload.get("date") or date.today().isoformat()).strip()
        if not ISO_DATE_RE.match(c_date):
            raise StoreError(HTTPStatus.BAD_REQUEST, "date must be YYYY-MM-DD")
        explicit_checked = payload.get("checked")
        ts = now_iso()
        with self._conn() as conn:
            if conn.execute("SELECT id, goal_id FROM sub_goals WHERE id = ?", (sg_id,)).fetchone() is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Sub-goal not found")
            row = conn.execute(
                "SELECT id FROM goal_checkins WHERE sub_goal_id = ? AND checkin_date = ?",
                (sg_id, c_date),
            ).fetchone()
            if explicit_checked is True or (explicit_checked is None and row is None):
                if row is None:
                    conn.execute(
                        "INSERT INTO goal_checkins (id, sub_goal_id, checkin_date, count, created_at) VALUES (?, ?, ?, 1, ?)",
                        (str(uuid.uuid4()), sg_id, c_date, ts),
                    )
                checked = True
            else:
                if row is not None:
                    conn.execute("DELETE FROM goal_checkins WHERE id = ?", (row["id"],))
                checked = False
            conn.execute("UPDATE sub_goals SET updated_at = ? WHERE id = ?", (ts, sg_id))
            conn.commit()
            sg = _sqlite_fetch_sub_goal_with_checkins(conn, sg_id)
        return {"sub_goal": sg, "date": c_date, "checked": checked}

    # --- Life Areas & Wheel Reviews ---

    def list_life_areas(self) -> list[dict[str, Any]]:
        with self._conn() as conn:
            return _sqlite_fetch_all_life_areas(conn)

    def create_life_area(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        name = str(payload.get("name") or "").strip()[:80]
        if not name:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Life area name is required")
        icon = str(payload.get("icon") or "🎯").strip()[:8] or "🎯"
        color = str(payload.get("color") or "blue").strip().lower()
        if color not in ALLOWED_THEMES:
            color = "blue"
        area_id = str(uuid.uuid4())
        ts = now_iso()
        with self._conn() as conn:
            max_pos = conn.execute("SELECT COALESCE(MAX(position), -1) AS m FROM life_areas").fetchone()["m"]
            pos = int(payload.get("position", int(max_pos) + 1))
            conn.execute(
                """
                INSERT INTO life_areas (id, name, icon, color, position, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (area_id, name, icon, color, pos, ts, ts),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM life_areas WHERE id = ?", (area_id,)).fetchone()
        return row_to_life_area(row)

    def update_life_area(self, area_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            if conn.execute("SELECT * FROM life_areas WHERE id = ?", (area_id,)).fetchone() is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Life area not found")
            updates: list[str] = []
            values: list[Any] = []
            if "name" in payload:
                name = str(payload["name"] or "").strip()[:80]
                if not name:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Life area name cannot be empty")
                updates.append("name = ?")
                values.append(name)
            if "icon" in payload:
                updates.append("icon = ?")
                values.append(str(payload["icon"] or "🎯").strip()[:8] or "🎯")
            if "color" in payload:
                color = str(payload["color"] or "blue").strip().lower()
                if color not in ALLOWED_THEMES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid life area color")
                updates.append("color = ?")
                values.append(color)
            if "position" in payload:
                updates.append("position = ?")
                values.append(int(payload["position"]))
            updates.append("updated_at = ?")
            values.append(ts)
            values.append(area_id)
            conn.execute(f"UPDATE life_areas SET {', '.join(updates)} WHERE id = ?", tuple(values))
            conn.commit()
            row = conn.execute("SELECT * FROM life_areas WHERE id = ?", (area_id,)).fetchone()
        return row_to_life_area(row)

    def delete_life_area(self, area_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            cur = conn.execute("DELETE FROM life_areas WHERE id = ?", (area_id,))
            if cur.rowcount == 0:
                raise StoreError(HTTPStatus.NOT_FOUND, "Life area not found")
            conn.execute("UPDATE goals SET area = '' WHERE area = ?", (area_id,))
            conn.commit()
        return {"deleted": area_id}

    def upsert_wheel_review(
        self,
        period_type: str,
        period_key: str,
        payload: dict[str, Any],
        *,
        client_id: str | None = None,
    ) -> dict[str, Any]:
        p_type = str(period_type or "").strip().lower()
        raw_p_key = str(period_key or "").strip()
        if p_type not in ALLOWED_REVIEW_PERIODS or not raw_p_key or len(raw_p_key) > 32:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid review period")
        p_key = reviews_service.normalize_period_key(p_type, raw_p_key)
        ts = now_iso()

        with self._conn() as conn:
            existing = reviews_service._fetch_review_row(conn, p_type, p_key)
            cur_obj = row_to_wheel_review(existing) if existing else None

            scores_in = payload.get("scores") if "scores" in payload else (cur_obj["scores"] if cur_obj else {})
            if not isinstance(scores_in, dict):
                raise StoreError(HTTPStatus.BAD_REQUEST, "scores must be an object")
            clean_scores: dict[str, dict[str, Any]] = {}
            for k, v in scores_in.items():
                ak = str(k).strip()[:80]
                if not ak or not isinstance(v, dict):
                    continue
                raw_sc = v.get("score")
                try:
                    sc = max(1, min(10, int(round(float(raw_sc))))) if raw_sc is not None else 5
                except (TypeError, ValueError):
                    sc = 5
                clean_scores[ak] = {
                    "score": sc,
                    "note": str(v.get("note") or "").strip()[:400],
                    "name": str(v.get("name") or "").strip()[:80],
                    "icon": str(v.get("icon") or "🎯").strip()[:8] or "🎯",
                    "color": str(v.get("color") or "blue") if str(v.get("color") or "") in ALLOWED_THEMES else "blue",
                }

            action_in = payload.get("action_items") if "action_items" in payload else (cur_obj["action_items"] if cur_obj else [])
            if not isinstance(action_in, list):
                raise StoreError(HTTPStatus.BAD_REQUEST, "action_items must be a list")
            clean_actions: list[dict[str, Any]] = []
            seen_tids: set[str] = set()
            for ai in action_in[:100]:
                if not isinstance(ai, dict):
                    continue
                tid = str(ai.get("task_id") or "").strip()
                if not tid or tid in seen_tids:
                    continue
                seen_tids.add(tid)
                clean_actions.append({
                    "task_id": tid,
                    "area_id": str(ai.get("area_id") or "").strip()[:80] or None,
                })

            wins = str(payload["wins"])[:2000] if "wins" in payload else (cur_obj["wins"] if cur_obj else "")
            improvements = str(payload["improvements"])[:20000] if "improvements" in payload else (cur_obj["improvements"] if cur_obj else "")
            lessons = str(payload["lessons"])[:2000] if "lessons" in payload else (cur_obj["lessons"] if cur_obj else "")
            highlights_md = str(payload["highlights_md"])[:40000] if "highlights_md" in payload else (cur_obj["highlights_md"] if cur_obj else "")
            lessons_md = str(payload["lessons_md"])[:20000] if "lessons_md" in payload else (cur_obj["lessons_md"] if cur_obj else "")
            use_custom = bool(payload["use_custom_scores"]) if "use_custom_scores" in payload else (cur_obj["use_custom_scores"] if cur_obj else True)
            next_focus = (
                reviews_service._sanitize_focus_list(payload["next_focus"])
                if "next_focus" in payload
                else (cur_obj["next_focus"] if cur_obj else [])
            )

            scores_json = json.dumps(clean_scores, ensure_ascii=False, separators=(",", ":"))
            actions_json = json.dumps(clean_actions, ensure_ascii=False, separators=(",", ":"))
            nf_json = json.dumps(next_focus, ensure_ascii=False, separators=(",", ":"))

            if existing is None:
                wr_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO wheel_reviews (
                        id, period_type, period_key, scores_json, wins, improvements, lessons,
                        action_items_json, highlights_md, lessons_md, next_focus_json, use_custom_scores, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (wr_id, p_type, p_key, scores_json, wins, improvements, lessons, actions_json, highlights_md, lessons_md, nf_json, 1 if use_custom else 0, ts, ts),
                )
            else:
                conn.execute(
                    """
                    UPDATE wheel_reviews
                    SET period_key = ?, scores_json = ?, wins = ?, improvements = ?, lessons = ?,
                        action_items_json = ?, highlights_md = ?, lessons_md = ?,
                        next_focus_json = ?, use_custom_scores = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (p_key, scores_json, wins, improvements, lessons, actions_json, highlights_md, lessons_md, nf_json, 1 if use_custom else 0, ts, existing["id"]),
                )
            conn.commit()
            saved = conn.execute(
                "SELECT * FROM wheel_reviews WHERE period_type = ? AND period_key = ?",
                (p_type, p_key),
            ).fetchone()
        return row_to_wheel_review(saved)

    def delete_wheel_review(self, period_type: str, period_key: str, *, client_id: str | None = None) -> dict[str, Any]:
        p_type = str(period_type or "").strip().lower()
        raw_p_key = str(period_key or "").strip()
        if p_type not in ALLOWED_REVIEW_PERIODS or not raw_p_key or len(raw_p_key) > 32:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid review period")
        p_key = reviews_service.normalize_period_key(p_type, raw_p_key)
        with self._conn() as conn:
            existing = reviews_service._fetch_review_row(conn, p_type, p_key)
            if existing is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "Wheel review not found")
            conn.execute("DELETE FROM wheel_reviews WHERE id = ?", (existing["id"],))
            conn.commit()
        return {"deleted": f"{p_type}:{p_key}"}

    # --- External Calendars & Events ---

    def list_external_calendars(self) -> list[dict[str, Any]]:
        with self._conn() as conn:
            return _sqlite_fetch_all_external_calendars(conn)

    def create_external_calendar(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        name = str(payload.get("name") or "").strip()[:80]
        ics_url = str(payload.get("ics_url") or "").strip()
        if not name:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Calendar name is required")
        if not ics_url.startswith(("https://", "http://")):
            raise StoreError(HTTPStatus.BAD_REQUEST, "iCal URL must start with https:// or http://")
        color = str(payload.get("color") or "blue").strip().lower()
        if color not in ALLOWED_THEMES:
            color = "blue"
        cal_id = str(uuid.uuid4())
        ts = now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO external_calendars (id, name, ics_url, color, enabled, last_synced_at, last_error, created_at, updated_at)
                VALUES (?, ?, ?, ?, 1, NULL, NULL, ?, ?)
                """,
                (cal_id, name, ics_url, color, ts, ts),
            )
            conn.commit()
            if payload.get("sync_now", True):
                return _sqlite_sync_external_calendar(conn, cal_id, self._ics_parser)
            row = conn.execute("SELECT * FROM external_calendars WHERE id = ?", (cal_id,)).fetchone()
            return row_to_external_calendar(row, 0)

    def update_external_calendar(self, cal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        with self._conn() as conn:
            if conn.execute("SELECT * FROM external_calendars WHERE id = ?", (cal_id,)).fetchone() is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "External calendar not found")
            updates: list[str] = []
            values: list[Any] = []
            if "name" in payload:
                nm = str(payload["name"] or "").strip()[:80]
                if not nm:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Calendar name cannot be empty")
                updates.append("name = ?")
                values.append(nm)
            if "color" in payload:
                col = str(payload["color"] or "blue").strip().lower()
                if col not in ALLOWED_THEMES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid color")
                updates.append("color = ?")
                values.append(col)
            if "enabled" in payload:
                updates.append("enabled = ?")
                values.append(1 if bool(payload["enabled"]) else 0)
            if "ics_url" in payload:
                u = str(payload["ics_url"] or "").strip()
                if not u.startswith(("https://", "http://")):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "iCal URL must start with https:// or http://")
                updates.append("ics_url = ?")
                values.append(u)
            updates.append("updated_at = ?")
            values.append(ts)
            values.append(cal_id)
            conn.execute(f"UPDATE external_calendars SET {', '.join(updates)} WHERE id = ?", tuple(values))
            conn.commit()
            if "ics_url" in payload:
                return _sqlite_sync_external_calendar(conn, cal_id, self._ics_parser)
            row = conn.execute("SELECT * FROM external_calendars WHERE id = ?", (cal_id,)).fetchone()
            cnt = conn.execute("SELECT COUNT(*) AS c FROM external_events WHERE calendar_id = ?", (cal_id,)).fetchone()["c"]
            return row_to_external_calendar(row, int(cnt))

    def delete_external_calendar(self, cal_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            cur = conn.execute("DELETE FROM external_calendars WHERE id = ?", (cal_id,))
            conn.commit()
            if cur.rowcount == 0:
                raise StoreError(HTTPStatus.NOT_FOUND, "External calendar not found")
        return {"deleted": cal_id}

    def sync_external_calendar(
        self,
        cal_id: str,
        *,
        ics_text_override: str | None = None,
        client_id: str | None = None,
    ) -> dict[str, Any]:
        with self._conn() as conn:
            return _sqlite_sync_external_calendar(conn, cal_id, self._ics_parser, ics_text_override=ics_text_override)

    def sync_all_external_calendars(self, *, client_id: str | None = None) -> dict[str, Any]:
        with self._conn() as conn:
            rows = conn.execute("SELECT id FROM external_calendars WHERE enabled = 1").fetchall()
            results = [_sqlite_sync_external_calendar(conn, r["id"], self._ics_parser) for r in rows]
            all_cals = _sqlite_fetch_all_external_calendars(conn)
        return {"synced": len(results), "calendars": all_cals}

    def get_calendar_events(self, start_date: str, end_date: str) -> dict[str, Any]:
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT e.*, c.name AS calendar_name, c.color AS calendar_color
                FROM external_events e
                JOIN external_calendars c ON c.id = e.calendar_id
                WHERE c.enabled = 1
                  AND e.start_date <= ?
                  AND e.end_date >= ?
                ORDER BY e.start_date ASC, e.all_day DESC, e.start_time ASC, e.title ASC
                """,
                (end_date, start_date),
            ).fetchall()
        events = [
            {
                "id": r["id"],
                "calendar_id": r["calendar_id"],
                "calendar_name": r["calendar_name"],
                "calendar_color": r["calendar_color"] if r["calendar_color"] in ALLOWED_THEMES else "blue",
                "uid": r["uid"],
                "title": r["title"],
                "start_date": r["start_date"],
                "end_date": r["end_date"],
                "start_time": r["start_time"],
                "end_time": r["end_time"],
                "all_day": bool(r["all_day"]),
                "location": r["location"],
                "description": r["description"],
            }
            for r in rows
        ]
        return {"events": events, "start": start_date, "end": end_date}


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------

def create_storage_backend(
    *,
    db_path: Path | str,
    ics_parser: Callable[[str, date, date], list[dict[str, Any]]],
    backend: str | None = None,
    owner_uid: str | None = None,
    firestore_client: Any = None,
) -> StorageBackend:
    """Instantiate SqliteBackend (default) or FirestoreBackend based on STORAGE_BACKEND."""
    selected = (backend or os.environ.get("STORAGE_BACKEND") or "sqlite").strip().lower()
    if selected == "sqlite":
        return SqliteBackend(db_path=db_path, ics_parser=ics_parser)
    if selected == "firestore":
        import firestore_store

        return firestore_store.FirestoreBackend(
            owner_uid=owner_uid,
            ics_parser=ics_parser,
            client=firestore_client,
        )
    raise ValueError(f"Unsupported STORAGE_BACKEND: {selected!r} (expected 'sqlite' or 'firestore')")
