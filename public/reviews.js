(() => {
  "use strict";

  // =========================================================================
  // PHASE 2 — CASCADING PERIODIC REVIEWS (Week -> Month -> Quarter -> Year)
  // Interactive Wheel of Life + Auto-Rollup & Trend + AI Draft + Copy Prompt
  // Runs 100% on real SQLite APIs via reviews_service.py
  // =========================================================================

  const D = () => window.DiaryShared;
  const I18n = window.TodoI18n;

  function T(key, fallbackVi, fallbackEn, ...args) {
    if (I18n) {
      const val = I18n.t(key, ...args);
      if (val && val !== key) return val;
    }
    return D().isEn() ? fallbackEn : fallbackVi;
  }

  // -------------------------------------------------------------------------
  // ISO-8601 Calendar Math (Handles 53-week years like 2026-W53 accurately)
  // -------------------------------------------------------------------------
  function isoWeeksInYear(year) {
    const dec28 = new Date(Date.UTC(year, 11, 28));
    const dow = dec28.getUTCDay() || 7;
    dec28.setUTCDate(dec28.getUTCDate() + 4 - dow);
    const jan1 = new Date(Date.UTC(dec28.getUTCFullYear(), 0, 1));
    return Math.ceil(((dec28 - jan1) / 86400000 + 1) / 7);
  }

  function formatDDMM(iso) {
    if (!iso || iso.length < 10) return "";
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  }

  function formatPeriodHeaderInfo(periodType, periodKey) {
    const s = D();
    if (!s) return { label: periodKey, range: "" };
    const en = s.isEn();
    if (periodType === "week") {
      const { start, end } = s.isoWeekRange(periodKey);
      const rng = start.slice(0, 4) === end.slice(0, 4)
        ? `${formatDDMM(start)} – ${formatDDMM(end)}/${end.slice(0, 4)}`
        : `${formatDDMM(start)}/${start.slice(0, 4)} – ${formatDDMM(end)}/${end.slice(0, 4)}`;
      return {
        label: en ? `Week ${periodKey} (${rng})` : `Tuần ${periodKey} (${rng})`,
        range: rng
      };
    }
    if (periodType === "month") {
      const [y, m] = periodKey.split("-").map(Number);
      const lastD = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const rng = `01/${String(m).padStart(2, "0")} – ${String(lastD).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
      return {
        label: en
          ? `${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m - 1]} ${y} (${rng})`
          : `Tháng ${String(m).padStart(2, "0")}/${y} (${rng})`,
        range: rng
      };
    }
    if (periodType === "quarter") {
      const [y, qp] = periodKey.split("-Q");
      const q = Number(qp);
      const sm = (q - 1) * 3 + 1;
      const em = sm + 2;
      return {
        label: en ? `Q${q} ${y} (M${sm}–M${em})` : `Quý ${q}/${y} (T${sm}–T${em})`,
        range: `T${sm}–T${em}/${y}`
      };
    }
    return {
      label: en ? `Year ${periodKey}` : `Năm ${periodKey}`,
      range: periodKey
    };
  }

  // -------------------------------------------------------------------------
  // State & Debounced Auto-Save (600ms + Ctrl+S + Safe Flush)
  // -------------------------------------------------------------------------
  const WEEKLY_CAPACITY_STORAGE_KEY = "personalOS.weeklyCapacityHours";
  const CAPACITY_HOUR_OPTIONS = [25, 30, 35, 40, 45, 50, 60];

  const DEFAULT_WEEKLY_REVIEW_PROMPTS = [
    {
      id: "highlights",
      vi: "1. Nhìn lại tuần vừa rồi, những sự kiện / điểm sáng nổi bật nhất với bạn là gì?",
      en: "1. Looking back at last week, what were the standout highlights or events for you?"
    },
    {
      id: "improvements",
      vi: "2. Đâu là những khoảnh khắc bạn ước gì mình đã làm khác đi?",
      en: "2. Which moments do you wish you had handled differently?"
    },
    {
      id: "lessons",
      vi: "3. Nếu có bài học / nhận thức nào neo lại từ tuần này thì đó sẽ là gì?",
      en: "3. What key lesson or realization from this week do you want to anchor?"
    }
  ];

  const DEFAULT_WEEKLY_PLAN_PROMPTS = [
    {
      id: "must_win",
      vi: "Ba kết quả bắt buộc phải thắng (Must-Win) tuần tới để thấy mình tiến gần hơn tới BTCĐ là gì?",
      en: "What are the 3 Must-Win outcomes next week that move you closest to your Life Canvas?"
    },
    {
      id: "maintenance",
      vi: "Những đầu việc khác cần hoàn thành để bánh xe vận hành trơn tru là gì?",
      en: "What other tasks need to get done to keep the wheels turning smoothly?"
    }
  ];

  function loadWeeklyCapacityHours() {
    try {
      const raw = Number(localStorage.getItem(WEEKLY_CAPACITY_STORAGE_KEY));
      if (Number.isFinite(raw) && raw >= 10 && raw <= 100) return raw;
    } catch (_) {}
    return 40;
  }

  function saveWeeklyCapacityHours(hours) {
    const val = Math.max(10, Math.min(100, Number(hours) || 40));
    try { localStorage.setItem(WEEKLY_CAPACITY_STORAGE_KEY, String(val)); } catch (_) {}
    return val;
  }

  const rState = {
    periodType: null,
    periodKey: null,
    bundle: null,
    materialFilter: "all", // all | starred | q:<quad> | area:<id>
    wheelOpen: false,
    nextAreaId: "",
    weeklyStep: "review", // "review" | "plan"
    promptEditorOpen: false,
    planPromptEditorOpen: false,
    quickResetActive: false,
    dismissedQuickResetKeys: new Set(),
    improvementsOpenFor: new Set(),
    planMustWinGoalId: "",
    planMustWinAreaId: "",
    planMaintAreaId: "",
    planTrayScrollTop: 0,
    planRootRef: null,
    planSyncTimer: null,
    weeklyCapacityHours: loadWeeklyCapacityHours(),
    saveTimer: null,
    visionSaveTimer: null,
    pendingVisionSave: null, // { year, north_star, subtitle }
    dirtyKey: null, // `${periodType}:${periodKey}`
    isSaving: false,
    aiLoading: false,
    bundleCache: new Map(),     // `${periodType}:${periodKey}` -> bundle object
    bundleJsonCache: new Map(), // `${periodType}:${periodKey}` -> JSON string for change detection
    loadSeq: 0
  };

  function getCoachingPromptConfig(scope) {
    const all = D()?.bridge?.()?.getState?.()?.coachingPrompts || {};
    const cfg = (all && typeof all[scope] === "object" && all[scope]) ? all[scope] : {};
    const overrides = (cfg.overrides && typeof cfg.overrides === "object") ? cfg.overrides : {};
    const hidden = new Set(Array.isArray(cfg.hidden) ? cfg.hidden.map(String) : []);
    return { overrides, hidden };
  }

  function resolveScopedPrompts(scope, defaults) {
    const { overrides, hidden } = getCoachingPromptConfig(scope);
    const lang = D().isEn() ? "en" : "vi";
    return defaults.map((def) => ({
      id: def.id,
      label: String(overrides[def.id] || def[lang] || def.en),
      defaultLabel: String(def[lang] || def.en),
      hidden: hidden.has(def.id)
    }));
  }

  async function saveScopedPromptConfig(scope, cfgOrNull) {
    const br = D()?.bridge?.();
    if (!br || typeof br.saveCoachingPrompts !== "function") return;
    try {
      await br.saveCoachingPrompts({ [scope]: cfgOrNull });
      D().showToast(D().L("✓ Đã lưu tùy chỉnh câu hỏi", "✓ Saved prompt customization"));
    } catch (err) {
      D().showToast(err.message || D().L("Không thể lưu câu hỏi", "Failed to save prompts"), true);
    }
  }

  function getCompassVisionForYear(bundle, yearNum, isNextWeek = false) {
    const yr = Number(yearNum);
    const liveVisions = D()?.bridge?.()?.getState?.()?.yearVisions || {};
    const live = liveVisions[String(yr)];
    const fallback = isNextWeek
      ? (bundle && bundle.next_compass_vision)
      : (bundle && bundle.compass_vision);
    const src = live || fallback || {};
    return {
      year: yr,
      north_star: String(src.north_star || ""),
      subtitle: String(src.subtitle || ""),
      focus_areas: Array.isArray(src.focus_areas) ? src.focus_areas.map(String).filter(Boolean) : [],
      area_resources: (src.area_resources && typeof src.area_resources === "object") ? src.area_resources : {}
    };
  }

  function addDaysIsoLocal(isoDate, delta) {
    if (!isoDate || isoDate.length < 10) return isoDate;
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
  }

  function timeStrToMins(hhmm) {
    if (!hhmm || typeof hhmm !== "string") return null;
    const m = hhmm.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function formatShortDayLabel(iso) {
    if (!iso || iso.length < 10) return "";
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const wd = dt.getUTCDay();
    const en = D().isEn();
    const wds = en
      ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      : ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    return `${wds[wd]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
  }

  function formatHoursDecimal(mins) {
    const hrs = Math.max(0, Number(mins || 0)) / 60;
    return hrs >= 10 ? hrs.toFixed(1) : hrs.toFixed(1).replace(/\.0$/, "");
  }

  function countMustWins(rev) {
    return (rev?.next_focus || []).filter((it) => it && it.tier !== "maintenance").length;
  }

  function syncWeeklyPlanningChrome(root, active) {
    if (root) root.classList.toggle("is-weekly-planning-mode", Boolean(active));
    if (active) {
      document.body.classList.add("allow-detail-panel");
    } else if (document.body.classList.contains("allow-detail-panel")) {
      document.body.classList.remove("allow-detail-panel");
      D()?.bridge?.()?.closeDetailPanel?.();
    }
  }

  function cacheKeyFor(periodType, periodKey) {
    return `${periodType}:${periodKey}`;
  }

  function storeBundleCache(periodType, periodKey, bundle) {
    if (!bundle || typeof bundle !== "object") return;
    const key = cacheKeyFor(periodType, periodKey);
    rState.bundleCache.set(key, bundle);
    try {
      rState.bundleJsonCache.set(key, JSON.stringify(bundle));
    } catch (_) {
      rState.bundleJsonCache.delete(key);
    }
  }

  function getCachedBundle(periodType, periodKey) {
    return rState.bundleCache.get(cacheKeyFor(periodType, periodKey)) || null;
  }

  function invalidateCache(periodType, periodKey) {
    if (periodType && periodKey) {
      const key = cacheKeyFor(periodType, periodKey);
      rState.bundleCache.delete(key);
      rState.bundleJsonCache.delete(key);
    } else {
      rState.bundleCache.clear();
      rState.bundleJsonCache.clear();
    }
  }

  const REV_GOAL_GRADIENTS = {
    blue:   "linear-gradient(135deg, #1b365d, #2557a7)",
    teal:   "linear-gradient(135deg, #0d4b52, #147a7e)",
    green:  "linear-gradient(135deg, #164429, #267346)",
    purple: "linear-gradient(135deg, #331e54, #5c3c92)",
    pink:   "linear-gradient(135deg, #5c1c3c, #9b3060)",
    red:    "linear-gradient(135deg, #5e1d22, #9f333a)",
    orange: "linear-gradient(135deg, #5c2d12, #a85520)",
    slate:  "linear-gradient(135deg, #25303d, #44556a)"
  };

  function revGoalThumbHtml(g, sizePx, areas) {
    const esc = D().esc;
    if (g.cover_image) {
      const apiPath = `/api/goals/assets/${String(g.cover_image).split("/").map(encodeURIComponent).join("/")}`;
      const src = window.PersonalOSStatic && typeof window.PersonalOSStatic.resolveAssetUrl === "function"
        ? window.PersonalOSStatic.resolveAssetUrl(apiPath)
        : apiPath;
      return `<div class="yr-goal-thumb" style="width:${sizePx}px;height:${sizePx}px"><img src="${esc(src)}" alt="" loading="lazy" /></div>`;
    }
    const areaObj = (areas || []).find((a) => a.id === (g.area || g.area_id));
    const colKey = (areaObj && areaObj.color) || g.color || "blue";
    const bg = REV_GOAL_GRADIENTS[colKey] || REV_GOAL_GRADIENTS.blue;
    return `<div class="yr-goal-thumb is-grad" style="width:${sizePx}px;height:${sizePx}px;background:${bg}"><span>${esc(g.icon || "🎯")}</span></div>`;
  }

  function setSavePill(text, saving = false) {
    const el = document.getElementById("review-save-pill");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("is-saving", saving);
  }

  function buildSavePayload(bundle) {
    const rev = bundle.review || {};
    return {
      scores: rev.scores || {},
      use_custom_scores: Boolean(rev.use_custom_scores),
      highlights_md: rev.highlights_md || "",
      improvements: rev.improvements || "",
      lessons_md: rev.lessons_md || "",
      prev_focus_review: (bundle.prev_focus_items || [])
        .filter((it) => !it.task_id)
        .map((it) => ({ id: it.id, completed: Boolean(it.completed) })),
      next_focus: (rev.next_focus || []).map((it) => ({
        id: it.id,
        text: it.text,
        task_id: it.task_id || null,
        area_id: it.area_id || null,
        goal_id: it.goal_id || null,
        tier: it.tier === "must_win" || it.tier === "maintenance" ? it.tier : null,
        completed: Boolean(it.completed)
      })),
      ai_draft: rev.ai_draft || null
    };
  }

  function scheduleReviewSave() {
    if (!rState.bundle) return;
    rState.dirtyKey = `${rState.periodType}:${rState.periodKey}`;
    setSavePill(T("diarySaving", "Đang lưu...", "Saving..."), true);
    if (rState.saveTimer) clearTimeout(rState.saveTimer);
    rState.saveTimer = setTimeout(() => {
      flushReviewSave();
    }, 600);
  }

  async function flushVisionSeedSave() {
    if (rState.visionSaveTimer) {
      clearTimeout(rState.visionSaveTimer);
      rState.visionSaveTimer = null;
    }
    const pv = rState.pendingVisionSave;
    if (!pv) return null;
    rState.pendingVisionSave = null;
    try {
      const saved = await D().diaryApi(`/api/year-visions/${pv.year}`, {
        method: "PUT",
        body: JSON.stringify({ north_star: pv.north_star, subtitle: pv.subtitle })
      });
      if (rState.bundle && Number(rState.bundle.next_year) === Number(pv.year)) {
        rState.bundle.next_year_vision = saved;
        storeBundleCache(rState.periodType, rState.periodKey, rState.bundle);
      }
      D().bridge()?.updateYearVisionLocal?.(saved);
      const nsStatusEl = document.getElementById("yr-seed-ns-status");
      if (nsStatusEl) {
        nsStatusEl.textContent = T("diarySaved", "Đã lưu", "Saved");
        nsStatusEl.classList.remove("is-saving");
      }
      return saved;
    } catch (err) {
      const nsStatusEl = document.getElementById("yr-seed-ns-status");
      if (nsStatusEl) {
        nsStatusEl.textContent = D().L("Lỗi lưu", "Save error");
        nsStatusEl.classList.remove("is-saving");
      }
      D().showToast(err.message, true);
      return null;
    }
  }

  async function flushReviewSave() {
    await flushVisionSeedSave();
    if (rState.saveTimer) {
      clearTimeout(rState.saveTimer);
      rState.saveTimer = null;
    }
    if (!rState.dirtyKey || !rState.bundle) {
      rState.dirtyKey = null;
      return null;
    }
    const pt = rState.periodType;
    const pk = rState.periodKey;
    const payload = buildSavePayload(rState.bundle);
    rState.dirtyKey = null;
    rState.isSaving = true;
    try {
      const updated = await D().diaryApi(`/api/reviews/${encodeURIComponent(pt)}/${encodeURIComponent(pk)}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      if (rState.periodType === pt && rState.periodKey === pk && rState.bundle) {
        rState.bundle = updated;
      }
      storeBundleCache(pt, pk, updated);
      setSavePill(T("diarySaved", "Đã lưu", "Saved"), false);
      D().bridge()?.loadBootstrap?.();
      return updated;
    } catch (err) {
      setSavePill(D().L("Lỗi lưu", "Save error"), false);
      D().showToast(err.message, true);
      return null;
    } finally {
      rState.isSaving = false;
    }
  }

  async function loadPeriodicReview(periodType, periodKey, opts = {}) {
    await flushReviewSave();
    const seq = ++rState.loadSeq;
    const key = cacheKeyFor(periodType, periodKey);
    const prevType = rState.periodType;
    const prevKey = rState.periodKey;
    rState.periodType = periodType;
    rState.periodKey = periodKey;
    if (prevType !== periodType) {
      rState.weeklyStep = "review";
      rState.quickResetActive = false;
      rState.promptEditorOpen = false;
      rState.planPromptEditorOpen = false;
    } else if (prevKey !== periodKey) {
      rState.quickResetActive = false;
      rState.promptEditorOpen = false;
      rState.planPromptEditorOpen = false;
    }
    if (periodType !== "week" && rState.materialFilter.startsWith("q:")) {
      rState.materialFilter = "all";
    }
    const cached = !opts.force ? rState.bundleCache.get(key) : null;
    if (cached) {
      rState.bundle = cached;
      return cached;
    }
    const res = await D().diaryApi(`/api/reviews/${encodeURIComponent(periodType)}/${encodeURIComponent(periodKey)}`);
    storeBundleCache(periodType, periodKey, res);
    if (seq !== rState.loadSeq) return null;
    rState.bundle = res;
    return res;
  }

  async function revalidatePeriodicReview(periodType, periodKey, onUpdate) {
    const seq = rState.loadSeq;
    const key = cacheKeyFor(periodType, periodKey);
    try {
      const fresh = await D().diaryApi(`/api/reviews/${encodeURIComponent(periodType)}/${encodeURIComponent(periodKey)}`);
      if (!fresh || typeof fresh !== "object") return;
      const prevJson = rState.bundleJsonCache.get(key) || "";
      let nextJson = "";
      try { nextJson = JSON.stringify(fresh); } catch (_) {}
      storeBundleCache(periodType, periodKey, fresh);
      // Only update live view if user is still on the exact same period and not actively editing
      if (seq !== rState.loadSeq) return;
      if (rState.periodType !== periodType || rState.periodKey !== periodKey) return;
      if (rState.dirtyKey || rState.isSaving || rState.saveTimer || rState.visionSaveTimer) return;
      if (prevJson && nextJson && prevJson === nextJson) return;
      rState.bundle = fresh;
      if (typeof onUpdate === "function") onUpdate(fresh);
    } catch (_) {
      // Background refresh failure should never disrupt the already-rendered cached view
    }
  }

  function renderReviewLoadingSkeleton(root) {
    root.innerHTML = `
      <div class="review-split review-skeleton" aria-busy="true">
        <div class="review-col-left">
          <div class="rev-skel-card" style="height:82px"></div>
          <div class="rev-skel-card" style="height:126px"></div>
          <div class="rev-skel-card" style="height:160px"></div>
        </div>
        <div class="review-col-right">
          <div class="rev-skel-card" style="height:56px"></div>
          <div class="rev-skel-card" style="height:180px"></div>
          <div class="rev-skel-card" style="height:150px"></div>
        </div>
      </div>
    `;
  }

  window.addEventListener("beforeunload", () => {
    if (rState.pendingVisionSave && navigator.sendBeacon) {
      const pv = rState.pendingVisionSave;
      const vBlob = new Blob(
        [JSON.stringify({ north_star: pv.north_star, subtitle: pv.subtitle })],
        { type: "application/json" }
      );
      navigator.sendBeacon(`/api/year-visions/${pv.year}`, vBlob);
      rState.pendingVisionSave = null;
    }
    if (rState.dirtyKey && rState.bundle && navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify(buildSavePayload(rState.bundle))], { type: "application/json" });
      navigator.sendBeacon(`/api/reviews/${encodeURIComponent(rState.periodType)}/${encodeURIComponent(rState.periodKey)}`, blob);
      rState.dirtyKey = null;
    }
  });

  // -------------------------------------------------------------------------
  // Effective Score Helpers for Wheel of Life (Rollup vs Custom Override)
  // -------------------------------------------------------------------------
  const CAL_SVG = `<svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
  const EN_SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function formatDurationShort(mins) {
    const m = Math.round(Number(mins) || 0);
    if (m <= 0) return "";
    const en = D().isEn();
    if (m >= 60 && m % 60 === 0) return `${m / 60}${en ? "h" : "g"}`;
    if (m > 60) return `${Math.floor(m / 60)}${en ? "h" : "g"}${m % 60}${en ? "m" : "p"}`;
    return `${m}${en ? "m" : "p"}`;
  }

  function hasRealScoreForArea(bundle, areaId) {
    const rev = bundle.review || {};
    const autoRoll = bundle.auto_rollup_scores || {};
    const useCustom = bundle.period_type === "week" || Boolean(rev.use_custom_scores);
    if (useCustom && rev.scores && rev.scores[areaId] && rev.scores[areaId].score != null) return true;
    if (!useCustom && autoRoll[areaId] && autoRoll[areaId].score != null) return true;
    if (rev.scores && rev.scores[areaId] && rev.scores[areaId].score != null) return true;
    if (autoRoll[areaId] && autoRoll[areaId].score != null) return true;
    return false;
  }

  function getEffectiveScoreForArea(bundle, areaId) {
    const rev = bundle.review || {};
    const autoRoll = bundle.auto_rollup_scores || {};
    const useCustom = bundle.period_type === "week" || Boolean(rev.use_custom_scores);
    if (useCustom && rev.scores && rev.scores[areaId] && rev.scores[areaId].score != null) {
      return Number(rev.scores[areaId].score);
    }
    if (!useCustom && autoRoll[areaId] && autoRoll[areaId].score != null) {
      return Number(autoRoll[areaId].score);
    }
    if (rev.scores && rev.scores[areaId] && rev.scores[areaId].score != null) {
      return Number(rev.scores[areaId].score);
    }
    if (autoRoll[areaId] && autoRoll[areaId].score != null) {
      return Number(autoRoll[areaId].score);
    }
    return 5;
  }

  function computeAverageScore(bundle, areas) {
    if (!areas.length) return "—";
    const vals = areas.map((a) => getEffectiveScoreForArea(bundle, a.id));
    return (vals.reduce((acc, v) => acc + v, 0) / vals.length).toFixed(1);
  }

  function computeWheelSummaryLabel(bundle, areas, focusAreaIds = []) {
    const overall = computeAverageScore(bundle, areas);
    const fSet = new Set(Array.isArray(focusAreaIds) ? focusAreaIds : []);
    const focusMatched = fSet.size ? areas.filter((a) => fSet.has(a.id)) : [];
    if (focusMatched.length > 0) {
      const fAvg = computeAverageScore(bundle, focusMatched);
      return D().isEn()
        ? `Overall ${overall}/10 · ★ Focus ${fAvg}/10`
        : `TB chung ${overall}/10 · ★ Trọng tâm ${fAvg}/10`;
    }
    return `${T("revWheelAvg", "TB", "Avg")} ${overall}/10`;
  }

  function ensureCustomScoresSeeded(bundle, areas) {
    const rev = bundle.review;
    rev.scores = rev.scores || {};
    areas.forEach((a) => {
      if (!rev.scores[a.id] || rev.scores[a.id].score == null) {
        const eff = getEffectiveScoreForArea(bundle, a.id);
        rev.scores[a.id] = {
          score: eff,
          note: rev.scores[a.id]?.note || "",
          name: a.name,
          icon: a.icon,
          color: a.color
        };
      }
    });
  }

  // -------------------------------------------------------------------------
  // Mini SVG Trend Line Chart (for Month / Quarter / Year child periods)
  // -------------------------------------------------------------------------
  function buildTrendLineSvg(series) {
    const s = D();
    const esc = s.esc;
    if (!Array.isArray(series) || !series.length) return "";
    const w = 360, h = 92, padX = 28, padY = 16;
    const stepX = series.length > 1 ? (w - padX * 2) / (series.length - 1) : 0;
    const yFor = (val) => padY + (1 - Math.max(0, Math.min(10, val)) / 10) * (h - padY * 2 - 12);

    const validPts = [];
    series.forEach((pt, idx) => {
      const x = series.length > 1 ? padX + idx * stepX : w / 2;
      if (pt.avg_score != null) validPts.push({ x, y: yFor(pt.avg_score), label: pt.label, val: pt.avg_score });
    });

    if (!validPts.length) {
      return `<div class="wheel-trend-empty">${esc(s.L("Chưa có dữ liệu điểm ở các kỳ con.", "No child-period scores yet."))}</div>`;
    }

    const linePath = validPts.length > 1
      ? `<polyline points="${validPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />`
      : "";

    const gridLines = [2, 6, 10].map((lv) => {
      const gy = yFor(lv).toFixed(1);
      return `<line x1="${padX - 6}" y1="${gy}" x2="${w - padX + 6}" y2="${gy}" stroke="var(--border-subtle)" stroke-dasharray="2 3" />`;
    }).join("");

    const labels = series.map((pt, idx) => {
      const x = (series.length > 1 ? padX + idx * stepX : w / 2).toFixed(1);
      let lbl = pt.label || "";
      if (pt.period_type === "month" && /^\d{4}-\d{2}$/.test(String(pt.period_key || ""))) {
        const mo = Number(String(pt.period_key).slice(5, 7));
        if (mo >= 1 && mo <= 12) lbl = s.isEn() ? EN_SHORT_MONTHS[mo - 1] : `T${mo}`;
      }
      return `<text x="${x}" y="${h - 4}" text-anchor="middle" class="wheel-trend-axis">${esc(lbl)}</text>`;
    }).join("");

    const dots = validPts.map((p) => `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="var(--accent)" stroke="var(--bg-card)" stroke-width="1.5" />
      <text x="${p.x.toFixed(1)}" y="${(p.y - 7).toFixed(1)}" text-anchor="middle" class="wheel-trend-val">${p.val.toFixed(1)}</text>
    `).join("");

    return `
      <div class="wheel-trend-wrap">
        <div class="wheel-trend-title">${esc(T("revWheelTrendTitle", "Xu hướng qua các kỳ con", "Child period trend"))}</div>
        <svg viewBox="0 0 ${w} ${h}" class="wheel-trend-svg" role="img">
          ${gridLines}
          ${linePath}
          ${dots}
          ${labels}
        </svg>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // Interactive Draggable Wheel of Life Radar SVG (with Focus vs Maintenance Tiers)
  // -------------------------------------------------------------------------
  function mountInteractiveWheel(svgHost, listHost, bundle, areas, onAvgUpdate, focusAreaIds = []) {
    if (!svgHost || !listHost) return;
    const s = D();
    const esc = s.esc;
    const prevScores = bundle.prev_scores || {};
    const focusSet = new Set(Array.isArray(focusAreaIds) ? focusAreaIds.map(String) : []);
    const activeIds = new Set(areas.map((a) => a.id));
    const axes = areas.map((a) => ({
      id: a.id,
      name: a.name,
      icon: a.icon,
      color: a.color,
      colorHex: s.getAreaColor(a),
      score: getEffectiveScoreForArea(bundle, a.id),
      note: bundle.review?.scores?.[a.id]?.note || "",
      archived: false,
      isFocus: focusSet.has(a.id)
    }));
    // Preserve historical scores for deleted/archived life areas in older reviews
    const savedScores = bundle.review?.scores || {};
    Object.entries(savedScores).forEach(([aid, entry]) => {
      if (activeIds.has(aid) || !entry || typeof entry !== "object") return;
      const sc = Number(entry.score);
      if (!Number.isFinite(sc)) return;
      axes.push({
        id: aid,
        name: entry.name || aid,
        icon: entry.icon || "◎",
        color: entry.color || "slate",
        colorHex: s.THEME_HEX[entry.color] || "#64748b",
        score: sc,
        note: entry.note || "",
        archived: true,
        isFocus: focusSet.has(aid)
      });
    });

    const hasFocusTiers = axes.some((ax) => ax.isFocus);

    if (axes.length < 3) {
      svgHost.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);padding:12px">${esc(s.L("Cần ít nhất 3 lĩnh vực để vẽ biểu đồ Wheel of Life.", "Add at least 3 life areas to render the Wheel of Life."))}</div>`;
      listHost.innerHTML = "";
      return;
    }

    const NS = "http://www.w3.org/2000/svg";
    const vbX = -56, vbY = -10, vbW = 492, vbH = 402;
    const cx = 190, cy = 190, maxR = 112, n = axes.length;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `${vbX} ${vbY} ${vbW} ${vbH}`);
    svg.setAttribute("class", "wheel-svg");

    const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const pt = (i, sc) => [
      cx + (Math.max(0, Math.min(10, sc)) / 10) * maxR * Math.cos(ang(i)),
      cy + (Math.max(0, Math.min(10, sc)) / 10) * maxR * Math.sin(ang(i))
    ];

    for (const lv of [2, 4, 6, 8, 10]) {
      const p = document.createElementNS(NS, "polygon");
      p.setAttribute("points", axes.map((_, i) => pt(i, lv).map((v) => v.toFixed(1)).join(",")).join(" "));
      p.setAttribute("class", lv === 10 ? "wheel-ring outer" : "wheel-ring");
      svg.appendChild(p);
    }
    axes.forEach((_, i) => {
      const [x2, y2] = pt(i, 10);
      const ln = document.createElementNS(NS, "line");
      ln.setAttribute("x1", String(cx));
      ln.setAttribute("y1", String(cy));
      ln.setAttribute("x2", x2.toFixed(1));
      ln.setAttribute("y2", y2.toFixed(1));
      ln.setAttribute("class", "wheel-spoke");
      svg.appendChild(ln);
    });

    // Previous period dashed comparison polygon
    if (axes.some((ax) => prevScores[ax.id] != null)) {
      const prevPoly = document.createElementNS(NS, "polygon");
      prevPoly.setAttribute(
        "points",
        axes.map((ax, i) => pt(i, prevScores[ax.id] != null ? Number(prevScores[ax.id]) : 0).map((v) => v.toFixed(1)).join(",")).join(" ")
      );
      prevPoly.setAttribute("class", "wheel-prev-poly");
      svg.appendChild(prevPoly);
    }

    const curPoly = document.createElementNS(NS, "polygon");
    curPoly.setAttribute("class", "wheel-cur-poly");
    svg.appendChild(curPoly);

    const dots = [];
    const scLabels = [];

    const refreshGeometry = () => {
      curPoly.setAttribute(
        "points",
        axes.map((ax, i) => {
          const [x, y] = pt(i, ax.score);
          if (dots[i]) {
            dots[i].setAttribute("cx", x.toFixed(1));
            dots[i].setAttribute("cy", y.toFixed(1));
          }
          if (scLabels[i]) scLabels[i].textContent = `${Number(ax.score.toFixed(1))}/10`;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(" ")
      );
      const avgStr = (axes.reduce((acc, ax) => acc + ax.score, 0) / axes.length).toFixed(1);
      const focusAxes = axes.filter((ax) => ax.isFocus);
      const focusAvgStr = focusAxes.length
        ? (focusAxes.reduce((acc, ax) => acc + ax.score, 0) / focusAxes.length).toFixed(1)
        : null;
      if (onAvgUpdate) onAvgUpdate(avgStr, focusAvgStr);
    };

    const promoteToCustomOverride = () => {
      if (bundle.period_type !== "week" && !bundle.review.use_custom_scores) {
        bundle.review.use_custom_scores = true;
        ensureCustomScoresSeeded(bundle, areas);
        const sw = document.getElementById("btn-wheel-override-switch");
        if (sw) {
          sw.classList.add("active");
          sw.setAttribute("aria-checked", "true");
        }
        const statusLbl = document.getElementById("wheel-mode-caption");
        if (statusLbl) {
          statusLbl.textContent = s.L("Đang dùng điểm tự chốt đại diện.", "Using custom override scores.");
        }
      }
    };

    const updateDeltaBadge = (i) => {
      const badge = listHost.querySelector(`[data-wdelta="${i}"]`);
      if (!badge) return;
      const pv = prevScores[axes[i].id];
      if (pv == null || !hasRealScoreForArea(bundle, axes[i].id)) {
        badge.textContent = "";
        badge.className = "wheel-delta-badge";
        return;
      }
      const diff = Number((axes[i].score - Number(pv)).toFixed(1));
      if (diff > 0) { badge.textContent = `+${diff}`; badge.className = "wheel-delta-badge up"; }
      else if (diff < 0) { badge.textContent = `${diff}`; badge.className = "wheel-delta-badge down"; }
      else { badge.textContent = "="; badge.className = "wheel-delta-badge flat"; }
    };

    const syncAxisScore = (i, shouldSave = false) => {
      promoteToCustomOverride();
      bundle.review.scores = bundle.review.scores || {};
      const ax = axes[i];
      bundle.review.scores[ax.id] = {
        score: ax.score,
        note: ax.note || "",
        name: ax.name,
        icon: ax.icon,
        color: ax.color
      };
      refreshGeometry();
      const inp = listHost.querySelector(`[data-sws="${i}"]`);
      const pill = listHost.querySelector(`[data-swp="${i}"]`);
      if (inp) inp.value = String(ax.score);
      if (pill) pill.textContent = `${Number(ax.score.toFixed(1))}/10`;
      updateDeltaBadge(i);
      if (shouldSave) scheduleReviewSave();
    };

    let dragIdx = -1;
    const scoreFromEvt = (e, i) => {
      const r = svg.getBoundingClientRect();
      if (!r.width) return axes[i].score;
      const sx = vbX + ((e.clientX - r.left) / r.width) * vbW;
      const sy = vbY + ((e.clientY - r.top) / r.height) * vbH;
      const proj = (sx - cx) * Math.cos(ang(i)) + (sy - cy) * Math.sin(ang(i));
      return Math.max(1, Math.min(10, Math.round((proj / maxR) * 10)));
    };

    axes.forEach((ax, i) => {
      const [hx, hy] = pt(i, 10);
      const hit = document.createElementNS(NS, "line");
      hit.setAttribute("x1", String(cx));
      hit.setAttribute("y1", String(cy));
      hit.setAttribute("x2", hx.toFixed(1));
      hit.setAttribute("y2", hy.toFixed(1));
      hit.setAttribute("class", "wheel-spoke-hit");
      hit.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        dragIdx = i;
        document.body.style.userSelect = "none";
        try { svg.setPointerCapture(e.pointerId); } catch (_) {}
        axes[i].score = scoreFromEvt(e, i);
        syncAxisScore(i, false);
      });
      svg.appendChild(hit);

      const c = document.createElementNS(NS, "circle");
      c.setAttribute("r", "6.5");
      c.setAttribute("class", "wheel-vertex");
      c.style.fill = ax.colorHex;
      c.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        dragIdx = i;
        document.body.style.userSelect = "none";
        try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      });
      dots.push(c);
      svg.appendChild(c);

      const a = ang(i), lr = maxR + 22;
      const lx = cx + lr * Math.cos(a);
      const ly = cy + lr * Math.sin(a);
      const anc = Math.abs(Math.cos(a)) < 0.22 ? "middle" : (Math.cos(a) > 0 ? "start" : "end");

      const fullLbl = `${ax.isFocus ? "★ " : ""}${ax.icon} ${ax.name.split(" / ")[0]}`;
      let lines = [fullLbl];
      if (fullLbl.length > 18) {
        const mid = Math.floor(fullLbl.length / 2);
        const spBefore = fullLbl.lastIndexOf(" ", mid + 3);
        const spAfter = fullLbl.indexOf(" ", Math.max(4, mid - 3));
        const splitAt = (spBefore > 4) ? spBefore : (spAfter > 4 ? spAfter : -1);
        if (splitAt > 0) {
          lines = [fullLbl.slice(0, splitAt).trim(), fullLbl.slice(splitAt + 1).trim()];
        }
      }

      const lbl = document.createElementNS(NS, "text");
      lbl.setAttribute("x", lx.toFixed(1));
      lbl.setAttribute("y", (ly - (lines.length > 1 ? 8 : 2)).toFixed(1));
      lbl.setAttribute("text-anchor", anc);
      lbl.setAttribute("class", "wheel-axis-label" + (ax.isFocus ? " is-focus-axis" : ""));
      if (lines.length === 1) {
        lbl.textContent = lines[0];
      } else {
        lines.forEach((lnTxt, li) => {
          const ts = document.createElementNS(NS, "tspan");
          ts.setAttribute("x", lx.toFixed(1));
          if (li > 0) ts.setAttribute("dy", "12.5");
          ts.textContent = lnTxt;
          lbl.appendChild(ts);
        });
      }
      svg.appendChild(lbl);

      const sl = document.createElementNS(NS, "text");
      sl.setAttribute("x", lx.toFixed(1));
      sl.setAttribute("y", (ly + (lines.length > 1 ? 17 : 11)).toFixed(1));
      sl.setAttribute("text-anchor", anc);
      sl.setAttribute("class", "wheel-axis-score");
      sl.style.fill = ax.colorHex;
      scLabels.push(sl);
      svg.appendChild(sl);
    });

    svg.addEventListener("pointermove", (e) => {
      if (dragIdx === -1) return;
      const sc = scoreFromEvt(e, dragIdx);
      if (axes[dragIdx].score !== sc) {
        axes[dragIdx].score = sc;
        syncAxisScore(dragIdx, false);
      }
    });
    const endDrag = () => {
      if (dragIdx === -1) return;
      const idx = dragIdx;
      dragIdx = -1;
      document.body.style.userSelect = "";
      syncAxisScore(idx, true);
    };
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", endDrag);

    svgHost.innerHTML = "";
    svgHost.appendChild(svg);

    const renderAxisRow = (ax, i) => `
      <div class="wheel-rev-row${ax.isFocus ? " is-focus-row" : ""}">
        <div class="wheel-rev-row-top">
          <span class="wheel-rev-row-name">${ax.isFocus ? `<span class="wheel-focus-star" aria-hidden="true">★</span>` : ""}${esc(ax.icon)} ${esc(ax.name)}${ax.archived ? ` <span class="wheel-archived-tag">${esc(s.L("Đã ẩn", "Archived"))}</span>` : ""}</span>
          <span style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap">
            <span class="wheel-delta-badge" data-wdelta="${i}"></span>
            <strong style="color:${ax.colorHex};font-size:12.5px" data-swp="${i}">${Number(ax.score.toFixed(1))}/10</strong>
          </span>
        </div>
        <input type="range" class="wheel-range-slider" min="1" max="10" step="0.5" value="${ax.score}" style="--area-color:${ax.colorHex}" data-sws="${i}" />
        <input type="text" class="wheel-area-note-inp" data-wnote="${i}" value="${esc(ax.note)}" placeholder="${esc(T("revWheelNotePlaceholder", "Ghi chú ngắn...", "Short note..."))}" maxlength="400" />
      </div>
    `;

    if (hasFocusTiers) {
      const focusRows = [];
      const maintRows = [];
      axes.forEach((ax, i) => {
        if (ax.isFocus) focusRows.push(renderAxisRow(ax, i));
        else maintRows.push(renderAxisRow(ax, i));
      });
      listHost.innerHTML = `
        <div class="wheel-tier-group is-focus">
          <div class="wheel-tier-hdr is-focus">
            <span>★ ${esc(T("revWheelFocusGroupTitle", "Lĩnh vực Trọng tâm · Bứt phá", "Focus Areas · Breakthrough"))}</span>
          </div>
          <div class="wheel-tier-rows">${focusRows.join("")}</div>
        </div>
        ${maintRows.length ? `
          <div class="wheel-tier-group is-maintenance">
            <div class="wheel-tier-hdr is-maintenance">
              <span>${s.SVGS.shield} ${esc(T("revWheelMaintGroupTitle", "Lĩnh vực Duy trì · Giữ nền ổn định", "Maintenance Areas · Keep Steady"))}</span>
              <span class="wheel-tier-sub">${esc(T("revWheelMaintGroupSub", "Chỉ cần giữ nhịp ổn định, không cần ôm đồm cùng lúc", "Just keep a steady rhythm — no need to push everything at once"))}</span>
            </div>
            <div class="wheel-tier-rows">${maintRows.join("")}</div>
          </div>
        ` : ""}
      `;
    } else {
      listHost.innerHTML = axes.map((ax, i) => renderAxisRow(ax, i)).join("");
    }

    axes.forEach((_, i) => updateDeltaBadge(i));
    listHost.querySelectorAll("[data-sws]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const i = Number(inp.dataset.sws);
        axes[i].score = Number(inp.value);
        syncAxisScore(i, true);
      });
    });
    listHost.querySelectorAll("[data-wnote]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const i = Number(inp.dataset.wnote);
        axes[i].note = inp.value;
        bundle.review.scores = bundle.review.scores || {};
        const ax = axes[i];
        bundle.review.scores[ax.id] = {
          score: ax.score,
          note: inp.value,
          name: ax.name,
          icon: ax.icon,
          color: ax.color
        };
        scheduleReviewSave();
      });
    });

    refreshGeometry();
  }

  // -------------------------------------------------------------------------
  // Coaching Prompt Editor (Reusable for weekly_review & weekly_plan)
  // -------------------------------------------------------------------------
  function mountCoachingPromptEditor(host, { scope, defaults, title, allowHide = true, onClose, onSaved }) {
    if (!host) return;
    const s = D();
    const esc = s.esc;
    const resolved = resolveScopedPrompts(scope, defaults);
    const box = document.createElement("div");
    box.className = "ew-prompt-editor weekly-prompt-editor";
    box.innerHTML = `
      <div class="ew-pe-hdr">
        <strong style="display:inline-flex;align-items:center;gap:6px">${s.SVGS.edit}<span>${esc(title)}</span></strong>
        <button type="button" class="diary-btn" data-wpe-reset style="font-size:11.5px;padding:3px 9px">${esc(T("revPromptResetBtn", "Khôi phục mặc định", "Reset defaults"))}</button>
      </div>
      <div class="ew-pe-list">
        ${resolved.map((p) => `
          <div class="ew-pe-row" data-wpe-id="${esc(p.id)}">
            ${allowHide ? `
              <label class="ew-pe-vis" title="${esc(s.L("Hiện / Ẩn câu hỏi", "Show / Hide question"))}">
                <input type="checkbox" class="ew-pe-show-cb" ${p.hidden ? "" : "checked"} />
              </label>
            ` : ""}
            <input type="text" class="ew-pe-input" value="${esc(p.label)}" maxlength="280" />
          </div>
        `).join("")}
      </div>
      <div class="ew-pe-foot">
        <button type="button" class="diary-btn" data-wpe-cancel>${esc(s.L("Đóng", "Close"))}</button>
        <button type="button" class="diary-btn primary" data-wpe-save>${esc(s.L("Lưu câu hỏi", "Save Questions"))}</button>
      </div>
    `;

    box.querySelector("[data-wpe-reset]")?.addEventListener("click", async () => {
      await saveScopedPromptConfig(scope, null);
      if (onSaved) onSaved();
    });
    box.querySelector("[data-wpe-cancel]")?.addEventListener("click", () => {
      if (onClose) onClose();
    });
    box.querySelector("[data-wpe-save]")?.addEventListener("click", async () => {
      const overrides = {};
      const hidden = [];
      box.querySelectorAll(".ew-pe-row").forEach((row) => {
        const id = row.dataset.wpeId;
        const def = resolved.find((x) => x.id === id);
        if (allowHide) {
          const visible = row.querySelector(".ew-pe-show-cb")?.checked;
          if (!visible) hidden.push(id);
        }
        const txt = (row.querySelector(".ew-pe-input")?.value || "").trim();
        if (txt && def && txt !== def.defaultLabel) {
          overrides[id] = txt;
        }
      });
      const cfg = Object.keys(overrides).length || hidden.length ? { overrides, hidden } : null;
      await saveScopedPromptConfig(scope, cfg);
      if (onSaved) onSaved();
    });

    host.innerHTML = "";
    host.appendChild(box);
  }

  // -------------------------------------------------------------------------
  // Compass Check Strip HTML (Month & Quarter Review Alignment)
  // -------------------------------------------------------------------------
  function buildCompassCheckStripHtml(periodType, periodKey, compassVision, areas) {
    const s = D();
    const esc = s.esc;
    const yr = compassVision.year || Number(String(periodKey).slice(0, 4));
    const focusIds = Array.isArray(compassVision.focus_areas) ? compassVision.focus_areas : [];
    const focusSet = new Set(focusIds);
    const areaRes = compassVision.area_resources || {};
    const nsText = compassVision.north_star.trim();

    const allGoals = (s.bridge()?.getState?.()?.goals || []).filter(
      (g) => g && Number(g.year) === yr && g.status !== "archived" && g.status !== "deferred"
    );
    const focusGoals = focusSet.size > 0
      ? allGoals.filter((g) => g.area && focusSet.has(g.area))
      : allGoals;
    const displayGoals = focusGoals.length > 0 ? focusGoals : allGoals;

    let targetQ = null;
    let targetM = null;
    if (periodType === "quarter") {
      targetQ = Number(String(periodKey).split("-Q")[1]) || null;
    } else if (periodType === "month") {
      targetM = Number(String(periodKey).slice(5, 7)) || null;
      targetQ = targetM ? Math.ceil(targetM / 3) : null;
    }

    const periodMilestones = [];
    for (const g of allGoals) {
      for (const sg of (g.sub_goals || [])) {
        if (!sg) continue;
        const matchQ = targetQ && sg.horizon_type === "quarter" && Number(sg.horizon_quarter) === targetQ;
        const matchM = targetM && sg.horizon_type === "month" && Number(sg.horizon_month) === targetM;
        if (matchM || matchQ) {
          periodMilestones.push({ sg, goal: g });
        }
      }
    }

    const focusChipsHtml = focusIds.map((aid) => {
      const aObj = areas.find((a) => a.id === aid);
      const lbl = aObj ? `${aObj.icon || "★"} ${s.getAreaLabel(aObj)}` : aid;
      const resHint = String(areaRes[aid] || "").trim();
      return `<span class="compass-focus-chip" ${resHint ? `title="${esc(s.L("Nguồn lực: ", "Resources: ") + resHint)}"` : ""}>★ ${esc(lbl)}</span>`;
    }).join("");

    const goalRowsHtml = displayGoals.slice(0, 6).map((g) => {
      const sgs = g.sub_goals || [];
      const done = sgs.filter((x) => x.completed).length;
      const pct = g.status === "completed" ? 100 : (sgs.length ? Math.round((done / sgs.length) * 100) : 0);
      const aObj = areas.find((a) => a.id === g.area);
      return `
        <div class="compass-goal-row">
          <div class="compass-goal-line1">
            <div class="compass-goal-main">
              <span class="compass-goal-icon">${esc(g.icon || "🎯")}</span>
              <span class="compass-goal-title">${esc(g.title)}</span>
            </div>
            <strong class="compass-goal-pct">${g.status === "completed" ? "✓ 100%" : `${pct}%`}</strong>
          </div>
          <div class="compass-goal-line2">
            ${aObj ? `<span class="compass-goal-area">${esc(aObj.icon)} ${esc(s.getAreaLabel(aObj))}</span>` : `<span class="compass-goal-area"></span>`}
            <div class="compass-prog-track"><div class="compass-prog-fill" style="width:${pct}%"></div></div>
          </div>
        </div>
      `;
    }).join("");

    const msRowsHtml = periodMilestones.slice(0, 6).map(({ sg, goal }) => {
      const tag = sg.horizon_type === "month" && sg.horizon_month
        ? (s.isEn() ? `M${sg.horizon_month}` : `Th${sg.horizon_month}`)
        : (sg.horizon_quarter ? `Q${sg.horizon_quarter}` : "");
      const titleLow = String(sg.title || "").trim().toLowerCase();
      const tagLow = tag.toLowerCase();
      const hasDupTag = Boolean(tag && (titleLow.startsWith(`${tagLow}:`) || titleLow.startsWith(`${tagLow} `) || titleLow.startsWith(`${tagLow}-`)));
      const metaPrefix = tag && !hasDupTag ? `${esc(tag)} · ` : "";
      return `
        <div class="compass-ms-row ${sg.completed ? "is-done" : ""}">
          <span class="compass-ms-title">${sg.completed ? "✓" : "○"} ${esc(sg.title)}</span>
          <span class="compass-ms-meta">${metaPrefix}${esc(goal.icon || "🎯")} ${esc(goal.title)}</span>
        </div>
      `;
    }).join("");

    return `
      <details class="compass-check-strip">
        <summary class="compass-check-summary">
          <div class="compass-check-top-line">
            <span class="compass-check-ns">${s.SVGS.compass} ${esc(T("revCompassLabel", `La bàn ${yr}:`, `${yr} Compass:`, yr))} <strong>${nsText ? `"${esc(nsText)}"` : esc(T("revCompassNoNorthStar", "Chưa đặt North Star", "No North Star set"))}</strong></span>
            <span class="compass-check-toggle">${esc(T("revCompassExpand", "Đối chiếu ▾", "Align ▾"))}</span>
          </div>
          ${focusChipsHtml ? `<div class="compass-focus-chips">${focusChipsHtml}</div>` : ""}
        </summary>
        <div class="compass-check-body">
          ${compassVision.subtitle ? `<div class="compass-check-sub">${esc(compassVision.subtitle)}</div>` : ""}
          ${goalRowsHtml ? `
            <div class="compass-sub-sec">
              <div class="compass-sub-hdr">${s.SVGS.target} ${esc(focusSet.size > 0 ? s.L(`Big Goals thuộc Lĩnh vực Trọng tâm (${yr})`, `Focus-Area Big Goals (${yr})`) : s.L(`Big Goals năm ${yr}`, `${yr} Big Goals`))}</div>
              <div class="compass-goal-list">${goalRowsHtml}</div>
            </div>
          ` : `<div class="compass-empty-hint">${esc(s.L(`Chưa có Big Goal năm ${yr}. Mở Bức Tranh Cuộc Đời để gieo mục tiêu.`, `No Big Goals for ${yr} yet. Open Life Canvas to seed your vision.`))}</div>`}
          ${msRowsHtml ? `
            <div class="compass-sub-sec">
              <div class="compass-sub-hdr">📍 ${esc(periodType === "month" ? s.L("Cột mốc trong Tháng / Quý", "Month / Quarter Milestones") : s.L(`Cột mốc Quý ${targetQ}`, `Q${targetQ} Milestones`))}</div>
              <div class="compass-ms-list">${msRowsHtml}</div>
            </div>
          ` : ""}
        </div>
      </details>
    `;
  }

  // -------------------------------------------------------------------------
  // Weekly 2-Step Ritual Stepper (Nhịp 1: Nhìn lại ↔ Nhịp 2: Lên Kế hoạch)
  // -------------------------------------------------------------------------
  function buildWeeklyStepperEl(root, periodKey, bundle) {
    const s = D();
    const esc = s.esc;
    const rev = bundle.review || {};
    const mwCount = countMustWins(rev);
    const nav = document.createElement("div");
    nav.className = "weekly-ritual-stepper";
    nav.setAttribute("role", "tablist");
    nav.innerHTML = `
      <button type="button" role="tab" aria-selected="${rState.weeklyStep === "review"}" class="weekly-step-btn ${rState.weeklyStep === "review" ? "active" : ""}" data-wstep="review">
        <span class="weekly-step-num">1</span>
        <span class="weekly-step-txt weekly-step-txt-full">${esc(T("revWeeklyStep1", `Nhìn lại Tuần (${periodKey})`, `Weekly Review (${periodKey})`, periodKey))}</span>
        <span class="weekly-step-txt weekly-step-txt-short">${esc(s.L("Nhìn lại", "Reflect"))}</span>
      </button>
      <button type="button" role="tab" aria-selected="${rState.weeklyStep === "plan"}" class="weekly-step-btn ${rState.weeklyStep === "plan" ? "active" : ""}" data-wstep="plan">
        <span class="weekly-step-num">2</span>
        <span class="weekly-step-txt weekly-step-txt-full">${esc(T("revWeeklyStep2", `Lên Kế hoạch trên Lịch (${bundle.next_key})`, `Plan on Calendar (${bundle.next_key})`, bundle.next_key))}</span>
        <span class="weekly-step-txt weekly-step-txt-short">${esc(s.L("Lên lịch", "Plan"))}</span>
        <span class="weekly-step-badge ${mwCount >= 3 ? "is-full" : ""}">${mwCount}/3</span>
      </button>
    `;
    nav.querySelectorAll("[data-wstep]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const target = btn.dataset.wstep;
        if (target === rState.weeklyStep) return;
        await flushReviewSave();
        rState.weeklyStep = target;
        renderPeriodicReview(root, "week", periodKey);
      });
    });
    return nav;
  }

  // -------------------------------------------------------------------------
  // Weekly Nhịp 2: Plan Next Week on Live 7-Day Time-Grid + Capacity Bar
  // -------------------------------------------------------------------------
  function renderWeeklyPlanningStep(root, periodKey, bundle) {
    const s = D();
    const esc = s.esc;
    const br = s.bridge();
    const appState = br?.getState?.() || {};
    const rev = bundle.review || {};
    const areas = s.getLifeAreas();
    const tasks = Array.isArray(appState.tasks) ? appState.tasks : [];
    const goals = Array.isArray(appState.goals) ? appState.goals : [];
    const archivedIds = br?.getArchivedListIdsSet ? br.getArchivedListIdsSet() : new Set();

    const nextKey = bundle.next_key;
    const nextStart = bundle.next_period_start_date;
    const nextEnd = addDaysIsoLocal(nextStart, 6);
    const nextYear = Number(String(nextKey || nextStart || "").slice(0, 4)) || Number(periodKey.slice(0, 4));
    const nextCompass = getCompassVisionForYear(bundle, nextYear, true);
    const focusIds = nextCompass.focus_areas || [];
    const focusSet = new Set(focusIds);
    const areaRes = nextCompass.area_resources || {};

    const taskById = new Map(tasks.map((t) => [t.id, t]));
    const goalById = new Map(goals.map((g) => [g.id, g]));
    const nextFocus = Array.isArray(rev.next_focus) ? rev.next_focus : [];

    // Partition next_focus: Khung 1 (Must-Win, incl. legacy untiered) vs Khung 2 (Maintenance)
    const mustWinEntries = [];
    const maintFocusEntries = [];
    nextFocus.forEach((it, idx) => {
      if (!it) return;
      if (it.tier === "maintenance") maintFocusEntries.push({ it, idx });
      else mustWinEntries.push({ it, idx });
    });

    const mustWinTaskIds = new Set(
      mustWinEntries.map(({ it }) => it.task_id).filter(Boolean)
    );

    const isTaskInNextWeek = (tk) => {
      if (!tk) return false;
      const d = tk.start_date || tk.end_date || tk.due_date || "";
      return Boolean(d && d >= nextStart && d <= nextEnd);
    };
    const isTaskScheduledInNextWeek = (tk) => Boolean(tk && tk.scheduled_time && isTaskInNextWeek(tk));

    // Active Goals & Quarter/Month Milestones for nextYear (Compass Box)
    const nextStartMonth = Number(nextStart.slice(5, 7)) || 1;
    const nextStartQuarter = Math.ceil(nextStartMonth / 3);
    const yearGoals = goals.filter(
      (g) => g && Number(g.year) === nextYear && g.status !== "archived" && g.status !== "deferred"
    );
    const sortedYearGoals = [...yearGoals].sort((a, b) => {
      const af = a.area && focusSet.has(a.area) ? 0 : 1;
      const bf = b.area && focusSet.has(b.area) ? 0 : 1;
      if (af !== bf) return af - bf;
      return (a.position || 0) - (b.position || 0);
    });

    const progressiveHabits = [];
    for (const g of sortedYearGoals) {
      for (const sg of (g.sub_goals || [])) {
        if (sg && sg.kind === "lifestyle" && !sg.completed) {
          progressiveHabits.push({ sg, goal: g });
        }
      }
    }

    // Resolve Coaching Prompts for weekly_plan
    const planPrompts = resolveScopedPrompts("weekly_plan", DEFAULT_WEEKLY_PLAN_PROMPTS);
    const mustWinPromptTxt = planPrompts.find((p) => p.id === "must_win")?.label || DEFAULT_WEEKLY_PLAN_PROMPTS[0][s.isEn() ? "en" : "vi"];
    const maintPromptTxt = planPrompts.find((p) => p.id === "maintenance")?.label || DEFAULT_WEEKLY_PLAN_PROMPTS[1][s.isEn() ? "en" : "vi"];

    // Khung 2 merged items: maintenance next_focus + next-week uncompleted tasks (deduped against Khung 1)
    const maintSeenTaskIds = new Set(mustWinTaskIds);
    const maintItems = [];
    for (const { it, idx } of maintFocusEntries) {
      const tk = it.task_id ? taskById.get(it.task_id) : null;
      if (it.task_id) maintSeenTaskIds.add(it.task_id);
      maintItems.push({ kind: "focus", it, idx, task: tk });
    }
    for (const tk of tasks) {
      if (!tk || tk.completed) continue;
      if (tk.list_id && archivedIds.has(tk.list_id)) continue;
      if (maintSeenTaskIds.has(tk.id)) continue;
      if (!isTaskInNextWeek(tk)) continue;
      maintSeenTaskIds.add(tk.id);
      maintItems.push({ kind: "task", task: tk });
    }
    const maintUnscheduled = maintItems.filter((x) => !isTaskScheduledInNextWeek(x.task));
    const maintScheduled = maintItems.filter((x) => isTaskScheduledInNextWeek(x.task));

    // Carryover backlog: uncompleted tasks with date <= bundle.end_date (not archived, not already in Khung 1/2)
    const backlogTasks = tasks.filter((tk) => {
      if (!tk || tk.completed) return false;
      if (tk.list_id && archivedIds.has(tk.list_id)) return false;
      if (maintSeenTaskIds.has(tk.id)) return false;
      const d = tk.end_date || tk.due_date || tk.start_date || "";
      return Boolean(d && d <= bundle.end_date);
    }).sort((a, b) => {
      const da = a.end_date || a.due_date || a.start_date || "";
      const db = b.end_date || b.due_date || b.start_date || "";
      return db.localeCompare(da);
    });

    // Compute Capacity Bar metrics across nextStart..nextEnd
    let mustWinMins = 0;
    let opsMins = 0;
    let extMins = 0;
    for (const tk of tasks) {
      if (!tk || (tk.list_id && archivedIds.has(tk.list_id))) continue;
      if (!isTaskScheduledInNextWeek(tk)) continue;
      const dur = tk.duration_minutes && tk.duration_minutes < 1440 ? Number(tk.duration_minutes) : 60;
      if (mustWinTaskIds.has(tk.id)) mustWinMins += dur;
      else opsMins += dur;
    }
    for (const ev of (appState.externalEvents || [])) {
      if (!ev || ev.all_day) continue;
      if (!ev.start_date || ev.start_date < nextStart || ev.start_date > nextEnd) continue;
      const sm = timeStrToMins(ev.start_time);
      let em = timeStrToMins(ev.end_time);
      if (sm === null) continue;
      if (em === null || em <= sm) em = Math.min(24 * 60, sm + 60);
      extMins += Math.max(15, em - sm);
    }

    const capHours = rState.weeklyCapacityHours || 40;
    const capMins = capHours * 60;
    const totalMins = mustWinMins + opsMins + extMins;
    const loadPct = capMins > 0 ? Math.round((totalMins / capMins) * 100) : 0;
    const freePct = Math.max(0, 100 - loadPct);
    const mwPctBar = capMins > 0 ? Math.min(100, (mustWinMins / capMins) * 100) : 0;
    const opsPctBar = capMins > 0 ? Math.min(Math.max(0, 100 - mwPctBar), (opsMins / capMins) * 100) : 0;
    const extPctBar = capMins > 0 ? Math.min(Math.max(0, 100 - mwPctBar - opsPctBar), (extMins / capMins) * 100) : 0;

    let capTone = "is-safe";
    let capMsg = s.isEn()
      ? `Locked ${formatHoursDecimal(totalMins)}h / ${capHours}h · ~${freePct}% safe breathing room`
      : `Đã khóa ${formatHoursDecimal(totalMins)}h / ${capHours}h · Còn ~${freePct}% khoảng thở an toàn`;
    if (loadPct > 85) {
      capTone = "is-over";
      capMsg = s.isEn()
        ? `Schedule is tight (${formatHoursDecimal(totalMins)}h / ${capHours}h) · Protect your 3 Must-Wins & trim secondary tasks`
        : `Lịch khá kín (${formatHoursDecimal(totalMins)}h / ${capHours}h) · Nên ưu tiên giữ 3 Must-Win, giản lược việc phụ`;
    } else if (loadPct > 70) {
      capTone = "is-warn";
      capMsg = s.isEn()
        ? `Locked ${formatHoursDecimal(totalMins)}h / ${capHours}h · Aim to keep ~30% buffer for surprises`
        : `Đã khóa ${formatHoursDecimal(totalMins)}h / ${capHours}h · Lưu ý chừa ~30% khoảng thở cho việc đột xuất`;
    }

    const selMwGoal = rState.planMustWinGoalId ? goalById.get(rState.planMustWinGoalId) : null;
    const selMwArea = rState.planMustWinAreaId ? areas.find((a) => a.id === rState.planMustWinAreaId) : null;
    const mwPickerLabel = selMwGoal
      ? `${selMwGoal.icon || "🎯"} ${selMwGoal.title}`
      : (selMwArea ? `${selMwArea.icon} ${selMwArea.name}` : T("wpPickGoalArea", "Goal / Lĩnh vực", "Goal / Area"));

    const formatScheduleChip = (tk) => {
      if (!tk || !isTaskScheduledInNextWeek(tk)) return "";
      const d = tk.start_date || tk.end_date || tk.due_date;
      const dur = tk.duration_minutes && tk.duration_minutes < 1440 ? Number(tk.duration_minutes) : 60;
      const durTxt = s.isEn() ? `${dur}m` : `${dur}p`;
      return `
        <span class="wp-sched-chip">
          <span>${CAL_SVG} ${esc(formatShortDayLabel(d))} ${esc(tk.scheduled_time)} · ${durTxt}</span>
          <button type="button" class="wp-unsched-btn" data-wp-unsched="${esc(tk.id)}" title="${esc(s.L("Tháo khỏi lưới giờ", "Remove from time-grid"))}">×</button>
        </span>
      `;
    };

    const renderGoalAreaPill = (it, tk) => {
      const gid = (tk && tk.goal_id) || it?.goal_id || null;
      const g = gid ? goalById.get(gid) : null;
      if (g) return `<span class="wp-meta-pill is-goal">${esc(g.icon || "🎯")} ${esc(g.title)}</span>`;
      const aid = it?.area_id || (g && g.area) || null;
      const a = aid ? areas.find((x) => x.id === aid) : null;
      if (a) return `<span class="wp-meta-pill">${esc(a.icon)} ${esc(s.getAreaLabel(a))}</span>`;
      return "";
    };

    // Early-period 1-tap "Jump to recently ended period" banner (Month / Quarter / Year)
    if (!rev.exists && bundle.prev_key && (periodType === "month" || periodType === "quarter" || periodType === "year")) {
      const todayIso = String(s.TODAY || "");
      const tYr = Number(todayIso.slice(0, 4)) || 0;
      const tMo = Number(todayIso.slice(5, 7)) || 0;
      const tDay = Number(todayIso.slice(8, 10)) || 0;
      const curMoKey = todayIso.slice(0, 7);
      const curQKey = `${tYr}-Q${Math.ceil(tMo / 3)}`;
      const isEarlyWindow =
        (periodType === "month" && periodKey === curMoKey && tDay <= 10) ||
        (periodType === "quarter" && periodKey === curQKey && ((tMo - 1) % 3 === 0) && tDay <= 15) ||
        (periodType === "year" && periodKey === String(tYr) && tMo === 1);
      if (isEarlyWindow) {
        const prevHdr = formatPeriodHeaderInfo(periodType, bundle.prev_key);
        const prevLabel = prevHdr?.title || bundle.prev_key;
        const recentBanner = document.createElement("div");
        recentBanner.className = "rev-recent-ended-banner";
        recentBanner.innerHTML = `
          <span>⏪ ${esc(s.L("Kỳ vừa khép lại:", "Recently ended:"))} <strong>${esc(prevLabel)}</strong></span>
          <button type="button" class="rev-recent-ended-btn" id="btn-rev-jump-recent">${esc(s.L("Mở tổng kết →", "Review now →"))}</button>
        `;
        root.appendChild(recentBanner);
        recentBanner.querySelector("#btn-rev-jump-recent")?.addEventListener("click", async () => {
          await flushReviewSave();
          s.state.reviewCursors[periodType] = bundle.prev_key;
          await s.loadAndRenderReflectionMode();
        });
      }
    }

    const split = document.createElement("div");
    split.className = "weekly-plan-split";

    // ---------------- LEFT TRAY ----------------
    const tray = document.createElement("aside");
    tray.className = "weekly-plan-tray";
    tray.innerHTML = `
      <!-- 0. Compass Box for nextYear (collapsed by default so Must-Win & Maintenance sit front and center) -->
      <details class="wp-compass-box">
        <summary class="wp-compass-summary">
          <div class="wp-compass-summary-main">
            <div class="wp-compass-ns-compact">${s.SVGS.compass} ${nextCompass.north_star ? `"${esc(nextCompass.north_star)}"` : `<span style="color:var(--text-muted);font-style:italic">${esc(s.L(`Chưa đặt North Star (${nextYear})`, `No North Star (${nextYear})`))}</span>`}</div>
            ${focusIds.length ? `
              <div class="wp-compass-focus-pills">
                ${focusIds.map((aid) => {
                  const aObj = areas.find((a) => a.id === aid);
                  const lbl = aObj ? `${aObj.icon || "★"} ${s.getAreaLabel(aObj)}` : aid;
                  const resTxt = String(areaRes[aid] || "").trim();
                  return `<span class="compass-focus-chip" ${resTxt ? `title="${esc(s.L("Nguồn lực hỗ trợ: ", "Supporting resources: ") + resTxt)}"` : ""}>★ ${esc(lbl)}</span>`;
                }).join("")}
              </div>
            ` : ""}
          </div>
          <span class="wp-compass-toggle-pill">${s.SVGS.target} ${esc(s.L(`Gắn từ Goals (${sortedYearGoals.length}) ▾`, `Link Goals (${sortedYearGoals.length}) ▾`))}</span>
        </summary>
        <div class="wp-compass-body">
          ${sortedYearGoals.length ? `
            <div class="wp-compass-goals">
              ${sortedYearGoals.slice(0, 12).map((g) => {
                const sgs = (g.sub_goals || []).filter((sg) => !sg.completed && (
                  (sg.horizon_type === "quarter" && Number(sg.horizon_quarter) === nextStartQuarter) ||
                  (sg.horizon_type === "month" && Number(sg.horizon_month) === nextStartMonth)
                ));
                const msText = sgs.slice(0, 2).map((sg) => sg.title).join(" · ");
                const isSelected = rState.planMustWinGoalId === g.id;
                return `
                  <div class="wp-compass-goal-item ${isSelected ? "is-picked" : ""}">
                    <div class="wp-compass-goal-info">
                      <div class="wp-compass-goal-name">${esc(g.icon || "🎯")} <strong>${esc(g.title)}</strong></div>
                      ${msText ? `<div class="wp-compass-goal-ms">📍 ${esc(msText)}</div>` : ""}
                    </div>
                    <button type="button" class="wp-goal-plus-btn" data-wp-pick-goal="${esc(g.id)}" data-wp-pick-area="${esc(g.area || "")}" title="${esc(s.L("Chọn mục tiêu này để tạo Must-Win", "Select this goal to create a Must-Win"))}">+ Must-Win</button>
                  </div>
                `;
              }).join("")}
            </div>
          ` : `<div class="wp-empty-hint">${esc(s.L(`Chưa có Goal năm ${nextYear}.`, `No ${nextYear} Goals yet.`))}</div>`}
          ${progressiveHabits.length ? `
            <div class="wp-compass-habits">
              <span class="wp-compass-habits-lbl">${s.SVGS.sprout} ${esc(s.L("Thói quen đang giữ:", "Active habits:"))}</span>
              ${progressiveHabits.slice(0, 4).map(({ sg }) => `<span class="wp-habit-pill">${esc(sg.title)}${sg.current_level ? ` · ${esc(sg.current_level)}` : ""}</span>`).join("")}
            </div>
          ` : ""}
        </div>
      </details>

      <!-- 1. Khung 1: 3 Must-Win Outcomes -->
      <section class="wp-section-card is-must-win">
        <div class="wp-sec-head">
          <div class="wp-sec-title-row">
            <span class="wp-sec-title">${s.SVGS.trophy} ${esc(T("wpMustWinTitle", "1. Ba Must-Win Outcomes", "1. Three Must-Win Outcomes"))}</span>
            <span class="wp-mw-count-badge ${mustWinEntries.length >= 3 ? "is-full" : ""}">${mustWinEntries.length}/3</span>
          </div>
          <button type="button" class="note-icon-btn" id="btn-wp-edit-prompts" title="${esc(s.L("Tùy chỉnh câu hỏi lập kế hoạch", "Customize planning prompts"))}">${s.SVGS.edit}</button>
        </div>
        <div class="wp-sec-prompt">${esc(mustWinPromptTxt)}</div>
        <div id="wp-prompt-editor-host"></div>

        <div class="wp-quick-add">
          <div class="wp-quick-add-row">
            <input id="wp-mustwin-nlp" class="goal-text-input" placeholder="${esc(T("wpMustWinPlaceholder", "Viết Must-Win (hỗ trợ NLP: VD Hoàn tất đề cương T3 9h 90p)...", "Add Must-Win (NLP supported: e.g. Finish outline Tue 9am 90m)..."))}" maxlength="260" />
            <button type="button" class="diary-btn primary wp-add-submit-btn" id="btn-wp-add-mustwin">+</button>
          </div>
          <div class="wp-quick-add-tools">
            <button type="button" class="fluent-select-btn wp-mini-select" id="btn-wp-mw-goal-pick">
              <span class="fluent-select-value">${esc(mwPickerLabel)}</span>${s.SVGS.chevronDown}
            </button>
            <button type="button" class="diary-btn wp-pick-existing-btn" id="btn-wp-pick-existing">+ ${esc(T("wpPickExistingBtn", "Chọn từ Task có sẵn", "Pick existing Task"))}</button>
          </div>
        </div>

        <div class="wp-card-list" id="wp-mustwin-list">
          ${mustWinEntries.length === 0
            ? `<div class="wp-empty-hint">${esc(T("wpMustWinEmpty", "Chưa chọn Must-Win nào. Bắt đầu từ 1–3 kết quả quan trọng nhất rồi kéo vào giờ vàng bên phải.", "No Must-Wins yet. Pick 1–3 pivotal outcomes and drag them into prime time slots."))}</div>`
            : mustWinEntries.map(({ it, idx }) => {
                const tk = it.task_id ? taskById.get(it.task_id) : null;
                const isDone = tk ? Boolean(tk.completed) : Boolean(it.completed);
                const isSched = isTaskScheduledInNextWeek(tk);
                const isSel = Boolean(tk && appState.selectedTaskId === tk.id);
                return `
                  <div class="wp-task-card is-must-win ${isDone ? "is-done" : ""} ${isSched ? "is-scheduled" : ""} ${isSel ? "is-selected" : ""}" ${tk ? `draggable="true" data-wp-drag-id="${esc(tk.id)}" data-wp-drag-tier="must_win"` : ""}>
                    <div class="wp-card-top">
                      <button type="button" class="task-checkbox ${isDone ? "checked" : ""}" data-wp-nf-chk="${idx}" style="width:17px;height:17px;flex-shrink:0"></button>
                      <button type="button" class="wp-card-title-btn" data-wp-open-task="${esc(tk ? tk.id : "")}">${esc(tk ? tk.title : it.text)}</button>
                      <div class="wp-card-acts">
                        <button type="button" class="wp-mini-act" data-wp-demote="${idx}" title="${esc(s.L("Chuyển xuống việc vận hành", "Move to Maintenance"))}">↓</button>
                        <button type="button" class="wp-mini-act danger" data-wp-remove="${idx}" title="${esc(s.L("Gỡ khỏi Must-Win", "Remove from Must-Win"))}">×</button>
                      </div>
                    </div>
                    <div class="wp-card-meta">
                      ${renderGoalAreaPill(it, tk)}
                      ${isSched
                        ? formatScheduleChip(tk)
                        : (tk ? `<button type="button" class="wp-touch-sched-btn" data-wp-touch-sched="${esc(tk.id)}">${CAL_SVG} ${esc(s.L("Chọn ngày/giờ", "Schedule"))}</button><span class="wp-drag-hint">⇢ ${esc(T("wpDragPrimeHint", "Kéo vào khung giờ ưu tiên", "Drag into prime time slot"))}</span>` : "")}
                    </div>
                  </div>
                `;
              }).join("")}
        </div>
      </section>

      <!-- 2. Khung 2: Maintenance & Running the Wheels -->
      <section class="wp-section-card is-maintenance">
        <div class="wp-sec-head">
          <span class="wp-sec-title">${s.SVGS.sliders} ${esc(T("wpMaintTitle", "2. Việc giữ bánh xe chạy", "2. Keep the Wheels Turning"))}</span>
          <span class="wp-count-pill">${maintItems.length}</span>
        </div>
        <div class="wp-sec-prompt">${esc(maintPromptTxt)}</div>

        <div class="wp-quick-add">
          <div class="wp-quick-add-row">
            <input id="wp-maint-nlp" class="goal-text-input" placeholder="${esc(T("wpMaintPlaceholder", "Thêm việc vận hành tuần tới (NLP)...", "Add next-week operational task (NLP)..."))}" maxlength="260" />
            <button type="button" class="diary-btn wp-add-submit-btn" id="btn-wp-add-maint">+</button>
          </div>
        </div>

        <div class="wp-card-list">
          ${maintUnscheduled.length === 0 && maintScheduled.length === 0
            ? `<div class="wp-empty-hint">${esc(s.L("Chưa có việc vận hành nào trong tuần tới.", "No operational tasks scheduled for next week yet."))}</div>`
            : maintUnscheduled.map((entry) => {
                const tk = entry.task;
                const it = entry.it || null;
                const isDone = tk ? Boolean(tk.completed) : Boolean(it && it.completed);
                const isSel = Boolean(tk && appState.selectedTaskId === tk.id);
                return `
                  <div class="wp-task-card is-maint ${isDone ? "is-done" : ""} ${isSel ? "is-selected" : ""}" ${tk ? `draggable="true" data-wp-drag-id="${esc(tk.id)}" data-wp-drag-tier="maintenance"` : ""}>
                    <div class="wp-card-top">
                      <button type="button" class="task-checkbox ${isDone ? "checked" : ""}" ${entry.kind === "focus" ? `data-wp-nf-chk="${entry.idx}"` : `data-wp-tk-chk="${esc(tk.id)}"`} style="width:16px;height:16px;flex-shrink:0"></button>
                      <button type="button" class="wp-card-title-btn" data-wp-open-task="${esc(tk ? tk.id : "")}">${esc(tk ? tk.title : it.text)}</button>
                      <div class="wp-card-acts">
                        ${tk ? `<button type="button" class="wp-mini-act" data-wp-promote-task="${esc(tk.id)}" ${entry.kind === "focus" ? `data-wp-promote-idx="${entry.idx}"` : ""} title="${esc(s.L("Nâng lên Must-Win", "Promote to Must-Win"))}">↑</button>` : ""}
                        ${entry.kind === "focus" ? `<button type="button" class="wp-mini-act danger" data-wp-remove="${entry.idx}" title="${esc(s.L("Gỡ bỏ", "Remove"))}">×</button>` : ""}
                      </div>
                    </div>
                    <div class="wp-card-meta">
                      ${renderGoalAreaPill(it, tk)}
                      ${tk ? `<button type="button" class="wp-touch-sched-btn" data-wp-touch-sched="${esc(tk.id)}">${CAL_SVG} ${esc(s.L("Chọn ngày/giờ", "Schedule"))}</button><span class="wp-drag-hint">⇢ ${esc(s.L("Kéo vào khung giờ trống", "Drag to open slot"))}</span>` : ""}
                    </div>
                  </div>
                `;
              }).join("")}
        </div>

        ${maintScheduled.length ? `
          <details class="wp-sub-disclosure">
            <summary>${CAL_SVG} ${esc(s.L(`Đã xếp giờ trên lịch (${maintScheduled.length})`, `Scheduled on grid (${maintScheduled.length})`))}</summary>
            <div class="wp-card-list" style="margin-top:6px">
              ${maintScheduled.map((entry) => {
                const tk = entry.task;
                const it = entry.it || null;
                const isDone = Boolean(tk && tk.completed);
                const isSel = Boolean(tk && appState.selectedTaskId === tk.id);
                return `
                  <div class="wp-task-card is-maint is-scheduled ${isDone ? "is-done" : ""} ${isSel ? "is-selected" : ""}" draggable="true" data-wp-drag-id="${esc(tk.id)}" data-wp-drag-tier="maintenance">
                    <div class="wp-card-top">
                      <button type="button" class="task-checkbox ${isDone ? "checked" : ""}" ${entry.kind === "focus" ? `data-wp-nf-chk="${entry.idx}"` : `data-wp-tk-chk="${esc(tk.id)}"`} style="width:16px;height:16px;flex-shrink:0"></button>
                      <button type="button" class="wp-card-title-btn" data-wp-open-task="${esc(tk.id)}">${esc(tk.title)}</button>
                      <div class="wp-card-acts">
                        <button type="button" class="wp-mini-act" data-wp-promote-task="${esc(tk.id)}" ${entry.kind === "focus" ? `data-wp-promote-idx="${entry.idx}"` : ""} title="${esc(s.L("Nâng lên Must-Win", "Promote to Must-Win"))}">↑</button>
                      </div>
                    </div>
                    <div class="wp-card-meta">
                      ${renderGoalAreaPill(it, tk)}
                      ${formatScheduleChip(tk)}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </details>
        ` : ""}

        ${backlogTasks.length ? `
          <details class="wp-sub-disclosure is-backlog">
            <summary>↪ ${esc(T("wpBacklogTitle", `Tồn đọng chưa xong từ tuần này (${backlogTasks.length})`, `Unfinished carryover from this week (${backlogTasks.length})`, backlogTasks.length))}</summary>
            <div class="wp-card-list" style="margin-top:6px">
              ${backlogTasks.slice(0, 25).map((tk) => {
                const refD = tk.end_date || tk.due_date || tk.start_date || "";
                return `
                  <div class="wp-task-card is-backlog" draggable="true" data-wp-drag-id="${esc(tk.id)}" data-wp-drag-tier="maintenance">
                    <div class="wp-card-top">
                      <button type="button" class="wp-card-title-btn" data-wp-open-task="${esc(tk.id)}">${esc(tk.title)}</button>
                      <button type="button" class="wp-carry-btn" data-wp-carry="${esc(tk.id)}" title="${esc(s.L("Chuyển ngày sang đầu tuần tới", "Move date to start of next week"))}">↪ ${esc(s.L("Sang tuần tới", "Next week"))}</button>
                    </div>
                    <div class="wp-card-meta">
                      ${refD ? `<span class="wp-meta-pill is-overdue">${esc(formatDDMM(refD))}</span>` : ""}
                      <span class="wp-drag-hint">⇢ ${esc(s.L("Kéo thẳng lên lịch tuần tới", "Drag directly onto next week"))}</span>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </details>
        ` : ""}
      </section>
    `;

    // ---------------- RIGHT COLUMN: Capacity Bar + 7-Day Time-Grid ----------------
    const isMobilePlan = window.innerWidth <= 768;
    const showPlanGrid = !isMobilePlan || Boolean(rState.mobilePlanGridOpen);
    const calCol = document.createElement("section");
    calCol.className = "weekly-plan-cal-col" + (showPlanGrid ? " is-grid-open" : " is-grid-collapsed");
    calCol.innerHTML = `
      <div class="weekly-capacity-bar ${capTone}">
        <div class="wp-cap-top">
          <div class="wp-cap-msg">${esc(capMsg)}</div>
          <div class="wp-cap-controls">
            <span class="wp-cap-legend"><i class="wp-dot-mw"></i> Must-Win ${formatHoursDecimal(mustWinMins)}h</span>
            <span class="wp-cap-legend"><i class="wp-dot-ops"></i> ${esc(s.L("Vận hành", "Ops"))} ${formatHoursDecimal(opsMins)}h</span>
            <span class="wp-cap-legend"><i class="wp-dot-ext"></i> ${esc(s.L("Họp .ics", "Meetings"))} ${formatHoursDecimal(extMins)}h</span>
            <button type="button" class="fluent-select-btn wp-cap-select" id="btn-wp-cap-hours">
              <span class="fluent-select-value">${esc(s.L(`Quỹ tuần: ${capHours}h`, `Budget: ${capHours}h`))}</span>${s.SVGS.chevronDown}
            </button>
          </div>
        </div>
        <div class="wp-cap-track" role="progressbar" aria-valuenow="${Math.min(100, loadPct)}" aria-valuemin="0" aria-valuemax="100">
          <span class="wp-cap-seg is-mw" style="width:${mwPctBar.toFixed(1)}%"></span>
          <span class="wp-cap-seg is-ops" style="width:${opsPctBar.toFixed(1)}%"></span>
          <span class="wp-cap-seg is-ext" style="width:${extPctBar.toFixed(1)}%"></span>
          <span class="wp-cap-buffer-mark" title="${esc(s.L("Ngưỡng ~70% (chừa 30% khoảng thở)", "~70% threshold (30% buffer)"))}"></span>
        </div>
      </div>
      <button type="button" class="wp-mobile-grid-toggle" id="btn-wp-toggle-grid" aria-expanded="${showPlanGrid ? "true" : "false"}">
        <span>${s.SVGS.reviewWeek}</span>
        <span>${esc(showPlanGrid ? T("mobileWpHideGrid", "Thu gọn lưới lịch 7 ngày", "Hide 7-day calendar grid") : T("mobileWpShowGrid", "Xem lưới lịch 7 ngày", "Show 7-day calendar grid"))}</span>
        <span class="wp-mobile-grid-chev">${s.SVGS.chevronDown}</span>
      </button>
      <div class="wp-timegrid-host ${showPlanGrid ? "" : "hidden"}" id="wp-timegrid-host"></div>
    `;

    split.append(tray, calCol);
    root.appendChild(split);

    // Restore & track tray scrollTop
    tray.scrollTop = rState.planTrayScrollTop || 0;
    tray.addEventListener("scroll", () => {
      rState.planTrayScrollTop = tray.scrollTop;
    }, { passive: true });

    const rerenderPlan = () => {
      if (rState.periodType === "week" && rState.periodKey === periodKey && rState.weeklyStep === "plan") {
        renderPeriodicReview(root, "week", periodKey);
      }
    };

    // Prompt editor for weekly_plan
    if (rState.planPromptEditorOpen) {
      mountCoachingPromptEditor(tray.querySelector("#wp-prompt-editor-host"), {
        scope: "weekly_plan",
        defaults: DEFAULT_WEEKLY_PLAN_PROMPTS,
        title: s.L("Tùy chỉnh câu hỏi Lên Kế hoạch Tuần", "Customize Weekly Planning Prompts"),
        allowHide: false,
        onClose: () => {
          rState.planPromptEditorOpen = false;
          rerenderPlan();
        },
        onSaved: () => {
          rState.planPromptEditorOpen = false;
          rerenderPlan();
        }
      });
    }
    tray.querySelector("#btn-wp-edit-prompts")?.addEventListener("click", () => {
      rState.planPromptEditorOpen = !rState.planPromptEditorOpen;
      rerenderPlan();
    });

    // Compass Goal "+ Must-Win" button
    tray.querySelectorAll("[data-wp-pick-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rState.planMustWinGoalId = btn.dataset.wpPickGoal || "";
        rState.planMustWinAreaId = btn.dataset.wpPickArea || "";
        rerenderPlan();
        setTimeout(() => {
          const inp = document.getElementById("wp-mustwin-nlp");
          if (inp) {
            inp.focus();
            inp.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        }, 20);
      });
    });

    // Goal / Area picker for Must-Win quick-add
    tray.querySelector("#btn-wp-mw-goal-pick")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const opts = [
        { value: "none", label: s.L("Không gắn Goal / Lĩnh vực", "No Goal / Area") },
        ...sortedYearGoals.map((g) => ({
          value: `goal:${g.id}`,
          icon: g.icon || "🎯",
          label: `${g.title} (${nextYear})`
        })),
        ...areas.map((a) => ({
          value: `area:${a.id}`,
          icon: a.icon,
          label: a.name,
          color: s.getAreaColor(a)
        }))
      ];
      const curVal = rState.planMustWinGoalId
        ? `goal:${rState.planMustWinGoalId}`
        : (rState.planMustWinAreaId ? `area:${rState.planMustWinAreaId}` : "none");
      s.openCustomSelect(e.currentTarget, {
        value: curVal,
        options: opts,
        onSelect: (v) => {
          if (v === "none") {
            rState.planMustWinGoalId = "";
            rState.planMustWinAreaId = "";
          } else if (v.startsWith("goal:")) {
            const gid = v.slice(5);
            const gObj = goalById.get(gid);
            rState.planMustWinGoalId = gid;
            rState.planMustWinAreaId = gObj?.area || "";
          } else if (v.startsWith("area:")) {
            rState.planMustWinGoalId = "";
            rState.planMustWinAreaId = v.slice(5);
          }
          rerenderPlan();
        }
      });
    });

    // Pick existing uncompleted Task to promote into Must-Win
    tray.querySelector("#btn-wp-pick-existing")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const candidates = tasks.filter((tk) => {
        if (!tk || tk.completed) return false;
        if (tk.list_id && archivedIds.has(tk.list_id)) return false;
        if (mustWinTaskIds.has(tk.id)) return false;
        return true;
      }).slice(0, 40);
      if (candidates.length === 0) {
        s.showToast(s.L("Không còn tác vụ chưa hoàn thành nào để chọn.", "No available uncompleted tasks to pick."));
        return;
      }
      s.openCustomSelect(e.currentTarget, {
        value: "",
        options: candidates.map((tk) => {
          const d = tk.start_date || tk.end_date || tk.due_date || "";
          return {
            value: tk.id,
            icon: tk.important ? "⭐" : "○",
            label: d ? `${tk.title} (${formatDDMM(d)})` : tk.title
          };
        }),
        onSelect: async (tid) => {
          const tk = taskById.get(tid);
          if (!tk) return;
          rev.next_focus = rev.next_focus || [];
          const existIdx = rev.next_focus.findIndex((x) => x.task_id === tid);
          const gObj = tk.goal_id ? goalById.get(tk.goal_id) : null;
          if (existIdx >= 0) {
            rev.next_focus[existIdx].tier = "must_win";
            if (tk.goal_id) rev.next_focus[existIdx].goal_id = tk.goal_id;
          } else {
            rev.next_focus.push({
              id: `tf-${tk.id}`,
              text: tk.title,
              task_id: tk.id,
              area_id: gObj?.area || null,
              goal_id: tk.goal_id || null,
              tier: "must_win",
              completed: Boolean(tk.completed),
              task_exists: true
            });
          }
          // Ensure date is in next week if task has no date yet
          if (!tk.start_date && !tk.end_date && !tk.due_date) {
            await br?.updateTask?.(tk.id, {
              start_date: nextStart,
              end_date: nextStart,
              due_date: nextStart,
              important: true
            });
          }
          rState.dirtyKey = `week:${periodKey}`;
          await flushReviewSave();
          rerenderPlan();
          s.showToast(s.L(`🏆 Đã nâng "${tk.title}" thành Must-Win!`, `🏆 Promoted "${tk.title}" to Must-Win!`));
        }
      });
    });

    // Helper: create real Task via NLP + add to next_focus with specified tier
    const createTieredWeeklyTask = async (inputEl, tier) => {
      const raw = inputEl?.value.trim();
      if (!raw) return;
      const lists = appState.lists || [];
      const parsed = window.TodoNLP
        ? window.TodoNLP.parse(raw, { lang: s.isEn() ? "en" : "vi", lists, today: s.TODAY })
        : null;

      const startDate = parsed?.startDate || nextStart;
      const endDate = parsed?.endDate || parsed?.dueDate || startDate;
      const goalId = tier === "must_win"
        ? (rState.planMustWinGoalId || (rState.planMustWinAreaId ? (sortedYearGoals.find((g) => g.area === rState.planMustWinAreaId)?.id || null) : null))
        : null;
      const areaId = tier === "must_win"
        ? (rState.planMustWinAreaId || (goalId && goalById.get(goalId)?.area) || null)
        : null;
      const hasExplicitPriority = Boolean(parsed && parsed.priority && parsed.priority !== "none");

      const taskPayload = {
        title: (parsed?.cleanTitle || raw).trim() || raw,
        list_id: parsed?.listId || null,
        priority: hasExplicitPriority ? parsed.priority : (tier === "must_win" ? "high" : "none"),
        important: hasExplicitPriority ? parsed.priority === "high" : (tier === "must_win"),
        start_date: startDate,
        end_date: endDate,
        due_date: endDate,
        deadline: parsed?.deadline || null,
        duration_minutes: parsed?.durationMinutes || null,
        scheduled_time: parsed?.scheduledTime || null,
        recurrence: parsed?.recurrence || null,
        goal_id: goalId
      };

      try {
        const createdTask = await s.diaryApi("/api/tasks", {
          method: "POST",
          body: JSON.stringify(taskPayload)
        });
        br?.upsertTaskLocal?.(createdTask);
        rev.next_focus = rev.next_focus || [];
        rev.next_focus.push({
          id: `tf-${createdTask.id}`,
          text: createdTask.title,
          task_id: createdTask.id,
          area_id: areaId,
          goal_id: goalId,
          tier,
          completed: false,
          task_exists: true
        });
        if (inputEl) inputEl.value = "";
        rState.dirtyKey = `week:${periodKey}`;
        await flushReviewSave();
        await br?.loadBootstrap?.();
        rerenderPlan();
        s.showToast(
          tier === "must_win"
            ? s.L(`🏆 Đã thêm Must-Win: "${createdTask.title}"`, `🏆 Added Must-Win: "${createdTask.title}"`)
            : s.L(`✓ Đã thêm việc vận hành: "${createdTask.title}"`, `✓ Added operational task: "${createdTask.title}"`)
        );
      } catch (err) {
        s.showToast(err.message, true);
      }
    };

    const mwInp = tray.querySelector("#wp-mustwin-nlp");
    tray.querySelector("#btn-wp-add-mustwin")?.addEventListener("click", () => createTieredWeeklyTask(mwInp, "must_win"));
    mwInp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        createTieredWeeklyTask(mwInp, "must_win");
      }
    });

    const mtInp = tray.querySelector("#wp-maint-nlp");
    tray.querySelector("#btn-wp-add-maint")?.addEventListener("click", () => createTieredWeeklyTask(mtInp, "maintenance"));
    mtInp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        createTieredWeeklyTask(mtInp, "maintenance");
      }
    });

    // Drag start on every draggable card (strictly real task UUID, never "tf-" prefix)
    tray.querySelectorAll("[data-wp-drag-id]").forEach((card) => {
      card.querySelectorAll("button, a, input").forEach((child) => {
        child.setAttribute("draggable", "false");
      });
      card.addEventListener("dragstart", (e) => {
        const rawTid = String(card.dataset.wpDragId || "").trim();
        const tid = rawTid.startsWith("tf-") ? rawTid.slice(3) : rawTid;
        if (!tid || !taskById.has(tid)) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", JSON.stringify({ id: tid, kind: "timeblock" }));
      });
    });

    // Open task in #detail-panel
    tray.querySelectorAll("[data-wp-open-task]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.wpOpenTask;
        if (tid && br?.selectTask) br.selectTask(tid);
      });
    });

    // Touch-friendly quick Date + Time schedule popover for Must-Win / Maintenance cards
    tray.querySelectorAll("[data-wp-touch-sched]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const tid = btn.dataset.wpTouchSched;
        const tk = taskById.get(tid);
        if (!tk) return;
        const weekDays = Array.from({ length: 7 }, (_, i) => addDaysIsoLocal(nextStart, i));
        const defDate = (tk.start_date && tk.start_date >= nextStart && tk.start_date <= nextEnd) ? tk.start_date : nextStart;
        const defTime = tk.scheduled_time || "09:00";
        const pop = document.createElement("div");
        pop.style.cssText = "display:flex;flex-direction:column;gap:8px;min-width:210px";
        pop.innerHTML = `
          <div style="font-size:12px;font-weight:700;color:var(--text-primary)">${CAL_SVG} ${esc(s.L("Đặt lịch tuần tới", "Schedule next week"))}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">
            ${weekDays.map((wd) => `<button type="button" class="diary-btn ${wd === defDate ? "primary" : ""}" data-qs-day="${wd}" style="padding:3px 7px;font-size:11.5px">${esc(formatShortDayLabel(wd))}</button>`).join("")}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <input type="time" class="goal-text-input" data-qs-time value="${esc(defTime)}" style="flex:1;padding:5px 8px;font-size:12.5px" />
            <button type="button" class="diary-btn primary" data-qs-save style="padding:5px 11px;font-size:12px">${esc(s.L("Lưu", "Save"))}</button>
          </div>
        `;
        let pickedDay = defDate;
        pop.querySelectorAll("[data-qs-day]").forEach((dBtn) => {
          dBtn.addEventListener("click", () => {
            pickedDay = dBtn.dataset.qsDay;
            pop.querySelectorAll("[data-qs-day]").forEach((b) => b.classList.toggle("primary", b === dBtn));
          });
        });
        pop.querySelector("[data-qs-save]").addEventListener("click", async () => {
          const tm = pop.querySelector("[data-qs-time]").value || "09:00";
          s.closePortal();
          await br?.updateTask?.(tid, {
            start_date: pickedDay,
            end_date: pickedDay,
            due_date: pickedDay,
            scheduled_time: tm,
            duration_minutes: tk.duration_minutes || 60
          });
          rerenderPlan();
        });
        s.openPortal(btn, pop);
      });
    });

    // Unschedule from grid (scheduled_time: null)
    tray.querySelectorAll("[data-wp-unsched]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const tid = btn.dataset.wpUnsched;
        if (!tid) return;
        await br?.updateTask?.(tid, { scheduled_time: null });
        rerenderPlan();
      });
    });

    // Checkboxes on focus items & standalone next-week tasks
    tray.querySelectorAll("[data-wp-nf-chk]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const item = nextFocus[Number(btn.dataset.wpNfChk)];
        if (!item) return;
        const nextDone = !item.completed;
        item.completed = nextDone;
        if (nextDone) br?.playCompleteSound?.();
        if (item.task_id) {
          await br?.updateTask?.(item.task_id, { completed: nextDone });
        }
        rState.dirtyKey = `week:${periodKey}`;
        await flushReviewSave();
        rerenderPlan();
      });
    });
    tray.querySelectorAll("[data-wp-tk-chk]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const tk = taskById.get(btn.dataset.wpTkChk);
        if (!tk) return;
        await br?.toggleTaskCompleted?.(tk, btn);
        rerenderPlan();
      });
    });

    // Demote Must-Win -> Maintenance
    tray.querySelectorAll("[data-wp-demote]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const item = nextFocus[Number(btn.dataset.wpDemote)];
        if (!item) return;
        item.tier = "maintenance";
        rState.dirtyKey = `week:${periodKey}`;
        await flushReviewSave();
        rerenderPlan();
      });
    });

    // Promote Maintenance / next-week Task -> Must-Win
    tray.querySelectorAll("[data-wp-promote-task]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const tid = btn.dataset.wpPromoteTask;
        const pIdx = btn.dataset.wpPromoteIdx;
        const tk = taskById.get(tid);
        rev.next_focus = rev.next_focus || [];
        if (pIdx !== undefined && pIdx !== "" && rev.next_focus[Number(pIdx)]) {
          rev.next_focus[Number(pIdx)].tier = "must_win";
        } else if (tk) {
          const gObj = tk.goal_id ? goalById.get(tk.goal_id) : null;
          rev.next_focus.push({
            id: `tf-${tk.id}`,
            text: tk.title,
            task_id: tk.id,
            area_id: gObj?.area || null,
            goal_id: tk.goal_id || null,
            tier: "must_win",
            completed: Boolean(tk.completed),
            task_exists: true
          });
        }
        rState.dirtyKey = `week:${periodKey}`;
        await flushReviewSave();
        rerenderPlan();
      });
    });

    // Remove focus entry
    tray.querySelectorAll("[data-wp-remove]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.wpRemove);
        rev.next_focus.splice(idx, 1);
        rState.dirtyKey = `week:${periodKey}`;
        await flushReviewSave();
        rerenderPlan();
      });
    });

    // 1-click Carryover backlog task to next week
    tray.querySelectorAll("[data-wp-carry]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const tid = btn.dataset.wpCarry;
        if (!tid) return;
        await br?.updateTask?.(tid, {
          start_date: nextStart,
          end_date: nextStart,
          due_date: nextStart
        });
        rerenderPlan();
        s.showToast(s.L("↪ Đã đưa việc sang tuần tới!", "↪ Moved task to next week!"));
      });
    });

    // Weekly capacity hours custom popover (0 native <select>)
    calCol.querySelector("#btn-wp-cap-hours")?.addEventListener("click", (e) => {
      e.stopPropagation();
      s.openCustomSelect(e.currentTarget, {
        value: String(capHours),
        options: CAPACITY_HOUR_OPTIONS.map((h) => ({
          value: String(h),
          label: s.L(`${h} giờ / tuần`, `${h} hours / week`)
        })),
        onSelect: (v) => {
          rState.weeklyCapacityHours = saveWeeklyCapacityHours(Number(v));
          rerenderPlan();
        }
      });
    });

    // Mobile collapsible 7-day Time-Grid toggle
    const mountGridNow = () => {
      const gridHost = calCol.querySelector("#wp-timegrid-host");
      if (gridHost && br?.mountWeeklyPlanTimeGrid) {
        br.mountWeeklyPlanTimeGrid(gridHost, {
          weekStartIso: nextStart,
          mustWinTaskIds,
          onAfterMutate: () => {
            rerenderPlan();
          }
        });
      }
    };

    const toggleGridBtn = calCol.querySelector("#btn-wp-toggle-grid");
    if (toggleGridBtn) {
      toggleGridBtn.addEventListener("click", () => {
        rState.mobilePlanGridOpen = !rState.mobilePlanGridOpen;
        const gridHost = calCol.querySelector("#wp-timegrid-host");
        const isOpen = Boolean(rState.mobilePlanGridOpen);
        calCol.classList.toggle("is-grid-open", isOpen);
        calCol.classList.toggle("is-grid-collapsed", !isOpen);
        toggleGridBtn.setAttribute("aria-expanded", String(isOpen));
        const lblSpan = toggleGridBtn.querySelector("span:nth-child(2)");
        if (lblSpan) {
          lblSpan.textContent = isOpen
            ? T("mobileWpHideGrid", "Thu gọn lưới lịch 7 ngày", "Hide 7-day calendar grid")
            : T("mobileWpShowGrid", "Xem lưới lịch 7 ngày", "Show 7-day calendar grid");
        }
        if (gridHost) {
          gridHost.classList.toggle("hidden", !isOpen);
          if (isOpen && !gridHost.childElementCount) {
            mountGridNow();
          }
        }
      });
    }

    // Mount live 7-day Time-Grid immediately on Desktop (or when expanded on Mobile)
    if (showPlanGrid) {
      mountGridNow();
    }
  }

  // -------------------------------------------------------------------------
  // Main 2-Column Cascading Periodic Review Renderer
  // -------------------------------------------------------------------------
  function buildAlignmentMirrorHtml(bundle, periodYear, areas) {
    const s = D();
    const esc = s.esc;
    const am = bundle.alignment_mirror || (bundle.execution_summary && bundle.execution_summary.alignment_mirror);
    if (!am) return "";
    const total = Number(am.total_actions || 0);
    const isMin = am.basis === "minutes";
    const fmtVal = (mins, acts) => {
      if (isMin) {
        const h = Math.round((Number(mins || 0) / 60) * 10) / 10;
        return s.L(`${h}h`, `${h}h`);
      }
      return s.L(`${acts || 0} hĐ`, `${acts || 0} acts`);
    };
    const year = Number(am.year) || periodYear;
    const canvasLink = am.has_explicit_focus_areas === false
      ? `<button type="button" class="am-canvas-link" data-am-open-canvas="${year}">${esc(s.L(`Chọn 3 Lĩnh vực Trọng tâm năm ${year} →`, `Pick 3 Focus Areas for ${year} →`))}</button>`
      : "";
    if (total === 0) {
      return `
        <div class="alignment-mirror-card">
          <div class="am-head"><span class="am-title">${s.SVGS.mirror} ${esc(s.L("Gương soi quỹ đạo BTCĐ", "Life Canvas Alignment Mirror"))}</span></div>
          <div class="am-empty">${esc(s.L("Chưa có hoạt động hoàn thành được ghi nhận trong kỳ này.", "No completed activities recorded in this period yet."))}</div>
          ${canvasLink}
        </div>
      `;
    }
    const fp = Number(am.focus_pct || 0);
    const mp = Number(am.maintenance_pct || 0);
    const up = Number(am.unlinked_pct || 0);
    const chips = (am.by_focus_area || []).map((fa) => {
      const aObj = (areas || []).find((a) => a.id === fa.area_id);
      const nm = aObj ? s.getAreaLabel(aObj) : (fa.name || fa.area_id);
      const ic = (aObj && aObj.icon) || fa.icon || "🎯";
      const empty = Number(fa.actions || 0) === 0;
      const val = isMin && Number(fa.minutes || 0) > 0 ? fmtVal(fa.minutes, fa.actions) : s.L(`${fa.actions || 0} hĐ`, `${fa.actions || 0} acts`);
      return `<span class="am-chip${empty ? " is-empty" : ""}" title="${esc(nm)}">${esc(ic)} <span class="am-chip-name">${esc(nm)}</span> · ${esc(val)}</span>`;
    }).join("");
    return `
      <div class="alignment-mirror-card">
        <div class="am-head">
          <span class="am-title">${s.SVGS.mirror} ${esc(s.L("Gương soi quỹ đạo BTCĐ", "Life Canvas Alignment Mirror"))}</span>
          <span class="am-main">★ ${esc(s.L("Trọng tâm", "Focus"))} ${fp}%</span>
        </div>
        <div class="am-bar" role="img" aria-label="${esc(s.L(`Trọng tâm ${fp}%, Duy trì ${mp}%, Vận hành khác ${up}%`, `Focus ${fp}%, Maintenance ${mp}%, Other ${up}%`))}">
          ${fp ? `<span class="am-seg am-seg-focus" style="width:${fp}%"></span>` : ""}
          ${mp ? `<span class="am-seg am-seg-maint" style="width:${mp}%"></span>` : ""}
          ${up ? `<span class="am-seg am-seg-other" style="width:${up}%"></span>` : ""}
        </div>
        <div class="am-legend">
          <span><i class="am-dot am-seg-focus"></i>★ ${esc(fmtVal(am.focus_minutes, am.focus_actions))}</span>
          <span><i class="am-dot am-seg-maint"></i>${s.SVGS.shield} ${esc(s.L("Duy trì", "Maint."))} ${esc(fmtVal(am.maintenance_minutes, am.maintenance_actions))}</span>
          <span><i class="am-dot am-seg-other"></i>⚪ ${esc(s.L("Khác", "Other"))} ${esc(fmtVal(am.unlinked_minutes, am.unlinked_actions))}</span>
          <span class="am-basis">${esc(isMin ? s.L("theo phút", "by minutes") : s.L("theo hành động", "by actions"))}</span>
        </div>
        ${chips ? `<div class="am-chips">${chips}</div>` : ""}
        ${canvasLink}
      </div>
    `;
  }

  function renderPeriodicReview(root, periodType, periodKey) {
    const s = D();
    const esc = s.esc;
    const bundle = rState.bundle;
    rState.planRootRef = root;
    if (!bundle || bundle.period_type !== periodType || bundle.period_key !== periodKey) {
      syncWeeklyPlanningChrome(root, false);
      root.innerHTML = `<div class="diary-card" style="color:var(--text-muted);font-size:13.5px">${esc(s.L("Đang tải dữ liệu tổng kết...", "Loading review..."))}</div>`;
      return;
    }

    root.innerHTML = "";

    // Weekly 2-Step Ritual Stepper
    if (periodType === "week") {
      root.appendChild(buildWeeklyStepperEl(root, periodKey, bundle));
      if (rState.weeklyStep === "plan") {
        syncWeeklyPlanningChrome(root, true);
        renderWeeklyPlanningStep(root, periodKey, bundle);
        return;
      }
    }
    syncWeeklyPlanningChrome(root, false);

    const rev = bundle.review;
    const areas = s.getLifeAreas();
    const periodYear = Number(String(periodKey).slice(0, 4)) || new Date().getFullYear();
    const compassVision = (periodType === "week" || periodType === "month" || periodType === "quarter")
      ? getCompassVisionForYear(bundle, periodYear, false)
      : { year: periodYear, north_star: "", subtitle: "", focus_areas: [], area_resources: {} };
    const focusAreaIds = compassVision.focus_areas || [];
    const wheelSummaryText = computeWheelSummaryLabel(bundle, areas, focusAreaIds);
    const ex = bundle.execution_summary || {};
    const rawMs = bundle.mood_summary || {};
    const qSrc = rawMs.quadrant_counts || rawMs;
    const ms = {
      yellow: Number(rawMs.yellow ?? qSrc.yellow ?? 0) || 0,
      green: Number(rawMs.green ?? qSrc.green ?? 0) || 0,
      red: Number(rawMs.red ?? qSrc.red ?? 0) || 0,
      blue: Number(rawMs.blue ?? qSrc.blue ?? 0) || 0,
      total: Number(rawMs.total ?? 0) || 0
    };
    if (!ms.total) ms.total = ms.yellow + ms.green + ms.red + ms.blue;
    const hdrInfo = formatPeriodHeaderInfo(periodType, periodKey);

    // Quick Reset Banner (Weekly Nhịp 1 when previous week was empty & current week unsaved)
    const showQuickResetBanner = Boolean(
      periodType === "week" &&
      bundle.prev_exists === false &&
      !rev.exists &&
      !rState.quickResetActive &&
      !rState.dismissedQuickResetKeys.has(periodKey)
    );
    if (showQuickResetBanner) {
      const qrBanner = document.createElement("div");
      qrBanner.className = "weekly-quick-reset-banner";
      qrBanner.innerHTML = `
        <div class="wqr-text">
          <span>${esc(T("revQuickResetCopy", "Tuần trước trôi qua hơi bận rộn? Bạn không cần bù lại từng chữ — bấm Bắt nhịp lại 3 phút để chấm nhanh Bánh Xe hiện tại, ghi 1 điều đọng lại rồi sang thẳng Kế hoạch tuần tới.", "Last week got busy? No need to catch up word-for-word — tap 3-Min Quick Reset to score your Wheel now, jot 1 takeaway, and jump straight to next week's plan."))}</span>
        </div>
        <div class="wqr-actions">
          <button type="button" class="diary-btn tonal" id="btn-weekly-quick-reset">⚡ ${esc(T("revQuickResetBtn", "Bắt nhịp lại 3 phút", "3-Min Quick Reset"))}</button>
          <button type="button" class="note-icon-btn" id="btn-weekly-quick-reset-dismiss" title="${esc(s.L("Ẩn", "Dismiss"))}">${s.SVGS.close}</button>
        </div>
      `;
      root.appendChild(qrBanner);
      qrBanner.querySelector("#btn-weekly-quick-reset")?.addEventListener("click", () => {
        rState.quickResetActive = true;
        rState.wheelOpen = true;
        renderPeriodicReview(root, periodType, periodKey);
        setTimeout(() => {
          const lessonEl = root.querySelector("#sheet-lessons");
          if (lessonEl) {
            lessonEl.scrollIntoView({ behavior: "smooth", block: "center" });
            lessonEl.focus();
          }
        }, 40);
      });
      qrBanner.querySelector("#btn-weekly-quick-reset-dismiss")?.addEventListener("click", () => {
        rState.dismissedQuickResetKeys.add(periodKey);
        qrBanner.remove();
      });
    }

    // Early-period 1-tap "Jump to recently ended period" banner (Month / Quarter / Year)
    if (!rev.exists && bundle.prev_key && (periodType === "month" || periodType === "quarter" || periodType === "year")) {
      const todayIso = String(s.TODAY || "");
      const tYr = Number(todayIso.slice(0, 4)) || 0;
      const tMo = Number(todayIso.slice(5, 7)) || 0;
      const tDay = Number(todayIso.slice(8, 10)) || 0;
      const curMoKey = todayIso.slice(0, 7);
      const curQKey = `${tYr}-Q${Math.ceil(tMo / 3)}`;
      const isEarlyWindow =
        (periodType === "month" && periodKey === curMoKey && tDay <= 10) ||
        (periodType === "quarter" && periodKey === curQKey && ((tMo - 1) % 3 === 0) && tDay <= 15) ||
        (periodType === "year" && periodKey === String(tYr) && tMo === 1);
      if (isEarlyWindow) {
        const prevHdr = formatPeriodHeaderInfo(periodType, bundle.prev_key);
        const prevLabel = prevHdr?.title || bundle.prev_key;
        const recentBanner = document.createElement("div");
        recentBanner.className = "rev-recent-ended-banner";
        recentBanner.innerHTML = `
          <span>⏪ ${esc(s.L("Kỳ vừa khép lại:", "Recently ended:"))} <strong>${esc(prevLabel)}</strong></span>
          <button type="button" class="rev-recent-ended-btn" id="btn-rev-jump-recent">${esc(s.L("Mở tổng kết →", "Review now →"))}</button>
        `;
        root.appendChild(recentBanner);
        recentBanner.querySelector("#btn-rev-jump-recent")?.addEventListener("click", async () => {
          await flushReviewSave();
          s.state.reviewCursors[periodType] = bundle.prev_key;
          await s.loadAndRenderReflectionMode();
        });
      }
    }

    const split = document.createElement("div");
    split.className = "review-split" + (rState.quickResetActive && periodType === "week" ? " is-quick-reset" : "");

    // ================ LEFT COLUMN: Lower-Tier Material Cards ================
    const leftCol = document.createElement("section");
    const sourceTitle = {
      week:    s.L("Ghi chú từ 7 ngày trong tuần", "Notes from 7 Days This Week"),
      month:   s.L("Các bản Tổng kết Tuần trong tháng", "Weekly Reviews in This Month"),
      quarter: s.L("3 bản Tổng kết Tháng & Dự án Quý", "Monthly Reviews & Quarter Sub-goals"),
      year:    s.L("4 bản Tổng kết Quý & Big Goals Năm", "Quarterly Reviews & Yearly Big Goals")
    }[periodType];

    const curAreaObj = rState.materialFilter.startsWith("area:")
      ? areas.find((a) => `area:${a.id}` === rState.materialFilter)
      : null;
    const areaFilterLbl = curAreaObj ? `${curAreaObj.icon} ${curAreaObj.name}` : T("revFilterArea", "Lĩnh vực", "Area");

    let leftHtml = `
      <div class="review-col-head">
        <span class="review-col-title">${esc(sourceTitle)}</span>
        <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap">
          <div class="fluent-segmented">
            <button type="button" class="fluent-seg-btn ${rState.materialFilter === "all" ? "active" : ""}" data-mf="all" style="padding:4px 10px;font-size:12px">${esc(T("revFilterAll", "Tất cả", "All"))}</button>
            <button type="button" class="fluent-seg-btn ${rState.materialFilter === "starred" ? "active" : ""}" data-mf="starred" style="padding:4px 10px;font-size:12px">⭐ ${esc(T("revFilterLessons", "Bài học", "Lessons"))}</button>
          </div>
          ${periodType === "week" ? ["yellow", "green", "red", "blue"].map((q) => `
            <button type="button" class="mm-q-filter-btn ${rState.materialFilter === `q:${q}` ? "active" : ""}" data-mf="q:${q}" title="${q}">
              <span class="mm-dot" data-q="${q}" style="width:11px;height:11px"></span>
            </button>
          `).join("") : ""}
          <button type="button" class="fluent-select-btn" id="btn-mat-area-filter" style="padding:4px 10px;font-size:12px">
            <span class="fluent-select-value">${esc(areaFilterLbl)}</span>${s.SVGS.chevronDown}
          </button>
        </div>
      </div>
    `;

    // Mood Meter 4-quadrant proportion strip
    const qTot = ms.total || 1;
    leftHtml += `
      <div class="mm-review-strip">
        <div class="mm-review-bar">
          <span style="width:${ms.total ? Math.round((ms.yellow / qTot) * 100) : 0}%;background:var(--mm-yellow)"></span>
          <span style="width:${ms.total ? Math.round((ms.green / qTot) * 100) : 0}%;background:var(--mm-green)"></span>
          <span style="width:${ms.total ? Math.round((ms.red / qTot) * 100) : 0}%;background:var(--mm-red)"></span>
          <span style="width:${ms.total ? Math.round((ms.blue / qTot) * 100) : 0}%;background:var(--mm-blue)"></span>
        </div>
        <div class="mm-review-counts">
          <span><span class="mm-dot" data-q="yellow"></span> ${esc(s.L("Vàng", "Yellow"))} ${ms.yellow}</span>
          <span><span class="mm-dot" data-q="green"></span> ${esc(s.L("Xanh lá", "Green"))} ${ms.green}</span>
          <span><span class="mm-dot" data-q="red"></span> ${esc(s.L("Đỏ", "Red"))} ${ms.red}</span>
          <span><span class="mm-dot" data-q="blue"></span> ${esc(s.L("Xanh dương", "Blue"))} ${ms.blue}</span>
        </div>
      </div>
    `;

    // 🪞 Alignment Mirror (Life Canvas trajectory reflection)
    leftHtml += buildAlignmentMirrorHtml(bundle, periodYear, areas);

    // Compact collapsible execution summary strip (Tasks + Habit check-ins + Goals)
    leftHtml += `
      <details class="exec-summary-details">
        <summary>
          <span>✓ ${esc(T("revExecTasksDone", `${ex.completed_tasks_count || 0} việc hoàn thành`, `${ex.completed_tasks_count || 0} tasks done`, ex.completed_tasks_count || 0))} · 🔥 ${esc(T("revExecHabits", `${ex.habit_checkins_count || 0} check-in thói quen`, `${ex.habit_checkins_count || 0} habit check-ins`, ex.habit_checkins_count || 0))}</span>
          <span style="font-size:11.5px;color:var(--text-muted);white-space:nowrap;flex-shrink:0">${esc(T("revExecDetails", "Chi tiết ▾", "Details ▾"))}</span>
        </summary>
        <div class="exec-summary-body">
          ${(ex.completed_tasks || []).length
            ? ex.completed_tasks.slice(0, 20).map((tk) => {
                const durStr = formatDurationShort(tk.duration_minutes);
                const rawDt = String(tk.completed_at || tk.date || "").slice(0, 10);
                const dtStr = /^\d{4}-\d{2}-\d{2}$/.test(rawDt) ? `${rawDt.slice(8, 10)}/${rawDt.slice(5, 7)}/${rawDt.slice(0, 4)}` : "";
                const metaParts = [dtStr, durStr].filter(Boolean).join(" · ");
                return `<div>✓ <strong>${esc(tk.title)}</strong>${metaParts ? ` <span style="color:var(--text-muted)">· ${esc(metaParts)}</span>` : ""}</div>`;
              }).join("")
            : `<div>${esc(s.L("Chưa có công việc hoàn thành trong kỳ.", "No completed tasks in this period."))}</div>`}
          ${(ex.goals_progress || []).length
            ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border-subtle);display:flex;flex-direction:column;gap:4px">
                <strong style="font-size:11.5px;color:var(--text-primary)">🎯 ${esc(s.L("Đóng góp mục tiêu:", "Goal contributions:"))}</strong>
                ${ex.goals_progress.map((gp) => `<div style="display:flex;justify-content:space-between;gap:8px"><span>${esc(gp.icon)} ${esc(gp.title)}</span><strong style="color:var(--accent-text)">${gp.progress_pct}%</strong></div>`).join("")}
              </div>`
            : ""}
        </div>
      </details>
    `;

    // Filter source cards
    let cards = [...(bundle.source_cards || [])];
    if (periodType === "week") {
      if (rState.materialFilter === "starred") cards = cards.filter((c) => c.is_starred || (c.lesson_text || "").trim());
      else if (rState.materialFilter.startsWith("q:")) {
        const fq = rState.materialFilter.slice(2);
        cards = cards.filter((c) => (c.emotions || []).some((em) => em.quadrant === fq));
      } else if (curAreaObj) {
        cards = cards.filter((c) => (c.area_ids || []).includes(curAreaObj.id));
      }
    } else {
      if (rState.materialFilter === "starred") {
        cards = cards.filter((c) => (c.lessons_md || "").trim() || (c.starred_lessons || []).length > 0);
      } else if (curAreaObj) {
        cards = cards.filter((c) => (c.area_ids || []).includes(curAreaObj.id));
      }
    }

    const cardsHtml = [];

    // YEARLY REVIEW: Place YYYY BIG GOALS cleanly ABOVE QUARTERLY REVIEWS (strict year == YYYY)
    if (periodType === "year") {
      let curYrGoals = [...(bundle.current_year_goals || bundle.goals_summary_cards || [])];
      if (curAreaObj) {
        curYrGoals = curYrGoals.filter((g) => (g.area || g.area_id) === curAreaObj.id);
      }
      leftHtml += `
        <div class="yr-big-goals-block">
          <div class="yr-sub-head">🎯 ${esc(s.L(`${periodKey} BIG GOALS`, `${periodKey} BIG GOALS`))} <span class="yr-sub-cnt">${curYrGoals.length}</span></div>
          ${curYrGoals.length === 0
            ? `<div class="yr-goals-empty">${esc(s.L(`Chưa có Big Goal nào cho năm ${periodKey}.`, `No Big Goals set for ${periodKey}.`))}</div>`
            : `<div class="yr-goals-list">
                ${curYrGoals.map((g) => {
                  const gArea = areas.find((a) => a.id === (g.area || g.area_id));
                  const isDoneGoal = g.status === "completed";
                  const pctDisplay = isDoneGoal ? 100 : (g.progress_pct ?? 0);
                  const pullTxt = `${g.icon || "🎯"} ${g.title} (${pctDisplay}%)${g.why ? ` — ${g.why}` : ""}`;
                  return `
                    <div class="yr-goal-row-card">
                      ${revGoalThumbHtml(g, 44, areas)}
                      <div class="yr-goal-row-info">
                        <strong class="yr-goal-row-title">${esc(g.title)}</strong>
                        ${gArea ? `<div class="yr-goal-row-meta"><span class="note-meta-pill">${esc(gArea.icon)} ${esc(s.getAreaLabel(gArea))}</span></div>` : ""}
                        ${g.why ? `<div class="yr-goal-row-why">${esc(g.why)}</div>` : ""}
                      </div>
                      <div class="yr-goal-row-right">
                        <span class="yr-goal-pct-pill ${isDoneGoal ? "is-done" : ""}">${isDoneGoal ? esc(s.L("✓ Hoàn thành", "✓ Completed")) : `${pctDisplay}%`}</span>
                        <button type="button" class="material-pull-btn" data-pull-target="highlights" data-pull-txt="${esc(pullTxt)}">→ ${esc(s.L("Pull", "Pull"))}</button>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>`}
        </div>
        <div class="yr-sub-head" style="margin-bottom:8px">${CAL_SVG} ${esc(s.L("QUARTERLY REVIEWS", "QUARTERLY REVIEWS"))}</div>
      `;
    }
    cards.forEach((c) => {
      if (c.kind === "note") {
        const pullTxt = (c.lesson_text || "").trim() || (c.title ? `${c.title}: ${(c.content_md || "").slice(0, 140)}` : (c.content_md || "").slice(0, 160));
        const pullTarget = (c.lesson_text || "").trim() ? "lessons" : "highlights";
        cardsHtml.push(`
          <div class="material-card is-paper" data-paper="${esc(c.paper_color || "cream")}">
            <div class="material-card-top">
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;min-width:0">
                <span class="note-meta-pill" style="cursor:pointer" data-jump-date="${esc(c.date)}">${esc(c.date)}</span>
                <strong style="font-size:13.5px">${esc(c.title || s.L("Ghi chú", "Note"))}</strong>
              </div>
              <button type="button" class="material-pull-btn" data-pull-target="${pullTarget}" data-pull-txt="${esc(pullTxt)}">→ ${esc(T("revPullBtn", "Đưa vào đúc kết", "Pull to sheet"))}</button>
            </div>
            <div style="font-size:13px;line-height:1.55;opacity:0.92">${s.renderInlineMarkdownPreview(c.content_md, 180)}</div>
            ${c.lesson_text ? `<div style="font-size:12.5px;font-style:italic;color:var(--amber)">⭐ ${s.renderInlineMarkdownPreview(c.lesson_text, 160)}</div>` : ""}
            <div class="note-attached-pills">
              ${(c.emotions || []).map((em) => `<span class="note-meta-pill" data-q="${esc(em.quadrant || "green")}"><span class="mm-dot" data-q="${esc(em.quadrant || "green")}"></span>${esc(s.emoLabel(em))}</span>`).join("")}
              ${(c.area_ids || []).map((id) => { const a = areas.find((x) => x.id === id); return a ? `<span class="note-meta-pill">${esc(a.icon)} ${esc(a.name)}</span>` : ""; }).join("")}
            </div>
          </div>
        `);
      } else if (c.kind === "review_card") {
        const lbl = s.isEn() ? (c.label_en || c.label) : c.label;
        const pullTxt = `${c.period_key}: ${(c.highlights_md || c.lessons_md || "").slice(0, 180)}`;
        const pullTarget = !c.highlights_md && c.lessons_md ? "lessons" : "highlights";
        cardsHtml.push(`
          <div class="material-card">
            <div class="material-card-top">
              <strong style="font-size:13.5px;cursor:pointer" data-jump-rev-type="${esc(c.period_type)}" data-jump-rev-key="${esc(c.period_key)}">
                ${esc(lbl)}${c.score_avg != null ? ` <span style="font-size:11.5px;color:var(--accent-text);margin-left:4px">${esc(T("revWheelAvg", "TB", "Avg"))} ${c.score_avg}/10</span>` : ""}
              </strong>
              <button type="button" class="material-pull-btn" data-pull-target="${pullTarget}" data-pull-txt="${esc(pullTxt)}">→ ${esc(T("revPullBtn", "Đưa vào đúc kết", "Pull to sheet"))}</button>
            </div>
            ${c.highlights_md ? `<div style="font-size:13px;line-height:1.55"><strong>${esc(s.L("Điểm sáng:", "Highlights:"))}</strong> ${s.renderInlineMarkdownPreview(c.highlights_md, 200)}</div>` : ""}
            ${c.lessons_md ? `<div style="font-size:12.5px;color:var(--sage);line-height:1.5"><strong>⭐ ${esc(s.L("Bài học:", "Lessons:"))}</strong> ${s.renderInlineMarkdownPreview(c.lessons_md, 170)}</div>` : ""}
          </div>
        `);
      } else {
        // Smart fallback card for unreviewed child period
        const lbl = s.isEn() ? (c.label_en || c.label) : c.label;
        const starredList = c.starred_lessons || [];
        const pullTxt = starredList.length
          ? `${c.period_key}: ${starredList.join("; ")}`
          : `${c.period_key}: ${c.note_count} ${s.L("ghi chú ngày", "daily notes")}`;
        cardsHtml.push(`
          <div class="material-card is-fallback">
            <div class="material-card-top">
              <strong style="font-size:13px;cursor:pointer" data-jump-rev-type="${esc(c.period_type)}" data-jump-rev-key="${esc(c.period_key)}">
                ${esc(lbl)} <span class="rev-fallback-badge">${esc(s.L("Chưa tổng kết", "Draft summary"))}</span>
              </strong>
              <button type="button" class="material-pull-btn" data-pull-target="lessons" data-pull-txt="${esc(pullTxt)}">→ ${esc(T("revPullBtn", "Đưa vào đúc kết", "Pull to sheet"))}</button>
            </div>
            <div style="font-size:12.5px;color:var(--text-secondary)">
              ${esc(s.L(`Có ${c.note_count} tờ ghi chú ngày`, `${c.note_count} daily note(s)`))}
              ${(c.top_emotions || []).length ? ` · ${c.top_emotions.map((e) => esc(e.label)).join(", ")}` : ""}
            </div>
            ${starredList.length ? `<div style="font-size:12.5px;color:var(--amber);font-style:italic">${starredList.map((ln) => `⭐ ${esc(ln)}`).join("<br>")}</div>` : ""}
          </div>
        `);
      }
    });

    // Quarter Sub-goals card (Year Big Goals is now rendered cleanly above Quarterly Reviews)
    const goalCards = periodType === "quarter" ? (bundle.goals_summary_cards || []) : [];
    if (goalCards.length > 0) {
      cardsHtml.push(`
        <div class="material-card" style="border-left:3.5px solid var(--accent)">
          <div class="material-card-top">
            <strong style="font-size:13.5px">🎯 ${esc(s.L("Tiến độ Sub-goals trong Quý", "Quarter Sub-goals Progress"))}</strong>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${goalCards.map((gc) => `
              <div style="font-size:12.5px;display:flex;justify-content:space-between;align-items:center;gap:8px">
                <span style="min-width:0">${esc(gc.icon)} ${esc(gc.title)}</span>
                <strong style="color:var(--accent-text);white-space:nowrap;flex-shrink:0">${gc.progress_pct != null ? `${gc.progress_pct}%` : esc(gc.progress_label || "")}</strong>
              </div>
            `).join("")}
          </div>
        </div>
      `);
    }

    leftHtml += `<div class="material-stack">${cardsHtml.join("") || `<div class="diary-card" style="font-size:13px;color:var(--text-muted)">${esc(s.L("Chưa có thẻ nguyên liệu nào trong kỳ này.", "No source cards match this period or filter."))}</div>`}</div>`;
    leftCol.innerHTML = leftHtml;

    // ================ RIGHT COLUMN: High-Level Synthesis Sheet ================
    const rightCol = document.createElement("section");
    rightCol.className = "review-sheet";
    const isRollupTier = periodType !== "week";
    const useCustom = !isRollupTier || Boolean(rev.use_custom_scores);
    const hasTrend = isRollupTier && Array.isArray(bundle.trend_series) && bundle.trend_series.length > 0;
    const aiDraft = rev.ai_draft;
    const prevFocus = bundle.prev_focus_items || [];
    const nextFocus = rev.next_focus || [];
    const selAreaObj = areas.find((a) => a.id === rState.nextAreaId);
    const weeklyPrompts = periodType === "week"
      ? resolveScopedPrompts("weekly_review", DEFAULT_WEEKLY_REVIEW_PROMPTS)
      : [];
    const wpMap = new Map(weeklyPrompts.map((p) => [p.id, p]));
    const showHlSection = periodType !== "week" || (!wpMap.get("highlights")?.hidden && !rState.quickResetActive);
    const showImpSection = periodType === "week"
      ? (!wpMap.get("improvements")?.hidden && !rState.quickResetActive)
      : (Boolean((rev.improvements || "").trim()) || rState.improvementsOpenFor.has(`${periodType}:${periodKey}`));
    const showLsSection = periodType !== "week" || !wpMap.get("lessons")?.hidden;
    const mwCount = countMustWins(rev);

    rightCol.innerHTML = `
      <div class="review-sheet-top">
        <div style="min-width:0">
          <div style="font-size:16px;font-weight:700">${esc(hdrInfo.label)}</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:2px">
            <span style="font-size:12px;color:var(--text-muted)">${esc(
              periodType === "week"
                ? (rState.quickResetActive
                    ? T("revQuickResetSub", "Chế độ Bắt nhịp lại 3 phút · Bánh Xe + 1 điều đọng lại", "3-Min Quick Reset · Wheel + 1 key takeaway")
                    : T("revWeeklySheetSub", "Nhịp 1: Nhìn lại 4 câu & Bánh Xe phân tầng", "Phase 1: 4-Question Review & Tiered Wheel"))
                : T("revSheetSub", "Tờ tổng kết High-Level · 3 phần cốt lõi", "High-Level Synthesis Sheet · 3 Core Sections")
            )}</span>
            <span class="diary-save-pill" id="review-save-pill">${rev.exists ? esc(T("diarySaved", "Đã lưu", "Saved")) : ""}</span>
          </div>
        </div>
        <div class="review-sheet-actions">
          ${periodType === "week" ? `
            <button type="button" class="diary-btn" id="btn-weekly-prompt-edit" title="${esc(s.L("Tùy chỉnh câu hỏi nhìn lại", "Customize review prompts"))}">${s.SVGS.edit}<span>${esc(T("revCustomizePromptsBtn", "Tùy chỉnh câu hỏi", "Customize"))}</span></button>
          ` : ""}
          <button type="button" class="diary-btn tonal" id="btn-ai-draft" ${rState.aiLoading ? "disabled" : ""}>${s.SVGS.sparkle} <span>${esc(rState.aiLoading ? T("revAiDraftLoading", "Đang khai vấn...", "Coaching...") : T("revAiDraftBtn", "AI Co-Coach", "AI Co-Coach"))}</span></button>
          <button type="button" class="diary-btn" id="btn-copy-prompt">${s.SVGS.copy} <span>${esc(T("revCopyPromptBtn", "Copy Prompt", "Copy Prompt"))}</span></button>
        </div>
      </div>

      ${periodType === "week" ? `<div id="weekly-review-prompt-editor-host"></div>` : ""}

      ${(periodType === "month" || periodType === "quarter") ? buildCompassCheckStripHtml(periodType, periodKey, compassVision, areas) : ""}

      <!-- Collapsible Wheel of Life (Closed by default; avg + focus avg single-line) -->
      <details class="wheel-disclosure" id="wheel-disclosure-box" ${rState.wheelOpen ? "open" : ""}>
        <summary>
          <span class="wheel-disclosure-summary-left">
            ${s.SVGS.wheel}
            <span>${esc(T("revWheelToggleTitle", "Chấm điểm cân bằng lĩnh vực", "Life Balance Wheel"))}</span>
            <span class="wheel-disclosure-avg" id="wheel-avg-summary">${esc(wheelSummaryText)}</span>
          </span>
          <span class="wheel-disclosure-expand" id="wheel-expand-lbl">${esc(rState.wheelOpen ? T("revWheelCollapse", "Thu gọn ▴", "Collapse ▴") : T("revWheelExpand", "Mở rộng ▾", "Expand ▾"))}</span>
        </summary>
        <div class="wheel-disclosure-body">
          ${isRollupTier ? `
            <div class="wheel-rollup-bar">
              <div style="min-width:0;flex:1">
                <strong style="font-size:12.5px">${esc(T("revWheelOverrideSwitch", "Tự chốt điểm đại diện", "Custom override scores"))}</strong>
                <div id="wheel-mode-caption" style="font-size:11.5px;color:var(--text-muted)">
                  ${esc(useCustom ? s.L("Đang dùng điểm tự chốt đại diện.", "Using custom override scores.") : T("revWheelRollupLabel", "Điểm trung bình tự động từ kỳ con", "Auto-averaged from child periods"))}
                </div>
              </div>
              <div class="wheel-rollup-actions">
                <button type="button" class="diary-btn wheel-manage-areas-btn" id="btn-wheel-manage-areas">${s.SVGS.sliders} ${esc(s.L("Quản lý lĩnh vực", "Manage areas"))}</button>
                <button type="button" role="switch" aria-checked="${useCustom}" id="btn-wheel-override-switch" class="fluent-switch ${useCustom ? "active" : ""}">
                  <span class="fluent-switch-thumb"></span>
                </button>
              </div>
            </div>
            ${hasTrend ? buildTrendLineSvg(bundle.trend_series) : ""}
          ` : `
            <div class="wheel-body-toolbar">
              <button type="button" class="diary-btn wheel-manage-areas-btn" id="btn-wheel-manage-areas">${s.SVGS.sliders} ${esc(s.L("Quản lý lĩnh vực", "Manage areas"))}</button>
            </div>
          `}
          <div class="wheel-disclosure-grid">
            <div class="wheel-svg-wrap" id="split-wheel-svg"></div>
            <div class="wheel-rev-list" id="split-wheel-sliders"></div>
          </div>
        </div>
      </details>

      <!-- Dismissible Inline AI Draft Banner -->
      ${aiDraft ? `
        <div class="ai-draft-banner">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <strong style="font-size:13px;color:var(--accent-text)">${s.SVGS.sparkle} ${esc(T("revAiBannerTitle", "Góc nhìn & Câu hỏi từ AI Co-Coach", "AI Co-Coach Insights & Questions"))}</strong>
            <button type="button" class="note-icon-btn" id="btn-close-ai-draft" title="${esc(s.L("Đóng", "Dismiss"))}">${s.SVGS.close}</button>
          </div>
          ${aiDraft.highlights_draft ? `
            <div class="ai-draft-row">
              <div style="flex:1;min-width:0"><strong>${esc(s.L("Điểm sáng:", "Highlights:"))}</strong><div style="margin-top:3px">${s.renderLiteMarkdown(aiDraft.highlights_draft)}</div></div>
              <button type="button" class="diary-btn" style="padding:4px 10px;white-space:nowrap;flex-shrink:0" data-ai-ins="highlights">${esc(T("revAiInsertHighlights", "← Chèn vào Điểm sáng", "← Insert to Highlights"))}</button>
            </div>
          ` : ""}
          ${aiDraft.lessons_draft ? `
            <div class="ai-draft-row">
              <div style="flex:1;min-width:0"><strong>${esc(s.L("Bài học:", "Lessons:"))}</strong><div style="margin-top:3px">${s.renderLiteMarkdown(aiDraft.lessons_draft)}</div></div>
              <button type="button" class="diary-btn" style="padding:4px 10px;white-space:nowrap;flex-shrink:0" data-ai-ins="lessons">${esc(T("revAiInsertLessons", "← Chèn vào Bài học", "← Insert to Lessons"))}</button>
            </div>
          ` : ""}
          ${aiDraft.pattern_and_resource_mirror ? `<div class="ai-draft-pattern-note"><strong>${s.SVGS.mirror} ${esc(T("revAiPatternMirror", "Phản chiếu quy luật & Nguồn lực:", "Pattern & Resource Mirror:"))}</strong> ${esc(aiDraft.pattern_and_resource_mirror)}</div>` : ""}
          ${aiDraft.mood_insight ? `<div class="ai-draft-mood-note"><strong>${s.SVGS.compass} ${esc(T("revAiMoodInsight", "Nhịp năng lượng Mood Meter:", "Mood Meter Energy Insight:"))}</strong> ${esc(aiDraft.mood_insight)}</div>` : ""}
          ${(aiDraft.reflection_questions || []).length ? `
            <div class="ai-draft-questions">
              <strong>💭 ${esc(T("revAiQuestionsTitle", "Câu hỏi Khai vấn gợi mở:", "Open Coaching Questions:"))}</strong>
              <ul class="ai-coach-q-list">${aiDraft.reflection_questions.map((q, qi) => `
                <li class="ai-coach-q-item">
                  <span class="ai-coach-q-text">${esc(q)}</span>
                  <button type="button" class="ai-coach-q-btn" data-ai-q-idx="${qi}">${esc(T("revAiReflectToLessons", "↳ Suy ngẫm vào Bài học", "↳ Reflect in Lessons"))}</button>
                </li>`).join("")}</ul>
            </div>
          ` : ""}
        </div>
      ` : ""}

      <!-- Carryover Checklist from Previous Period -->
      ${prevFocus.length ? `
        <div>
          <div class="sheet-section-lbl">${esc(T("revPrevFocusTitle", `Đối chiếu trọng tâm kỳ trước (${bundle.prev_key})`, `Previous Period Focus Check (${bundle.prev_key})`, bundle.prev_key))}</div>
          ${prevFocus.map((p, i) => `
            <div class="sheet-plan-row ${p.completed ? "done" : ""}">
              <button type="button" class="task-checkbox ${p.completed ? "checked" : ""}" data-pp-idx="${i}" style="width:17px;height:17px;flex-shrink:0"></button>
              <span style="flex:1;min-width:0">${esc(p.text)}</span>
              ${p.task_id ? `<span class="rev-task-tag">Task</span>` : ""}
            </div>
          `).join("")}
        </div>
      ` : ""}

      <!-- Core Reflection Questions -->
      ${rState.quickResetActive && periodType === "week" ? `
        <div class="wqr-active-pill">
          <span>⚡ ${esc(s.L("Đang ở chế độ Bắt nhịp lại 3 phút — chấm nhanh Bánh Xe và viết 1 điều đọng lại bên dưới.", "3-Min Quick Reset active — score your Wheel and jot 1 takeaway below."))}</span>
          <button type="button" class="diary-btn" id="btn-wqr-show-full" style="font-size:11.5px;padding:3px 9px">${esc(s.L("Hiện đủ 4 câu", "Show all 4 prompts"))}</button>
        </div>
      ` : ""}

      ${showHlSection ? `
        <div>
          <label class="sheet-section-lbl" for="sheet-highlights">${esc(
            periodType === "week"
              ? (wpMap.get("highlights")?.label || DEFAULT_WEEKLY_REVIEW_PROMPTS[0][s.isEn() ? "en" : "vi"])
              : T("revSec1Label", "1. Điểm sáng & Chuyển biến nổi bật", "1. Highlights & Key Shifts")
          )}</label>
          <textarea id="sheet-highlights" class="sheet-textarea" placeholder="${esc(T("revSec1Placeholder", "Những kết quả, khoảnh khắc hay bước tiến đáng ghi nhận nhất trong kỳ...", "Key wins, memorable shifts, or moments worth noting..."))}">${esc(rev.highlights_md || "")}</textarea>
        </div>
      ` : ""}

      ${showImpSection ? `
        <div>
          <label class="sheet-section-lbl" for="sheet-improvements">${esc(
            periodType === "week"
              ? (wpMap.get("improvements")?.label || DEFAULT_WEEKLY_REVIEW_PROMPTS[1][s.isEn() ? "en" : "vi"])
              : T("revImprovementsLabel", "Điều có thể làm khác / Cải thiện", "What Could Be Done Differently / Improvements")
          )}</label>
          <textarea id="sheet-improvements" class="sheet-textarea" placeholder="${esc(T("revImprovementsPlaceholder", "Một thói quen, cách phân bổ thời gian hay phản ứng bạn muốn điều chỉnh ở kỳ tới...", "A habit, time allocation, or response you want to adjust next period..."))}">${esc(rev.improvements || "")}</textarea>
        </div>
      ` : (periodType !== "week" ? `
        <div>
          <button type="button" class="diary-btn" id="btn-reveal-improvements" style="font-size:12px;padding:4px 10px">+ ${esc(T("revRevealImprovementsBtn", "Điều có thể làm khác / Cải thiện", "Add: What could be done differently"))}</button>
        </div>
      ` : "")}

      ${showLsSection ? `
        <div>
          <label class="sheet-section-lbl" for="sheet-lessons">${esc(
            periodType === "week"
              ? (wpMap.get("lessons")?.label || DEFAULT_WEEKLY_REVIEW_PROMPTS[2][s.isEn() ? "en" : "vi"])
              : T("revSec2Label", "2. Nhận thức & Bài học cốt lõi", "2. Core Insights & Lessons")
          )}</label>
          <textarea id="sheet-lessons" class="sheet-textarea" placeholder="${esc(T("revSec2Placeholder", "Điều sâu sắc nhất bạn rút ra được về bản thân và cách vận hành cuộc sống...", "Deepest insights or patterns about yourself and your rhythm..."))}">${esc(rev.lessons_md || "")}</textarea>
        </div>
      ` : ""}

      ${periodType === "week" ? `
        <div class="weekly-next-step-cta">
          <div class="weekly-next-cta-info">
            <strong>${CAL_SVG} ${esc(T("revWeeklyNextCtaTitle", `Sẵn sàng khóa lịch tuần tới (${bundle.next_key})?`, `Ready to time-block next week (${bundle.next_key})?`, bundle.next_key))}</strong>
            <span>${esc(
              mwCount > 0
                ? s.L(`Đã chọn ${mwCount}/3 Must-Win · Sang Nhịp 2 để kéo-thả trực tiếp lên lưới lịch 7 ngày.`, `${mwCount}/3 Must-Wins picked · Switch to Phase 2 to drag onto the 7-day calendar.`)
                : s.L("Sang Nhịp 2 để soi La bàn BTCĐ, chọn 3 Must-Win và kéo-thả vào giờ vàng trên Lịch.", "Switch to Phase 2 to check your Compass, pick 3 Must-Wins, and drag them onto your calendar.")
            )}</span>
          </div>
          <button type="button" class="diary-btn primary weekly-next-cta-btn" id="btn-weekly-goto-plan">
            ${esc(T("revWeeklyGotoPlanBtn", `Tiếp theo: Lên Kế hoạch Tuần tới (${bundle.next_key}) trên Lịch →`, `Next: Plan Next Week (${bundle.next_key}) on Calendar →`, bundle.next_key))}
          </button>
        </div>
      ` : periodType === "year" ? (() => {
        const nextYr = bundle.next_year || (Number(periodKey) + 1);
        const nyv = bundle.next_year_vision || { year: nextYr, north_star: "", subtitle: "", focus_areas: [], area_resources: {}, lookback: {}, exists: false };
        const nyg = bundle.next_year_goals || [];
        const nyFocusAreas = Array.isArray(nyv.focus_areas) ? nyv.focus_areas : [];
        return `
          <div>
            <div class="sheet-section-lbl">${esc(s.L(`3. Tầm nhìn Năm tới · Gieo mầm (${nextYr})`, `3. Next Year Vision · Seeding ${nextYr}`))}</div>
            <div class="yr-seeding-card">
              <div class="yr-seed-head">
                <span class="yr-seed-badge">${s.SVGS.sparkle} ${esc(s.L(`Đồng bộ sang Bức tranh cuộc đời (${nextYr})`, `Synced to Life Canvas (${nextYr})`))}</span>
                <div class="yr-seed-head-actions">
                  <button type="button" class="diary-btn tonal" id="btn-open-life-canvas-studio-next" style="padding:4px 10px;font-size:12px">${s.SVGS.sparkle} ${esc(s.L(`Xưởng vẽ BTCĐ (${nextYr})`, `Life Canvas Studio (${nextYr})`))}</button>
                  <button type="button" class="yr-seed-open-btn" id="btn-open-vision-board">${esc(s.L("Mở Vision Board ↗", "Open Vision Board ↗"))}</button>
                </div>
              </div>

              ${nyFocusAreas.length > 0 ? `
                <div class="yr-seed-focus-badges">
                  ${nyFocusAreas.map((aid) => {
                    const aObj = areas.find((a) => a.id === aid);
                    const lbl = aObj ? `${aObj.icon || "★"} ${s.getAreaLabel(aObj)}` : aid;
                    return `<span class="yr-seed-focus-badge">★ ${esc(lbl)}</span>`;
                  }).join("")}
                </div>
              ` : ""}

              <div class="yr-seed-ns-box">
                <div class="yr-seed-ns-top">
                  <span class="yr-seed-ns-lbl">${s.SVGS.compass} ${esc(s.L(`North Star năm ${nextYr}`, `${nextYr} North Star`))}</span>
                  <span class="diary-save-pill" id="yr-seed-ns-status">${nyv.exists ? esc(T("diarySaved", "Đã lưu", "Saved")) : ""}</span>
                </div>
                <input type="text" id="yr-seed-ns-title" class="yr-seed-ns-input" maxlength="300" value="${esc(nyv.north_star || "")}" placeholder="${esc(s.L(`Câu chủ đề cho năm ${nextYr} (vd: Sống sâu, làm gọn, giữ tâm vững)...`, `Guiding theme for ${nextYr} (e.g. Live deeply, stay focused)...`))}" />
                <input type="text" id="yr-seed-ns-sub" class="yr-seed-sub-input" maxlength="500" value="${esc(nyv.subtitle || "")}" placeholder="${esc(s.L("Dòng phụ / lời nhắc nhẹ (tùy chọn)...", "Optional guiding subtitle..."))}" />
              </div>

              <div class="yr-seed-goals-wrap">
                ${(() => {
                  const activeNyg = nyg.filter((g) => g.status !== "deferred");
                  const deferredNyg = nyg.filter((g) => g.status === "deferred");
                  const renderSeedGoalRow = (g) => {
                    const areaObj = areas.find((a) => a.id === (g.area || g.area_id));
                    const sgTxt = (g.sub_goals_summary || []).slice(0, 2).join(" · ");
                    const isDef = g.status === "deferred";
                    return `
                      <button type="button" class="yr-seed-goal-row ${isDef ? "is-deferred" : ""}" data-seed-edit-goal="${esc(g.id)}">
                        ${revGoalThumbHtml(g, 36, areas)}
                        <div class="yr-seed-goal-info">
                          <div class="yr-seed-goal-title-row">
                            <strong>${esc(g.title)}</strong>
                            ${isDef ? `<span class="note-meta-pill is-deferred-pill">${s.SVGS.sprout} ${esc(s.L("Để dành mùa sau", "Next season"))}</span>` : ""}
                            ${areaObj ? `<span class="note-meta-pill">${esc(areaObj.icon)} ${esc(s.getAreaLabel(areaObj))}</span>` : ""}
                          </div>
                          ${sgTxt ? `<div class="yr-seed-goal-sub">${esc(sgTxt)}</div>` : (g.why ? `<div class="yr-seed-goal-sub" style="font-style:italic">${esc(g.why)}</div>` : "")}
                        </div>
                      </button>
                    `;
                  };
                  return `
                    <div class="yr-seed-goals-top">
                      <span class="yr-seed-ns-lbl">${s.SVGS.target} ${esc(s.L(`${nextYr} Vision Goals`, `${nextYr} Vision Goals`))} (${activeNyg.length}/6)</span>
                      <button type="button" class="diary-btn tonal" id="btn-yr-seed-add-goal" style="padding:4px 11px;font-size:12px">+ ${esc(s.L(`Thêm Vision Goal (${nextYr})`, `Add Vision Goal (${nextYr})`))}</button>
                    </div>
                    <div class="yr-seed-goals-list">
                      ${activeNyg.length === 0
                        ? `<div class="yr-goals-empty">${esc(s.L(`Chưa gieo mục tiêu trọng tâm nào cho năm ${nextYr}. Bấm "+ Thêm Vision Goal" để bắt đầu.`, `No active vision goals seeded for ${nextYr} yet. Click "+ Add Vision Goal" to start.`))}</div>`
                        : activeNyg.map(renderSeedGoalRow).join("")}
                    </div>
                    ${deferredNyg.length > 0 ? `
                      <details class="yr-seed-deferred-details">
                        <summary>${s.SVGS.sprout} ${esc(s.L(`Để dành mùa sau (${deferredNyg.length})`, `Next season (${deferredNyg.length})`))}</summary>
                        <div class="yr-seed-deferred-list">
                          ${deferredNyg.map(renderSeedGoalRow).join("")}
                        </div>
                      </details>
                    ` : ""}
                  `;
                })()}
              </div>
            </div>
          </div>
        `;
      })() : `
        <div>
          <div class="rev-sec3-header-row">
            <label class="sheet-section-lbl" for="sheet-next-nlp" style="margin:0">${esc(T("revSec3Label", "3. Trọng tâm & Kế hoạch kỳ tới", "3. Next Period Focus & Plan"))}</label>
            ${(periodType === "month" || periodType === "quarter") ? `<button type="button" class="diary-btn tonal" id="btn-rev-add-subgoal" style="padding:4px 10px;font-size:12px">+ ${esc(s.L("Cột mốc / Thói quen vào Goals", "Milestone / Habit to Goals"))}</button>` : ""}
          </div>
          ${(periodType === "month" && Array.isArray(bundle.progressive_habits) && bundle.progressive_habits.length > 0) ? `
            <div class="rev-prog-habits-strip" id="rev-prog-habits-strip">
              <div class="rev-prog-habits-hdr">${s.SVGS.sprout} ${esc(T("revProgHabitsTitle", "Mức thói quen cho tháng tới", "Habit Levels for Next Month"))}</div>
              <div class="rev-prog-habits-list">
                ${bundle.progressive_habits.map((hb) => {
                  const msHints = (hb.quarter_milestones || []).map((m) => {
                    const badge = m.horizon_type === "quarter" && m.horizon_quarter
                      ? `Q${m.horizon_quarter}`
                      : (m.horizon_type === "month" && m.horizon_month ? (s.lang() === "vi" ? `Th${m.horizon_month}` : `M${m.horizon_month}`) : "");
                    const mLow = String(m.title || "").trim().toLowerCase();
                    const bLow = badge.toLowerCase();
                    return badge && !(mLow.startsWith(`${bLow}:`) || mLow.startsWith(`${bLow} `))
                      ? `${badge}: ${m.title}`
                      : m.title;
                  }).slice(0, 2).join(" · ");
                  return `
                    <div class="rev-prog-habit-row" data-prog-habit-id="${esc(hb.id)}">
                      <div class="rev-prog-habit-main">
                        <span class="rev-prog-habit-name">${esc(hb.title)}</span>
                        <span class="rev-prog-habit-pill-wrap">
                          <span class="rev-prog-habit-arrow" aria-hidden="true">↑</span>
                          <input
                            type="text"
                            class="rev-prog-habit-input"
                            data-prog-habit-input="${esc(hb.id)}"
                            data-orig-level="${esc(hb.current_level || "")}"
                            data-habit-title="${esc(hb.title)}"
                            maxlength="80"
                            value="${esc(hb.current_level || "")}"
                            placeholder="${esc(T("revProgHabitsPlaceholder", "Nhập mức mới...", "Enter new level..."))}"
                            aria-label="${esc(hb.title)}"
                          />
                        </span>
                      </div>
                      ${msHints ? `<div class="rev-prog-habit-compass">🎯 ${esc(msHints)}</div>` : ""}
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          ` : ""}
          <div class="rev-next-input-row">
            <input id="sheet-next-nlp" class="goal-text-input" style="flex:1;min-width:0" placeholder="${esc(T("revSec3Placeholder", "Nhập NLP → Tạo thẳng Task thật (VD: Chốt ngân sách thứ 2 p1 45p)", "NLP input → Creates real Task (e.g. Review budget Mon p1 45m)"))}" />
            <button type="button" class="fluent-select-btn" id="btn-next-area-pick" style="padding:6px 10px;font-size:12px;white-space:nowrap">
              <span class="fluent-select-value">${selAreaObj ? `${esc(selAreaObj.icon)} ${esc(selAreaObj.name)}` : esc(T("revFilterArea", "Lĩnh vực", "Area"))}</span>${s.SVGS.chevronDown}
            </button>
            <button type="button" class="diary-btn primary" id="btn-sheet-add-plan" style="white-space:nowrap">${esc(T("revSec3AddBtn", "+ Thêm", "+ Add"))}</button>
          </div>
          <div id="sheet-next-focus-list">
            ${nextFocus.map((it, i) => `
              <div class="sheet-plan-row ${it.completed ? "done" : ""}">
                <button type="button" class="task-checkbox ${it.completed ? "checked" : ""}" data-nf-chk="${i}" style="width:17px;height:17px;flex-shrink:0"></button>
                <span style="flex:1;min-width:0">${esc(it.text)}</span>
                ${it.task_id ? `<span class="rev-task-tag">Task</span>` : ""}
                <button type="button" class="note-icon-btn danger" data-nf-del="${i}" title="${esc(s.L("Gỡ bỏ", "Remove"))}">${s.SVGS.close}</button>
              </div>
            `).join("")}
          </div>
        </div>
      `}
    `;

    split.append(leftCol, rightCol);
    root.appendChild(split);

    // Wheel disclosure toggle state
    const discBox = rightCol.querySelector("#wheel-disclosure-box");
    const expandLbl = rightCol.querySelector("#wheel-expand-lbl");
    discBox.addEventListener("toggle", () => {
      rState.wheelOpen = discBox.open;
      if (expandLbl) {
        expandLbl.textContent = discBox.open
          ? T("revWheelCollapse", "Thu gọn ▴", "Collapse ▴")
          : T("revWheelExpand", "Mở rộng ▾", "Expand ▾");
      }
    });

    // Override switch for Month / Quarter / Year
    rightCol.querySelector("#btn-wheel-override-switch")?.addEventListener("click", (e) => {
      const sw = e.currentTarget;
      const nextVal = !Boolean(rev.use_custom_scores);
      rev.use_custom_scores = nextVal;
      if (nextVal) ensureCustomScoresSeeded(bundle, areas);
      sw.classList.toggle("active", nextVal);
      sw.setAttribute("aria-checked", String(nextVal));
      scheduleReviewSave();
      renderPeriodicReview(root, periodType, periodKey);
    });

    // Manage Life Areas button inside Wheel of Life
    rightCol.querySelector("#btn-wheel-manage-areas")?.addEventListener("click", () => {
      s.bridge()?.openLifeAreasModal?.();
    });

    // Mount Interactive Wheel SVG inside disclosure (with Focus vs Maintenance tiers)
    mountInteractiveWheel(
      rightCol.querySelector("#split-wheel-svg"),
      rightCol.querySelector("#split-wheel-sliders"),
      bundle,
      areas,
      (newAvg, newFocusAvg) => {
        const avgEl = rightCol.querySelector("#wheel-avg-summary");
        if (avgEl) {
          avgEl.textContent = newFocusAvg != null
            ? (s.isEn() ? `Overall ${newAvg}/10 · ★ Focus ${newFocusAvg}/10` : `TB chung ${newAvg}/10 · ★ Trọng tâm ${newFocusAvg}/10`)
            : `${T("revWheelAvg", "TB", "Avg")} ${newAvg}/10`;
        }
      },
      focusAreaIds
    );

    // Weekly Review Coaching Prompt Editor
    if (periodType === "week") {
      if (rState.promptEditorOpen) {
        mountCoachingPromptEditor(rightCol.querySelector("#weekly-review-prompt-editor-host"), {
          scope: "weekly_review",
          defaults: DEFAULT_WEEKLY_REVIEW_PROMPTS,
          title: s.L("Tùy chỉnh câu hỏi Nhìn lại Tuần", "Customize Weekly Review Prompts"),
          allowHide: true,
          onClose: () => {
            rState.promptEditorOpen = false;
            renderPeriodicReview(root, periodType, periodKey);
          },
          onSaved: () => {
            rState.promptEditorOpen = false;
            renderPeriodicReview(root, periodType, periodKey);
          }
        });
      }
      rightCol.querySelector("#btn-weekly-prompt-edit")?.addEventListener("click", () => {
        rState.promptEditorOpen = !rState.promptEditorOpen;
        renderPeriodicReview(root, periodType, periodKey);
      });
      rightCol.querySelector("#btn-wqr-show-full")?.addEventListener("click", () => {
        rState.quickResetActive = false;
        renderPeriodicReview(root, periodType, periodKey);
      });
      rightCol.querySelector("#btn-weekly-goto-plan")?.addEventListener("click", async () => {
        await flushReviewSave();
        rState.weeklyStep = "plan";
        renderPeriodicReview(root, "week", periodKey);
      });
    } else {
      rightCol.querySelector("#btn-reveal-improvements")?.addEventListener("click", () => {
        rState.improvementsOpenFor.add(`${periodType}:${periodKey}`);
        renderPeriodicReview(root, periodType, periodKey);
        setTimeout(() => root.querySelector("#sheet-improvements")?.focus(), 30);
      });
    }

    // Attach Lite Markdown Editors on Highlights, Improvements & Lessons
    const hlTa = rightCol.querySelector("#sheet-highlights");
    const hlEditor = hlTa ? s.attachLiteMarkdownEditor(hlTa, {
      variant: "sheet",
      onChange: (val) => {
        rev.highlights_md = val;
        scheduleReviewSave();
      }
    }) : null;
    const impTa = rightCol.querySelector("#sheet-improvements");
    const impEditor = impTa ? s.attachLiteMarkdownEditor(impTa, {
      variant: "sheet",
      onChange: (val) => {
        rev.improvements = val;
        scheduleReviewSave();
      }
    }) : null;
    const lsTa = rightCol.querySelector("#sheet-lessons");
    const lsEditor = lsTa ? s.attachLiteMarkdownEditor(lsTa, {
      variant: "sheet",
      onChange: (val) => {
        rev.lessons_md = val;
        scheduleReviewSave();
      }
    }) : null;

    // Left column filters & jumps
    leftCol.querySelectorAll("[data-mf]").forEach((btn) => btn.addEventListener("click", () => {
      rState.materialFilter = btn.dataset.mf;
      renderPeriodicReview(root, periodType, periodKey);
    }));
    leftCol.querySelector("#btn-mat-area-filter")?.addEventListener("click", (e) => {
      e.stopPropagation();
      s.openCustomSelect(e.currentTarget, {
        value: rState.materialFilter,
        options: [
          { value: "all", label: s.L("Tất cả lĩnh vực", "All Life Areas") },
          ...areas.map((a) => ({ value: `area:${a.id}`, icon: a.icon, label: a.name, color: s.getAreaColor(a) }))
        ],
        onSelect: (v) => {
          rState.materialFilter = v;
          renderPeriodicReview(root, periodType, periodKey);
        },
        footerAction: {
          label: `⚙ ${s.L("Quản lý lĩnh vực...", "Manage areas...")}`,
          onClick: () => s.bridge()?.openLifeAreasModal?.()
        }
      });
    });
    leftCol.querySelectorAll("[data-jump-date]").forEach((el) => el.addEventListener("click", async () => {
      await flushReviewSave();
      s.navigateToDate(el.dataset.jumpDate);
    }));
    leftCol.querySelectorAll("[data-jump-rev-key]").forEach((el) => el.addEventListener("click", async () => {
      await flushReviewSave();
      s.navigateToReview(el.dataset.jumpRevType, el.dataset.jumpRevKey);
    }));
    const applyPullToTarget = (target, rawTxt) => {
      const line = `- ${rawTxt.replace(/\r?\n/g, " ").trim()}`;
      if (target === "lessons") {
        rev.lessons_md = rev.lessons_md ? `${rev.lessons_md.trim()}\n${line}` : line;
        lsEditor?.sync(rev.lessons_md);
        if (lsEditor?.wrap) {
          lsEditor.wrap.classList.remove("sheet-flash");
          void lsEditor.wrap.offsetWidth;
          lsEditor.wrap.classList.add("sheet-flash");
        }
      } else if (target === "improvements") {
        rev.improvements = rev.improvements ? `${rev.improvements.trim()}\n${line}` : line;
        impEditor?.sync(rev.improvements);
        if (impEditor?.wrap) {
          impEditor.wrap.classList.remove("sheet-flash");
          void impEditor.wrap.offsetWidth;
          impEditor.wrap.classList.add("sheet-flash");
        }
      } else {
        rev.highlights_md = rev.highlights_md ? `${rev.highlights_md.trim()}\n${line}` : line;
        hlEditor?.sync(rev.highlights_md);
        if (hlEditor?.wrap) {
          hlEditor.wrap.classList.remove("sheet-flash");
          void hlEditor.wrap.offsetWidth;
          hlEditor.wrap.classList.add("sheet-flash");
        }
      }
      scheduleReviewSave();
      s.showToast(s.L("→ Đã đưa ý sang tờ Tổng kết!", "→ Pulled into synthesis sheet!"));
    };

    leftCol.querySelectorAll("[data-pull-txt]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const rawTxt = btn.dataset.pullTxt || "";
        const defaultTarget = btn.dataset.pullTarget || "highlights";
        if (periodType === "week") {
          e.stopPropagation();
          s.openCustomSelect(btn, {
            value: defaultTarget,
            options: [
              { value: "highlights", icon: "✨", label: T("revPullToHighlights", "Đưa vào Điểm sáng", "Pull to Highlights") },
              { value: "improvements", icon: "🔄", label: T("revPullToImprovements", "Đưa vào Làm khác đi", "Pull to Do Differently") },
              { value: "lessons", icon: "⭐", label: T("revPullToLessons", "Đưa vào Bài học", "Pull to Lessons") }
            ],
            onSelect: (chosen) => {
              if (rState.quickResetActive && (chosen === "highlights" || chosen === "improvements")) {
                rState.quickResetActive = false;
                applyPullToTarget(chosen, rawTxt);
                renderPeriodicReview(root, periodType, periodKey);
              } else {
                applyPullToTarget(chosen, rawTxt);
              }
            }
          });
          return;
        }
        applyPullToTarget(defaultTarget, rawTxt);
      });
    });

    // Previous Period Checklist (2-way sync with tasks or prev period plain text)
    rightCol.querySelectorAll("[data-pp-idx]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const item = prevFocus[Number(btn.dataset.ppIdx)];
        if (!item) return;
        const nextDone = !item.completed;
        item.completed = nextDone;
        if (nextDone) s.bridge()?.playCompleteSound?.();
        if (item.task_id) {
          try {
            await s.diaryApi(`/api/tasks/${encodeURIComponent(item.task_id)}`, {
              method: "PATCH",
              body: JSON.stringify({ completed: nextDone })
            });
            s.bridge()?.loadBootstrap?.();
          } catch (err) {
            item.completed = !nextDone;
            s.showToast(err.message, true);
          }
        } else {
          scheduleReviewSave();
          await flushReviewSave();
        }
        renderPeriodicReview(root, periodType, periodKey);
      });
    });

    // Yearly Review Section 3: Next-Year Vision Seeding (2-Way Sync with Vision Board)
    if (periodType === "year") {
      const nextYr = bundle.next_year || (Number(periodKey) + 1);
      const reloadYearlyReview = async () => {
        await loadPeriodicReview(periodType, periodKey);
        renderPeriodicReview(root, periodType, periodKey);
      };

      rightCol.querySelector("#btn-open-vision-board")?.addEventListener("click", async () => {
        await flushReviewSave();
        s.switchToGoalsVisionYear?.(nextYr);
      });

      rightCol.querySelector("#btn-open-life-canvas-studio-next")?.addEventListener("click", async () => {
        await flushReviewSave();
        await flushVisionSeedSave();
        if (window.LifeCanvas && typeof window.LifeCanvas.openStudio === "function") {
          window.LifeCanvas.openStudio(nextYr, {
            onClose: reloadYearlyReview
          });
        }
      });

      const nsTitleEl = rightCol.querySelector("#yr-seed-ns-title");
      const nsSubEl = rightCol.querySelector("#yr-seed-ns-sub");
      const nsStatusEl = rightCol.querySelector("#yr-seed-ns-status");
      const scheduleVisionSeedSave = () => {
        if (nsStatusEl) {
          nsStatusEl.textContent = T("diarySaving", "Đang lưu...", "Saving...");
          nsStatusEl.classList.add("is-saving");
        }
        const prevNyv = bundle.next_year_vision || {};
        const nextVisionObj = {
          ...prevNyv,
          year: nextYr,
          north_star: nsTitleEl?.value || "",
          subtitle: nsSubEl?.value || "",
          exists: Boolean(
            (nsTitleEl?.value || "").trim() ||
            (nsSubEl?.value || "").trim() ||
            (Array.isArray(prevNyv.focus_areas) && prevNyv.focus_areas.length > 0)
          )
        };
        bundle.next_year_vision = nextVisionObj;
        s.bridge()?.updateYearVisionLocal?.(nextVisionObj);
        rState.pendingVisionSave = {
          year: nextYr,
          north_star: nextVisionObj.north_star,
          subtitle: nextVisionObj.subtitle
        };
        if (rState.visionSaveTimer) clearTimeout(rState.visionSaveTimer);
        rState.visionSaveTimer = setTimeout(() => {
          flushVisionSeedSave();
        }, 600);
      };
      nsTitleEl?.addEventListener("input", scheduleVisionSeedSave);
      nsSubEl?.addEventListener("input", scheduleVisionSeedSave);
      nsTitleEl?.addEventListener("blur", () => flushVisionSeedSave());
      nsSubEl?.addEventListener("blur", () => flushVisionSeedSave());

      rightCol.querySelector("#btn-yr-seed-add-goal")?.addEventListener("click", () => {
        s.bridge()?.openGoalModal?.(null, {
          defaultYear: nextYr,
          onSaved: reloadYearlyReview
        });
      });

      rightCol.querySelectorAll("[data-seed-edit-goal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const gid = btn.dataset.seedEditGoal;
          const fullGoal = (s.bridge()?.getState?.()?.goals || []).find((x) => x.id === gid);
          if (fullGoal) {
            s.bridge()?.openGoalModal?.(fullGoal, { onSaved: reloadYearlyReview });
          }
        });
      });
    }

    // Monthly Review: Inline progressive habit level updater
    if (periodType === "month") {
      const saveProgHabitLevel = async (inp) => {
        if (!inp || inp.dataset.saving === "1") return;
        const sgId = inp.dataset.progHabitInput;
        const origVal = String(inp.dataset.origLevel || "").trim();
        const nextVal = String(inp.value || "").trim().slice(0, 80);
        const hTitle = inp.dataset.habitTitle || "";
        if (nextVal === origVal) {
          inp.value = origVal;
          return;
        }
        inp.dataset.saving = "1";
        const wrap = inp.closest(".rev-prog-habit-pill-wrap");
        try {
          const updated = await s.diaryApi(`/api/sub-goals/${encodeURIComponent(sgId)}`, {
            method: "PATCH",
            body: JSON.stringify({ current_level: nextVal })
          });
          const savedLv = String((updated && updated.current_level) ?? nextVal).trim();
          inp.value = savedLv;
          inp.dataset.origLevel = savedLv;
          const hit = (bundle.progressive_habits || []).find((x) => x.id === sgId);
          if (hit) hit.current_level = savedLv;
          if (wrap) {
            wrap.classList.add("is-saved");
            setTimeout(() => wrap.classList.remove("is-saved"), 900);
          }
          s.bridge()?.loadBootstrap?.();
          s.showToast(
            savedLv
              ? s.L(`Đã cập nhật "${hTitle}" → ${savedLv}`, `Updated "${hTitle}" → ${savedLv}`)
              : s.L(`Đã xóa mức hiện tại của "${hTitle}"`, `Cleared current level for "${hTitle}"`)
          );
        } catch (err) {
          inp.value = origVal;
          s.showToast(err.message, true);
        } finally {
          inp.dataset.saving = "";
        }
      };

      rightCol.querySelectorAll("[data-prog-habit-input]").forEach((inp) => {
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            saveProgHabitLevel(inp);
            inp.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            inp.value = inp.dataset.origLevel || "";
            inp.blur();
          }
        });
        inp.addEventListener("blur", () => {
          saveProgHabitLevel(inp);
        });
      });
    }

    // Monthly & Quarterly Review Section 3: Direct Milestone / Habit to Goals button
    if (periodType === "month" || periodType === "quarter") {
      rightCol.querySelector("#btn-rev-add-subgoal")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const nk = bundle.next_key || "";
        const nextYr = Number(nk.slice(0, 4)) || Number(periodKey.slice(0, 4));
        const subOpts = {
          horizonType: periodType,
          onSaved: async () => {
            await loadPeriodicReview(periodType, periodKey);
            renderPeriodicReview(root, periodType, periodKey);
          }
        };
        if (periodType === "month") {
          subOpts.horizonMonth = Number(nk.slice(5, 7)) || 1;
          subOpts.horizonQuarter = Math.ceil(subOpts.horizonMonth / 3);
        } else {
          subOpts.horizonQuarter = Number(nk.split("-Q")[1]) || 1;
          subOpts.horizonMonth = (subOpts.horizonQuarter - 1) * 3 + 1;
        }

        const allActiveGoals = (s.bridge()?.getState?.()?.goals || []).filter((g) => g.status !== "archived");
        const yearGoals = allActiveGoals.filter((g) => Number(g.year) === nextYr);
        const targetGoals = yearGoals.length > 0 ? yearGoals : allActiveGoals;

        if (targetGoals.length === 0) {
          s.bridge()?.openGoalModal?.(null, {
            defaultYear: nextYr,
            onSaved: async () => {
              await loadPeriodicReview(periodType, periodKey);
              renderPeriodicReview(root, periodType, periodKey);
            }
          });
          s.showToast(s.L(`Hãy tạo Mục tiêu năm ${nextYr} trước rồi thêm cột mốc.`, `Create a ${nextYr} Goal first to add milestones.`));
          return;
        }
        if (targetGoals.length === 1) {
          s.bridge()?.openSubGoalModal?.(targetGoals[0].id, null, "project", subOpts);
          return;
        }
        s.openCustomSelect(e.currentTarget, {
          value: "",
          options: targetGoals.map((g) => ({
            value: g.id,
            icon: g.icon || "🎯",
            label: `${g.title} (${g.year})`
          })),
          onSelect: (gid) => {
            s.bridge()?.openSubGoalModal?.(gid, null, "project", subOpts);
          }
        });
      });
    }

    // Next Period Focus: Area Selector + NLP Task Creation
    rightCol.querySelector("#btn-next-area-pick")?.addEventListener("click", (e) => {
      e.stopPropagation();
      s.openCustomSelect(e.currentTarget, {
        value: rState.nextAreaId,
        options: [
          { value: "", label: s.L("Không chọn lĩnh vực", "No specific area") },
          ...areas.map((a) => ({ value: a.id, icon: a.icon, label: a.name, color: s.getAreaColor(a) }))
        ],
        onSelect: (v) => {
          rState.nextAreaId = v;
          renderPeriodicReview(root, periodType, periodKey);
        }
      });
    });

    const submitNextPlan = async () => {
      const inp = rightCol.querySelector("#sheet-next-nlp");
      const raw = inp?.value.trim();
      if (!raw) return;
      const appState = s.bridge()?.getState?.();
      const lists = appState?.lists || [];
      const parsed = window.TodoNLP
        ? window.TodoNLP.parse(raw, { lang: s.isEn() ? "en" : "vi", lists, today: s.TODAY })
        : null;

      const defaultDate = bundle.next_period_start_date;
      const startDate = parsed?.startDate || defaultDate;
      const endDate = parsed?.endDate || parsed?.dueDate || startDate;
      const matchedGoal = rState.nextAreaId
        ? (appState?.goals || []).find((g) => g.status === "active" && g.area === rState.nextAreaId)
        : null;

      const taskPayload = {
        title: (parsed?.cleanTitle || raw).trim() || raw,
        list_id: parsed?.listId || null,
        priority: parsed?.priority || "none",
        important: parsed?.priority === "high",
        start_date: startDate,
        end_date: endDate,
        due_date: endDate,
        deadline: parsed?.deadline || null,
        duration_minutes: parsed?.durationMinutes || null,
        scheduled_time: parsed?.scheduledTime || null,
        recurrence: parsed?.recurrence || null,
        goal_id: matchedGoal ? matchedGoal.id : null
      };

      try {
        const createdTask = await s.diaryApi("/api/tasks", {
          method: "POST",
          body: JSON.stringify(taskPayload)
        });
        br?.upsertTaskLocal?.(createdTask);
        rev.next_focus = rev.next_focus || [];
        rev.next_focus.push({
          id: `tf-${createdTask.id}`,
          text: createdTask.title,
          task_id: createdTask.id,
          area_id: rState.nextAreaId || null,
          completed: false,
          task_exists: true
        });
        if (inp) inp.value = "";
        rState.dirtyKey = `${periodType}:${periodKey}`;
        await flushReviewSave();
        await s.bridge()?.loadBootstrap?.();
        renderPeriodicReview(root, periodType, periodKey);
        s.showToast(s.L(`✓ Đã tạo Task thật cho kỳ tới: "${createdTask.title}"`, `✓ Created real Task for next period: "${createdTask.title}"`));
      } catch (err) {
        s.showToast(err.message, true);
      }
    };

    rightCol.querySelector("#btn-sheet-add-plan")?.addEventListener("click", submitNextPlan);
    rightCol.querySelector("#sheet-next-nlp")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        submitNextPlan();
      }
    });

    // Next Focus list toggle & delete
    rightCol.querySelectorAll("[data-nf-chk]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const item = nextFocus[Number(btn.dataset.nfChk)];
        if (!item) return;
        const nextDone = !item.completed;
        item.completed = nextDone;
        if (nextDone) s.bridge()?.playCompleteSound?.();
        if (item.task_id) {
          try {
            await s.diaryApi(`/api/tasks/${encodeURIComponent(item.task_id)}`, {
              method: "PATCH",
              body: JSON.stringify({ completed: nextDone })
            });
            s.bridge()?.loadBootstrap?.();
          } catch (err) {
            item.completed = !nextDone;
            s.showToast(err.message, true);
          }
        }
        rState.dirtyKey = `${periodType}:${periodKey}`;
        await flushReviewSave();
        renderPeriodicReview(root, periodType, periodKey);
      });
    });

    rightCol.querySelectorAll("[data-nf-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const idx = Number(btn.dataset.nfDel);
        rev.next_focus.splice(idx, 1);
        rState.dirtyKey = `${periodType}:${periodKey}`;
        await flushReviewSave();
        renderPeriodicReview(root, periodType, periodKey);
      });
    });

    // AI Draft & Copy Prompt
    rightCol.querySelector("#btn-copy-prompt")?.addEventListener("click", async () => {
      try {
        await flushReviewSave();
        const res = await s.diaryApi("/api/reviews/ai-prompt", {
          method: "POST",
          body: JSON.stringify({ period_type: periodType, period_key: periodKey, lang: s.isEn() ? "en" : "vi" })
        });
        await navigator.clipboard.writeText(res.prompt || "");
        s.showToast(T("revPromptCopied", "📋 Đã copy Prompt tổng hợp vào clipboard!", "📋 Copied synthesis prompt to clipboard!"));
      } catch (err) {
        s.showToast(err.message || s.L("Không thể copy Prompt", "Failed to copy prompt"), true);
      }
    });

    rightCol.querySelector("#btn-ai-draft")?.addEventListener("click", async () => {
      if (rState.aiLoading) return;
      const aiCfg = s.bridge()?.getState?.()?.aiConfig;
      if (aiCfg && !aiCfg.configured) {
        s.showToast(s.L("Vui lòng cấu hình Gemini API Key trong Cài đặt trước.", "Please configure your Gemini API key in Settings first."), true);
        return;
      }
      await flushReviewSave();
      rState.aiLoading = true;
      renderPeriodicReview(root, periodType, periodKey);
      try {
        const res = await s.diaryApi("/api/reviews/ai-draft", {
          method: "POST",
          body: JSON.stringify({ period_type: periodType, period_key: periodKey, lang: s.isEn() ? "en" : "vi" })
        });
        rev.ai_draft = res.ai_draft;
      } catch (err) {
        s.showToast(err.message, true);
      } finally {
        rState.aiLoading = false;
        renderPeriodicReview(root, periodType, periodKey);
      }
    });

    rightCol.querySelector("#btn-close-ai-draft")?.addEventListener("click", async () => {
      rev.ai_draft = null;
      rState.dirtyKey = `${periodType}:${periodKey}`;
      await flushReviewSave();
      renderPeriodicReview(root, periodType, periodKey);
    });

    rightCol.querySelectorAll("[data-ai-ins]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!rev.ai_draft) return;
        const kind = btn.dataset.aiIns;
        if (kind === "highlights" && rev.ai_draft.highlights_draft) {
          rev.highlights_md = rev.highlights_md
            ? `${rev.highlights_md.trim()}\n${rev.ai_draft.highlights_draft.trim()}`
            : rev.ai_draft.highlights_draft.trim();
          hlEditor?.sync(rev.highlights_md);
          hlEditor?.wrap.classList.add("sheet-flash");
        } else if (kind === "lessons" && rev.ai_draft.lessons_draft) {
          rev.lessons_md = rev.lessons_md
            ? `${rev.lessons_md.trim()}\n${rev.ai_draft.lessons_draft.trim()}`
            : rev.ai_draft.lessons_draft.trim();
          lsEditor?.sync(rev.lessons_md);
          lsEditor?.wrap.classList.add("sheet-flash");
        }
        scheduleReviewSave();
        s.showToast(s.L("← Đã chèn gợi ý AI vào tờ Tổng kết!", "← Inserted AI draft into sheet!"));
      });
    });

    rightCol.querySelectorAll("[data-ai-q-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qs = (rev.ai_draft && rev.ai_draft.reflection_questions) || [];
        const q = String(qs[Number(btn.dataset.aiQIdx)] || "").trim();
        if (!q) return;
        const block = `> 💭 *${q.replace(/\*/g, "")}*\n- `;
        if (lsEditor && typeof lsEditor.insertPromptBlock === "function") {
          lsEditor.insertPromptBlock(block);
        } else {
          const base = String(rev.lessons_md || "").replace(/\s+$/, "");
          rev.lessons_md = base ? `${base}\n\n${block}` : block;
          lsEditor?.sync(rev.lessons_md);
        }
        if (lsTa) rev.lessons_md = lsTa.value;
        if (lsEditor?.wrap) {
          lsEditor.wrap.classList.remove("sheet-flash");
          void lsEditor.wrap.offsetWidth;
          lsEditor.wrap.classList.add("sheet-flash");
          try { lsEditor.wrap.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
        }
        scheduleReviewSave();
      });
    });

    leftCol.querySelector("[data-am-open-canvas]")?.addEventListener("click", async (e) => {
      const yr = Number(e.currentTarget.dataset.amOpenCanvas) || periodYear;
      await flushReviewSave();
      if (window.LifeCanvas && typeof window.LifeCanvas.openStudio === "function") {
        window.LifeCanvas.openStudio(yr, {
          onClose: async () => {
            await loadPeriodicReview(periodType, periodKey, { force: true });
            renderPeriodicReview(root, periodType, periodKey);
          }
        });
      }
    });
  }

  function preserveAndRefreshWeeklyPlan() {
    if (rState.periodType !== "week" || rState.weeklyStep !== "plan" || !rState.planRootRef || !rState.bundle) return;
    if (!document.body.contains(rState.planRootRef)) return;
    const ae = document.activeElement;
    if (ae && ae.closest && ae.closest(".weekly-plan-tray") && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
      return;
    }
    const trayEl = rState.planRootRef.querySelector(".weekly-plan-tray");
    const gridScrollEl = rState.planRootRef.querySelector(".wp-timegrid-host .tg-scroll");
    const prevTrayTop = trayEl ? trayEl.scrollTop : rState.planTrayScrollTop;
    const prevGridTop = gridScrollEl ? gridScrollEl.scrollTop : null;
    rState.planTrayScrollTop = prevTrayTop;
    renderPeriodicReview(rState.planRootRef, "week", rState.periodKey);
    const nextTrayEl = rState.planRootRef.querySelector(".weekly-plan-tray");
    if (nextTrayEl) nextTrayEl.scrollTop = prevTrayTop;
    if (prevGridTop !== null) {
      const nextGridScrollEl = rState.planRootRef.querySelector(".wp-timegrid-host .tg-scroll");
      if (nextGridScrollEl) nextGridScrollEl.scrollTop = prevGridTop;
    }
  }

  function scheduleLivePlanRefresh() {
    if (rState.periodType !== "week" || rState.weeklyStep !== "plan" || !rState.planRootRef || !rState.bundle) return;
    if (!document.body.contains(rState.planRootRef)) return;
    const ae = document.activeElement;
    if (ae && ae.closest && ae.closest(".weekly-plan-tray") && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
      return;
    }
    if (rState.planSyncTimer) clearTimeout(rState.planSyncTimer);
    rState.planSyncTimer = setTimeout(() => {
      rState.planSyncTimer = null;
      preserveAndRefreshWeeklyPlan();
    }, 35);
  }

  window.addEventListener("localtodo:tasks-updated", scheduleLivePlanRefresh);
  window.addEventListener("localtodo:state-rendered", scheduleLivePlanRefresh);
  window.addEventListener("localtodo:external-events-loaded", scheduleLivePlanRefresh);
  window.addEventListener("localtodo:task-selected", scheduleLivePlanRefresh);

  window.addEventListener("localtodo:vision-changed", (ev) => {
    const v = ev.detail;
    if (!v || !rState.bundle) return;
    if (rState.periodType === "year") {
      const nextYr = rState.bundle.next_year || (Number(rState.periodKey) + 1);
      if (Number(v.year) === Number(nextYr)) {
        rState.bundle.next_year_vision = v;
        storeBundleCache(rState.periodType, rState.periodKey, rState.bundle);
      }
    } else if (rState.periodType === "week" || rState.periodType === "month" || rState.periodType === "quarter") {
      if (rState.bundle.compass_vision && Number(rState.bundle.compass_vision.year) === Number(v.year)) {
        rState.bundle.compass_vision = v;
      }
      if (rState.bundle.next_compass_vision && Number(rState.bundle.next_compass_vision.year) === Number(v.year)) {
        rState.bundle.next_compass_vision = v;
      }
      storeBundleCache(rState.periodType, rState.periodKey, rState.bundle);
      scheduleLivePlanRefresh();
    }
  });

  window.DiaryReviews = {
    isoWeeksInYear,
    formatPeriodHeaderInfo,
    loadPeriodicReview,
    revalidatePeriodicReview,
    getCachedBundle,
    invalidateCache,
    renderReviewLoadingSkeleton,
    renderPeriodicReview,
    flushReviewSave,
    onTasksMutated: scheduleLivePlanRefresh,
    hasPendingChanges: () => Boolean(rState.dirtyKey),
    isEditingReview: () => {
      const ae = document.activeElement;
      const inWorkspaceInput = Boolean(
        ae &&
        ae.closest &&
        ae.closest("#diary-workspace") &&
        (ae.tagName === "TEXTAREA" || ae.tagName === "INPUT" || ae.isContentEditable)
      );
      return Boolean(rState.dirtyKey || rState.saveTimer || rState.visionSaveTimer || inWorkspaceInput);
    }
  };
})();
