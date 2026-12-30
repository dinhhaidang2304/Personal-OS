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
  const rState = {
    periodType: null,
    periodKey: null,
    bundle: null,
    materialFilter: "all", // all | starred | q:<quad> | area:<id>
    wheelOpen: false,
    nextAreaId: "",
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
      lessons_md: rev.lessons_md || "",
      prev_focus_review: (bundle.prev_focus_items || [])
        .filter((it) => !it.task_id)
        .map((it) => ({ id: it.id, completed: Boolean(it.completed) })),
      next_focus: (rev.next_focus || []).map((it) => ({
        id: it.id,
        text: it.text,
        task_id: it.task_id || null,
        area_id: it.area_id || null,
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
    rState.periodType = periodType;
    rState.periodKey = periodKey;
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
      return `<text x="${x}" y="${h - 4}" text-anchor="middle" class="wheel-trend-axis">${esc(pt.label)}</text>`;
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
  // Interactive Draggable Wheel of Life Radar SVG (with Prev Dashed + Delta + Notes)
  // -------------------------------------------------------------------------
  function mountInteractiveWheel(svgHost, listHost, bundle, areas, onAvgUpdate) {
    if (!svgHost || !listHost) return;
    const s = D();
    const esc = s.esc;
    const prevScores = bundle.prev_scores || {};
    const activeIds = new Set(areas.map((a) => a.id));
    const axes = areas.map((a) => ({
      id: a.id,
      name: a.name,
      icon: a.icon,
      color: a.color,
      colorHex: s.getAreaColor(a),
      score: getEffectiveScoreForArea(bundle, a.id),
      note: bundle.review?.scores?.[a.id]?.note || "",
      archived: false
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
        archived: true
      });
    });

    if (axes.length < 3) {
      svgHost.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);padding:12px">${esc(s.L("Cần ít nhất 3 lĩnh vực để vẽ biểu đồ Wheel of Life.", "Add at least 3 life areas to render the Wheel of Life."))}</div>`;
      listHost.innerHTML = "";
      return;
    }

    const NS = "http://www.w3.org/2000/svg";
    const size = 380, cx = 190, cy = 190, maxR = 118, n = axes.length;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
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
      if (onAvgUpdate) onAvgUpdate(avgStr);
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
      if (pv == null) {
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
      const sx = ((e.clientX - r.left) / r.width) * size;
      const sy = ((e.clientY - r.top) / r.height) * size;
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

      const a = ang(i), lr = maxR + 25;
      const lx = cx + lr * Math.cos(a);
      const ly = cy + lr * Math.sin(a);
      const anc = Math.abs(Math.cos(a)) < 0.22 ? "middle" : (Math.cos(a) > 0 ? "start" : "end");

      const lbl = document.createElementNS(NS, "text");
      lbl.setAttribute("x", lx.toFixed(1));
      lbl.setAttribute("y", (ly - 2).toFixed(1));
      lbl.setAttribute("text-anchor", anc);
      lbl.setAttribute("class", "wheel-axis-label");
      lbl.textContent = `${ax.icon} ${ax.name.split(" / ")[0]}`;
      svg.appendChild(lbl);

      const sl = document.createElementNS(NS, "text");
      sl.setAttribute("x", lx.toFixed(1));
      sl.setAttribute("y", (ly + 11).toFixed(1));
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

    listHost.innerHTML = axes.map((ax, i) => `
      <div class="wheel-rev-row">
        <div class="wheel-rev-row-top">
          <span class="wheel-rev-row-name">${esc(ax.icon)} ${esc(ax.name)}${ax.archived ? ` <span class="wheel-archived-tag">${esc(s.L("Đã ẩn", "Archived"))}</span>` : ""}</span>
          <span style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap">
            <span class="wheel-delta-badge" data-wdelta="${i}"></span>
            <strong style="color:${ax.colorHex};font-size:12.5px" data-swp="${i}">${Number(ax.score.toFixed(1))}/10</strong>
          </span>
        </div>
        <input type="range" class="wheel-range-slider" min="1" max="10" step="0.5" value="${ax.score}" style="--area-color:${ax.colorHex}" data-sws="${i}" />
        <input type="text" class="wheel-area-note-inp" data-wnote="${i}" value="${esc(ax.note)}" placeholder="${esc(T("revWheelNotePlaceholder", "Ghi chú ngắn...", "Short note..."))}" maxlength="400" />
      </div>
    `).join("");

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
  // Main 2-Column Cascading Periodic Review Renderer
  // -------------------------------------------------------------------------
  function renderPeriodicReview(root, periodType, periodKey) {
    const s = D();
    const esc = s.esc;
    const bundle = rState.bundle;
    if (!bundle || bundle.period_type !== periodType || bundle.period_key !== periodKey) {
      root.innerHTML = `<div class="diary-card" style="color:var(--text-muted);font-size:13.5px">${esc(s.L("Đang tải dữ liệu tổng kết...", "Loading review..."))}</div>`;
      return;
    }

    const rev = bundle.review;
    const areas = s.getLifeAreas();
    const avgScore = computeAverageScore(bundle, areas);
    const ex = bundle.execution_summary || {};
    const ms = bundle.mood_summary || { yellow: 0, green: 0, red: 0, blue: 0, total: 0 };
    const hdrInfo = formatPeriodHeaderInfo(periodType, periodKey);

    const split = document.createElement("div");
    split.className = "review-split";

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

    // Compact collapsible execution summary strip (Tasks + Habit check-ins + Goals)
    leftHtml += `
      <details class="exec-summary-details">
        <summary>
          <span>✓ ${esc(T("revExecTasksDone", `${ex.completed_tasks_count || 0} việc hoàn thành`, `${ex.completed_tasks_count || 0} tasks done`, ex.completed_tasks_count || 0))} · 🔥 ${esc(T("revExecHabits", `${ex.habit_checkins_count || 0} check-in thói quen`, `${ex.habit_checkins_count || 0} habit check-ins`, ex.habit_checkins_count || 0))}</span>
          <span style="font-size:11.5px;color:var(--text-muted);white-space:nowrap;flex-shrink:0">${esc(T("revExecDetails", "Chi tiết ▾", "Details ▾"))}</span>
        </summary>
        <div class="exec-summary-body">
          ${(ex.completed_tasks || []).length
            ? ex.completed_tasks.slice(0, 20).map((tk) => `<div>✓ <strong>${esc(tk.title)}</strong>${tk.duration_minutes ? ` · ${tk.duration_minutes}p` : ""}</div>`).join("")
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
                  const pullTxt = `${g.icon || "🎯"} ${g.title} (${g.progress_pct}%)${g.why ? ` — ${g.why}` : ""}`;
                  return `
                    <div class="yr-goal-row-card">
                      ${revGoalThumbHtml(g, 44, areas)}
                      <div class="yr-goal-row-info">
                        <div class="yr-goal-row-top">
                          <strong class="yr-goal-row-title">${esc(g.title)}</strong>
                          ${gArea ? `<span class="note-meta-pill">${esc(gArea.icon)} ${esc(s.getAreaLabel(gArea))}</span>` : ""}
                          <span class="yr-goal-pct-pill">${g.progress_pct}%</span>
                        </div>
                        ${g.why ? `<div class="yr-goal-row-why">${esc(g.why)}</div>` : ""}
                      </div>
                      <button type="button" class="material-pull-btn" data-pull-target="highlights" data-pull-txt="${esc(pullTxt)}">→ ${esc(s.L("Pull", "Pull"))}</button>
                    </div>
                  `;
                }).join("")}
              </div>`}
        </div>
        <div class="yr-sub-head" style="margin-bottom:8px">📅 ${esc(s.L("QUARTERLY REVIEWS", "QUARTERLY REVIEWS"))}</div>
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

    rightCol.innerHTML = `
      <div class="review-sheet-top">
        <div style="min-width:0">
          <div style="font-size:16px;font-weight:700">${esc(hdrInfo.label)}</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:2px">
            <span style="font-size:12px;color:var(--text-muted)">${esc(T("revSheetSub", "Tờ tổng kết High-Level · 3 phần cốt lõi", "High-Level Synthesis Sheet · 3 Core Sections"))}</span>
            <span class="diary-save-pill" id="review-save-pill">${rev.exists ? esc(T("diarySaved", "Đã lưu", "Saved")) : ""}</span>
          </div>
        </div>
        <div class="review-sheet-actions">
          <button type="button" class="diary-btn tonal" id="btn-ai-draft" ${rState.aiLoading ? "disabled" : ""}>${s.SVGS.sparkle} <span>${esc(rState.aiLoading ? T("revAiDraftLoading", "Đang gạn lọc...", "Drafting...") : T("revAiDraftBtn", "AI gạn nháp", "AI Draft"))}</span></button>
          <button type="button" class="diary-btn" id="btn-copy-prompt">${s.SVGS.copy} <span>${esc(T("revCopyPromptBtn", "Copy Prompt", "Copy Prompt"))}</span></button>
        </div>
      </div>

      <!-- Collapsible Wheel of Life (Closed by default; avg + expand guaranteed single-line) -->
      <details class="wheel-disclosure" id="wheel-disclosure-box" ${rState.wheelOpen ? "open" : ""}>
        <summary>
          <span class="wheel-disclosure-summary-left">
            ${s.SVGS.wheel}
            <span>${esc(T("revWheelToggleTitle", "Chấm điểm cân bằng lĩnh vực", "Life Balance Wheel"))}</span>
            <span class="wheel-disclosure-avg" id="wheel-avg-summary">${esc(T("revWheelAvg", "TB", "Avg"))} ${avgScore}/10</span>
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
                <button type="button" class="diary-btn wheel-manage-areas-btn" id="btn-wheel-manage-areas">⚙ ${esc(s.L("Quản lý lĩnh vực", "Manage areas"))}</button>
                <button type="button" role="switch" aria-checked="${useCustom}" id="btn-wheel-override-switch" class="fluent-switch ${useCustom ? "active" : ""}">
                  <span class="fluent-switch-thumb"></span>
                </button>
              </div>
            </div>
            ${hasTrend ? buildTrendLineSvg(bundle.trend_series) : ""}
          ` : `
            <div class="wheel-body-toolbar">
              <button type="button" class="diary-btn wheel-manage-areas-btn" id="btn-wheel-manage-areas">⚙ ${esc(s.L("Quản lý lĩnh vực", "Manage areas"))}</button>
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
            <strong style="font-size:13px;color:var(--accent-text)">✨ ${esc(T("revAiBannerTitle", "Bản nháp AI gạn lọc từ cấp dưới", "AI Synthesis Draft from Lower Tier"))}</strong>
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
          ${aiDraft.mood_insight ? `<div class="ai-draft-mood-note"><strong>🧭 ${esc(T("revAiMoodInsight", "Nhịp năng lượng Mood Meter:", "Mood Meter Energy Insight:"))}</strong> ${esc(aiDraft.mood_insight)}</div>` : ""}
          ${(aiDraft.reflection_questions || []).length ? `
            <div class="ai-draft-questions">
              <strong>💭 ${esc(T("revAiQuestionsTitle", "Câu hỏi gợi mở:", "Reflection Questions:"))}</strong>
              <ul style="margin:4px 0 0;padding-left:18px">${aiDraft.reflection_questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>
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

      <!-- 3 Core Sections -->
      <div>
        <label class="sheet-section-lbl" for="sheet-highlights">${esc(T("revSec1Label", "1. Điểm sáng & Chuyển biến nổi bật", "1. Highlights & Key Shifts"))}</label>
        <textarea id="sheet-highlights" class="sheet-textarea" placeholder="${esc(T("revSec1Placeholder", "Những kết quả, khoảnh khắc hay bước tiến đáng ghi nhận nhất trong kỳ...", "Key wins, memorable shifts, or moments worth noting..."))}">${esc(rev.highlights_md || "")}</textarea>
      </div>

      <div>
        <label class="sheet-section-lbl" for="sheet-lessons">${esc(T("revSec2Label", "2. Nhận thức & Bài học cốt lõi", "2. Core Insights & Lessons"))}</label>
        <textarea id="sheet-lessons" class="sheet-textarea" placeholder="${esc(T("revSec2Placeholder", "Điều sâu sắc nhất bạn rút ra được về bản thân và cách vận hành cuộc sống...", "Deepest insights or patterns about yourself and your rhythm..."))}">${esc(rev.lessons_md || "")}</textarea>
      </div>

      ${periodType === "year" ? (() => {
        const nextYr = bundle.next_year || (Number(periodKey) + 1);
        const nyv = bundle.next_year_vision || { year: nextYr, north_star: "", subtitle: "", exists: false };
        const nyg = bundle.next_year_goals || [];
        return `
          <div>
            <div class="sheet-section-lbl">${esc(s.L(`3. Tầm nhìn Năm tới · Gieo mầm (${nextYr})`, `3. Next Year Vision · Seeding ${nextYr}`))}</div>
            <div class="yr-seeding-card">
              <div class="yr-seed-head">
                <span class="yr-seed-badge">✨ ${esc(s.L(`Đồng bộ sang Vision Board (${nextYr})`, `Synced to Vision Board (${nextYr})`))}</span>
                <button type="button" class="yr-seed-open-btn" id="btn-open-vision-board">${esc(s.L("Mở Vision Board ↗", "Open Vision Board ↗"))}</button>
              </div>

              <div class="yr-seed-ns-box">
                <div class="yr-seed-ns-top">
                  <span class="yr-seed-ns-lbl">🧭 ${esc(s.L(`North Star năm ${nextYr}`, `${nextYr} North Star`))}</span>
                  <span class="diary-save-pill" id="yr-seed-ns-status">${nyv.exists ? esc(T("diarySaved", "Đã lưu", "Saved")) : ""}</span>
                </div>
                <input type="text" id="yr-seed-ns-title" class="yr-seed-ns-input" maxlength="300" value="${esc(nyv.north_star || "")}" placeholder="${esc(s.L(`Câu chủ đề cho năm ${nextYr} (vd: Sống sâu, làm gọn, giữ tâm vững)...`, `Guiding theme for ${nextYr} (e.g. Live deeply, stay focused)...`))}" />
                <input type="text" id="yr-seed-ns-sub" class="yr-seed-sub-input" maxlength="500" value="${esc(nyv.subtitle || "")}" placeholder="${esc(s.L("Dòng phụ / lời nhắc nhẹ (tùy chọn)...", "Optional guiding subtitle..."))}" />
              </div>

              <div class="yr-seed-goals-wrap">
                <div class="yr-seed-goals-top">
                  <span class="yr-seed-ns-lbl">🎯 ${esc(s.L(`${nextYr} Vision Goals`, `${nextYr} Vision Goals`))} (${nyg.length})</span>
                  <button type="button" class="diary-btn tonal" id="btn-yr-seed-add-goal" style="padding:4px 11px;font-size:12px">+ ${esc(s.L(`Thêm Vision Goal (${nextYr})`, `Add Vision Goal (${nextYr})`))}</button>
                </div>
                <div class="yr-seed-goals-list">
                  ${nyg.length === 0
                    ? `<div class="yr-goals-empty">${esc(s.L(`Chưa gieo mục tiêu nào cho năm ${nextYr}. Bấm "+ Thêm Vision Goal" để bắt đầu.`, `No vision goals seeded for ${nextYr} yet. Click "+ Add Vision Goal" to start.`))}</div>`
                    : nyg.map((g) => {
                        const areaObj = areas.find((a) => a.id === (g.area || g.area_id));
                        const sgTxt = (g.sub_goals_summary || []).slice(0, 2).join(" · ");
                        return `
                          <button type="button" class="yr-seed-goal-row" data-seed-edit-goal="${esc(g.id)}">
                            ${revGoalThumbHtml(g, 36, areas)}
                            <div class="yr-seed-goal-info">
                              <div class="yr-seed-goal-title-row">
                                <strong>${esc(g.title)}</strong>
                                ${areaObj ? `<span class="note-meta-pill">${esc(areaObj.icon)} ${esc(s.getAreaLabel(areaObj))}</span>` : ""}
                              </div>
                              ${sgTxt ? `<div class="yr-seed-goal-sub">${esc(sgTxt)}</div>` : (g.why ? `<div class="yr-seed-goal-sub" style="font-style:italic">${esc(g.why)}</div>` : "")}
                            </div>
                          </button>
                        `;
                      }).join("")}
                </div>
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
              <div class="rev-prog-habits-hdr">${esc(T("revProgHabitsTitle", "🌱 Mức thói quen cho tháng tới", "🌱 Habit Levels for Next Month"))}</div>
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

    // Mount Interactive Wheel SVG inside disclosure
    mountInteractiveWheel(
      rightCol.querySelector("#split-wheel-svg"),
      rightCol.querySelector("#split-wheel-sliders"),
      bundle,
      areas,
      (newAvg) => {
        const avgEl = rightCol.querySelector("#wheel-avg-summary");
        if (avgEl) avgEl.textContent = `${T("revWheelAvg", "TB", "Avg")} ${newAvg}/10`;
      }
    );

    // Attach Lite Markdown Editors on Sections 1 & 2
    const hlEditor = s.attachLiteMarkdownEditor(rightCol.querySelector("#sheet-highlights"), {
      variant: "sheet",
      onChange: (val) => {
        rev.highlights_md = val;
        scheduleReviewSave();
      }
    });
    const lsEditor = s.attachLiteMarkdownEditor(rightCol.querySelector("#sheet-lessons"), {
      variant: "sheet",
      onChange: (val) => {
        rev.lessons_md = val;
        scheduleReviewSave();
      }
    });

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
    leftCol.querySelectorAll("[data-pull-txt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.pullTarget;
        const line = `- ${btn.dataset.pullTxt.replace(/\r?\n/g, " ").trim()}`;
        if (target === "lessons") {
          rev.lessons_md = rev.lessons_md ? `${rev.lessons_md.trim()}\n${line}` : line;
          lsEditor?.sync(rev.lessons_md);
          lsEditor?.wrap.classList.remove("sheet-flash");
          void lsEditor?.wrap.offsetWidth;
          lsEditor?.wrap.classList.add("sheet-flash");
        } else {
          rev.highlights_md = rev.highlights_md ? `${rev.highlights_md.trim()}\n${line}` : line;
          hlEditor?.sync(rev.highlights_md);
          hlEditor?.wrap.classList.remove("sheet-flash");
          void hlEditor?.wrap.offsetWidth;
          hlEditor?.wrap.classList.add("sheet-flash");
        }
        scheduleReviewSave();
        s.showToast(s.L("→ Đã đưa ý sang tờ Tổng kết!", "→ Pulled into synthesis sheet!"));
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

      const nsTitleEl = rightCol.querySelector("#yr-seed-ns-title");
      const nsSubEl = rightCol.querySelector("#yr-seed-ns-sub");
      const nsStatusEl = rightCol.querySelector("#yr-seed-ns-status");
      const scheduleVisionSeedSave = () => {
        if (nsStatusEl) {
          nsStatusEl.textContent = T("diarySaving", "Đang lưu...", "Saving...");
          nsStatusEl.classList.add("is-saving");
        }
        const nextVisionObj = {
          year: nextYr,
          north_star: nsTitleEl?.value || "",
          subtitle: nsSubEl?.value || "",
          exists: Boolean((nsTitleEl?.value || "").trim() || (nsSubEl?.value || "").trim())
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
  }

  window.addEventListener("localtodo:vision-changed", (ev) => {
    const v = ev.detail;
    if (!v || rState.periodType !== "year" || !rState.bundle) return;
    const nextYr = rState.bundle.next_year || (Number(rState.periodKey) + 1);
    if (Number(v.year) === Number(nextYr)) {
      rState.bundle.next_year_vision = v;
      storeBundleCache(rState.periodType, rState.periodKey, rState.bundle);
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
    hasPendingChanges: () => Boolean(rState.dirtyKey),
    isEditingReview: () => Boolean(rState.dirtyKey || rState.saveTimer || rState.visionSaveTimer)
  };
})();
