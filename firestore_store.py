#!/usr/bin/env python3
"""Cloud Firestore implementation of StorageBackend for Personal OS.

Design highlights:
- All documents live under ``users/{owner_uid}/...`` (matching ``firestore.rules``).
- ``tasks/{taskId}`` embeds ``steps`` (plus auxiliary ``step_ids`` stripped on output).
- ``sub_goals/{subGoalId}`` embeds ``checkins`` as a map ``{"YYYY-MM-DD": 1}``
  and exposes it as a sorted list of ISO date strings.
- ``wheel_reviews`` uses normalized doc ID ``{period_type}__{period_key}``.
- ``external_calendar_caches`` stores all events for a calendar in 1 doc
  (or year-sharded ``{calId}__{YYYY}`` when JSON exceeds 500,000 bytes).
- Zero raw secrets in Firestore: ``GEMINI_API_KEY``, ``UNSPLASH_ACCESS_KEY``,
  and ``EXTERNAL_CALENDARS_JSON`` are read strictly from environment variables
  (mounted from Google Cloud Secret Manager on Cloud Run).
- ``google-cloud-firestore`` is imported lazily only when ``client is None`` so
  local environments and unit tests work with an injectable fake/emulator client.
"""

from __future__ import annotations

from collections import Counter
from datetime import date, timedelta
from http import HTTPStatus
import json
import os
from typing import Any, Callable
import uuid

import diary_store
import reviews_service
import storage_backend
from storage_backend import (
    ALLOWED_CADENCE_PERIODS,
    ALLOWED_GEMINI_MODELS,
    ALLOWED_GOAL_STATUSES,
    ALLOWED_GROUP_BYS,
    ALLOWED_HORIZON_TYPES,
    ALLOWED_PRIORITIES,
    ALLOWED_REVIEW_PERIODS,
    ALLOWED_SMART_VIEWS,
    ALLOWED_SORT_BYS,
    ALLOWED_STATUSES,
    ALLOWED_SUBGOAL_KINDS,
    ALLOWED_THEMES,
    ALLOWED_VIEW_MODES,
    DEFAULT_GEMINI_MODEL,
    DEFAULT_LIFE_AREAS,
    ISO_DATE_RE,
    StoreError,
    compute_next_recurrence_date,
    compute_primary_remind_at,
    deserialize_area_resources,
    deserialize_coaching_prompts,
    deserialize_focus_areas,
    deserialize_lookback,
    empty_lookback,
    fetch_ics_text_from_url,
    is_valid_view_key,
    mask_api_key,
    mask_ics_url,
    normalize_area_resources,
    normalize_coaching_prompts,
    normalize_filter_by,
    normalize_focus_areas,
    normalize_lookback,
    normalize_recurrence,
    normalize_reminders,
    normalize_scheduled_time,
    now_iso,
    parse_duration_minutes,
    parse_external_calendars_env,
    parse_iso_date_opt,
    resolve_mit_fields,
    sanitize_mit_for_import,
    shift_reminders_date,
    year_vision_has_content,
)

MAX_BATCH_OPS = 400
CALENDAR_CACHE_SHARD_BYTES = 500_000


def _try_field_filter(field: str, op: str, value: Any) -> Any | None:
    try:
        from google.cloud.firestore_v1.base_query import FieldFilter

        return FieldFilter(field, op, value)
    except Exception:
        return None


def _is_real_firestore_collection(col: Any) -> bool:
    mod = getattr(type(col), "__module__", "")
    return mod.startswith("google.cloud.firestore")


def _query_where(col: Any, field: str, op: str, value: Any) -> Any:
    if _is_real_firestore_collection(col):
        ff = _try_field_filter(field, op, value)
        if ff is not None:
            return col.where(filter=ff)
    return col.where(field, op, value)


def _snap_exists(snap: Any) -> bool:
    if snap is None:
        return False
    exists = getattr(snap, "exists", False)
    return bool(exists() if callable(exists) else exists)


def _snap_dict(snap: Any) -> dict[str, Any]:
    data = snap.to_dict() if hasattr(snap, "to_dict") else None
    return dict(data) if isinstance(data, dict) else {}


def _doc_to_folder(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(data.get("id") or doc_id),
        "name": str(data.get("name") or ""),
        "collapsed": bool(data.get("collapsed", False)),
        "position": int(data.get("position", 0)),
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
    }


def _doc_to_list(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    theme = str(data.get("theme") or "blue")
    if theme not in ALLOWED_THEMES:
        theme = "blue"
    return {
        "id": str(data.get("id") or doc_id),
        "folder_id": data.get("folder_id"),
        "name": str(data.get("name") or ""),
        "icon": str(data.get("icon") or "☰"),
        "theme": theme,
        "background": data.get("background"),
        "archived": bool(data.get("archived", False)),
        "archived_at": data.get("archived_at"),
        "position": int(data.get("position", 0)),
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
    }


def _clean_step_dict(step: dict[str, Any], task_id: str) -> dict[str, Any]:
    return {
        "id": str(step.get("id") or uuid.uuid4()),
        "task_id": task_id,
        "title": str(step.get("title") or ""),
        "completed": bool(step.get("completed", False)),
        "deadline": step.get("deadline"),
        "position": int(step.get("position", 0)),
        "created_at": str(step.get("created_at") or ""),
    }


def _sort_steps(steps: list[dict[str, Any]], task_id: str) -> list[dict[str, Any]]:
    cleaned = [_clean_step_dict(s, task_id) for s in steps if isinstance(s, dict)]
    cleaned.sort(key=lambda s: (s["position"], s["created_at"]))
    return cleaned


def _doc_to_task(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    tid = str(data.get("id") or doc_id)
    raw_steps = data.get("steps") or []
    steps = _sort_steps(raw_steps if isinstance(raw_steps, list) else [], tid)
    status = str(data.get("status") or ("done" if data.get("completed") else "todo"))
    if status not in ALLOWED_STATUSES:
        status = "done" if data.get("completed") else "todo"
    completed = bool(data.get("completed", status == "done"))
    prio = str(data.get("priority") or "none").lower()
    if prio not in ALLOWED_PRIORITIES:
        prio = "none"
    rec = data.get("recurrence")
    if isinstance(rec, str):
        try:
            rec = json.loads(rec)
        except (json.JSONDecodeError, TypeError):
            rec = None
    if not isinstance(rec, dict):
        rec = None
    dur = data.get("duration_minutes")
    mit_date, mit_rank = sanitize_mit_for_import(data.get("mit_date"), data.get("mit_rank"))
    return {
        "id": tid,
        "list_id": data.get("list_id"),
        "goal_id": data.get("goal_id"),
        "sub_goal_id": data.get("sub_goal_id"),
        "title": str(data.get("title") or ""),
        "status": status,
        "completed": completed,
        "completed_at": data.get("completed_at"),
        "important": bool(data.get("important", False)),
        "priority": prio,
        "my_day_date": data.get("my_day_date"),
        "start_date": data.get("start_date"),
        "end_date": data.get("end_date"),
        "due_date": data.get("due_date"),
        "deadline": data.get("deadline"),
        "remind_at": data.get("remind_at"),
        "reminders": data.get("reminders") if isinstance(data.get("reminders"), list) and data.get("reminders") else None,
        "duration_minutes": int(dur) if dur is not None else None,
        "scheduled_time": data.get("scheduled_time"),
        "recurrence": rec,
        "mit_date": mit_date,
        "mit_rank": mit_rank,
        "note": str(data.get("note") or ""),
        "position": int(data.get("position", 0)),
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
        "steps": steps,
    }


def _checkins_map_to_list(raw: Any) -> list[str]:
    if isinstance(raw, dict):
        return sorted(str(k) for k, v in raw.items() if v and ISO_DATE_RE.match(str(k)))
    if isinstance(raw, list):
        return sorted({str(d).strip() for d in raw if ISO_DATE_RE.match(str(d).strip())})
    return []


def _checkins_list_to_map(raw: Any) -> dict[str, int]:
    if isinstance(raw, dict):
        return {str(k): 1 for k, v in raw.items() if v and ISO_DATE_RE.match(str(k))}
    if isinstance(raw, list):
        return {str(d).strip(): 1 for d in raw if ISO_DATE_RE.match(str(d).strip())}
    return {}


def _doc_to_sub_goal(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    kind = str(data.get("kind") or "project")
    if kind not in ALLOWED_SUBGOAL_KINDS:
        kind = "project"
    ht = str(data.get("horizon_type") or "year")
    if ht not in ALLOWED_HORIZON_TYPES:
        ht = "year"
    hq = data.get("horizon_quarter")
    hm = data.get("horizon_month")
    mt = data.get("metric_target")
    mc = data.get("metric_current")
    ct = data.get("cadence_target")
    cp = data.get("cadence_period")
    return {
        "id": str(data.get("id") or doc_id),
        "goal_id": str(data.get("goal_id") or ""),
        "kind": kind,
        "title": str(data.get("title") or ""),
        "horizon_type": ht,
        "horizon_quarter": int(hq) if hq is not None else None,
        "horizon_month": int(hm) if hm is not None else None,
        "target_date": data.get("target_date"),
        "metric_target": float(mt) if mt is not None else None,
        "metric_current": float(mc) if mc is not None else 0.0,
        "metric_unit": str(data.get("metric_unit") or ""),
        "cadence_target": int(ct) if ct is not None else None,
        "cadence_period": str(cp) if cp in ALLOWED_CADENCE_PERIODS else None,
        "current_level": str(data.get("current_level") or ""),
        "completed": bool(data.get("completed", False)),
        "position": int(data.get("position", 0)),
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
        "checkins": _checkins_map_to_list(data.get("checkins")),
    }


def _doc_to_goal(
    doc_id: str,
    data: dict[str, Any],
    sub_goals: list[dict[str, Any]] | None = None,
    linked_notes_count: int = 0,
) -> dict[str, Any]:
    color = str(data.get("color") or "blue")
    if color not in ALLOWED_THEMES:
        color = "blue"
    status = str(data.get("status") or "active")
    if status not in ALLOWED_GOAL_STATUSES:
        status = "active"
    return {
        "id": str(data.get("id") or doc_id),
        "title": str(data.get("title") or ""),
        "why": str(data.get("why") or ""),
        "area": str(data.get("area") or ""),
        "year": int(data.get("year") or 2027),
        "icon": str(data.get("icon") or "🎯"),
        "color": color,
        "cover_image": data.get("cover_image") or None,
        "status": status,
        "position": int(data.get("position", 0)),
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
        "sub_goals": sub_goals if sub_goals is not None else [],
        "linked_notes_count": int(linked_notes_count),
    }


def _doc_to_year_vision(year: int, data: dict[str, Any] | None) -> dict[str, Any]:
    if not data:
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
    ns = str(data.get("north_star") or "")
    sub = str(data.get("subtitle") or "")
    focus_areas = deserialize_focus_areas(data.get("focus_areas"))
    area_resources = deserialize_area_resources(data.get("area_resources"))
    lookback = deserialize_lookback(data.get("lookback"))
    return {
        "year": int(data.get("year") or year),
        "north_star": ns,
        "subtitle": sub,
        "focus_areas": focus_areas,
        "area_resources": area_resources,
        "lookback": lookback,
        "updated_at": str(data.get("updated_at") or ""),
        "exists": year_vision_has_content(ns, sub, focus_areas, area_resources, lookback),
    }


def _doc_to_life_area(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    color = str(data.get("color") or "blue")
    if color not in ALLOWED_THEMES:
        color = "blue"
    return {
        "id": str(data.get("id") or doc_id),
        "name": str(data.get("name") or ""),
        "icon": str(data.get("icon") or "🎯"),
        "color": color,
        "position": int(data.get("position", 0)),
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
    }


def _doc_to_wheel_review(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    scores = data.get("scores") if isinstance(data.get("scores"), dict) else {}
    action_items = data.get("action_items") if isinstance(data.get("action_items"), list) else []
    prev_focus = data.get("prev_focus_review") if isinstance(data.get("prev_focus_review"), list) else []
    next_focus = data.get("next_focus") if isinstance(data.get("next_focus"), list) else []
    ai_draft = data.get("ai_draft") if isinstance(data.get("ai_draft"), dict) else None
    return {
        "id": str(data.get("id") or doc_id),
        "period_type": str(data.get("period_type") or ""),
        "period_key": str(data.get("period_key") or ""),
        "scores": scores,
        "wins": str(data.get("wins") or ""),
        "improvements": str(data.get("improvements") or ""),
        "lessons": str(data.get("lessons") or ""),
        "action_items": action_items,
        "highlights_md": str(data.get("highlights_md") or ""),
        "lessons_md": str(data.get("lessons_md") or ""),
        "prev_focus_review": prev_focus,
        "next_focus": next_focus,
        "use_custom_scores": bool(data.get("use_custom_scores", True)),
        "ai_draft": ai_draft,
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
    }


def _doc_to_diary_day(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    return {
        "date": str(data.get("date") or doc_id),
        "primary_quadrant": str(data.get("primary_quadrant") or ""),
        "top_emotion": str(data.get("top_emotion") or ""),
        "note_count": int(data.get("note_count") or 0),
        "has_starred": bool(data.get("has_starred", False)),
        "updated_at": str(data.get("updated_at") or ""),
    }


def _doc_to_diary_note(doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
    paper = str(data.get("paper_color") or "cream")
    if paper not in diary_store.ALLOWED_PAPER_COLORS:
        paper = "cream"
    return {
        "id": str(data.get("id") or doc_id),
        "date": str(data.get("date") or ""),
        "sort_order": int(data.get("sort_order") or 0),
        "paper_color": paper,
        "title": str(data.get("title") or ""),
        "time_label": str(data.get("time_label") or ""),
        "content_md": str(data.get("content_md") or ""),
        "lesson_text": str(data.get("lesson_text") or ""),
        "is_starred": bool(data.get("is_starred", False)),
        "emotions": data.get("emotions") if isinstance(data.get("emotions"), list) else [],
        "area_ids": data.get("area_ids") if isinstance(data.get("area_ids"), list) else [],
        "images": data.get("images") if isinstance(data.get("images"), list) else [],
        "linked_task_id": data.get("linked_task_id"),
        "linked_goal_id": data.get("linked_goal_id"),
        "source_ref": data.get("source_ref"),
        "created_at": str(data.get("created_at") or ""),
        "updated_at": str(data.get("updated_at") or ""),
    }


def _compute_diary_day_summary(date_str: str, notes: list[dict[str, Any]], ts: str) -> dict[str, Any] | None:
    meaningful = [n for n in notes if diary_store.is_note_meaningful(n)]
    if not meaningful:
        return None
    q_counts: Counter[str] = Counter()
    emo_counts: Counter[str] = Counter()
    has_starred = False
    for n in meaningful:
        if n.get("is_starred") or str(n.get("lesson_text") or "").strip():
            has_starred = True
        for em in n.get("emotions") or []:
            if not isinstance(em, dict):
                continue
            q = str(em.get("quadrant") or "")
            if q in diary_store.ALLOWED_QUADRANTS:
                q_counts[q] += 1
            lbl = str(em.get("label") or em.get("label_vi") or "").strip()
            if lbl:
                emo_counts[lbl] += 1
    primary_q = q_counts.most_common(1)[0][0] if q_counts else ""
    top_emo = emo_counts.most_common(1)[0][0] if emo_counts else ""
    return {
        "date": date_str,
        "primary_quadrant": primary_q,
        "top_emotion": top_emo,
        "note_count": len(meaningful),
        "has_starred": has_starred,
        "updated_at": ts,
    }


def _sanitize_custom_emotions(items: Any) -> list[dict[str, Any]]:
    if not isinstance(items, list):
        return []
    cleaned: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for raw in items:
        if not isinstance(raw, dict):
            continue
        q = str(raw.get("quadrant") or "green").strip().lower()
        if q not in diary_store.ALLOWED_QUADRANTS:
            q = "green"
        tier = str(raw.get("tier") or "moderate").strip().lower()
        if tier not in diary_store.ALLOWED_TIERS:
            tier = "moderate"
        lbl_vi = str(raw.get("label_vi") or raw.get("label") or "").strip()[:60]
        lbl_en = str(raw.get("label_en") or lbl_vi).strip()[:60]
        if not lbl_vi:
            continue
        slug = diary_store.strip_accents(lbl_vi).replace(" ", "-")[:32] or uuid.uuid4().hex[:8]
        cid = str(raw.get("id") or f"custom-{slug}").strip()[:64]
        if cid in seen_ids:
            continue
        seen_ids.add(cid)
        cleaned.append(
            {
                "id": cid,
                "quadrant": q,
                "tier": tier,
                "label_vi": lbl_vi,
                "label_en": lbl_en or lbl_vi,
                "hint_vi": str(raw.get("hint_vi") or "Từ cảm xúc riêng do bạn thêm.").strip()[:180],
                "hint_en": str(raw.get("hint_en") or "Custom emotion added by you.").strip()[:180],
            }
        )
    return cleaned


def _wheel_review_doc_id(period_type: str, period_key: str) -> str:
    return f"{period_type}__{period_key}"


class FirestoreBackend(storage_backend.StorageBackend):
    """Cloud Firestore implementation of StorageBackend (single-owner namespace)."""

    backend_name = "firestore"
    is_cloud = True

    def __init__(
        self,
        *,
        owner_uid: str | None = None,
        ics_parser: Callable[[str, date, date], list[dict[str, Any]]],
        client: Any = None,
    ) -> None:
        uid = (owner_uid or os.environ.get("OWNER_UID") or "").strip()
        if not uid:
            raise ValueError("OWNER_UID is required for FirestoreBackend")
        self.owner_uid = uid
        self._ics_parser = ics_parser
        self._client = client

    def _db(self) -> Any:
        if self._client is None:
            from google.cloud import firestore

            project_id = (os.environ.get("GCP_PROJECT_ID") or "").strip() or None
            self._client = firestore.Client(project=project_id)
        return self._client

    def _user_doc(self) -> Any:
        return self._db().collection("users").document(self.owner_uid)

    def _col(self, name: str) -> Any:
        return self._user_doc().collection(name)

    def _meta_doc(self, name: str) -> Any:
        return self._col("meta").document(name)

    def _commit_ops(self, ops: list[tuple[str, Any, dict[str, Any] | None, bool]]) -> None:
        """Commit a list of (op, doc_ref, data, merge) ops in chunks of <= 400."""
        if not ops:
            return
        db = self._db()
        for idx in range(0, len(ops), MAX_BATCH_OPS):
            chunk = ops[idx : idx + MAX_BATCH_OPS]
            batch = db.batch()
            for op, ref, data, merge in chunk:
                if op == "set":
                    if merge:
                        batch.set(ref, data or {}, merge=True)
                    else:
                        batch.set(ref, data or {})
                elif op == "update":
                    batch.update(ref, data or {})
                elif op == "delete":
                    batch.delete(ref)
            batch.commit()

    def _get_app_settings_doc(self) -> dict[str, Any]:
        snap = self._meta_doc("app_settings").get()
        return _snap_dict(snap) if _snap_exists(snap) else {}

    def _get_view_prefs_doc(self) -> dict[str, Any]:
        snap = self._meta_doc("view_prefs").get()
        if not _snap_exists(snap):
            return {"backgrounds": {}, "view_settings": {}}
        data = _snap_dict(snap)
        bgs = data.get("backgrounds") if isinstance(data.get("backgrounds"), dict) else {}
        vs = data.get("view_settings") if isinstance(data.get("view_settings"), dict) else {}
        return {"backgrounds": dict(bgs), "view_settings": dict(vs)}

    # --- Lifecycle & Multi-Device Sync State ---

    def init(self) -> None:
        ts = now_iso()
        settings = self._get_app_settings_doc()
        if not settings.get("life_areas_seeded"):
            existing_areas = list(self._col("life_areas").stream())
            ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
            if not existing_areas:
                for pos, (aid, aname, aicon, acolor) in enumerate(DEFAULT_LIFE_AREAS):
                    ops.append(
                        (
                            "set",
                            self._col("life_areas").document(aid),
                            {
                                "id": aid,
                                "name": aname,
                                "icon": aicon,
                                "color": acolor,
                                "position": pos,
                                "created_at": ts,
                                "updated_at": ts,
                            },
                            False,
                        )
                    )
            ops.append(
                (
                    "set",
                    self._meta_doc("app_settings"),
                    {"life_areas_seeded": True, "updated_at": ts},
                    True,
                )
            )
            self._commit_ops(ops)

        sync_snap = self._meta_doc("sync_state").get()
        if not _snap_exists(sync_snap):
            self._meta_doc("sync_state").set(
                {
                    "revision": 0,
                    "domain": "init",
                    "updated_at": ts,
                    "last_client_id": "",
                }
            )

    def get_sync_state(self) -> dict[str, Any]:
        snap = self._meta_doc("sync_state").get()
        if not _snap_exists(snap):
            return {"revision": 0, "domain": "", "updated_at": "", "last_client_id": ""}
        d = _snap_dict(snap)
        return {
            "revision": int(d.get("revision") or 0),
            "domain": str(d.get("domain") or ""),
            "updated_at": str(d.get("updated_at") or ""),
            "last_client_id": str(d.get("last_client_id") or ""),
        }

    def touch_sync_state(self, domain: str, client_id: str | None = None) -> None:
        cur = self.get_sync_state()
        next_rev = int(cur.get("revision") or 0) + 1
        self._meta_doc("sync_state").set(
            {
                "revision": next_rev,
                "domain": str(domain),
                "updated_at": now_iso(),
                "last_client_id": str(client_id or ""),
            }
        )

    # --- Settings & AI Config (Zero Raw Secrets in Firestore) ---

    def get_unsplash_access_key(self) -> str:
        return (os.environ.get("UNSPLASH_ACCESS_KEY") or "").strip()

    def get_settings(self) -> dict[str, Any]:
        settings = self._get_app_settings_doc()
        return {
            "has_unsplash_key": bool(self.get_unsplash_access_key()),
            "managed_via_secret_manager": True,
            "coaching_prompts": deserialize_coaching_prompts(settings.get("coaching_prompts")),
        }

    def update_settings(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        if "unsplash_access_key" in payload or "gemini_api_key" in payload or "api_key" in payload:
            raise StoreError(
                HTTPStatus.FORBIDDEN,
                "API keys are managed via Secret Manager in cloud mode",
            )
        if "coaching_prompts" in payload:
            cur_settings = self._get_app_settings_doc()
            cur_prompts = deserialize_coaching_prompts(cur_settings.get("coaching_prompts"))
            next_prompts = normalize_coaching_prompts(
                payload.get("coaching_prompts"),
                existing=cur_prompts,
                merge_scopes=True,
            )
            self._meta_doc("app_settings").set(
                {"coaching_prompts": next_prompts, "updated_at": now_iso()},
                merge=True,
            )
            self.touch_sync_state("settings", client_id=client_id)
        return self.get_settings()

    def get_ai_config(self) -> dict[str, Any]:
        env_key = (os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "").strip()
        settings = self._get_app_settings_doc()
        raw_model = str(settings.get("gemini_model") or "").strip()
        model = raw_model if raw_model in ALLOWED_GEMINI_MODELS else DEFAULT_GEMINI_MODEL
        return {
            "configured": bool(env_key),
            "key_masked": mask_api_key(env_key),
            "source": "secret_manager" if env_key else "none",
            "model": model,
            "allowed_models": list(ALLOWED_GEMINI_MODELS),
            "_api_key": env_key,
        }

    def update_ai_config(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        if "api_key" in payload:
            raise StoreError(
                HTTPStatus.FORBIDDEN,
                "Gemini API key is managed via Secret Manager in cloud mode",
            )
        if "model" in payload:
            m = str(payload.get("model") or "").strip()
            if m not in ALLOWED_GEMINI_MODELS:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Unsupported Gemini model")
            self._meta_doc("app_settings").set(
                {"gemini_model": m, "updated_at": now_iso()},
                merge=True,
            )
            self.touch_sync_state("settings", client_id=client_id)
        return self.get_ai_config()

    # --- Internal Fetch Helpers ---

    def _fetch_all_folders(self) -> list[dict[str, Any]]:
        out = [_doc_to_folder(s.id, _snap_dict(s)) for s in self._col("folders").stream()]
        out.sort(key=lambda f: (f["position"], f["created_at"]))
        return out

    def _fetch_all_lists(self) -> list[dict[str, Any]]:
        out = [_doc_to_list(s.id, _snap_dict(s)) for s in self._col("lists").stream()]
        out.sort(key=lambda r: (r["position"], r["created_at"]))
        return out

    def _fetch_all_tasks(self) -> list[dict[str, Any]]:
        out = [_doc_to_task(s.id, _snap_dict(s)) for s in self._col("tasks").stream()]
        # SQL parity: ORDER BY position ASC, created_at DESC
        out.sort(key=lambda t: t["created_at"], reverse=True)
        out.sort(key=lambda t: t["position"])
        return out

    def _fetch_all_year_visions(self) -> dict[str, dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        for s in self._col("year_visions").stream():
            try:
                yr = int(s.id)
            except (TypeError, ValueError):
                continue
            rows.append(_doc_to_year_vision(yr, _snap_dict(s)))
        rows.sort(key=lambda y: y["year"], reverse=True)
        return {str(y["year"]): y for y in rows}

    def _fetch_all_goals_with_children(self) -> list[dict[str, Any]]:
        g_snaps = list(self._col("goals").stream())
        sg_snaps = list(self._col("sub_goals").stream())
        dn_snaps = list(self._col("diary_notes").stream())

        notes_cnt_by_goal: Counter[str] = Counter()
        for dn in dn_snaps:
            gid = _snap_dict(dn).get("linked_goal_id")
            if gid:
                notes_cnt_by_goal[str(gid)] += 1

        sgs_by_goal: dict[str, list[dict[str, Any]]] = {}
        for sgs in sg_snaps:
            sg_obj = _doc_to_sub_goal(sgs.id, _snap_dict(sgs))
            sgs_by_goal.setdefault(sg_obj["goal_id"], []).append(sg_obj)
        for sgs_list in sgs_by_goal.values():
            sgs_list.sort(key=lambda s: (s["position"], s["created_at"]))

        goals: list[dict[str, Any]] = []
        for gs in g_snaps:
            gd = _snap_dict(gs)
            gid = str(gd.get("id") or gs.id)
            goals.append(
                _doc_to_goal(
                    gs.id,
                    gd,
                    sgs_by_goal.get(gid, []),
                    linked_notes_count=notes_cnt_by_goal.get(gid, 0),
                )
            )
        goals.sort(key=lambda g: g["created_at"])
        goals.sort(key=lambda g: g["position"])
        goals.sort(key=lambda g: g["year"], reverse=True)
        return goals

    def _fetch_goal_with_children(self, goal_id: str) -> dict[str, Any] | None:
        gs = self._col("goals").document(goal_id).get()
        if not _snap_exists(gs):
            return None
        gd = _snap_dict(gs)
        sg_snaps = list(_query_where(self._col("sub_goals"), "goal_id", "==", goal_id).stream())
        sgs = [_doc_to_sub_goal(s.id, _snap_dict(s)) for s in sg_snaps]
        sgs.sort(key=lambda s: (s["position"], s["created_at"]))
        dn_snaps = list(_query_where(self._col("diary_notes"), "linked_goal_id", "==", goal_id).stream())
        return _doc_to_goal(gs.id, gd, sgs, linked_notes_count=len(dn_snaps))

    def _fetch_all_wheel_reviews(self) -> list[dict[str, Any]]:
        out = [_doc_to_wheel_review(s.id, _snap_dict(s)) for s in self._col("wheel_reviews").stream()]
        out.sort(key=lambda r: r["period_key"], reverse=True)
        out.sort(key=lambda r: r["period_type"])
        return out

    def _find_task_doc_for_step(self, step_id: str) -> tuple[str, dict[str, Any]] | None:
        matches = list(_query_where(self._col("tasks"), "step_ids", "array_contains", step_id).stream())
        for snap in matches:
            d = _snap_dict(snap)
            if any(isinstance(s, dict) and str(s.get("id")) == step_id for s in (d.get("steps") or [])):
                return snap.id, d
        # Safe fallback scan if legacy doc lacked step_ids
        for snap in self._col("tasks").stream():
            d = _snap_dict(snap)
            if any(isinstance(s, dict) and str(s.get("id")) == step_id for s in (d.get("steps") or [])):
                return snap.id, d
        return None

    # --- Bootstrap, Export, Import (Backup v11) ---

    def fetch_bootstrap(self) -> dict[str, Any]:
        vp_doc = self._get_view_prefs_doc()
        view_prefs = {
            k: v for k, v in vp_doc["backgrounds"].items() if v is not None
        }
        view_settings = {}
        for k, cfg in vp_doc["view_settings"].items():
            if not isinstance(cfg, dict):
                continue
            fb = normalize_filter_by(cfg.get("filter_by"))
            if (
                cfg.get("view_mode") is not None
                or cfg.get("sort_by") is not None
                or cfg.get("group_by") is not None
                or fb is not None
            ):
                view_settings[k] = {
                    "view_mode": cfg.get("view_mode"),
                    "sort_by": cfg.get("sort_by"),
                    "group_by": cfg.get("group_by"),
                    "filter_by": fb,
                }

        today_iso = date.today().isoformat()
        today_snap = self._col("diary_days").document(today_iso).get()
        today_data = _snap_dict(today_snap) if _snap_exists(today_snap) else None

        all_days = [_doc_to_diary_day(s.id, _snap_dict(s)) for s in self._col("diary_days").stream()]
        total_days = sum(1 for d in all_days if d["note_count"] > 0)

        all_notes = [_doc_to_diary_note(s.id, _snap_dict(s)) for s in self._col("diary_notes").stream()]
        starred_cnt = sum(
            1 for n in all_notes if n["is_starred"] or n["lesson_text"].strip()
        )

        settings = self._get_app_settings_doc()
        custom_emos = settings.get("diary_custom_emotions")
        if not isinstance(custom_emos, list):
            custom_emos = []
        coaching_prompts = deserialize_coaching_prompts(settings.get("coaching_prompts"))

        return {
            "folders": self._fetch_all_folders(),
            "lists": self._fetch_all_lists(),
            "tasks": self._fetch_all_tasks(),
            "goals": self._fetch_all_goals_with_children(),
            "year_visions": self._fetch_all_year_visions(),
            "life_areas": self.list_life_areas(),
            "wheel_reviews": self._fetch_all_wheel_reviews(),
            "external_calendars": self.list_external_calendars(),
            "view_prefs": view_prefs,
            "view_settings": view_settings,
            "has_unsplash_key": bool(self.get_unsplash_access_key()),
            "coaching_prompts": coaching_prompts,
            "diary_meta": {
                "today": today_iso,
                "today_quadrant": (today_data.get("primary_quadrant") or "") if today_data else "",
                "today_note_count": int(today_data.get("note_count") or 0) if today_data else 0,
                "starred_count": int(starred_cnt),
                "total_days": int(total_days),
                "custom_emotions": custom_emos,
            },
        }

    def export_backup(self) -> dict[str, Any]:
        data = self.fetch_bootstrap()
        diary_days = [_doc_to_diary_day(s.id, _snap_dict(s)) for s in self._col("diary_days").stream()]
        diary_days.sort(key=lambda d: d["date"])
        diary_notes = [_doc_to_diary_note(s.id, _snap_dict(s)) for s in self._col("diary_notes").stream()]
        diary_notes.sort(key=lambda n: (n["date"], n["sort_order"]))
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
            "diary_days": diary_days,
            "diary_notes": diary_notes,
            "diary_custom_emotions": data["diary_meta"]["custom_emotions"],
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
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []

        if mode == "replace":
            collections_to_wipe = [
                "tasks",
                "sub_goals",
                "goals",
                "year_visions",
                "wheel_reviews",
                "lists",
                "folders",
            ]
            if life_areas_in is not None:
                collections_to_wipe.append("life_areas")
            if "diary_notes" in payload or "diary_days" in payload:
                collections_to_wipe.extend(["diary_notes", "diary_days"])
            for cname in collections_to_wipe:
                for snap in self._col(cname).stream():
                    ops.append(("delete", snap.reference, None, False))

        if isinstance(life_areas_in, list):
            for a_idx, a in enumerate(life_areas_in):
                if not isinstance(a, dict):
                    continue
                a_name = str(a.get("name") or "").strip()
                if not a_name:
                    continue
                a_id = str(a.get("id") or uuid.uuid4())
                a_color = str(a.get("color") or "blue")
                if a_color not in ALLOWED_THEMES:
                    a_color = "blue"
                ops.append(
                    (
                        "set",
                        self._col("life_areas").document(a_id),
                        {
                            "id": a_id,
                            "name": a_name,
                            "icon": str(a.get("icon") or "🎯").strip()[:8] or "🎯",
                            "color": a_color,
                            "position": int(a.get("position", a_idx)),
                            "created_at": str(a.get("created_at") or ts),
                            "updated_at": str(a.get("updated_at") or ts),
                        },
                        False,
                    )
                )

        for wr in wheel_reviews_in:
            if not isinstance(wr, dict):
                continue
            p_type = str(wr.get("period_type") or "").strip().lower()
            raw_p_key = str(wr.get("period_key") or "").strip()
            if p_type not in ALLOWED_REVIEW_PERIODS or not raw_p_key:
                continue
            try:
                p_key = reviews_service.normalize_period_key(p_type, raw_p_key)
            except Exception:
                p_key = raw_p_key
            doc_id = _wheel_review_doc_id(p_type, p_key)
            ops.append(
                (
                    "set",
                    self._col("wheel_reviews").document(doc_id),
                    {
                        "id": str(wr.get("id") or doc_id),
                        "period_type": p_type,
                        "period_key": p_key,
                        "scores": wr.get("scores") if isinstance(wr.get("scores"), dict) else {},
                        "wins": str(wr.get("wins") or ""),
                        "improvements": str(wr.get("improvements") or "")[:20000],
                        "lessons": str(wr.get("lessons") or ""),
                        "action_items": wr.get("action_items") if isinstance(wr.get("action_items"), list) else [],
                        "highlights_md": str(wr.get("highlights_md") or ""),
                        "lessons_md": str(wr.get("lessons_md") or ""),
                        "prev_focus_review": wr.get("prev_focus_review") if isinstance(wr.get("prev_focus_review"), list) else [],
                        "next_focus": reviews_service._sanitize_focus_list(wr.get("next_focus")) if isinstance(wr.get("next_focus"), list) else [],
                        "use_custom_scores": bool(wr.get("use_custom_scores", True)),
                        "ai_draft": wr.get("ai_draft") if isinstance(wr.get("ai_draft"), dict) else None,
                        "created_at": str(wr.get("created_at") or ts),
                        "updated_at": str(wr.get("updated_at") or ts),
                    },
                    False,
                )
            )

        # view_prefs & view_settings
        if mode == "replace":
            vp_bgs: dict[str, str | None] = {}
            vp_settings: dict[str, dict[str, Any]] = {}
        else:
            existing_vp = self._get_view_prefs_doc()
            vp_bgs = existing_vp["backgrounds"]
            vp_settings = existing_vp["view_settings"]
        if isinstance(view_prefs_in, dict):
            for vk, bg_val in view_prefs_in.items():
                if vk in ALLOWED_SMART_VIEWS:
                    vp_bgs[vk] = str(bg_val) if bg_val is not None else None
        if isinstance(view_settings_in, dict):
            for vk, cfg in view_settings_in.items():
                if not is_valid_view_key(str(vk)) or not isinstance(cfg, dict):
                    continue
                vm = cfg.get("view_mode")
                sb = cfg.get("sort_by")
                gb = cfg.get("group_by")
                fb = normalize_filter_by(cfg.get("filter_by"))
                vp_settings[str(vk)] = {
                    "view_mode": str(vm) if vm in ALLOWED_VIEW_MODES else None,
                    "sort_by": str(sb) if sb in ALLOWED_SORT_BYS else None,
                    "group_by": str(gb) if gb in ALLOWED_GROUP_BYS else None,
                    "filter_by": fb,
                }
        ops.append(
            (
                "set",
                self._meta_doc("view_prefs"),
                {"backgrounds": vp_bgs, "view_settings": vp_settings, "updated_at": ts},
                False,
            )
        )

        # Folders
        valid_folder_ids: set[str] = set()
        if mode == "merge":
            for snap in self._col("folders").stream():
                valid_folder_ids.add(snap.id)
        inserted_folders = 0
        for idx, f_item in enumerate(folders_in):
            if not isinstance(f_item, dict):
                raise StoreError(HTTPStatus.BAD_REQUEST, "Each folder item must be an object")
            f_name = str(f_item.get("name", "")).strip()
            if not f_name:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Folder name cannot be empty")
            f_id = str(f_item.get("id") or uuid.uuid4())
            ops.append(
                (
                    "set",
                    self._col("folders").document(f_id),
                    {
                        "id": f_id,
                        "name": f_name,
                        "collapsed": bool(f_item.get("collapsed", False)),
                        "position": int(f_item.get("position", idx)),
                        "created_at": str(f_item.get("created_at") or ts),
                        "updated_at": str(f_item.get("updated_at") or ts),
                    },
                    False,
                )
            )
            valid_folder_ids.add(f_id)
            inserted_folders += 1

        # Lists
        valid_list_ids: set[str] = set()
        if mode == "merge":
            for snap in self._col("lists").stream():
                valid_list_ids.add(snap.id)
        inserted_lists = 0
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
            theme = str(item.get("theme") or "blue")
            if theme not in ALLOWED_THEMES:
                theme = "blue"
            archived = bool(item.get("archived", False))
            raw_arch_at = item.get("archived_at")
            archived_at = (str(raw_arch_at) if raw_arch_at else ts) if archived else None
            ops.append(
                (
                    "set",
                    self._col("lists").document(list_id),
                    {
                        "id": list_id,
                        "folder_id": folder_id,
                        "name": name,
                        "icon": str(item.get("icon") or "☰")[:8],
                        "theme": theme,
                        "background": str(item["background"]) if item.get("background") is not None else None,
                        "archived": archived,
                        "archived_at": archived_at,
                        "position": int(item.get("position", idx)),
                        "created_at": str(item.get("created_at") or ts),
                        "updated_at": str(item.get("updated_at") or ts),
                    },
                    False,
                )
            )
            valid_list_ids.add(list_id)
            inserted_lists += 1

        # Goals & Sub-goals
        valid_goal_ids: set[str] = set()
        valid_subgoal_ids: set[str] = set()
        if mode == "merge":
            for snap in self._col("goals").stream():
                valid_goal_ids.add(snap.id)
            for snap in self._col("sub_goals").stream():
                valid_subgoal_ids.add(snap.id)

        for g_idx, g in enumerate(goals_in):
            if not isinstance(g, dict):
                continue
            g_title = str(g.get("title") or "").strip()
            if not g_title:
                continue
            g_id = str(g.get("id") or uuid.uuid4())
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
            ops.append(
                (
                    "set",
                    self._col("goals").document(g_id),
                    {
                        "id": g_id,
                        "title": g_title,
                        "why": str(g.get("why") or ""),
                        "area": str(g.get("area") or "").strip()[:80],
                        "year": int(g.get("year") or 2027),
                        "icon": str(g.get("icon") or "🎯").strip()[:8] or "🎯",
                        "color": g_color,
                        "cover_image": g_cover,
                        "status": g_status,
                        "position": int(g.get("position", g_idx)),
                        "created_at": str(g.get("created_at") or ts),
                        "updated_at": str(g.get("updated_at") or ts),
                    },
                    False,
                )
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
                sg_cp = sg.get("cadence_period") if sg.get("cadence_period") in ALLOWED_CADENCE_PERIODS else None
                ops.append(
                    (
                        "set",
                        self._col("sub_goals").document(sg_id),
                        {
                            "id": sg_id,
                            "goal_id": g_id,
                            "kind": sg_kind,
                            "title": sg_title,
                            "horizon_type": sg_ht,
                            "horizon_quarter": int(sg["horizon_quarter"]) if sg.get("horizon_quarter") is not None else None,
                            "horizon_month": int(sg["horizon_month"]) if sg.get("horizon_month") is not None else None,
                            "target_date": str(sg["target_date"]) if sg.get("target_date") else None,
                            "metric_target": float(sg["metric_target"]) if sg.get("metric_target") is not None else None,
                            "metric_current": float(sg.get("metric_current") or 0),
                            "metric_unit": str(sg.get("metric_unit") or ""),
                            "cadence_target": int(sg["cadence_target"]) if sg.get("cadence_target") is not None else None,
                            "cadence_period": sg_cp,
                            "current_level": str(sg.get("current_level") or "").strip()[:80],
                            "completed": bool(sg.get("completed", False)),
                            "position": int(sg.get("position", sg_idx)),
                            "checkins": _checkins_list_to_map(sg.get("checkins")),
                            "created_at": str(sg.get("created_at") or ts),
                            "updated_at": str(sg.get("updated_at") or ts),
                        },
                        False,
                    )
                )
                valid_subgoal_ids.add(sg_id)

        # Tasks (with embedded steps)
        inserted_tasks = 0
        seen_mit_slots: set[tuple[str, int]] = set()
        if mode == "merge":
            for snap in self._col("tasks").stream():
                sd = _snap_dict(snap)
                smd, smr = sanitize_mit_for_import(sd.get("mit_date"), sd.get("mit_rank"))
                if smd is not None and smr is not None:
                    seen_mit_slots.add((smd, smr))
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
            completed = bool(t.get("completed", False))
            raw_status = t.get("status")
            if raw_status in ALLOWED_STATUSES:
                status = raw_status
                completed = status == "done"
            else:
                status = "done" if completed else "todo"
            completed_at = t.get("completed_at")
            if completed and not completed_at:
                completed_at = ts
            if not completed:
                completed_at = None
            raw_prio = str(t.get("priority") or "none").lower()
            priority = raw_prio if raw_prio in ALLOWED_PRIORITIES else "none"
            end_date = t.get("end_date") if "end_date" in t else t.get("due_date")
            deadline = t.get("deadline")
            due_date = t.get("due_date") if t.get("due_date") is not None else (end_date or deadline)
            steps_in = t.get("steps") or []
            if not isinstance(steps_in, list):
                raise StoreError(HTTPStatus.BAD_REQUEST, "Task 'steps' must be an array")
            clean_steps: list[dict[str, Any]] = []
            for s_idx, s in enumerate(steps_in):
                if not isinstance(s, dict):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Each step must be an object")
                s_title = str(s.get("title", "")).strip()
                if not s_title:
                    continue
                clean_steps.append(
                    {
                        "id": str(s.get("id") or uuid.uuid4()),
                        "task_id": task_id,
                        "title": s_title,
                        "completed": bool(s.get("completed", False)),
                        "deadline": str(s["deadline"]) if s.get("deadline") is not None else None,
                        "position": int(s.get("position", s_idx)),
                        "created_at": str(s.get("created_at") or ts),
                    }
                )
            clean_steps.sort(key=lambda s: (s["position"], s["created_at"]))
            mit_date, mit_rank = sanitize_mit_for_import(t.get("mit_date"), t.get("mit_rank"))
            if mit_date is not None and mit_rank is not None:
                if (mit_date, mit_rank) in seen_mit_slots:
                    mit_date, mit_rank = None, None
                else:
                    seen_mit_slots.add((mit_date, mit_rank))
            ops.append(
                (
                    "set",
                    self._col("tasks").document(task_id),
                    {
                        "id": task_id,
                        "list_id": list_id,
                        "goal_id": goal_id,
                        "sub_goal_id": sub_goal_id,
                        "title": title,
                        "status": status,
                        "completed": completed,
                        "completed_at": completed_at,
                        "important": bool(t.get("important", False)),
                        "priority": priority,
                        "my_day_date": t.get("my_day_date"),
                        "start_date": t.get("start_date"),
                        "end_date": end_date,
                        "due_date": due_date,
                        "deadline": deadline,
                        "remind_at": (
                            str(t["remind_at"])
                            if t.get("remind_at") is not None
                            else compute_primary_remind_at(
                                normalize_reminders(t.get("reminders")) if t.get("reminders") is not None else None,
                                start_date=t.get("start_date"),
                                end_date=end_date,
                                due_date=due_date,
                                deadline=deadline,
                                scheduled_time=normalize_scheduled_time(t.get("scheduled_time")),
                            )
                        ),
                        "reminders": normalize_reminders(t.get("reminders")) if t.get("reminders") is not None else None,
                        "duration_minutes": parse_duration_minutes(t.get("duration_minutes")),
                        "scheduled_time": normalize_scheduled_time(t.get("scheduled_time")),
                        "recurrence": normalize_recurrence(t.get("recurrence")),
                        "mit_date": mit_date,
                        "mit_rank": mit_rank,
                        "note": str(t.get("note") or ""),
                        "position": int(t.get("position", idx)),
                        "created_at": str(t.get("created_at") or ts),
                        "updated_at": str(t.get("updated_at") or ts),
                        "steps": clean_steps,
                        "step_ids": [s["id"] for s in clean_steps],
                    },
                    False,
                )
            )
            inserted_tasks += 1

        # Year visions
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
            ops.append(
                (
                    "set",
                    self._col("year_visions").document(str(yr_int)),
                    {
                        "year": yr_int,
                        "north_star": str(yv.get("north_star") or "").strip()[:300],
                        "subtitle": str(yv.get("subtitle") or "").strip()[:500],
                        "focus_areas": deserialize_focus_areas(yv.get("focus_areas")),
                        "area_resources": deserialize_area_resources(yv.get("area_resources")),
                        "lookback": deserialize_lookback(yv.get("lookback")),
                        "updated_at": str(yv.get("updated_at") or ts),
                    },
                    False,
                )
            )

        # Coaching prompts (non-secret in meta/app_settings)
        if "coaching_prompts" in payload and isinstance(payload.get("coaching_prompts"), dict):
            cur_cp = (
                deserialize_coaching_prompts(self._get_app_settings_doc().get("coaching_prompts"))
                if mode == "merge"
                else {}
            )
            clean_cp = deserialize_coaching_prompts({**cur_cp, **payload["coaching_prompts"]})
            ops.append(
                (
                    "set",
                    self._meta_doc("app_settings"),
                    {"coaching_prompts": clean_cp, "updated_at": ts},
                    True,
                )
            )
        elif mode == "replace":
            ops.append(
                (
                    "set",
                    self._meta_doc("app_settings"),
                    {"coaching_prompts": {}, "updated_at": ts},
                    True,
                )
            )

        # Diary custom emotions (non-secret in meta/app_settings)
        emos_in = payload.get("diary_custom_emotions")
        if isinstance(emos_in, list):
            if mode == "replace":
                final_emos = _sanitize_custom_emotions(emos_in)
            else:
                cur_emos = self._get_app_settings_doc().get("diary_custom_emotions")
                base_emos = cur_emos if isinstance(cur_emos, list) else []
                final_emos = _sanitize_custom_emotions(base_emos + emos_in)
            ops.append(
                (
                    "set",
                    self._meta_doc("app_settings"),
                    {"diary_custom_emotions": final_emos, "updated_at": ts},
                    True,
                )
            )
        elif mode == "replace" and "diary_custom_emotions" in payload:
            ops.append(
                (
                    "set",
                    self._meta_doc("app_settings"),
                    {"diary_custom_emotions": [], "updated_at": ts},
                    True,
                )
            )

        # Diary notes + recompute diary_days rollups
        notes_in = payload.get("diary_notes") or []
        existing_source_ref_to_id: dict[str, str] = {}
        existing_notes_by_date: dict[str, dict[str, dict[str, Any]]] = {}
        if mode == "merge":
            for snap in self._col("diary_notes").stream():
                nd = _doc_to_diary_note(snap.id, _snap_dict(snap))
                if nd.get("source_ref"):
                    existing_source_ref_to_id[str(nd["source_ref"])] = nd["id"]
                existing_notes_by_date.setdefault(nd["date"], {})[nd["id"]] = nd

        touched_dates: set[str] = set()
        notes_by_date: dict[str, dict[str, dict[str, Any]]] = {}
        imported_notes = 0
        if isinstance(notes_in, list):
            for idx, raw in enumerate(notes_in):
                if not isinstance(raw, dict):
                    continue
                dt = str(raw.get("date") or "").strip()
                if not ISO_DATE_RE.match(dt):
                    continue
                cand = diary_store._prepare_note_fields(raw, dt, idx, str(raw.get("updated_at") or ts))
                if not diary_store.is_note_meaningful(cand):
                    continue
                if cand.get("source_ref") and cand["source_ref"] in existing_source_ref_to_id:
                    cand["id"] = existing_source_ref_to_id[cand["source_ref"]]
                note_doc = {
                    "id": cand["id"],
                    "date": dt,
                    "sort_order": cand["sort_order"],
                    "paper_color": cand["paper_color"],
                    "title": cand["title"],
                    "time_label": cand["time_label"],
                    "content_md": cand["content_md"],
                    "lesson_text": cand["lesson_text"],
                    "is_starred": bool(cand["is_starred"]),
                    "emotions": cand["emotions"],
                    "area_ids": cand["area_ids"],
                    "images": cand["images"],
                    "linked_task_id": cand["linked_task_id"],
                    "linked_goal_id": cand["linked_goal_id"],
                    "source_ref": cand["source_ref"],
                    "created_at": cand["created_at"],
                    "updated_at": cand["updated_at"],
                }
                ops.append(("set", self._col("diary_notes").document(cand["id"]), note_doc, False))
                notes_by_date.setdefault(dt, {})[cand["id"]] = note_doc
                touched_dates.add(dt)
                imported_notes += 1

        for dt in touched_dates:
            merged_for_day: dict[str, dict[str, Any]] = {}
            if mode == "merge":
                merged_for_day.update(existing_notes_by_date.get(dt, {}))
            merged_for_day.update(notes_by_date.get(dt, {}))
            summary = _compute_diary_day_summary(dt, list(merged_for_day.values()), ts)
            if summary is not None:
                ops.append(("set", self._col("diary_days").document(dt), summary, False))

        self._commit_ops(ops)
        self.touch_sync_state("import", client_id=client_id)

        return {
            "folders_count": inserted_folders,
            "lists_count": inserted_lists,
            "tasks_count": inserted_tasks,
            "diary_days_count": len(touched_dates),
            "diary_notes_count": imported_notes,
        }

    # --- Folders ---

    def create_folder(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Folder name is required")
        collapsed = bool(payload.get("collapsed", False))
        folder_id = str(uuid.uuid4())
        ts = now_iso()
        existing = self._fetch_all_folders()
        max_pos = max((f["position"] for f in existing), default=-1)
        position = int(payload.get("position", max_pos + 1))
        doc = {
            "id": folder_id,
            "name": name,
            "collapsed": collapsed,
            "position": position,
            "created_at": ts,
            "updated_at": ts,
        }
        self._col("folders").document(folder_id).set(doc)
        self.touch_sync_state("folders", client_id=client_id)
        return _doc_to_folder(folder_id, doc)

    def update_folder(self, folder_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("folders").document(folder_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Folder not found")
        cur = _snap_dict(snap)
        if "name" in payload:
            name = str(payload["name"]).strip()
            if not name:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Folder name cannot be empty")
            cur["name"] = name
        if "collapsed" in payload:
            cur["collapsed"] = bool(payload["collapsed"])
        if "position" in payload:
            cur["position"] = int(payload["position"])
        cur["updated_at"] = now_iso()
        ref.set(cur)
        self.touch_sync_state("folders", client_id=client_id)
        return _doc_to_folder(folder_id, cur)

    def delete_folder(self, folder_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("folders").document(folder_id)
        if not _snap_exists(ref.get()):
            raise StoreError(HTTPStatus.NOT_FOUND, "Folder not found")
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
        for l_snap in _query_where(self._col("lists"), "folder_id", "==", folder_id).stream():
            ops.append(("update", l_snap.reference, {"folder_id": None, "updated_at": now_iso()}, False))
        ops.append(("delete", ref, None, False))
        self._commit_ops(ops)
        self.touch_sync_state("folders", client_id=client_id)
        return {"deleted": folder_id}

    # --- Lists ---

    def list_lists_brief(self) -> list[dict[str, Any]]:
        return [{"id": r["id"], "name": r["name"]} for r in self._fetch_all_lists()]

    def create_list(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise StoreError(HTTPStatus.BAD_REQUEST, "List name is required")
        folder_id = payload.get("folder_id")
        if folder_id is not None:
            folder_id = str(folder_id)
            if not _snap_exists(self._col("folders").document(folder_id).get()):
                raise StoreError(HTTPStatus.BAD_REQUEST, "Target folder does not exist")
        icon = str(payload.get("icon") or "☰").strip()[:8] or "☰"
        theme = str(payload.get("theme") or "blue")
        if theme not in ALLOWED_THEMES:
            theme = "blue"
        background = str(payload["background"]) if payload.get("background") is not None else None
        archived = bool(payload.get("archived", False))
        list_id = str(uuid.uuid4())
        ts = now_iso()
        archived_at = ts if archived else None
        existing = self._fetch_all_lists()
        max_pos = max((r["position"] for r in existing), default=-1)
        position = int(payload.get("position", max_pos + 1))
        doc = {
            "id": list_id,
            "folder_id": folder_id,
            "name": name,
            "icon": icon,
            "theme": theme,
            "background": background,
            "archived": archived,
            "archived_at": archived_at,
            "position": position,
            "created_at": ts,
            "updated_at": ts,
        }
        self._col("lists").document(list_id).set(doc)
        self.touch_sync_state("lists", client_id=client_id)
        return _doc_to_list(list_id, doc)

    def update_list(self, list_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("lists").document(list_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "List not found")
        cur = _snap_dict(snap)
        ts = now_iso()
        if "name" in payload:
            name = str(payload["name"]).strip()
            if not name:
                raise StoreError(HTTPStatus.BAD_REQUEST, "List name cannot be empty")
            cur["name"] = name
        if "folder_id" in payload:
            new_fid = payload["folder_id"]
            if new_fid is not None:
                new_fid = str(new_fid)
                if not _snap_exists(self._col("folders").document(new_fid).get()):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target folder does not exist")
            cur["folder_id"] = new_fid
        if "icon" in payload:
            cur["icon"] = str(payload["icon"] or "☰").strip()[:8] or "☰"
        if "theme" in payload:
            theme = str(payload["theme"] or "blue")
            if theme not in ALLOWED_THEMES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid theme")
            cur["theme"] = theme
        if "background" in payload:
            bg = payload["background"]
            cur["background"] = str(bg) if bg is not None else None
        if "archived" in payload:
            is_arch = bool(payload["archived"])
            cur["archived"] = is_arch
            cur["archived_at"] = (cur.get("archived_at") or ts) if is_arch else None
        if "position" in payload:
            cur["position"] = int(payload["position"])
        cur["updated_at"] = ts
        ref.set(cur)
        self.touch_sync_state("lists", client_id=client_id)
        return _doc_to_list(list_id, cur)

    def delete_list(self, list_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("lists").document(list_id)
        if not _snap_exists(ref.get()):
            raise StoreError(HTTPStatus.NOT_FOUND, "List not found")
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
        # Cascade delete tasks (embedded steps cascade automatically)
        for t_snap in _query_where(self._col("tasks"), "list_id", "==", list_id).stream():
            ops.append(("delete", t_snap.reference, None, False))
        # Clean up view_prefs entry for list:{list_id}
        vp_key = f"list:{list_id}"
        vp_doc = self._get_view_prefs_doc()
        changed_vp = False
        if vp_key in vp_doc["backgrounds"]:
            vp_doc["backgrounds"].pop(vp_key, None)
            changed_vp = True
        if vp_key in vp_doc["view_settings"]:
            vp_doc["view_settings"].pop(vp_key, None)
            changed_vp = True
        if changed_vp:
            ops.append(
                (
                    "set",
                    self._meta_doc("view_prefs"),
                    {
                        "backgrounds": vp_doc["backgrounds"],
                        "view_settings": vp_doc["view_settings"],
                        "updated_at": now_iso(),
                    },
                    False,
                )
            )
        ops.append(("delete", ref, None, False))
        self._commit_ops(ops)
        self.touch_sync_state("lists", client_id=client_id)
        return {"deleted": list_id}

    # --- View Prefs & View Settings ---

    def update_view_pref(self, view_key: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        if view_key not in ALLOWED_SMART_VIEWS:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid smart view key")
        bg = payload.get("background")
        bg_val = str(bg) if bg is not None else None
        vp_doc = self._get_view_prefs_doc()
        vp_doc["backgrounds"][view_key] = bg_val
        self._meta_doc("view_prefs").set(
            {
                "backgrounds": vp_doc["backgrounds"],
                "view_settings": vp_doc["view_settings"],
                "updated_at": now_iso(),
            }
        )
        self.touch_sync_state("view_prefs", client_id=client_id)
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
        vp_doc = self._get_view_prefs_doc()
        existing = vp_doc["view_settings"].get(view_key) or {}
        final_vm = vm_val if has_vm else existing.get("view_mode")
        final_sb = sb_val if has_sb else existing.get("sort_by")
        final_gb = gb_val if has_gb else existing.get("group_by")
        final_fb = fb_val if has_fb else normalize_filter_by(existing.get("filter_by"))
        vp_doc["view_settings"][view_key] = {
            "view_mode": final_vm,
            "sort_by": final_sb,
            "group_by": final_gb,
            "filter_by": final_fb,
        }
        self._meta_doc("view_prefs").set(
            {
                "backgrounds": vp_doc["backgrounds"],
                "view_settings": vp_doc["view_settings"],
                "updated_at": now_iso(),
            }
        )
        self.touch_sync_state("view_prefs", client_id=client_id)
        return {
            "view_key": view_key,
            "view_mode": final_vm,
            "sort_by": final_sb,
            "group_by": final_gb,
            "filter_by": final_fb,
        }

    # --- Tasks, Recurrence, Absorb & Steps ---

    def get_task(self, task_id: str) -> dict[str, Any] | None:
        snap = self._col("tasks").document(task_id).get()
        if not _snap_exists(snap):
            return None
        return _doc_to_task(snap.id, _snap_dict(snap))

    def _clear_mit_slot_conflict(
        self,
        mit_date: str | None,
        mit_rank: int | None,
        exclude_task_id: str,
        ts: str,
    ) -> None:
        if mit_date is None or mit_rank is None:
            return
        matches = list(_query_where(self._col("tasks"), "mit_date", "==", mit_date).stream())
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
        for snap in matches:
            if snap.id == exclude_task_id:
                continue
            d = _snap_dict(snap)
            _, rk = sanitize_mit_for_import(d.get("mit_date"), d.get("mit_rank"))
            if rk == mit_rank:
                ops.append(("update", snap.reference, {"mit_date": None, "mit_rank": None, "updated_at": ts}, False))
        if ops:
            self._commit_ops(ops)

    def create_task(self, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        title = str(payload.get("title", "")).strip()
        if not title:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Task title is required")
        list_id = str(payload["list_id"]) if payload.get("list_id") is not None else None
        goal_id = str(payload["goal_id"]) if payload.get("goal_id") is not None else None
        sub_goal_id = str(payload["sub_goal_id"]) if payload.get("sub_goal_id") is not None else None
        important = bool(payload.get("important", False))
        raw_prio = payload.get("priority", "none")
        priority = str("none" if raw_prio is None else raw_prio).lower()
        if priority not in ALLOWED_PRIORITIES:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task priority")
        raw_status = payload.get("status")
        if raw_status is not None:
            if raw_status not in ALLOWED_STATUSES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task status")
            status = raw_status
            completed = status == "done"
        else:
            completed = bool(payload.get("completed", False))
            status = "done" if completed else "todo"

        if list_id is not None and not _snap_exists(self._col("lists").document(list_id).get()):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Target list does not exist")
        if sub_goal_id is not None:
            sg_snap = self._col("sub_goals").document(sub_goal_id).get()
            if not _snap_exists(sg_snap):
                raise StoreError(HTTPStatus.BAD_REQUEST, "Target sub-goal does not exist")
            goal_id = str(_snap_dict(sg_snap).get("goal_id") or "")
        elif goal_id is not None and not _snap_exists(self._col("goals").document(goal_id).get()):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Target goal does not exist")

        my_day_date = payload.get("my_day_date")
        start_date = payload.get("start_date")
        deadline = payload.get("deadline")
        end_date = payload.get("end_date") if "end_date" in payload else payload.get("due_date")
        due_date = payload.get("due_date") if "due_date" in payload else (end_date if end_date is not None else deadline)
        duration_minutes = parse_duration_minutes(payload.get("duration_minutes"))
        scheduled_time = normalize_scheduled_time(payload.get("scheduled_time"))
        reminders = normalize_reminders(payload.get("reminders")) if "reminders" in payload else None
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
        recurrence = normalize_recurrence(payload.get("recurrence"))
        mit_date, mit_rank = resolve_mit_fields(payload, is_create=True)
        note = str(payload.get("note") or "")
        task_id = str(uuid.uuid4())
        ts = now_iso()
        completed_at = ts if completed else None

        self._clear_mit_slot_conflict(mit_date, mit_rank, task_id, ts)

        existing_positions = [int(_snap_dict(s).get("position", 0)) for s in self._col("tasks").stream()]
        min_pos = min(existing_positions, default=0)
        position = int(payload.get("position", min_pos - 1))

        doc = {
            "id": task_id,
            "list_id": list_id,
            "goal_id": goal_id,
            "sub_goal_id": sub_goal_id,
            "title": title,
            "status": status,
            "completed": completed,
            "completed_at": completed_at,
            "important": important,
            "priority": priority,
            "my_day_date": my_day_date,
            "start_date": start_date,
            "end_date": end_date,
            "due_date": due_date,
            "deadline": deadline,
            "remind_at": remind_at,
            "reminders": reminders,
            "duration_minutes": duration_minutes,
            "scheduled_time": scheduled_time,
            "recurrence": recurrence,
            "mit_date": mit_date,
            "mit_rank": mit_rank,
            "note": note,
            "position": position,
            "created_at": ts,
            "updated_at": ts,
            "steps": [],
            "step_ids": [],
        }
        self._col("tasks").document(task_id).set(doc)
        self.touch_sync_state("tasks", client_id=client_id)
        return _doc_to_task(task_id, doc)

    def update_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("tasks").document(task_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
        cur = _snap_dict(snap)
        ts = now_iso()

        if "title" in payload:
            title = str(payload["title"]).strip()
            if not title:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Task title cannot be empty")
            cur["title"] = title

        if "list_id" in payload:
            new_list_id = payload["list_id"]
            if new_list_id is not None:
                new_list_id = str(new_list_id)
                if not _snap_exists(self._col("lists").document(new_list_id).get()):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target list does not exist")
            cur["list_id"] = new_list_id

        if "status" in payload:
            new_status = str(payload["status"])
            if new_status not in ALLOWED_STATUSES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task status")
            cur["status"] = new_status
            if new_status == "done":
                cur["completed"] = True
                cur["completed_at"] = cur.get("completed_at") or ts
            else:
                cur["completed"] = False
                cur["completed_at"] = None
        elif "completed" in payload:
            new_comp = bool(payload["completed"])
            cur["completed"] = new_comp
            cur["completed_at"] = ts if new_comp else None
            if new_comp:
                cur["status"] = "done"
            elif cur.get("status") == "done":
                cur["status"] = "todo"

        if "important" in payload:
            cur["important"] = bool(payload["important"])

        if "priority" in payload:
            raw_prio = payload["priority"]
            prio = str(raw_prio if raw_prio is not None else "none").lower()
            if prio not in ALLOWED_PRIORITIES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid task priority")
            cur["priority"] = prio

        new_reminders = cur.get("reminders") if isinstance(cur.get("reminders"), list) else None
        reminders_changed = False
        if "reminders" in payload:
            new_reminders = normalize_reminders(payload["reminders"])
            cur["reminders"] = new_reminders
            reminders_changed = True
        elif "remind_at" in payload and payload["remind_at"] is None:
            new_reminders = None
            cur["reminders"] = None

        explicit_remind_at = "remind_at" in payload
        if explicit_remind_at:
            val = payload["remind_at"]
            cur["remind_at"] = str(val) if val is not None else None

        if "my_day_date" in payload:
            val = payload["my_day_date"]
            cur["my_day_date"] = str(val) if val is not None else None

        if "start_date" in payload:
            val = payload["start_date"]
            cur["start_date"] = str(val) if val is not None else None

        new_deadline = cur.get("deadline")
        if "deadline" in payload:
            val = payload["deadline"]
            new_deadline = str(val) if val is not None else None
            cur["deadline"] = new_deadline

        new_end_date = cur.get("end_date")
        if "end_date" in payload:
            val = payload["end_date"]
            new_end_date = str(val) if val is not None else None
            cur["end_date"] = new_end_date
            if "due_date" not in payload:
                cur["due_date"] = new_end_date if new_end_date is not None else new_deadline

        if "due_date" in payload:
            val = payload["due_date"]
            new_due = str(val) if val is not None else None
            cur["due_date"] = new_due
            if "end_date" not in payload:
                cur["end_date"] = new_due
        elif "deadline" in payload and "end_date" not in payload and new_end_date is None:
            cur["due_date"] = new_deadline

        if "duration_minutes" in payload:
            cur["duration_minutes"] = parse_duration_minutes(payload["duration_minutes"])

        if "scheduled_time" in payload:
            cur["scheduled_time"] = normalize_scheduled_time(payload["scheduled_time"])

        schedule_changed = any(k in payload for k in ("start_date", "end_date", "due_date", "deadline", "scheduled_time"))
        if not explicit_remind_at and (reminders_changed or (schedule_changed and new_reminders)):
            cur["remind_at"] = compute_primary_remind_at(
                new_reminders,
                start_date=cur.get("start_date"),
                end_date=cur.get("end_date"),
                due_date=cur.get("due_date"),
                deadline=cur.get("deadline"),
                scheduled_time=cur.get("scheduled_time"),
            )

        if "recurrence" in payload:
            cur["recurrence"] = normalize_recurrence(payload["recurrence"])

        if "mit_date" in payload or "mit_rank" in payload:
            cur_md, cur_mr = sanitize_mit_for_import(cur.get("mit_date"), cur.get("mit_rank"))
            new_md, new_mr = resolve_mit_fields(
                payload,
                existing_date=cur_md,
                existing_rank=cur_mr,
                is_create=False,
            )
            self._clear_mit_slot_conflict(new_md, new_mr, task_id, ts)
            cur["mit_date"] = new_md
            cur["mit_rank"] = new_mr

        if "sub_goal_id" in payload:
            new_sg = payload["sub_goal_id"]
            if new_sg is not None:
                new_sg = str(new_sg)
                sg_snap = self._col("sub_goals").document(new_sg).get()
                if not _snap_exists(sg_snap):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target sub-goal does not exist")
                cur["sub_goal_id"] = new_sg
                cur["goal_id"] = str(_snap_dict(sg_snap).get("goal_id") or "")
            else:
                cur["sub_goal_id"] = None
                if "goal_id" in payload:
                    new_g = payload["goal_id"]
                    if new_g is not None:
                        new_g = str(new_g)
                        if not _snap_exists(self._col("goals").document(new_g).get()):
                            raise StoreError(HTTPStatus.BAD_REQUEST, "Target goal does not exist")
                    cur["goal_id"] = new_g
        elif "goal_id" in payload:
            new_g = payload["goal_id"]
            if new_g is not None:
                new_g = str(new_g)
                if not _snap_exists(self._col("goals").document(new_g).get()):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Target goal does not exist")
            prev_g = cur.get("goal_id")
            cur["goal_id"] = new_g
            if new_g != prev_g:
                cur["sub_goal_id"] = None

        if "note" in payload:
            cur["note"] = str(payload["note"] or "")

        if "position" in payload:
            cur["position"] = int(payload["position"])

        cur["updated_at"] = ts
        ref.set(cur)
        self.touch_sync_state("tasks", client_id=client_id)
        return _doc_to_task(task_id, cur)

    def delete_task(self, task_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("tasks").document(task_id)
        if not _snap_exists(ref.get()):
            raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
        ref.delete()
        self.touch_sync_state("tasks", client_id=client_id)
        return {"deleted": task_id}

    def _auto_checkin_lifestyle(self, sub_goal_id: str | None, today_ref: str, ts: str) -> tuple[str | None, dict[str, Any] | None]:
        if not sub_goal_id:
            return None, None
        sg_ref = self._col("sub_goals").document(str(sub_goal_id))
        sg_snap = sg_ref.get()
        if not _snap_exists(sg_snap):
            return None, None
        sg_data = _snap_dict(sg_snap)
        if sg_data.get("kind") != "lifestyle":
            return None, None
        checkins = _checkins_list_to_map(sg_data.get("checkins"))
        if today_ref in checkins:
            return None, None
        checkins[today_ref] = 1
        sg_data["checkins"] = checkins
        sg_data["updated_at"] = ts
        sg_ref.set(sg_data)
        return sg_snap.id, _doc_to_sub_goal(sg_snap.id, sg_data)

    def complete_recurring_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        completed_date = payload.get("today")
        ts = now_iso()
        ref = self._col("tasks").document(task_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
        cur = _snap_dict(snap)
        rule = cur.get("recurrence")
        if isinstance(rule, str):
            try:
                rule = json.loads(rule)
            except (json.JSONDecodeError, TypeError):
                rule = None
        if not isinstance(rule, dict):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Task does not have a recurrence rule")

        steps = _sort_steps(cur.get("steps") or [], task_id)
        completed_step_ids = [s["id"] for s in steps if s["completed"]]

        old_reminders = cur.get("reminders") if isinstance(cur.get("reminders"), list) else None
        old_md, old_mr = sanitize_mit_for_import(cur.get("mit_date"), cur.get("mit_rank"))
        previous_state: dict[str, Any] = {
            "start_date": cur.get("start_date"),
            "end_date": cur.get("end_date"),
            "due_date": cur.get("due_date"),
            "remind_at": cur.get("remind_at"),
            "reminders": old_reminders,
            "my_day_date": cur.get("my_day_date"),
            "mit_date": old_md,
            "mit_rank": old_mr,
            "status": cur.get("status") or "todo",
            "completed": bool(cur.get("completed", False)),
            "completed_at": cur.get("completed_at"),
            "completed_step_ids": completed_step_ids,
        }

        current_due = cur.get("end_date") or cur.get("due_date") or cur.get("start_date")
        next_iso = compute_next_recurrence_date(rule, current_due, completed_date)

        if next_iso is None:
            cur["status"] = "done"
            cur["completed"] = True
            cur["completed_at"] = ts
            cur["updated_at"] = ts
            ref.set(cur)
            self.touch_sync_state("tasks", client_id=client_id)
            return {
                "task": _doc_to_task(task_id, cur),
                "advanced": False,
                "next_date": None,
                "previous": previous_state,
            }

        new_start = next_iso
        new_end = next_iso
        old_start_dt = parse_iso_date_opt(cur.get("start_date"))
        old_end_dt = parse_iso_date_opt(cur.get("end_date") or cur.get("due_date"))
        next_dt = parse_iso_date_opt(next_iso)
        if old_start_dt and old_end_dt and next_dt and old_end_dt > old_start_dt:
            span_days = (old_end_dt - old_start_dt).days
            new_start = (next_dt - timedelta(days=span_days)).isoformat()
            new_end = next_iso
        elif not cur.get("start_date"):
            new_start = None

        new_reminders = shift_reminders_date(old_reminders, next_iso) if old_reminders else None
        if new_reminders:
            new_remind_at = compute_primary_remind_at(
                new_reminders,
                start_date=new_start,
                end_date=new_end,
                due_date=new_end,
                deadline=cur.get("deadline"),
                scheduled_time=cur.get("scheduled_time"),
            )
        else:
            new_remind_at = cur.get("remind_at")
            if new_remind_at and "T" in str(new_remind_at):
                time_part = str(new_remind_at).split("T", 1)[1]
                new_remind_at = f"{next_iso}T{time_part}"
            elif new_remind_at and ISO_DATE_RE.match(str(new_remind_at)):
                new_remind_at = next_iso

        today_ref = str(completed_date) if completed_date and ISO_DATE_RE.match(str(completed_date)) else date.today().isoformat()
        auto_checkin_sg, updated_sg = self._auto_checkin_lifestyle(cur.get("sub_goal_id"), today_ref, ts)
        previous_state["auto_checkin_sub_goal_id"] = auto_checkin_sg
        previous_state["auto_checkin_date"] = today_ref if auto_checkin_sg else None

        new_my_day = cur.get("my_day_date")
        if new_my_day and next_iso > today_ref:
            new_my_day = None

        for s in steps:
            s["completed"] = False

        cur["status"] = "todo"
        cur["completed"] = False
        cur["completed_at"] = None
        cur["start_date"] = new_start
        cur["end_date"] = new_end
        cur["due_date"] = new_end
        cur["remind_at"] = new_remind_at
        cur["reminders"] = new_reminders
        cur["my_day_date"] = new_my_day
        cur["mit_date"] = None
        cur["mit_rank"] = None
        cur["steps"] = steps
        cur["step_ids"] = [s["id"] for s in steps]
        cur["updated_at"] = ts
        ref.set(cur)
        self.touch_sync_state("tasks", client_id=client_id)

        return {
            "task": _doc_to_task(task_id, cur),
            "advanced": True,
            "next_date": next_iso,
            "previous": previous_state,
            "sub_goal": updated_sg,
        }

    def complete_recurring_forever(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        completed_date = payload.get("today")
        ts = now_iso()
        ref = self._col("tasks").document(task_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
        cur = _snap_dict(snap)
        rule = cur.get("recurrence")
        if isinstance(rule, str):
            try:
                rule = json.loads(rule)
            except (json.JSONDecodeError, TypeError):
                rule = None
        if not isinstance(rule, dict):
            raise StoreError(HTTPStatus.BAD_REQUEST, "Task does not have a recurrence rule")

        steps = _sort_steps(cur.get("steps") or [], task_id)
        completed_step_ids = [s["id"] for s in steps if s["completed"]]

        old_md_f, old_mr_f = sanitize_mit_for_import(cur.get("mit_date"), cur.get("mit_rank"))
        previous_state: dict[str, Any] = {
            "start_date": cur.get("start_date"),
            "end_date": cur.get("end_date"),
            "due_date": cur.get("due_date"),
            "remind_at": cur.get("remind_at"),
            "reminders": cur.get("reminders") if isinstance(cur.get("reminders"), list) else None,
            "my_day_date": cur.get("my_day_date"),
            "mit_date": old_md_f,
            "mit_rank": old_mr_f,
            "status": cur.get("status") or "todo",
            "completed": bool(cur.get("completed", False)),
            "completed_at": cur.get("completed_at"),
            "recurrence": rule,
            "completed_step_ids": completed_step_ids,
        }

        today_ref = str(completed_date) if completed_date and ISO_DATE_RE.match(str(completed_date)) else date.today().isoformat()
        auto_checkin_sg: str | None = None
        updated_sg: dict[str, Any] | None = None
        if not cur.get("completed"):
            auto_checkin_sg, updated_sg = self._auto_checkin_lifestyle(cur.get("sub_goal_id"), today_ref, ts)
        previous_state["auto_checkin_sub_goal_id"] = auto_checkin_sg
        previous_state["auto_checkin_date"] = today_ref if auto_checkin_sg else None

        cur["status"] = "done"
        cur["completed"] = True
        cur["completed_at"] = cur.get("completed_at") or ts
        cur["recurrence"] = None
        cur["updated_at"] = ts
        ref.set(cur)
        self.touch_sync_state("tasks", client_id=client_id)

        return {
            "task": _doc_to_task(task_id, cur),
            "previous": previous_state,
            "sub_goal": updated_sg,
        }

    def restore_recurring_task(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ts = now_iso()
        ref = self._col("tasks").document(task_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
        cur = _snap_dict(snap)

        prev_status = str(payload.get("status") or "todo")
        if prev_status not in ALLOWED_STATUSES:
            prev_status = "todo"
        cur["status"] = prev_status
        cur["completed"] = bool(payload.get("completed", False))
        cur["completed_at"] = payload.get("completed_at")
        cur["start_date"] = payload.get("start_date")
        cur["end_date"] = payload.get("end_date")
        cur["due_date"] = payload.get("due_date")
        cur["remind_at"] = payload.get("remind_at")
        if "reminders" in payload:
            cur["reminders"] = normalize_reminders(payload["reminders"])
        cur["my_day_date"] = payload.get("my_day_date")
        if "recurrence" in payload:
            cur["recurrence"] = normalize_recurrence(payload["recurrence"])
        if "mit_date" in payload or "mit_rank" in payload:
            r_md, r_mr = sanitize_mit_for_import(payload.get("mit_date"), payload.get("mit_rank"))
            self._clear_mit_slot_conflict(r_md, r_mr, task_id, ts)
            cur["mit_date"] = r_md
            cur["mit_rank"] = r_mr

        step_ids_to_check = {str(sid) for sid in (payload.get("completed_step_ids") or [])}
        steps = _sort_steps(cur.get("steps") or [], task_id)
        if step_ids_to_check:
            for s in steps:
                if s["id"] in step_ids_to_check:
                    s["completed"] = True
        cur["steps"] = steps
        cur["step_ids"] = [s["id"] for s in steps]
        cur["updated_at"] = ts

        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = [("set", ref, cur, False)]
        reverted_sg_id = payload.get("auto_checkin_sub_goal_id")
        reverted_ci_date = payload.get("auto_checkin_date")
        if reverted_sg_id and reverted_ci_date:
            sg_ref = self._col("sub_goals").document(str(reverted_sg_id))
            sg_snap = sg_ref.get()
            if _snap_exists(sg_snap):
                sg_data = _snap_dict(sg_snap)
                checkins = _checkins_list_to_map(sg_data.get("checkins"))
                checkins.pop(str(reverted_ci_date), None)
                sg_data["checkins"] = checkins
                sg_data["updated_at"] = ts
                ops.append(("set", sg_ref, sg_data, False))

        self._commit_ops(ops)
        self.touch_sync_state("tasks", client_id=client_id)
        return _doc_to_task(task_id, cur)

    def absorb_task_as_step(self, target_id: str, source_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        src_id = str(source_id or "").strip()
        if not src_id:
            raise StoreError(HTTPStatus.BAD_REQUEST, "source_task_id is required")
        if src_id == target_id:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Cannot absorb a task into itself")
        ts = now_iso()

        target_ref = self._col("tasks").document(target_id)
        source_ref = self._col("tasks").document(src_id)
        target_snap = target_ref.get()
        if not _snap_exists(target_snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Target task not found")
        source_snap = source_ref.get()
        if not _snap_exists(source_snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Source task not found")

        tgt = _snap_dict(target_snap)
        src = _snap_dict(source_snap)
        target_steps = _sort_steps(tgt.get("steps") or [], target_id)
        source_steps = _sort_steps(src.get("steps") or [], src_id)
        next_pos = max((s["position"] for s in target_steps), default=-1) + 1

        src_deadline = src.get("deadline") or src.get("end_date") or src.get("due_date")
        target_steps.append(
            {
                "id": str(uuid.uuid4()),
                "task_id": target_id,
                "title": str(src.get("title") or ""),
                "completed": bool(src.get("completed", False)),
                "deadline": src_deadline,
                "position": next_pos,
                "created_at": ts,
            }
        )
        next_pos += 1
        for s in source_steps:
            child_title = str(s["title"]).strip()
            if not child_title.startswith("↳ "):
                child_title = f"↳ {child_title}"
            target_steps.append(
                {
                    "id": str(uuid.uuid4()),
                    "task_id": target_id,
                    "title": child_title,
                    "completed": bool(s["completed"]),
                    "deadline": s.get("deadline"),
                    "position": next_pos,
                    "created_at": ts,
                }
            )
            next_pos += 1

        src_note = str(src.get("note") or "").strip()
        if src_note:
            tgt_note = str(tgt.get("note") or "")
            sep = "\n\n---\n" if tgt_note.strip() else ""
            tgt["note"] = f"{tgt_note}{sep}**{src.get('title') or ''}**\n{src_note}"

        tgt["steps"] = target_steps
        tgt["step_ids"] = [s["id"] for s in target_steps]
        tgt["updated_at"] = ts

        self._commit_ops(
            [
                ("set", target_ref, tgt, False),
                ("delete", source_ref, None, False),
            ]
        )
        self.touch_sync_state("tasks", client_id=client_id)
        return {"task": _doc_to_task(target_id, tgt), "removed_task_id": src_id}

    def create_step(self, task_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        title = str(payload.get("title", "")).strip()
        if not title:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Step title is required")
        deadline = str(payload["deadline"]) if payload.get("deadline") is not None else None
        step_id = str(uuid.uuid4())
        ts = now_iso()

        ref = self._col("tasks").document(task_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Task not found")
        cur = _snap_dict(snap)
        steps = _sort_steps(cur.get("steps") or [], task_id)
        max_pos = max((s["position"] for s in steps), default=-1)
        position = int(payload.get("position", max_pos + 1))
        new_step = {
            "id": step_id,
            "task_id": task_id,
            "title": title,
            "completed": False,
            "deadline": deadline,
            "position": position,
            "created_at": ts,
        }
        steps.append(new_step)
        steps.sort(key=lambda s: (s["position"], s["created_at"]))
        cur["steps"] = steps
        cur["step_ids"] = [s["id"] for s in steps]
        cur["updated_at"] = ts
        ref.set(cur)
        self.touch_sync_state("tasks", client_id=client_id)
        return new_step

    def update_step(self, step_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        found = self._find_task_doc_for_step(step_id)
        if found is None:
            raise StoreError(HTTPStatus.NOT_FOUND, "Step not found")
        task_id, cur = found
        steps = _sort_steps(cur.get("steps") or [], task_id)
        target_step: dict[str, Any] | None = None
        for s in steps:
            if s["id"] == step_id:
                target_step = s
                break
        if target_step is None:
            raise StoreError(HTTPStatus.NOT_FOUND, "Step not found")

        changed = False
        if "title" in payload:
            title = str(payload["title"]).strip()
            if not title:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Step title cannot be empty")
            target_step["title"] = title
            changed = True
        if "completed" in payload:
            target_step["completed"] = bool(payload["completed"])
            changed = True
        if "deadline" in payload:
            val = payload["deadline"]
            target_step["deadline"] = str(val) if val is not None else None
            changed = True
        if "position" in payload:
            target_step["position"] = int(payload["position"])
            changed = True

        if changed:
            steps.sort(key=lambda s: (s["position"], s["created_at"]))
            cur["steps"] = steps
            cur["step_ids"] = [s["id"] for s in steps]
            cur["updated_at"] = now_iso()
            self._col("tasks").document(task_id).set(cur)
            self.touch_sync_state("tasks", client_id=client_id)
        return target_step

    def delete_step(self, step_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        found = self._find_task_doc_for_step(step_id)
        if found is None:
            raise StoreError(HTTPStatus.NOT_FOUND, "Step not found")
        task_id, cur = found
        steps = _sort_steps(cur.get("steps") or [], task_id)
        new_steps = [s for s in steps if s["id"] != step_id]
        if len(new_steps) == len(steps):
            raise StoreError(HTTPStatus.NOT_FOUND, "Step not found")
        cur["steps"] = new_steps
        cur["step_ids"] = [s["id"] for s in new_steps]
        cur["updated_at"] = now_iso()
        self._col("tasks").document(task_id).set(cur)
        self.touch_sync_state("tasks", client_id=client_id)
        return {"deleted": step_id}

    # --- Year Visions, Goals, Sub-goals & Check-ins ---

    def get_year_vision(self, year: int) -> dict[str, Any]:
        snap = self._col("year_visions").document(str(int(year))).get()
        return _doc_to_year_vision(int(year), _snap_dict(snap) if _snap_exists(snap) else None)

    def upsert_year_vision(self, year: int, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        yr = int(year)
        cur = self.get_year_vision(yr)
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
        doc = {
            "year": yr,
            "north_star": ns,
            "subtitle": sub,
            "focus_areas": focus_areas,
            "area_resources": area_resources,
            "lookback": lookback,
            "updated_at": now_iso(),
        }
        self._col("year_visions").document(str(yr)).set(doc)
        self.touch_sync_state("goals", client_id=client_id)
        return _doc_to_year_vision(yr, doc)

    def get_goal(self, goal_id: str) -> dict[str, Any] | None:
        return self._fetch_goal_with_children(goal_id)

    def get_goal_notes(self, goal_id: str) -> list[dict[str, Any]]:
        if not _snap_exists(self._col("goals").document(goal_id).get()):
            raise StoreError(HTTPStatus.NOT_FOUND, "Goal not found")
        snaps = list(_query_where(self._col("diary_notes"), "linked_goal_id", "==", goal_id).stream())
        notes = [_doc_to_diary_note(s.id, _snap_dict(s)) for s in snaps]
        notes.sort(key=lambda n: n["created_at"], reverse=True)
        notes.sort(key=lambda n: n["sort_order"])
        notes.sort(key=lambda n: n["date"], reverse=True)
        return notes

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
        existing_positions = [int(_snap_dict(s).get("position", 0)) for s in self._col("goals").stream()]
        max_pos = max(existing_positions, default=-1)
        pos = int(payload.get("position", max_pos + 1))
        doc = {
            "id": goal_id,
            "title": title,
            "why": why,
            "area": area,
            "year": year,
            "icon": icon,
            "color": color,
            "cover_image": cover_image,
            "status": status,
            "position": pos,
            "created_at": ts,
            "updated_at": ts,
        }
        self._col("goals").document(goal_id).set(doc)
        self.touch_sync_state("goals", client_id=client_id)
        return _doc_to_goal(goal_id, doc, [], linked_notes_count=0)

    def update_goal(self, goal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> tuple[dict[str, Any], str | None]:
        ref = self._col("goals").document(goal_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Goal not found")
        cur = _snap_dict(snap)
        old_cover_to_clean: str | None = None
        if "title" in payload:
            title = str(payload["title"] or "").strip()
            if not title:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Goal title cannot be empty")
            cur["title"] = title
        if "why" in payload:
            cur["why"] = str(payload["why"] or "").strip()[:500]
        if "area" in payload:
            cur["area"] = str(payload["area"] or "").strip()[:80]
        if "year" in payload:
            year = int(payload["year"])
            if not (2020 <= year <= 2100):
                raise StoreError(HTTPStatus.BAD_REQUEST, "Goal year out of range")
            cur["year"] = year
        if "icon" in payload:
            cur["icon"] = str(payload["icon"] or "🎯").strip()[:8] or "🎯"
        if "color" in payload:
            color = str(payload["color"] or "blue").strip().lower()
            if color not in ALLOWED_THEMES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid goal color")
            cur["color"] = color
        if "cover_image" in payload:
            raw_cov = payload["cover_image"]
            new_cov = (
                diary_store._clean_rel_asset_path(raw_cov)
                if isinstance(raw_cov, str) and raw_cov.strip()
                else None
            )
            prev_cov = cur.get("cover_image")
            if prev_cov and prev_cov != new_cov:
                old_cover_to_clean = str(prev_cov)
            cur["cover_image"] = new_cov
        if "status" in payload:
            st = str(payload["status"] or "active").strip().lower()
            if st not in ALLOWED_GOAL_STATUSES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid goal status")
            cur["status"] = st
        if "position" in payload:
            cur["position"] = int(payload["position"])
        cur["updated_at"] = now_iso()
        ref.set(cur)
        self.touch_sync_state("goals", client_id=client_id)
        goal = self._fetch_goal_with_children(goal_id)
        return goal, old_cover_to_clean  # type: ignore[return-value]

    def delete_goal(self, goal_id: str, *, client_id: str | None = None) -> tuple[dict[str, Any], str | None]:
        ref = self._col("goals").document(goal_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Goal not found")
        old_cov = _snap_dict(snap).get("cover_image")
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
        for sg_snap in _query_where(self._col("sub_goals"), "goal_id", "==", goal_id).stream():
            ops.append(("delete", sg_snap.reference, None, False))
        for t_snap in _query_where(self._col("tasks"), "goal_id", "==", goal_id).stream():
            ops.append(("update", t_snap.reference, {"goal_id": None, "sub_goal_id": None, "updated_at": now_iso()}, False))
        for dn_snap in _query_where(self._col("diary_notes"), "linked_goal_id", "==", goal_id).stream():
            ops.append(("update", dn_snap.reference, {"linked_goal_id": None, "updated_at": now_iso()}, False))
        ops.append(("delete", ref, None, False))
        self._commit_ops(ops)
        self.touch_sync_state("goals", client_id=client_id)
        return {"deleted": goal_id}, (str(old_cov) if old_cov else None)

    def is_goal_cover_in_use(self, rel_path: str) -> bool:
        norm = str(rel_path or "").strip().replace("\\", "/").lstrip("/")
        if not norm:
            return False
        matches = list(_query_where(self._col("goals"), "cover_image", "==", norm).stream())
        return len(matches) > 0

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

        g_ref = self._col("goals").document(goal_id)
        if not _snap_exists(g_ref.get()):
            raise StoreError(HTTPStatus.NOT_FOUND, "Parent goal not found")
        sg_id = str(uuid.uuid4())
        ts = now_iso()
        existing = list(_query_where(self._col("sub_goals"), "goal_id", "==", goal_id).stream())
        max_pos = max((int(_snap_dict(s).get("position", 0)) for s in existing), default=-1)
        pos = int(payload.get("position", max_pos + 1))
        doc = {
            "id": sg_id,
            "goal_id": goal_id,
            "kind": kind,
            "title": title,
            "horizon_type": horizon_type,
            "horizon_quarter": hq_val,
            "horizon_month": hm_val,
            "target_date": td_val,
            "metric_target": mt_val,
            "metric_current": mc_val,
            "metric_unit": mu_val,
            "cadence_target": ct_val,
            "cadence_period": cp_val,
            "current_level": cl_val,
            "completed": False,
            "position": pos,
            "checkins": {},
            "created_at": ts,
            "updated_at": ts,
        }
        self._commit_ops(
            [
                ("set", self._col("sub_goals").document(sg_id), doc, False),
                ("update", g_ref, {"updated_at": ts}, False),
            ]
        )
        self.touch_sync_state("goals", client_id=client_id)
        return _doc_to_sub_goal(sg_id, doc)

    def update_sub_goal(self, sg_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("sub_goals").document(sg_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Sub-goal not found")
        cur = _snap_dict(snap)
        old_title = str(cur.get("title") or "")
        old_level = str(cur.get("current_level") or "")
        ts = now_iso()
        if "title" in payload:
            title = str(payload["title"] or "").strip()
            if not title:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Sub-goal title cannot be empty")
            cur["title"] = title
        if "kind" in payload:
            k = str(payload["kind"] or "").strip().lower()
            if k not in ALLOWED_SUBGOAL_KINDS:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid sub-goal kind")
            cur["kind"] = k
        if "horizon_type" in payload:
            ht = str(payload["horizon_type"] or "year").strip().lower()
            if ht not in ALLOWED_HORIZON_TYPES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid horizon_type")
            cur["horizon_type"] = ht
            if ht != "quarter" and "horizon_quarter" not in payload:
                cur["horizon_quarter"] = None
            if ht != "month" and "horizon_month" not in payload:
                cur["horizon_month"] = None
        if "horizon_quarter" in payload:
            hq = payload["horizon_quarter"]
            cur["horizon_quarter"] = int(hq) if hq is not None and 1 <= int(hq) <= 4 else None
        if "horizon_month" in payload:
            hm = payload["horizon_month"]
            cur["horizon_month"] = int(hm) if hm is not None and 1 <= int(hm) <= 12 else None
        if "target_date" in payload:
            td = payload["target_date"]
            cur["target_date"] = str(td).strip() if td and ISO_DATE_RE.match(str(td).strip()) else None
        if "metric_target" in payload:
            mt = payload["metric_target"]
            cur["metric_target"] = float(mt) if mt is not None and float(mt) > 0 else None
        if "metric_current" in payload:
            cur["metric_current"] = max(0.0, float(payload["metric_current"] or 0))
        if "metric_unit" in payload:
            cur["metric_unit"] = str(payload["metric_unit"] or "").strip()[:30]
        if "cadence_target" in payload:
            ct = payload["cadence_target"]
            cur["cadence_target"] = max(1, min(31, int(ct))) if ct is not None else None
        if "cadence_period" in payload:
            cp = payload["cadence_period"]
            cur["cadence_period"] = str(cp) if cp in ALLOWED_CADENCE_PERIODS else None
        if "current_level" in payload:
            cur["current_level"] = str(payload["current_level"] or "").strip()[:80]
        if "completed" in payload:
            cur["completed"] = bool(payload["completed"])
        if "position" in payload:
            cur["position"] = int(payload["position"])
        cur["updated_at"] = ts
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = [("set", ref, cur, False)]
        new_title = str(cur.get("title") or "")
        new_level = str(cur.get("current_level") or "")
        if cur.get("kind") == "lifestyle" and (old_level != new_level or old_title != new_title):
            linked_snaps = [
                s for s in _query_where(self._col("tasks"), "sub_goal_id", "==", sg_id).stream()
                if not bool(_snap_dict(s).get("completed", False))
            ]
            if linked_snaps:
                linked_snaps.sort(
                    key=lambda s: (
                        1 if _snap_dict(s).get("recurrence") else 0,
                        str(_snap_dict(s).get("updated_at") or ""),
                        str(_snap_dict(s).get("created_at") or ""),
                    ),
                    reverse=True,
                )
                target_snap = linked_snaps[0]
                t_data = _snap_dict(target_snap)
                from storage_backend import compute_synced_habit_task_title
                synced_title = compute_synced_habit_task_title(
                    str(t_data.get("title") or ""),
                    old_title,
                    new_title,
                    old_level,
                    new_level,
                )
                if synced_title and synced_title != t_data.get("title"):
                    ops.append(("update", target_snap.reference, {"title": synced_title, "updated_at": ts}, False))
        if cur.get("goal_id"):
            ops.append(("update", self._col("goals").document(str(cur["goal_id"])), {"updated_at": ts}, False))
        self._commit_ops(ops)
        self.touch_sync_state("goals", client_id=client_id)
        return _doc_to_sub_goal(sg_id, cur)

    def delete_sub_goal(self, sg_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("sub_goals").document(sg_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Sub-goal not found")
        cur = _snap_dict(snap)
        ts = now_iso()
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
        for t_snap in _query_where(self._col("tasks"), "sub_goal_id", "==", sg_id).stream():
            ops.append(("update", t_snap.reference, {"sub_goal_id": None, "updated_at": ts}, False))
        if cur.get("goal_id"):
            ops.append(("update", self._col("goals").document(str(cur["goal_id"])), {"updated_at": ts}, False))
        ops.append(("delete", ref, None, False))
        self._commit_ops(ops)
        self.touch_sync_state("goals", client_id=client_id)
        return {"deleted": sg_id}

    def toggle_sub_goal_checkin(self, sg_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        c_date = str(payload.get("date") or date.today().isoformat()).strip()
        if not ISO_DATE_RE.match(c_date):
            raise StoreError(HTTPStatus.BAD_REQUEST, "date must be YYYY-MM-DD")
        explicit_checked = payload.get("checked")
        ref = self._col("sub_goals").document(sg_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Sub-goal not found")
        cur = _snap_dict(snap)
        checkins = _checkins_list_to_map(cur.get("checkins"))
        if explicit_checked is True or (explicit_checked is None and c_date not in checkins):
            checkins[c_date] = 1
            checked = True
        else:
            checkins.pop(c_date, None)
            checked = False
        cur["checkins"] = checkins
        cur["updated_at"] = now_iso()
        ref.set(cur)
        self.touch_sync_state("goals", client_id=client_id)
        return {"sub_goal": _doc_to_sub_goal(sg_id, cur), "date": c_date, "checked": checked}

    # --- Life Areas & Wheel Reviews ---

    def list_life_areas(self) -> list[dict[str, Any]]:
        out = [_doc_to_life_area(s.id, _snap_dict(s)) for s in self._col("life_areas").stream()]
        out.sort(key=lambda a: (a["position"], a["created_at"]))
        return out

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
        existing = self.list_life_areas()
        max_pos = max((a["position"] for a in existing), default=-1)
        pos = int(payload.get("position", max_pos + 1))
        doc = {
            "id": area_id,
            "name": name,
            "icon": icon,
            "color": color,
            "position": pos,
            "created_at": ts,
            "updated_at": ts,
        }
        self._col("life_areas").document(area_id).set(doc)
        self.touch_sync_state("reviews", client_id=client_id)
        return _doc_to_life_area(area_id, doc)

    def update_life_area(self, area_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("life_areas").document(area_id)
        snap = ref.get()
        if not _snap_exists(snap):
            raise StoreError(HTTPStatus.NOT_FOUND, "Life area not found")
        cur = _snap_dict(snap)
        if "name" in payload:
            name = str(payload["name"] or "").strip()[:80]
            if not name:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Life area name cannot be empty")
            cur["name"] = name
        if "icon" in payload:
            cur["icon"] = str(payload["icon"] or "🎯").strip()[:8] or "🎯"
        if "color" in payload:
            color = str(payload["color"] or "blue").strip().lower()
            if color not in ALLOWED_THEMES:
                raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid life area color")
            cur["color"] = color
        if "position" in payload:
            cur["position"] = int(payload["position"])
        cur["updated_at"] = now_iso()
        ref.set(cur)
        self.touch_sync_state("reviews", client_id=client_id)
        return _doc_to_life_area(area_id, cur)

    def delete_life_area(self, area_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        ref = self._col("life_areas").document(area_id)
        if not _snap_exists(ref.get()):
            raise StoreError(HTTPStatus.NOT_FOUND, "Life area not found")
        ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
        for g_snap in _query_where(self._col("goals"), "area", "==", area_id).stream():
            ops.append(("update", g_snap.reference, {"area": "", "updated_at": now_iso()}, False))
        ops.append(("delete", ref, None, False))
        self._commit_ops(ops)
        self.touch_sync_state("reviews", client_id=client_id)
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
        doc_id = _wheel_review_doc_id(p_type, p_key)
        ref = self._col("wheel_reviews").document(doc_id)
        snap = ref.get()
        cur_obj = _doc_to_wheel_review(doc_id, _snap_dict(snap)) if _snap_exists(snap) else None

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
            clean_actions.append(
                {
                    "task_id": tid,
                    "area_id": str(ai.get("area_id") or "").strip()[:80] or None,
                }
            )

        ts = now_iso()
        doc = {
            "id": cur_obj["id"] if cur_obj else doc_id,
            "period_type": p_type,
            "period_key": p_key,
            "scores": clean_scores,
            "wins": str(payload["wins"])[:2000] if "wins" in payload else (cur_obj["wins"] if cur_obj else ""),
            "improvements": str(payload["improvements"])[:20000] if "improvements" in payload else (cur_obj["improvements"] if cur_obj else ""),
            "lessons": str(payload["lessons"])[:2000] if "lessons" in payload else (cur_obj["lessons"] if cur_obj else ""),
            "action_items": clean_actions,
            "highlights_md": str(payload["highlights_md"])[:40000] if "highlights_md" in payload else (cur_obj["highlights_md"] if cur_obj else ""),
            "lessons_md": str(payload["lessons_md"])[:20000] if "lessons_md" in payload else (cur_obj["lessons_md"] if cur_obj else ""),
            "prev_focus_review": payload["prev_focus_review"] if isinstance(payload.get("prev_focus_review"), list) else (cur_obj["prev_focus_review"] if cur_obj else []),
            "next_focus": reviews_service._sanitize_focus_list(payload["next_focus"]) if "next_focus" in payload else (cur_obj["next_focus"] if cur_obj else []),
            "use_custom_scores": bool(payload["use_custom_scores"]) if "use_custom_scores" in payload else (cur_obj["use_custom_scores"] if cur_obj else True),
            "ai_draft": payload["ai_draft"] if isinstance(payload.get("ai_draft"), dict) else (cur_obj["ai_draft"] if cur_obj else None),
            "created_at": cur_obj["created_at"] if cur_obj and cur_obj["created_at"] else ts,
            "updated_at": ts,
        }
        ref.set(doc)
        self.touch_sync_state("reviews", client_id=client_id)
        return _doc_to_wheel_review(doc_id, doc)

    def delete_wheel_review(self, period_type: str, period_key: str, *, client_id: str | None = None) -> dict[str, Any]:
        p_type = str(period_type or "").strip().lower()
        raw_p_key = str(period_key or "").strip()
        if p_type not in ALLOWED_REVIEW_PERIODS or not raw_p_key or len(raw_p_key) > 32:
            raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid review period")
        p_key = reviews_service.normalize_period_key(p_type, raw_p_key)
        doc_id = _wheel_review_doc_id(p_type, p_key)
        ref = self._col("wheel_reviews").document(doc_id)
        if not _snap_exists(ref.get()):
            raise StoreError(HTTPStatus.NOT_FOUND, "Wheel review not found")
        ref.delete()
        self.touch_sync_state("reviews", client_id=client_id)
        return {"deleted": f"{p_type}:{p_key}"}

    # --- External Calendars (Firestore UI-managed + Optional Secret Manager) & Sharded Event Cache ---

    def _get_env_calendars(self) -> list[dict[str, Any]]:
        return parse_external_calendars_env()

    def _calendar_meta_map(self) -> dict[str, dict[str, Any]]:
        return {s.id: _snap_dict(s) for s in self._col("external_calendar_meta").stream()}

    def _get_firestore_calendars(self) -> list[dict[str, Any]]:
        docs: list[dict[str, Any]] = []
        for snap in self._col("external_calendars").stream():
            d = _snap_dict(snap)
            d["id"] = str(d.get("id") or snap.id)
            docs.append(d)
        docs.sort(key=lambda x: (str(x.get("created_at") or ""), str(x.get("name") or "").lower()))
        return docs

    def _format_calendar_output(
        self,
        cal: dict[str, Any],
        meta: dict[str, Any] | None = None,
        *,
        managed_via_secret_manager: bool = False,
    ) -> dict[str, Any]:
        m = meta if meta is not None else cal
        enabled = bool(m["enabled"]) if "enabled" in m else bool(cal.get("enabled", True))
        color = str(cal.get("color") or "blue").strip().lower()
        if color not in ALLOWED_THEMES:
            color = "blue"
        return {
            "id": cal["id"],
            "name": str(cal.get("name") or cal["id"]),
            "color": color,
            "ics_url_masked": mask_ics_url(str(cal.get("ics_url") or "")),
            "enabled": enabled,
            "last_synced_at": m.get("last_synced_at"),
            "last_error": m.get("last_error"),
            "event_count": int(m.get("event_count") or 0),
            "managed_via_secret_manager": managed_via_secret_manager,
        }

    def list_external_calendars(self) -> list[dict[str, Any]]:
        fs_cals = self._get_firestore_calendars()
        seen_ids = {c["id"] for c in fs_cals}
        out = [self._format_calendar_output(c, managed_via_secret_manager=False) for c in fs_cals]
        env_cals = self._get_env_calendars()
        if env_cals:
            meta_map = self._calendar_meta_map()
            for c in env_cals:
                if c["id"] in seen_ids:
                    continue
                out.append(self._format_calendar_output(c, meta_map.get(c["id"]), managed_via_secret_manager=True))
        return out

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
        doc = {
            "id": cal_id,
            "name": name,
            "ics_url": ics_url,
            "color": color,
            "enabled": True,
            "last_synced_at": None,
            "last_error": None,
            "event_count": 0,
            "shards": [],
            "created_at": ts,
            "updated_at": ts,
        }
        self._col("external_calendars").document(cal_id).set(doc)
        self.touch_sync_state("calendars", client_id=client_id)
        if payload.get("sync_now", True):
            return self.sync_external_calendar(cal_id, client_id=client_id)
        return self._format_calendar_output(doc, managed_via_secret_manager=False)

    def update_external_calendar(self, cal_id: str, payload: dict[str, Any], *, client_id: str | None = None) -> dict[str, Any]:
        cal_ref = self._col("external_calendars").document(cal_id)
        cal_snap = cal_ref.get()
        if _snap_exists(cal_snap):
            doc = _snap_dict(cal_snap)
            doc["id"] = str(doc.get("id") or cal_id)
            if "name" in payload:
                nm = str(payload["name"] or "").strip()[:80]
                if not nm:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Calendar name cannot be empty")
                doc["name"] = nm
            if "color" in payload:
                col = str(payload["color"] or "blue").strip().lower()
                if col not in ALLOWED_THEMES:
                    raise StoreError(HTTPStatus.BAD_REQUEST, "Invalid color")
                doc["color"] = col
            if "enabled" in payload:
                doc["enabled"] = bool(payload["enabled"])
            url_changed = False
            if "ics_url" in payload:
                u = str(payload["ics_url"] or "").strip()
                if not u.startswith(("https://", "http://")):
                    raise StoreError(HTTPStatus.BAD_REQUEST, "iCal URL must start with https:// or http://")
                doc["ics_url"] = u
                url_changed = True
            doc["updated_at"] = now_iso()
            cal_ref.set(doc, merge=True)
            self.touch_sync_state("calendars", client_id=client_id)
            if url_changed:
                return self.sync_external_calendar(cal_id, client_id=client_id)
            return self._format_calendar_output(doc, managed_via_secret_manager=False)

        if "ics_url" in payload:
            raise StoreError(
                HTTPStatus.FORBIDDEN,
                "External calendar URLs are managed via Secret Manager in cloud mode",
            )
        env_cal = next((c for c in self._get_env_calendars() if c["id"] == cal_id), None)
        if env_cal is None:
            raise StoreError(HTTPStatus.NOT_FOUND, "External calendar not found")
        meta_ref = self._col("external_calendar_meta").document(cal_id)
        snap = meta_ref.get()
        meta = _snap_dict(snap) if _snap_exists(snap) else {}
        if "enabled" in payload:
            meta["enabled"] = bool(payload["enabled"])
        meta["updated_at"] = now_iso()
        meta_ref.set(meta, merge=True)
        self.touch_sync_state("calendars", client_id=client_id)
        return self._format_calendar_output(env_cal, meta, managed_via_secret_manager=True)

    def delete_external_calendar(self, cal_id: str, *, client_id: str | None = None) -> dict[str, Any]:
        cal_ref = self._col("external_calendars").document(cal_id)
        cal_snap = cal_ref.get()
        if _snap_exists(cal_snap):
            doc = _snap_dict(cal_snap)
            shards = list(doc.get("shards") or [cal_id])
            ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = [
                ("delete", cal_ref, None, False),
            ]
            seen_shards: set[str] = set()
            for shard_id in shards:
                sid = str(shard_id or "").strip()
                if sid and sid not in seen_shards:
                    seen_shards.add(sid)
                    ops.append(("delete", self._col("external_calendar_caches").document(sid), None, False))
            self._commit_ops(ops)
            self.touch_sync_state("calendars", client_id=client_id)
            return {"deleted": cal_id}

        env_cal = next((c for c in self._get_env_calendars() if c["id"] == cal_id), None)
        if env_cal is not None:
            raise StoreError(
                HTTPStatus.FORBIDDEN,
                "External calendars are managed via Secret Manager (EXTERNAL_CALENDARS_JSON) in cloud mode",
            )
        raise StoreError(HTTPStatus.NOT_FOUND, "External calendar not found")

    def sync_external_calendar(
        self,
        cal_id: str,
        *,
        ics_text_override: str | None = None,
        client_id: str | None = None,
    ) -> dict[str, Any]:
        cal_ref = self._col("external_calendars").document(cal_id)
        cal_snap = cal_ref.get()
        if _snap_exists(cal_snap):
            cal_obj = _snap_dict(cal_snap)
            cal_obj["id"] = str(cal_obj.get("id") or cal_id)
            meta_ref = cal_ref
            meta = cal_obj
            is_secret_managed = False
        else:
            env_cal = next((c for c in self._get_env_calendars() if c["id"] == cal_id), None)
            if env_cal is None:
                raise StoreError(HTTPStatus.NOT_FOUND, "External calendar not found")
            cal_obj = env_cal
            meta_ref = self._col("external_calendar_meta").document(cal_id)
            meta_snap = meta_ref.get()
            meta = _snap_dict(meta_snap) if _snap_exists(meta_snap) else {}
            is_secret_managed = True

        prev_shards = list(meta.get("shards") or [])
        ts = now_iso()

        try:
            if ics_text_override is not None:
                raw_text = ics_text_override
            else:
                raw_text = fetch_ics_text_from_url(cal_obj["ics_url"])

            if "BEGIN:VCALENDAR" not in raw_text.upper():
                raise ValueError("URL did not return a valid iCal (.ics) calendar")

            today_d = date.today()
            win_start = today_d - timedelta(days=60)
            win_end = today_d + timedelta(days=365)
            events = self._ics_parser(raw_text, win_start, win_end)

            serialized = [
                {
                    "id": f"{cal_id}:{idx}",
                    "calendar_id": cal_id,
                    "uid": str(ev.get("uid") or ""),
                    "title": str(ev.get("title") or ""),
                    "start_date": str(ev.get("start_date") or ""),
                    "end_date": str(ev.get("end_date") or ""),
                    "start_time": ev.get("start_time"),
                    "end_time": ev.get("end_time"),
                    "all_day": bool(ev.get("all_day", False)),
                    "location": str(ev.get("location") or ""),
                    "description": str(ev.get("description") or ""),
                }
                for idx, ev in enumerate(events)
            ]

            ops: list[tuple[str, Any, dict[str, Any] | None, bool]] = []
            new_shards: list[str] = []
            encoded_len = len(json.dumps(serialized, ensure_ascii=False).encode("utf-8"))
            if encoded_len <= CALENDAR_CACHE_SHARD_BYTES:
                new_shards = [cal_id]
                ops.append(
                    (
                        "set",
                        self._col("external_calendar_caches").document(cal_id),
                        {
                            "calendar_id": cal_id,
                            "events": serialized,
                            "updated_at": ts,
                        },
                        False,
                    )
                )
            else:
                by_year: dict[str, list[dict[str, Any]]] = {}
                for ev in serialized:
                    yr_key = str(ev["start_date"])[:4] if len(str(ev["start_date"])) >= 4 else "misc"
                    by_year.setdefault(yr_key, []).append(ev)
                for yr_key, ev_list in sorted(by_year.items()):
                    shard_id = f"{cal_id}__{yr_key}"
                    new_shards.append(shard_id)
                    ops.append(
                        (
                            "set",
                            self._col("external_calendar_caches").document(shard_id),
                            {
                                "calendar_id": cal_id,
                                "year": yr_key,
                                "events": ev_list,
                                "updated_at": ts,
                            },
                            False,
                        )
                    )

            for stale_id in prev_shards:
                if stale_id and stale_id not in new_shards:
                    ops.append(("delete", self._col("external_calendar_caches").document(str(stale_id)), None, False))

            meta.update(
                {
                    "last_synced_at": ts,
                    "last_error": None,
                    "event_count": len(serialized),
                    "shards": new_shards,
                    "updated_at": ts,
                }
            )
            ops.append(("set", meta_ref, meta, True))
            self._commit_ops(ops)
        except Exception as exc:
            meta["last_error"] = str(exc)[:260]
            meta["updated_at"] = ts
            meta_ref.set(meta, merge=True)

        self.touch_sync_state("calendars", client_id=client_id)
        return self._format_calendar_output(cal_obj, meta, managed_via_secret_manager=is_secret_managed)

    def sync_all_external_calendars(self, *, client_id: str | None = None) -> dict[str, Any]:
        cals = self.list_external_calendars()
        synced = 0
        for cal in cals:
            if not cal.get("enabled", True):
                continue
            self.sync_external_calendar(cal["id"], client_id=client_id)
            synced += 1
        return {"synced": synced, "calendars": self.list_external_calendars()}

    def get_calendar_events(self, start_date: str, end_date: str) -> dict[str, Any]:
        fs_cals = self._get_firestore_calendars()
        seen_ids = {c["id"] for c in fs_cals}
        env_cals = self._get_env_calendars()
        meta_map = self._calendar_meta_map() if env_cals else {}

        all_sources: list[tuple[dict[str, Any], dict[str, Any]]] = [(c, c) for c in fs_cals]
        for env_cal in env_cals:
            if env_cal["id"] not in seen_ids:
                all_sources.append((env_cal, meta_map.get(env_cal["id"]) or {}))

        events_out: list[dict[str, Any]] = []
        for cal_obj, meta in all_sources:
            cid = cal_obj["id"]
            enabled = bool(meta["enabled"]) if "enabled" in meta else bool(cal_obj.get("enabled", True))
            if not enabled:
                continue
            shards = list(meta.get("shards") or [cid])
            raw_color = str(cal_obj.get("color") or "blue").strip().lower()
            cal_color = raw_color if raw_color in ALLOWED_THEMES else "blue"
            for shard_id in shards:
                snap = self._col("external_calendar_caches").document(str(shard_id)).get()
                if not _snap_exists(snap):
                    continue
                ev_list = _snap_dict(snap).get("events") or []
                for ev in ev_list:
                    if not isinstance(ev, dict):
                        continue
                    s_dt = str(ev.get("start_date") or "")
                    e_dt = str(ev.get("end_date") or "")
                    if s_dt <= end_date and e_dt >= start_date:
                        events_out.append(
                            {
                                "id": ev.get("id") or f"{cid}:{s_dt}",
                                "calendar_id": cid,
                                "calendar_name": str(cal_obj.get("name") or cid),
                                "calendar_color": cal_color,
                                "uid": str(ev.get("uid") or ""),
                                "title": str(ev.get("title") or ""),
                                "start_date": s_dt,
                                "end_date": e_dt,
                                "start_time": ev.get("start_time"),
                                "end_time": ev.get("end_time"),
                                "all_day": bool(ev.get("all_day", False)),
                                "location": str(ev.get("location") or ""),
                                "description": str(ev.get("description") or ""),
                            }
                        )
        events_out.sort(
            key=lambda ev: (
                ev["start_date"],
                0 if ev["all_day"] else 1,
                ev["start_time"] or "",
                ev["title"],
            )
        )
        return {"events": events_out, "start": start_date, "end": end_date}
