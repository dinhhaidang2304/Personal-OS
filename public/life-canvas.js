(() => {
  "use strict";

  // =========================================================================
  // Personal OS — Chặng 1: Life Canvas Studio (2 Stages) & Global Yes/No Compass
  // Zero-build Vanilla JS IIFE · Material 3 & Fluent 2 · Light/Dark · VI/EN
  // =========================================================================

  const DEFAULT_LOOKBACK_PROMPTS = [
    {
      id: "moments",
      vi: "Nhìn lại chặng vừa qua, 3 khoảnh khắc nào bạn nhớ nhất / tự hào nhất?",
      en: "Looking back, what are the 3 moments you remember most or feel proudest of?"
    },
    {
      id: "gratitude",
      vi: "3 người nào bạn cảm thấy biết ơn / trân trọng nhất?",
      en: "Who are the 3 people you feel most grateful for?"
    },
    {
      id: "lessons",
      vi: "3 bài học / nhận thức nào đọng lại sâu sắc nhất với bạn?",
      en: "What 3 lessons or insights stayed with you the deepest?"
    },
    {
      id: "wins",
      vi: "3 thành tựu nào bạn muốn neo lại trong mình nhất?",
      en: "What 3 wins or achievements do you want to anchor within yourself?"
    },
    {
      id: "redo",
      vi: "Nếu có thể làm lại bất kỳ điều gì, bạn sẽ chọn làm khác đi điều gì?",
      en: "If you could redo anything, what would you choose to do differently?"
    }
  ];

  const DEFAULT_FOCUS_QUESTION = {
    vi: "Nếu gác lại mọi thứ và chọn 3 lĩnh vực quan trọng nhất trong năm nay để tập trung bứt phá, bạn chọn gì?",
    en: "If you set everything else aside and pick the ~3 most important life areas to focus on this year, which ones would you choose?"
  };

  const st = {
    studioOpen: false,
    studioYear: new Date().getFullYear(),
    studioStep: 1, // 1 = Lookback, 2 = Look Ahead
    studioOnClose: null,
    draftVision: null,
    saveTimer: null,
    saving: false,
    dirty: false,
    customizerOpen: false,
    aheadQuestionEditing: false,
    activePromptId: "moments",
    recallLoading: false,
    recallKey: "",
    recallData: { lessons: [], reviews: [], goals: [] },
    compassOpen: false,
    quickResourceEl: null
  };

  function bridge() {
    return window.LocalTodoBridge || null;
  }

  function getAppState() {
    return bridge()?.getState?.() || {};
  }

  function getLang() {
    return (window.TodoI18n && window.TodoI18n.getLang()) || (document.documentElement.lang === "vi" ? "vi" : "en");
  }

  function L(vi, en) {
    return getLang() === "en" ? en : vi;
  }

  function t(key, ...args) {
    if (window.TodoI18n && typeof window.TodoI18n.t === "function") {
      return window.TodoI18n.t(key, ...args);
    }
    return key;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function api(url, opts = {}) {
    if (bridge()?.apiRequest) {
      return bridge().apiRequest(url, opts);
    }
    const res = await fetch(url, {
      ...opts,
      headers: { "Content-Type": "application/json", ...(opts.headers || {}) }
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
    return data;
  }

  function emptyLookback() {
    return {
      mode: "full_year",
      moments: "",
      gratitude: "",
      lessons: "",
      wins: "",
      redo: "",
      custom_answers: {}
    };
  }

  function cloneVisionForYear(year) {
    const appState = getAppState();
    const raw = (appState.yearVisions && appState.yearVisions[String(year)]) || null;
    const lb = (raw && raw.lookback && typeof raw.lookback === "object") ? raw.lookback : {};
    return {
      year: Number(year),
      north_star: String((raw && raw.north_star) || ""),
      subtitle: String((raw && raw.subtitle) || ""),
      focus_areas: Array.isArray(raw && raw.focus_areas) ? [...raw.focus_areas] : [],
      area_resources: (raw && raw.area_resources && typeof raw.area_resources === "object")
        ? { ...raw.area_resources }
        : {},
      lookback: {
        mode: lb.mode === "mid_year" ? "mid_year" : "full_year",
        moments: String(lb.moments || ""),
        gratitude: String(lb.gratitude || ""),
        lessons: String(lb.lessons || ""),
        wins: String(lb.wins || ""),
        redo: String(lb.redo || ""),
        custom_answers: (lb.custom_answers && typeof lb.custom_answers === "object")
          ? { ...lb.custom_answers }
          : {}
      }
    };
  }

  function autoGrowTextarea(el) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(76, el.scrollHeight + 2)}px`;
  }

  // -------------------------------------------------------------------------
  // Coaching Prompts Helpers (Synced with app_settings.coaching_prompts)
  // -------------------------------------------------------------------------
  function getLookbackPromptConfig() {
    const cp = (getAppState().coachingPrompts || {}).life_canvas_lookback || {};
    const overrides = (cp.overrides && typeof cp.overrides === "object") ? cp.overrides : {};
    const hidden = new Set(Array.isArray(cp.hidden) ? cp.hidden.map(String) : []);
    const custom = Array.isArray(cp.custom)
      ? cp.custom.filter((c) => c && typeof c === "object" && c.id && String(c.label || "").trim())
      : [];
    return { overrides, hidden, custom };
  }

  function getResolvedLookbackPrompts(includeHidden = false) {
    const { overrides, hidden, custom } = getLookbackPromptConfig();
    const lang = getLang();
    const items = [];
    for (const def of DEFAULT_LOOKBACK_PROMPTS) {
      const isHidden = hidden.has(def.id);
      if (!includeHidden && isHidden) continue;
      items.push({
        id: def.id,
        label: String(overrides[def.id] || def[lang] || def.vi),
        isCustom: false,
        hidden: isHidden
      });
    }
    for (const c of custom) {
      const isHidden = hidden.has(c.id);
      if (!includeHidden && isHidden) continue;
      items.push({
        id: String(c.id),
        label: String(c.label || ""),
        isCustom: true,
        hidden: isHidden
      });
    }
    return items;
  }

  function getFocusGuidingQuestion() {
    const cp = (getAppState().coachingPrompts || {}).life_canvas_ahead || {};
    const customQ = String(cp.focus_question || "").trim();
    return customQ || DEFAULT_FOCUS_QUESTION[getLang()] || DEFAULT_FOCUS_QUESTION.en;
  }

  async function saveLookbackPromptsConfig(nextCfg) {
    if (!bridge()?.saveCoachingPrompts) return;
    try {
      await bridge().saveCoachingPrompts({ life_canvas_lookback: nextCfg });
      bridge()?.showToast?.(L("Đã lưu bộ câu hỏi khai vấn", "Saved coaching questions"));
    } catch (err) {
      bridge()?.showToast?.(err.message, true);
    }
  }

  async function saveAheadPromptConfig(nextQuestion) {
    if (!bridge()?.saveCoachingPrompts) return;
    try {
      const clean = String(nextQuestion || "").trim();
      await bridge().saveCoachingPrompts({
        life_canvas_ahead: clean ? { focus_question: clean } : null
      });
      bridge()?.showToast?.(L("Đã lưu câu hỏi dẫn đường", "Saved guiding question"));
    } catch (err) {
      bridge()?.showToast?.(err.message, true);
    }
  }

  // -------------------------------------------------------------------------
  // Auto-save for Studio Draft (600ms debounce, partial-merge safe)
  // -------------------------------------------------------------------------
  function updateStudioSavePill(text, isSaving) {
    const pill = document.getElementById("lc-studio-save-pill");
    if (!pill) return;
    pill.textContent = text;
    pill.classList.toggle("is-saving", Boolean(isSaving));
  }

  function scheduleStudioSave() {
    st.dirty = true;
    updateStudioSavePill(t("visionSaving"), true);
    if (st.draftVision) {
      bridge()?.updateYearVisionLocal?.({
        ...st.draftVision,
        exists: true
      });
    }
    if (st.saveTimer) clearTimeout(st.saveTimer);
    st.saveTimer = setTimeout(() => {
      flushStudioSave();
    }, 600);
  }

  async function flushStudioSave() {
    if (st.saveTimer) {
      clearTimeout(st.saveTimer);
      st.saveTimer = null;
    }
    if (!st.dirty || !st.draftVision) return null;
    st.dirty = false;
    st.saving = true;
    updateStudioSavePill(t("visionSaving"), true);
    try {
      const payload = {
        north_star: st.draftVision.north_star,
        subtitle: st.draftVision.subtitle,
        focus_areas: st.draftVision.focus_areas,
        area_resources: st.draftVision.area_resources,
        lookback: st.draftVision.lookback
      };
      const saved = await api(`/api/year-visions/${st.draftVision.year}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      bridge()?.updateYearVisionLocal?.(saved);
      window.dispatchEvent(new CustomEvent("localtodo:vision-changed", { detail: saved }));
      updateStudioSavePill(t("visionSaved"), false);
      return saved;
    } catch (err) {
      st.dirty = true;
      updateStudioSavePill("", false);
      bridge()?.showToast?.(err.message, true);
      return null;
    } finally {
      st.saving = false;
    }
  }

  // -------------------------------------------------------------------------
  // Recall Material Loader (Stage 1 Right Rail)
  // -------------------------------------------------------------------------
  function daysAgoISO(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  async function loadRecallMaterial(force = false) {
    if (!st.draftVision) return;
    const mode = st.draftVision.lookback.mode === "mid_year" ? "mid_year" : "full_year";
    const targetPrevYear = st.studioYear - 1;
    const key = `${st.studioYear}:${mode}`;
    if (!force && st.recallKey === key && !st.recallLoading) return;

    st.recallKey = key;
    st.recallLoading = true;
    renderRecallRailIntoDom();

    const cutoff90 = daysAgoISO(90);
    const matchesRange = (dateStr) => {
      const s = String(dateStr || "");
      if (!s) return false;
      if (mode === "mid_year") return s >= cutoff90;
      return s.startsWith(`${targetPrevYear}-`);
    };

    try {
      const [lessonsRes, yearRevRes] = await Promise.all([
        api("/api/diary/lessons").catch(() => ({ lessons: [] })),
        api(`/api/reviews/year/${targetPrevYear}`).catch(() => null)
      ]);

      const rawLessons = Array.isArray(lessonsRes && lessonsRes.lessons) ? lessonsRes.lessons : [];
      const lessons = rawLessons
        .filter((n) => matchesRange(n.date))
        .slice(0, 12)
        .map((n) => ({
          date: n.date,
          title: n.title || "",
          text: String(n.lesson_text || n.content_md || n.title || "").trim()
        }))
        .filter((x) => x.text);

      const reviews = [];
      if (yearRevRes && yearRevRes.review && yearRevRes.review.exists) {
        const yrRev = yearRevRes.review;
        if (String(yrRev.highlights_md || "").trim()) {
          reviews.push({
            label: L(`Tổng kết năm ${targetPrevYear} · Điểm sáng`, `${targetPrevYear} Yearly Highlights`),
            text: String(yrRev.highlights_md).trim().slice(0, 320)
          });
        }
        if (String(yrRev.lessons_md || "").trim()) {
          reviews.push({
            label: L(`Tổng kết năm ${targetPrevYear} · Bài học`, `${targetPrevYear} Yearly Lessons`),
            text: String(yrRev.lessons_md).trim().slice(0, 320)
          });
        }
      }
      const sourceCards = Array.isArray(yearRevRes && yearRevRes.source_cards) ? yearRevRes.source_cards : [];
      for (const sc of sourceCards) {
        if (sc.kind === "review_card") {
          const snippet = String(sc.lessons_md || sc.highlights_md || "").trim();
          if (snippet) {
            reviews.push({
              label: getLang() === "en" ? (sc.label_en || sc.period_key) : (sc.label || sc.period_key),
              text: snippet.slice(0, 260)
            });
          }
        }
      }
      // Also pull recent quarterly/monthly wheel_reviews when in mid_year mode
      if (mode === "mid_year" && reviews.length < 4) {
        const allRevs = getAppState().wheelReviews || [];
        for (const r of allRevs) {
          if (r.period_type !== "quarter" && r.period_type !== "month") continue;
          const txt = String(r.lessons_md || r.highlights_md || r.lessons || r.wins || "").trim();
          if (!txt) continue;
          reviews.push({
            label: `${r.period_type.toUpperCase()} ${r.period_key}`,
            text: txt.slice(0, 260)
          });
          if (reviews.length >= 6) break;
        }
      }

      const appGoals = getAppState().goals || [];
      const goals = appGoals
        .filter((g) => g.status !== "archived" && (mode === "mid_year" ? (g.year === st.studioYear || g.year === targetPrevYear) : g.year === targetPrevYear))
        .slice(0, 8)
        .map((g) => ({
          id: g.id,
          title: g.title,
          icon: g.icon || "🎯",
          year: g.year,
          why: String(g.why || "").trim()
        }));

      st.recallData = { lessons, reviews: reviews.slice(0, 8), goals };
    } finally {
      st.recallLoading = false;
      renderRecallRailIntoDom();
    }
  }

  function insertTextIntoActivePrompt(text) {
    const clean = String(text || "").trim();
    if (!clean || !st.draftVision) return;
    const prompts = getResolvedLookbackPrompts(false);
    let targetId = st.activePromptId;
    if (!prompts.some((p) => p.id === targetId)) {
      targetId = (prompts[0] && prompts[0].id) || "lessons";
    }
    const isBuiltIn = DEFAULT_LOOKBACK_PROMPTS.some((d) => d.id === targetId);
    const lb = st.draftVision.lookback;
    const curVal = isBuiltIn ? String(lb[targetId] || "") : String((lb.custom_answers && lb.custom_answers[targetId]) || "");
    const nextVal = curVal.trim() ? `${curVal.trim()}\n- ${clean}` : `- ${clean}`;
    if (isBuiltIn) {
      lb[targetId] = nextVal;
    } else {
      lb.custom_answers[targetId] = nextVal;
    }
    const ta = document.querySelector(`#life-canvas-studio-modal textarea[data-prompt-id="${CSS.escape(targetId)}"]`);
    if (ta) {
      ta.value = nextVal;
      autoGrowTextarea(ta);
      ta.focus();
    }
    scheduleStudioSave();
    bridge()?.showToast?.(L("← Đã chèn vào câu hỏi đang chọn", "← Inserted into active question"));
  }

  function renderRecallRailIntoDom() {
    const container = document.getElementById("lc-recall-body");
    if (!container) return;
    container.textContent = "";
    if (st.recallLoading) {
      const p = document.createElement("p");
      p.className = "lc-compass-empty";
      p.textContent = L("Đang tải chất liệu gợi nhớ...", "Loading recall material...");
      container.appendChild(p);
      return;
    }

    const { lessons, reviews, goals } = st.recallData;
    if (!lessons.length && !reviews.length && !goals.length) {
      const p = document.createElement("p");
      p.className = "lc-compass-empty";
      p.textContent = L(
        "Chưa có ghi chép bài học, tổng kết hay mục tiêu cũ trong giai đoạn này. Bạn vẫn có thể tự do ghi lại suy ngẫm bên trái.",
        "No past lessons, reviews, or goals found for this timeframe yet. Feel free to write your reflections directly on the left."
      );
      container.appendChild(p);
      return;
    }

    const addGroup = (title, items, formatMeta, formatText) => {
      if (!items.length) return;
      const group = document.createElement("div");
      const h = document.createElement("div");
      h.className = "lc-recall-group-title";
      h.textContent = title;
      group.appendChild(h);

      const list = document.createElement("div");
      list.style.display = "flex";
      list.style.flexDirection = "column";
      list.style.gap = "7px";

      for (const item of items) {
        const card = document.createElement("div");
        card.className = "lc-recall-card";
        const top = document.createElement("div");
        top.className = "lc-recall-card-top";
        const metaSpan = document.createElement("span");
        metaSpan.textContent = formatMeta(item);
        const insBtn = document.createElement("button");
        insBtn.type = "button";
        insBtn.className = "lc-recall-insert-btn";
        insBtn.textContent = L("← Chèn", "← Insert");
        insBtn.addEventListener("click", () => insertTextIntoActivePrompt(formatText(item)));
        top.append(metaSpan, insBtn);

        const body = document.createElement("div");
        body.className = "lc-recall-card-text";
        const txt = formatText(item);
        body.textContent = txt.length > 220 ? `${txt.slice(0, 220)}…` : txt;
        card.append(top, body);
        list.appendChild(card);
      }
      group.appendChild(list);
      container.appendChild(group);
    };

    addGroup(
      `⭐ ${L("Bài học đã ghim", "Starred Lessons")}`,
      lessons,
      (x) => `${x.date}${x.title ? ` · ${x.title}` : ""}`,
      (x) => x.text
    );
    addGroup(
      `📘 ${L("Điểm sáng & Tổng kết kỳ trước", "Past Reviews")}`,
      reviews,
      (x) => x.label,
      (x) => x.text
    );
    addGroup(
      `🎯 ${L("Mục tiêu lớn chặng trước", "Previous Big Goals")}`,
      goals,
      (x) => `${x.icon} ${x.year}`,
      (x) => (x.why ? `${x.title} — ${x.why}` : x.title)
    );
  }

  // -------------------------------------------------------------------------
  // Studio Modal Rendering (Stage 1 & Stage 2)
  // -------------------------------------------------------------------------
  function ensureStudioModalRoot() {
    let overlay = document.getElementById("life-canvas-studio-modal");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "life-canvas-studio-modal";
    overlay.className = "lc-studio-overlay hidden";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "lc-studio-title");
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeStudio();
    });
    document.body.appendChild(overlay);
    return overlay;
  }

  function renderStudioModal() {
    if (!st.studioOpen || !st.draftVision) return;
    const overlay = ensureStudioModalRoot();
    overlay.classList.remove("hidden");
    overlay.textContent = "";

    const shell = document.createElement("div");
    shell.className = "lc-studio-shell";

    // Header
    const header = document.createElement("header");
    header.className = "lc-studio-header";

    const titleWrap = document.createElement("div");
    titleWrap.className = "lc-studio-title-wrap";
    const h2 = document.createElement("h2");
    h2.id = "lc-studio-title";
    h2.className = "lc-studio-title";
    h2.textContent = t("lcStudioTitle", st.studioYear);
    titleWrap.appendChild(h2);

    const stepper = document.createElement("div");
    stepper.className = "lc-studio-stepper";
    stepper.setAttribute("role", "tablist");
    for (const stepDef of [
      { id: 1, label: L("1. Nhìn lại", "1. Look Back") },
      { id: 2, label: L("2. Nhìn tới", "2. Look Ahead") }
    ]) {
      const sb = document.createElement("button");
      sb.type = "button";
      sb.className = "lc-step-btn" + (st.studioStep === stepDef.id ? " active" : "");
      sb.dataset.studioStep = String(stepDef.id);
      sb.setAttribute("role", "tab");
      sb.setAttribute("aria-selected", String(st.studioStep === stepDef.id));
      sb.textContent = stepDef.label;
      sb.addEventListener("click", () => {
        st.studioStep = stepDef.id;
        renderStudioModal();
      });
      stepper.appendChild(sb);
    }

    const headerRight = document.createElement("div");
    headerRight.className = "lc-studio-header-right";
    const savePill = document.createElement("span");
    savePill.id = "lc-studio-save-pill";
    savePill.className = "lc-save-pill" + (st.saving ? " is-saving" : "");
    savePill.textContent = st.saving ? t("visionSaving") : t("visionSaved");
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "icon-btn";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", () => closeStudio());
    headerRight.append(savePill, closeBtn);

    header.append(titleWrap, stepper, headerRight);

    // Body
    const body = document.createElement("div");
    body.className = "lc-studio-body";
    if (st.studioStep === 1) {
      renderStage1Lookback(body);
    } else {
      renderStage2LookAhead(body);
    }

    // Footer
    const footer = document.createElement("footer");
    footer.className = "lc-studio-footer";
    if (st.studioStep === 1) {
      const leftHint = document.createElement("span");
      leftHint.className = "muted-small";
      leftHint.textContent = L(
        "Không bắt buộc trả lời đủ mọi câu — bạn có thể sang Bước 2 bất cứ lúc nào.",
        "No need to answer every question — move to Step 2 whenever you feel ready."
      );
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "primary-btn";
      nextBtn.id = "btn-lc-next-step";
      nextBtn.textContent = L("Sang Bước 2: Nhìn tới →", "Continue to Step 2: Look Ahead →");
      nextBtn.addEventListener("click", () => {
        st.studioStep = 2;
        renderStudioModal();
      });
      footer.append(leftHint, nextBtn);
    } else {
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "secondary-btn";
      backBtn.textContent = L("← Quay lại Nhìn lại", "← Back to Look Back");
      backBtn.addEventListener("click", () => {
        st.studioStep = 1;
        renderStudioModal();
      });
      const doneBtn = document.createElement("button");
      doneBtn.type = "button";
      doneBtn.className = "primary-btn";
      doneBtn.id = "btn-lc-finish-studio";
      doneBtn.textContent = L("Hoàn tất & Ngắm Bức Tranh Cuộc Đời →", "Finish & View Life Canvas →");
      doneBtn.addEventListener("click", async () => {
        await closeStudio();
      });
      footer.append(backBtn, doneBtn);
    }

    shell.append(header, body, footer);
    overlay.appendChild(shell);

    if (st.studioStep === 1) {
      loadRecallMaterial(false);
    }
  }

  function renderStage1Lookback(container) {
    const lb = st.draftVision.lookback;
    const prevYr = st.studioYear - 1;

    const toolbar = document.createElement("div");
    toolbar.className = "lc-stage1-toolbar";

    const modeSeg = document.createElement("div");
    modeSeg.className = "fluent-segmented";
    modeSeg.setAttribute("role", "tablist");
    for (const m of [
      { id: "full_year", label: L(`Cả năm vừa qua (${prevYr})`, `Past full year (${prevYr})`) },
      { id: "mid_year", label: L("Từ thời điểm hiện tại · 90 ngày qua", "From today · Past 90 days") }
    ]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fluent-seg-btn" + (lb.mode === m.id ? " active" : "");
      btn.dataset.lookbackMode = m.id;
      btn.textContent = m.label;
      btn.addEventListener("click", () => {
        if (lb.mode === m.id) return;
        lb.mode = m.id;
        scheduleStudioSave();
        renderStudioModal();
      });
      modeSeg.appendChild(btn);
    }

    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.id = "btn-lc-customize-prompts";
    customBtn.className = "secondary-btn goal-small-btn" + (st.customizerOpen ? " active" : "");
    customBtn.textContent = L("✎ Tùy chỉnh câu hỏi", "✎ Customize questions");
    customBtn.addEventListener("click", () => {
      st.customizerOpen = !st.customizerOpen;
      renderStudioModal();
    });

    toolbar.append(modeSeg, customBtn);
    container.appendChild(toolbar);

    if (st.customizerOpen) {
      container.appendChild(buildPromptCustomizerPanel());
    }

    const grid = document.createElement("div");
    grid.className = "lc-stage1-grid";

    // Left Column: Coaching Questions
    const leftCol = document.createElement("div");
    leftCol.className = "lc-prompts-list";
    const visiblePrompts = getResolvedLookbackPrompts(false);

    if (!visiblePrompts.length) {
      const p = document.createElement("p");
      p.className = "lc-compass-empty";
      p.textContent = L("Tất cả câu hỏi đang bị ẩn. Mở '✎ Tùy chỉnh câu hỏi' để bật lại hoặc khôi phục mặc định.", "All questions are hidden. Open '✎ Customize questions' to restore defaults.");
      leftCol.appendChild(p);
    }

    visiblePrompts.forEach((pr, idx) => {
      const card = document.createElement("div");
      card.className = "lc-prompt-card";

      const lbl = document.createElement("label");
      lbl.className = "lc-prompt-label";
      lbl.setAttribute("for", `lc-prompt-ta-${pr.id}`);
      lbl.textContent = `${idx + 1}. ${pr.label}`;

      const ta = document.createElement("textarea");
      ta.id = `lc-prompt-ta-${pr.id}`;
      ta.className = "lc-autogrow-textarea";
      ta.dataset.promptId = pr.id;
      ta.maxLength = 4000;
      ta.placeholder = L("Viết chậm rãi những gì hiện lên trong đầu bạn...", "Write calmly whatever comes to mind...");
      ta.value = pr.isCustom
        ? String((lb.custom_answers && lb.custom_answers[pr.id]) || "")
        : String(lb[pr.id] || "");

      ta.addEventListener("focus", () => {
        st.activePromptId = pr.id;
      });
      ta.addEventListener("input", () => {
        st.activePromptId = pr.id;
        if (pr.isCustom) {
          lb.custom_answers[pr.id] = ta.value;
        } else {
          lb[pr.id] = ta.value;
        }
        autoGrowTextarea(ta);
        scheduleStudioSave();
      });

      card.append(lbl, ta);
      leftCol.appendChild(card);
      requestAnimationFrame(() => autoGrowTextarea(ta));
    });

    // Right Column: Collapsible Recall Material Rail
    const recallDetails = document.createElement("details");
    recallDetails.className = "lc-recall-rail";
    recallDetails.open = window.innerWidth > 960;

    const recallSummary = document.createElement("summary");
    recallSummary.className = "lc-recall-summary";
    const rTitle = document.createElement("span");
    rTitle.textContent = `🗂 ${L("Chất liệu gợi nhớ", "Recall Material")}`;
    const rSub = document.createElement("span");
    rSub.className = "muted-small";
    rSub.textContent = lb.mode === "mid_year" ? L("90 ngày qua", "Last 90d") : String(prevYr);
    recallSummary.append(rTitle, rSub);

    const recallBody = document.createElement("div");
    recallBody.id = "lc-recall-body";
    recallBody.className = "lc-recall-body";

    recallDetails.append(recallSummary, recallBody);
    grid.append(leftCol, recallDetails);
    container.appendChild(grid);

    renderRecallRailIntoDom();
  }

  function buildPromptCustomizerPanel() {
    const { overrides, hidden, custom } = getLookbackPromptConfig();
    const localOverrides = { ...overrides };
    const localHidden = new Set(hidden);
    const localCustom = custom.map((c) => ({ ...c }));

    const panel = document.createElement("div");
    panel.className = "lc-customizer-panel";

    const head = document.createElement("div");
    head.className = "lc-customizer-head";
    const ttl = document.createElement("strong");
    ttl.textContent = L("Tùy chỉnh bộ câu hỏi Nhìn lại", "Customize Look Back Questions");
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "secondary-btn goal-small-btn";
    resetBtn.textContent = L("↺ Khôi phục mặc định", "↺ Reset to defaults");
    resetBtn.addEventListener("click", async () => {
      await saveLookbackPromptsConfig(null);
      renderStudioModal();
    });
    head.append(ttl, resetBtn);
    panel.appendChild(head);

    const rowsWrap = document.createElement("div");
    rowsWrap.style.display = "flex";
    rowsWrap.style.flexDirection = "column";
    rowsWrap.style.gap = "8px";

    const persistNow = async () => {
      const cleanOverrides = {};
      for (const def of DEFAULT_LOOKBACK_PROMPTS) {
        const val = String(localOverrides[def.id] || "").trim();
        const defTxt = def[getLang()] || def.en;
        if (val && val !== defTxt) cleanOverrides[def.id] = val;
      }
      const cleanCustom = localCustom.filter((c) => String(c.label || "").trim());
      const cleanHidden = Array.from(localHidden);
      const hasAny = Object.keys(cleanOverrides).length || cleanCustom.length || cleanHidden.length;
      await saveLookbackPromptsConfig(
        hasAny ? { overrides: cleanOverrides, hidden: cleanHidden, custom: cleanCustom } : null
      );
      renderStudioModal();
    };

    const allPrompts = getResolvedLookbackPrompts(true);
    for (const pr of allPrompts) {
      const row = document.createElement("div");
      row.className = "lc-customizer-row" + (localHidden.has(pr.id) ? " is-hidden-prompt" : "");

      const inp = document.createElement("input");
      inp.type = "text";
      inp.maxLength = 300;
      inp.value = pr.label;
      inp.addEventListener("input", () => {
        if (pr.isCustom) {
          const hit = localCustom.find((c) => c.id === pr.id);
          if (hit) hit.label = inp.value;
        } else {
          localOverrides[pr.id] = inp.value;
        }
      });

      const visBtn = document.createElement("button");
      visBtn.type = "button";
      visBtn.className = "secondary-btn goal-small-btn";
      visBtn.textContent = localHidden.has(pr.id) ? L("Hiện", "Show") : L("Ẩn", "Hide");
      visBtn.addEventListener("click", () => {
        if (localHidden.has(pr.id)) localHidden.delete(pr.id);
        else localHidden.add(pr.id);
        persistNow();
      });

      row.append(inp, visBtn);

      if (pr.isCustom) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "secondary-btn danger-outline goal-small-btn";
        delBtn.textContent = "✕";
        delBtn.addEventListener("click", () => {
          const idx = localCustom.findIndex((c) => c.id === pr.id);
          if (idx !== -1) localCustom.splice(idx, 1);
          localHidden.delete(pr.id);
          persistNow();
        });
        row.appendChild(delBtn);
      }

      rowsWrap.appendChild(row);
    }
    panel.appendChild(rowsWrap);

    const foot = document.createElement("div");
    foot.className = "lc-customizer-footer";

    const addCustomBtn = document.createElement("button");
    addCustomBtn.type = "button";
    addCustomBtn.className = "secondary-btn goal-small-btn";
    addCustomBtn.textContent = L("+ Thêm câu hỏi riêng", "+ Add custom question");
    addCustomBtn.addEventListener("click", async () => {
      const cid = `custom_${Date.now().toString(36)}`;
      localCustom.push({
        id: cid,
        label: L("Câu hỏi riêng của tôi...", "My custom reflection question...")
      });
      await persistNow();
    });

    const saveCustomBtn = document.createElement("button");
    saveCustomBtn.type = "button";
    saveCustomBtn.className = "primary-btn goal-small-btn";
    saveCustomBtn.textContent = L("Lưu thay đổi", "Save changes");
    saveCustomBtn.addEventListener("click", () => persistNow());

    foot.append(addCustomBtn, saveCustomBtn);
    panel.appendChild(foot);
    return panel;
  }

  function renderStage2LookAhead(container) {
    const appState = getAppState();
    const areas = appState.lifeAreas || [];
    const yr = st.studioYear;
    const stack = document.createElement("div");
    stack.className = "lc-stage2-stack";

    // --- Block 2.1: Focus Areas & Supporting Resources ---
    const focusCard = document.createElement("section");
    focusCard.className = "lc-stage2-card";

    const focusHead = document.createElement("div");
    focusHead.className = "lc-stage2-card-head";

    const focusTitleBox = document.createElement("div");
    focusTitleBox.style.flex = "1";
    if (st.aheadQuestionEditing) {
      const qInp = document.createElement("input");
      qInp.type = "text";
      qInp.className = "goal-text-input";
      qInp.maxLength = 300;
      qInp.value = getFocusGuidingQuestion();
      const qBtns = document.createElement("div");
      qBtns.style.cssText = "display:flex;gap:6px;margin-top:6px;";
      const qSave = document.createElement("button");
      qSave.type = "button";
      qSave.className = "primary-btn goal-small-btn";
      qSave.textContent = L("Lưu câu hỏi", "Save prompt");
      qSave.addEventListener("click", async () => {
        st.aheadQuestionEditing = false;
        await saveAheadPromptConfig(qInp.value);
        renderStudioModal();
      });
      const qReset = document.createElement("button");
      qReset.type = "button";
      qReset.className = "secondary-btn goal-small-btn";
      qReset.textContent = L("↺ Mặc định", "↺ Default");
      qReset.addEventListener("click", async () => {
        st.aheadQuestionEditing = false;
        await saveAheadPromptConfig("");
        renderStudioModal();
      });
      qBtns.append(qSave, qReset);
      focusTitleBox.append(qInp, qBtns);
    } else {
      const fh3 = document.createElement("h3");
      fh3.className = "lc-stage2-card-title";
      fh3.textContent = `★ ${getFocusGuidingQuestion()}`;
      const fSub = document.createElement("p");
      fSub.className = "lc-stage2-card-sub";
      fSub.textContent = L(
        "3 là con số gợi ý — bạn có thể chọn linh hoạt theo giai đoạn. Với mỗi lĩnh vực chọn, hãy ghi ngắn nguồn lực hỗ trợ bạn.",
        "3 is a gentle guideline — choose flexibly for your season. For each Focus Area, note the resources supporting you."
      );
      focusTitleBox.append(fh3, fSub);
    }

    const focusHeadBtns = document.createElement("div");
    focusHeadBtns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
    const editPromptBtn = document.createElement("button");
    editPromptBtn.type = "button";
    editPromptBtn.className = "secondary-btn goal-small-btn";
    editPromptBtn.textContent = L("✎ Sửa câu hỏi", "✎ Edit prompt");
    editPromptBtn.addEventListener("click", () => {
      st.aheadQuestionEditing = !st.aheadQuestionEditing;
      renderStudioModal();
    });
    const manageAreasBtn = document.createElement("button");
    manageAreasBtn.type = "button";
    manageAreasBtn.className = "secondary-btn goal-small-btn";
    manageAreasBtn.innerHTML = `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6h3.5M11 6h5.5M3.5 14h6.5M14 14h2.5"/><circle cx="9" cy="6" r="1.8"/><circle cx="12" cy="14" r="1.8"/></svg> ${t("lifeAreaManageBtn")}`;
    manageAreasBtn.addEventListener("click", () => bridge()?.openLifeAreasModal?.());
    focusHeadBtns.append(editPromptBtn, manageAreasBtn);

    focusHead.append(focusTitleBox, focusHeadBtns);
    focusCard.appendChild(focusHead);

    const areasGrid = document.createElement("div");
    areasGrid.className = "lc-focus-areas-grid";

    for (const area of areas) {
      const isSelected = st.draftVision.focus_areas.includes(area.id);
      const tile = document.createElement("div");
      tile.className = "lc-focus-area-tile" + (isSelected ? " is-selected" : "");
      tile.dataset.focusAreaId = area.id;

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "lc-focus-area-toggle";
      toggleBtn.setAttribute("aria-pressed", String(isSelected));
      const lbl = document.createElement("span");
      lbl.textContent = `${area.icon || "🎯"} ${bridge()?.getGoalAreaLabel?.(area.id) || area.name}`;
      const chk = document.createElement("span");
      chk.className = "lc-focus-area-check";
      chk.textContent = isSelected ? "★" : "+";
      toggleBtn.append(lbl, chk);
      toggleBtn.addEventListener("click", () => {
        if (isSelected) {
          st.draftVision.focus_areas = st.draftVision.focus_areas.filter((id) => id !== area.id);
        } else if (st.draftVision.focus_areas.length < 12) {
          st.draftVision.focus_areas = [...st.draftVision.focus_areas, area.id];
        }
        scheduleStudioSave();
        renderStudioModal();
      });
      tile.appendChild(toggleBtn);

      if (isSelected) {
        const resBox = document.createElement("div");
        resBox.className = "lc-resource-editor-box";
        const rLbl = document.createElement("label");
        rLbl.className = "lc-resource-editor-label";
        rLbl.textContent = L("Nguồn lực hỗ trợ", "Supporting resources");
        const rTa = document.createElement("textarea");
        rTa.className = "lc-resource-editor-input";
        rTa.maxLength = 1000;
        rTa.placeholder = t("lcResourceModalPlaceholder");
        rTa.value = String(st.draftVision.area_resources[area.id] || "");
        rTa.addEventListener("input", () => {
          const val = rTa.value.trim();
          if (val) st.draftVision.area_resources[area.id] = rTa.value;
          else delete st.draftVision.area_resources[area.id];
          scheduleStudioSave();
        });
        resBox.append(rLbl, rTa);
        tile.appendChild(resBox);
      }
      areasGrid.appendChild(tile);
    }
    focusCard.appendChild(areasGrid);
    stack.appendChild(focusCard);

    // --- Block 2.2: North Star YYYY ---
    const nsCard = document.createElement("section");
    nsCard.className = "lc-stage2-card";
    const nsH3 = document.createElement("h3");
    nsH3.className = "lc-stage2-card-title";
    nsH3.innerHTML = `<svg class="ui-svg ui-ic-amber" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><polygon points="12.8,7.2 11.2,11.2 7.2,12.8 8.8,8.8"/></svg> ${L(`Chốt Kim chỉ nam (North Star ${yr})`, `Set Your ${yr} North Star`)}`;

    const nsInp = document.createElement("input");
    nsInp.type = "text";
    nsInp.id = "lc-studio-north-star";
    nsInp.className = "goal-text-input";
    nsInp.maxLength = 300;
    nsInp.placeholder = t("visionNorthStarPlaceholder");
    nsInp.value = st.draftVision.north_star || "";
    nsInp.addEventListener("input", () => {
      st.draftVision.north_star = nsInp.value;
      scheduleStudioSave();
    });

    const subInp = document.createElement("input");
    subInp.type = "text";
    subInp.id = "lc-studio-subtitle";
    subInp.className = "goal-text-input";
    subInp.maxLength = 500;
    subInp.placeholder = t("visionSubtitlePlaceholder");
    subInp.value = st.draftVision.subtitle || "";
    subInp.addEventListener("input", () => {
      st.draftVision.subtitle = subInp.value;
      scheduleStudioSave();
    });

    nsCard.append(nsH3, nsInp, subInp);
    stack.appendChild(nsCard);

    // --- Block 2.3: Goals grouped by Focus Areas + Out-of-Focus + Deferred Shelf ---
    const goalsCard = document.createElement("section");
    goalsCard.className = "lc-stage2-card";

    const allYearGoals = (appState.goals || []).filter((g) => g.year === yr && g.status !== "archived");
    const activeYearGoals = allYearGoals.filter((g) => g.status !== "deferred");
    const deferredYearGoals = allYearGoals.filter((g) => g.status === "deferred");
    const focusSet = new Set(st.draftVision.focus_areas);

    const gHead = document.createElement("div");
    gHead.className = "lc-stage2-card-head";
    const gTitleBox = document.createElement("div");
    const gH3 = document.createElement("h3");
    gH3.className = "lc-stage2-card-title";
    gH3.innerHTML = `<svg class="ui-svg ui-ic-amber" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="4"/><circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none"/></svg> ${L(`Đặt Mục tiêu năm ${yr} (1–3 mục tiêu / lĩnh vực trọng tâm)`, `Set ${yr} Goals (1–3 per Focus Area)`)}`;
    const gSub = document.createElement("p");
    gSub.className = "lc-stage2-card-sub";
    gSub.textContent = L(
      "Cất bớt những mục tiêu chưa phải lúc xuống ngăn Để dành mùa sau để giữ sự sắc nét.",
      "Move not-now ideas to Saved for Next Season to keep your year sharp and calm."
    );
    gTitleBox.append(gH3, gSub);

    const capInd = document.createElement("span");
    capInd.className = "recommended-goals-indicator" + (activeYearGoals.length > 6 ? " is-amber" : "");
    capInd.title = t("lcRecommendedGoalsTip");
    capInd.textContent = t("lcRecommendedGoals", activeYearGoals.length);

    gHead.append(gTitleBox, capInd);
    goalsCard.appendChild(gHead);

    const renderStudioGoalRow = (g) => {
      const row = document.createElement("div");
      row.className = "lc-studio-goal-item";
      const info = document.createElement("div");
      info.className = "lc-studio-goal-info";
      const title = document.createElement("div");
      title.className = "lc-studio-goal-title";
      title.textContent = `${g.icon || "🎯"} ${g.title}`;
      const meta = document.createElement("div");
      meta.className = "lc-studio-goal-meta";
      const sgCnt = (g.sub_goals || []).length;
      meta.textContent = `${bridge()?.getGoalAreaLabel?.(g.area) || g.area || ""}${sgCnt ? ` · ${sgCnt} ${L("cột mốc/thói quen", "milestones/habits")}` : ""}`;
      info.append(title, meta);

      const acts = document.createElement("div");
      acts.className = "lc-studio-goal-actions";

      const addSgBtn = document.createElement("button");
      addSgBtn.type = "button";
      addSgBtn.className = "secondary-btn goal-small-btn";
      addSgBtn.textContent = L("+ Cột mốc / Thói quen", "+ Milestone / Habit");
      addSgBtn.addEventListener("click", () => {
        bridge()?.openSubGoalModal?.(g.id, null, "project", {
          onSaved: () => renderStudioModal()
        });
      });

      const deferBtn = document.createElement("button");
      deferBtn.type = "button";
      deferBtn.className = "secondary-btn goal-small-btn";
      deferBtn.textContent = t("lcDeferQuickBtn");
      deferBtn.addEventListener("click", async () => {
        await bridge()?.updateGoal?.(g.id, { status: "deferred" }, t("lcGoalDeferredToast"));
        renderStudioModal();
      });

      acts.append(addSgBtn, deferBtn);
      row.append(info, acts);
      return row;
    };

    if (st.draftVision.focus_areas.length === 0) {
      const hint = document.createElement("p");
      hint.className = "lc-compass-empty";
      hint.textContent = L(
        "Hãy chọn ít nhất 1 Lĩnh vực Trọng tâm ở mục trên để nhóm và lên mục tiêu cho năm nay.",
        "Pick at least 1 Focus Area above to group and plan your goals for this year."
      );
      goalsCard.appendChild(hint);
    } else {
      for (const aid of st.draftVision.focus_areas) {
        const grp = document.createElement("div");
        grp.className = "lc-studio-goals-group";

        const gh = document.createElement("div");
        gh.className = "lc-studio-goals-group-head";
        const gLbl = document.createElement("strong");
        const aIcon = bridge()?.getGoalAreaIcon?.(aid) || "★";
        const aName = bridge()?.getGoalAreaLabel?.(aid) || aid;
        gLbl.textContent = `★ ${aIcon} ${aName}`;
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "secondary-btn goal-small-btn";
        addBtn.textContent = L("+ Thêm mục tiêu", "+ Add goal");
        addBtn.addEventListener("click", () => {
          bridge()?.openGoalModal?.(null, {
            defaultYear: yr,
            defaultArea: aid,
            onSaved: () => renderStudioModal()
          });
        });
        gh.append(gLbl, addBtn);
        grp.appendChild(gh);

        const areaGoals = activeYearGoals.filter((g) => g.area === aid);
        if (areaGoals.length === 0) {
          const emp = document.createElement("span");
          emp.className = "muted-small";
          emp.textContent = L("Chưa có mục tiêu nào trong lĩnh vực trọng tâm này.", "No goals in this Focus Area yet.");
          grp.appendChild(emp);
        } else {
          for (const g of areaGoals) grp.appendChild(renderStudioGoalRow(g));
        }
        goalsCard.appendChild(grp);
      }
    }

    // Out-of-focus active goals (Maintenance areas)
    const outOfFocusGoals = activeYearGoals.filter((g) => !focusSet.has(g.area));
    if (outOfFocusGoals.length > 0) {
      const oofGrp = document.createElement("div");
      oofGrp.className = "lc-studio-goals-group is-out-of-focus";
      const oh = document.createElement("div");
      oh.className = "lc-studio-goals-group-head";
      const oLbl = document.createElement("strong");
      oLbl.textContent = L(
        `Mục tiêu ngoài lĩnh vực trọng tâm (${outOfFocusGoals.length})`,
        `Goals outside Focus Areas (${outOfFocusGoals.length})`
      );
      const oHint = document.createElement("span");
      oHint.className = "muted-small";
      oHint.textContent = L(
        "Bạn có thể giữ lại, sửa lĩnh vực hoặc cất xuống Để dành mùa sau.",
        "Keep them, reassign their area, or move them to Saved for Next Season."
      );
      oh.append(oLbl, oHint);
      oofGrp.appendChild(oh);
      for (const g of outOfFocusGoals) oofGrp.appendChild(renderStudioGoalRow(g));
      goalsCard.appendChild(oofGrp);
    }

    // Inline Deferred Shelf inside Studio
    if (deferredYearGoals.length > 0) {
      const defShelf = document.createElement("details");
      defShelf.className = "deferred-goals-shelf";
      defShelf.style.marginTop = "4px";
      defShelf.open = true;
      const sum = document.createElement("summary");
      sum.className = "deferred-goals-summary";
      sum.textContent = t("lcDeferredShelfTitle", deferredYearGoals.length);
      defShelf.appendChild(sum);

      const dList = document.createElement("div");
      dList.className = "deferred-goals-list";
      for (const dg of deferredYearGoals) {
        const dRow = document.createElement("div");
        dRow.className = "lc-studio-goal-item";
        const info = document.createElement("div");
        info.className = "lc-studio-goal-info";
        info.textContent = `🌱 ${dg.title}`;
        const acts = document.createElement("div");
        acts.className = "lc-studio-goal-actions";

        const actBtn = document.createElement("button");
        actBtn.type = "button";
        actBtn.className = "secondary-btn goal-small-btn";
        actBtn.textContent = t("lcActivateThisYearBtn");
        actBtn.addEventListener("click", async () => {
          await bridge()?.updateGoal?.(dg.id, { status: "active" }, t("lcGoalActivatedToast"));
          renderStudioModal();
        });

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "secondary-btn goal-small-btn";
        nextBtn.textContent = t("lcMoveToNextYearBtn", yr + 1);
        nextBtn.addEventListener("click", async () => {
          await bridge()?.updateGoal?.(dg.id, { year: yr + 1, status: "active" }, t("lcGoalMovedNextYearToast", yr + 1));
          renderStudioModal();
        });

        acts.append(actBtn, nextBtn);
        dRow.append(info, acts);
        dList.appendChild(dRow);
      }
      defShelf.appendChild(dList);
      goalsCard.appendChild(defShelf);
    }

    stack.appendChild(goalsCard);
    container.appendChild(stack);
  }

  function openStudio(year, opts = {}) {
    closeCompassPopover();
    closeQuickResourceEditor();
    const targetYear = Number(year) || getAppState().goalYear || new Date().getFullYear();
    st.studioYear = targetYear;
    st.studioStep = opts.step === 2 ? 2 : 1;
    st.studioOnClose = typeof opts.onClose === "function" ? opts.onClose : null;
    st.draftVision = cloneVisionForYear(targetYear);
    st.dirty = false;
    st.customizerOpen = false;
    st.aheadQuestionEditing = false;
    st.recallKey = "";
    st.studioOpen = true;
    renderStudioModal();
  }

  async function closeStudio() {
    if (!st.studioOpen) return;
    await flushStudioSave();
    st.studioOpen = false;
    const overlay = document.getElementById("life-canvas-studio-modal");
    if (overlay) overlay.classList.add("hidden");
    const cb = st.studioOnClose;
    st.studioOnClose = null;
    bridge()?.refreshGoalsView?.();
    if (typeof cb === "function") cb();
  }

  // -------------------------------------------------------------------------
  // Quick Resource Editor Popover (from Vision Board .focus-resources-strip)
  // -------------------------------------------------------------------------
  function closeQuickResourceEditor() {
    if (st.quickResourceEl) {
      st.quickResourceEl.remove();
      st.quickResourceEl = null;
    }
  }

  function openQuickResourceEditor(anchorEl, year, areaId) {
    closeQuickResourceEditor();
    const yr = Number(year);
    const yv = cloneVisionForYear(yr);
    const areaName = bridge()?.getGoalAreaLabel?.(areaId) || areaId;

    const pop = document.createElement("div");
    pop.className = "lc-quick-resource-popover";
    pop.setAttribute("role", "dialog");
    pop.addEventListener("click", (e) => e.stopPropagation());

    const h4 = document.createElement("h4");
    h4.textContent = `★ ${areaName} — ${L("Nguồn lực hỗ trợ", "Supporting resources")}`;

    const ta = document.createElement("textarea");
    ta.maxLength = 1000;
    ta.placeholder = t("lcResourceModalPlaceholder");
    ta.value = String(yv.area_resources[areaId] || "");

    const actions = document.createElement("div");
    actions.className = "lc-quick-resource-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "secondary-btn goal-small-btn";
    cancelBtn.textContent = t("goalCancelBtn");
    cancelBtn.addEventListener("click", closeQuickResourceEditor);

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "primary-btn goal-small-btn";
    saveBtn.textContent = L("Lưu", "Save");
    saveBtn.addEventListener("click", async () => {
      const nextRes = { ...yv.area_resources };
      const val = ta.value.trim();
      if (val) nextRes[areaId] = val;
      else delete nextRes[areaId];
      try {
        const saved = await api(`/api/year-visions/${yr}`, {
          method: "PUT",
          body: JSON.stringify({ area_resources: nextRes })
        });
        bridge()?.updateYearVisionLocal?.(saved);
        bridge()?.refreshGoalsView?.();
        closeQuickResourceEditor();
        bridge()?.showToast?.(t("visionSaved"));
      } catch (err) {
        bridge()?.showToast?.(err.message, true);
      }
    });

    actions.append(cancelBtn, saveBtn);
    pop.append(h4, ta, actions);
    document.body.appendChild(pop);
    st.quickResourceEl = pop;

    if (anchorEl) {
      const rect = anchorEl.getBoundingClientRect();
      const popRect = pop.getBoundingClientRect();
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - popRect.width - 12));
      const top = rect.bottom + 8 + popRect.height > window.innerHeight
        ? Math.max(12, rect.top - popRect.height - 8)
        : rect.bottom + 8;
      pop.style.left = `${left}px`;
      pop.style.top = `${top}px`;
    }
    ta.focus();
  }

  // -------------------------------------------------------------------------
  // Global Yes/No Compass Popover (Alt + C · Work + Reflect modes)
  // -------------------------------------------------------------------------
  function getCurrentIsoWeekKey(refDate = new Date()) {
    const d = new Date(Date.UTC(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  }

  function getPrevIsoWeekKey(refDate = new Date()) {
    const prev = new Date(refDate.getTime() - 7 * 86400000);
    return getCurrentIsoWeekKey(prev);
  }

  function resolveThisWeekMustWins() {
    const appState = getAppState();
    const reviews = appState.wheelReviews || [];
    const tasksById = new Map((appState.tasks || []).map((tk) => [tk.id, tk]));
    const curWk = getCurrentIsoWeekKey();
    const prevWk = getPrevIsoWeekKey();

    const curRev = reviews.find((r) => r.period_type === "week" && r.period_key === curWk);
    const prevRev = reviews.find((r) => r.period_type === "week" && r.period_key === prevWk);

    const normalizeItems = (list) => (Array.isArray(list) ? list : [])
      .filter((it) => it && (String(it.text || "").trim() || it.task_id))
      .map((it) => {
        const linkedTask = it.task_id ? tasksById.get(it.task_id) : null;
        return {
          text: String(it.text || (linkedTask && linkedTask.title) || "").trim(),
          tier: it.tier || null,
          completed: linkedTask ? Boolean(linkedTask.completed) : Boolean(it.completed)
        };
      })
      .filter((it) => it.text);

    const curItems = normalizeItems(curRev && curRev.next_focus);
    const prevItems = normalizeItems(prevRev && prevRev.next_focus);
    const combined = [...prevItems, ...curItems];
    const mustWins = combined.filter((it) => it.tier === "must_win");
    if (mustWins.length > 0) {
      return { weekKey: curWk, items: mustWins.slice(0, 5) };
    }
    const fallback = prevItems.length > 0 ? prevItems : curItems;
    return { weekKey: curWk, items: fallback.slice(0, 3) };
  }

  function closeCompassPopover() {
    const pop = document.getElementById("life-compass-popover");
    const btn = document.getElementById("btn-life-compass");
    if (pop) pop.classList.add("hidden");
    if (btn) {
      btn.classList.remove("active");
      btn.setAttribute("aria-expanded", "false");
    }
    st.compassOpen = false;
  }

  function renderCompassPopover() {
    const pop = document.getElementById("life-compass-popover");
    if (!pop) return;
    const appState = getAppState();
    const targetYear = (appState.activeView === "goals" && appState.goalYear)
      ? Number(appState.goalYear)
      : new Date().getFullYear();
    const yv = cloneVisionForYear(targetYear);
    const activeGoals = (appState.goals || []).filter((g) => g.year === targetYear && g.status !== "archived" && g.status !== "deferred");
    const weekly = resolveThisWeekMustWins();

    pop.textContent = "";

    // Top Yes/No Filter Question
    const head = document.createElement("div");
    head.className = "lc-compass-head";
    const qP = document.createElement("p");
    qP.className = "lc-compass-question";
    qP.innerHTML = `<svg class="ui-svg ui-ic-amber" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><polygon points="12.8,7.2 11.2,11.2 7.2,12.8 8.8,8.8"/></svg> <span>${t("lcCompassQuestion")}</span>`;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "icon-btn";
    closeBtn.style.cssText = "width:26px;height:26px;flex-shrink:0;";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeCompassPopover();
    });
    head.append(qP, closeBtn);
    pop.appendChild(head);

    // Tier 1: North Star
    const nsSec = document.createElement("div");
    nsSec.className = "lc-compass-section";
    const nsLbl = document.createElement("div");
    nsLbl.className = "lc-compass-sec-lbl";
    nsLbl.textContent = t("lcCompassNorthStarLabel", targetYear);
    nsSec.appendChild(nsLbl);
    if ((yv.north_star || "").trim() || (yv.subtitle || "").trim()) {
      const nt = document.createElement("div");
      nt.className = "lc-compass-ns-title";
      nt.textContent = yv.north_star || "—";
      nsSec.appendChild(nt);
      if ((yv.subtitle || "").trim()) {
        const ns = document.createElement("div");
        ns.className = "lc-compass-ns-sub";
        ns.textContent = yv.subtitle;
        nsSec.appendChild(ns);
      }
    } else {
      const emp = document.createElement("div");
      emp.className = "lc-compass-empty";
      emp.textContent = t("lcCompassNorthStarEmpty");
      nsSec.appendChild(emp);
    }
    pop.appendChild(nsSec);

    // Tier 2: Focus Areas & Resources
    const faSec = document.createElement("div");
    faSec.className = "lc-compass-section";
    const faLbl = document.createElement("div");
    faLbl.className = "lc-compass-sec-lbl";
    faLbl.textContent = t("lcCompassFocusLabel");
    faSec.appendChild(faLbl);

    if (yv.focus_areas.length === 0) {
      const emp = document.createElement("div");
      emp.className = "lc-compass-empty";
      emp.textContent = t("lcCompassFocusEmpty");
      faSec.appendChild(emp);
    } else {
      const faList = document.createElement("div");
      faList.className = "lc-compass-focus-list";
      for (const aid of yv.focus_areas) {
        const item = document.createElement("div");
        item.className = "lc-compass-focus-item";
        const top = document.createElement("div");
        top.className = "lc-compass-focus-top";
        const nm = document.createElement("span");
        nm.className = "lc-compass-focus-name";
        nm.textContent = `${bridge()?.getGoalAreaIcon?.(aid) || "★"} ${bridge()?.getGoalAreaLabel?.(aid) || aid}`;
        const cnt = activeGoals.filter((g) => g.area === aid).length;
        const cntSpan = document.createElement("span");
        cntSpan.className = "lc-compass-focus-count";
        cntSpan.textContent = t("lcCompassGoalsCount", cnt);
        top.append(nm, cntSpan);
        item.appendChild(top);

        const resTxt = String(yv.area_resources[aid] || "").trim();
        if (resTxt) {
          const resDiv = document.createElement("div");
          resDiv.className = "lc-compass-focus-res";
          resDiv.textContent = resTxt;
          item.appendChild(resDiv);
        }
        faList.appendChild(item);
      }
      faSec.appendChild(faList);
    }
    pop.appendChild(faSec);

    // Tier 3: This Week's Must-Win Outcomes
    const wkSec = document.createElement("div");
    wkSec.className = "lc-compass-section";
    const wkLbl = document.createElement("div");
    wkLbl.className = "lc-compass-sec-lbl";
    wkLbl.textContent = t("lcCompassWeeklyLabel", weekly.weekKey);
    wkSec.appendChild(wkLbl);

    if (weekly.items.length === 0) {
      const emp = document.createElement("div");
      emp.className = "lc-compass-empty";
      emp.textContent = t("lcCompassWeeklyEmpty");
      wkSec.appendChild(emp);
    } else {
      const wkList = document.createElement("div");
      wkList.className = "lc-compass-weekly-list";
      for (const it of weekly.items) {
        const row = document.createElement("div");
        row.className = "lc-compass-weekly-item" + (it.completed ? " is-done" : "");
        const chk = document.createElement("span");
        chk.className = "lc-compass-check";
        chk.textContent = it.completed ? "☑" : "☐";
        const txt = document.createElement("span");
        txt.textContent = it.text;
        row.append(chk, txt);
        if (it.tier === "must_win") {
          const tag = document.createElement("span");
          tag.className = "lc-compass-tier-tag";
          tag.textContent = "Must-Win";
          row.appendChild(tag);
        }
        wkList.appendChild(row);
      }
      wkSec.appendChild(wkList);
    }
    pop.appendChild(wkSec);

    // Footer Links
    const foot = document.createElement("div");
    foot.className = "lc-compass-footer";
    const btnStudio = document.createElement("button");
    btnStudio.type = "button";
    btnStudio.className = "lc-compass-link-btn primary";
    btnStudio.textContent = t("lcCompassOpenStudio");
    btnStudio.addEventListener("click", (e) => {
      e.stopPropagation();
      closeCompassPopover();
      openStudio(targetYear);
    });

    const btnBoard = document.createElement("button");
    btnBoard.type = "button";
    btnBoard.className = "lc-compass-link-btn";
    btnBoard.textContent = t("lcCompassOpenBoard");
    btnBoard.addEventListener("click", (e) => {
      e.stopPropagation();
      closeCompassPopover();
      if (window.DiaryShared && typeof window.DiaryShared.switchToGoalsVisionYear === "function" && document.body.classList.contains("reflection-mode")) {
        window.DiaryShared.switchToGoalsVisionYear(targetYear);
      } else {
        bridge()?.openGoalsVisionYear?.(targetYear);
      }
    });

    foot.append(btnStudio, btnBoard);
    pop.appendChild(foot);
  }

  function positionCompassPopover(pop, btn) {
    if (!pop || !btn) return;
    pop.style.right = "auto";
    const rect = btn.getBoundingClientRect();
    const pad = 12;
    const availH = Math.max(280, window.innerHeight - (rect.bottom + 8) - 16);
    pop.style.maxHeight = `${Math.min(700, availH)}px`;
    const popRect = pop.getBoundingClientRect();
    const left = Math.max(pad, Math.min(rect.right - popRect.width, window.innerWidth - popRect.width - pad));
    const top = Math.max(pad, Math.min(rect.bottom + 8, window.innerHeight - popRect.height - pad));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function toggleCompassPopover(anchorEl) {
    const pop = document.getElementById("life-compass-popover");
    const btn = anchorEl || document.getElementById("btn-life-compass");
    if (!pop || !btn) return;

    if (st.compassOpen) {
      closeCompassPopover();
      return;
    }

    if (pop.parentElement !== document.body) {
      document.body.appendChild(pop);
    }
    st.compassAnchorEl = btn;

    renderCompassPopover();
    pop.classList.remove("hidden");
    st.compassOpen = true;
    btn.classList.add("active");
    btn.setAttribute("aria-expanded", "true");

    positionCompassPopover(pop, btn);
  }

  // -------------------------------------------------------------------------
  // Global Bindings (Button click, Alt+C, Esc, outside click, state events)
  // -------------------------------------------------------------------------
  function bindGlobalEvents() {
    const compassBtn = document.getElementById("btn-life-compass");
    const compassPop = document.getElementById("life-compass-popover");
    if (compassBtn) {
      compassBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleCompassPopover(compassBtn);
      });
    }
    if (compassPop) {
      compassPop.addEventListener("click", (e) => e.stopPropagation());
    }

    document.addEventListener("click", () => {
      if (st.compassOpen) closeCompassPopover();
      if (st.quickResourceEl) closeQuickResourceEditor();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (st.quickResourceEl) {
          closeQuickResourceEditor();
          return;
        }
        if (st.compassOpen) {
          closeCompassPopover();
          return;
        }
        if (st.studioOpen) {
          const topModalOrPopover = document.querySelector(
            ".modal-backdrop:not(.hidden), .modal-overlay:not(.hidden), #fluent-select-popover:not(.hidden)"
          );
          if (topModalOrPopover) return;
          closeStudio();
          return;
        }
      }

      // Global shortcut: Alt + C -> Yes/No Compass
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.code === "KeyC" || String(e.key || "").toLowerCase() === "c")) {
        const active = document.activeElement;
        const inModalTyping = Boolean(
          active &&
          (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable) &&
          active.closest(".modal-overlay:not(.hidden), .lc-studio-overlay:not(.hidden), dialog[open]")
        );
        if (inModalTyping) return;
        e.preventDefault();
        toggleCompassPopover(document.getElementById("btn-life-compass"));
      }
    });

    window.addEventListener("localtodo:life-areas-changed", () => {
      if (st.studioOpen) renderStudioModal();
      if (st.compassOpen) renderCompassPopover();
    });
    window.addEventListener("localtodo:goals-changed", () => {
      if (st.studioOpen) renderStudioModal();
      if (st.compassOpen) renderCompassPopover();
    });
    window.addEventListener("personalos:lang-changed", () => {
      if (st.studioOpen) renderStudioModal();
      if (st.compassOpen) renderCompassPopover();
    });
    window.addEventListener("resize", () => {
      if (!st.compassOpen) return;
      const pop = document.getElementById("life-compass-popover");
      const btn = st.compassAnchorEl || document.getElementById("btn-life-compass");
      if (pop && btn && !pop.classList.contains("hidden")) {
        positionCompassPopover(pop, btn);
      }
    });
  }

  bindGlobalEvents();

  window.LifeCanvas = {
    openStudio,
    closeStudio,
    openQuickResourceEditor,
    closeQuickResourceEditor,
    toggleCompassPopover,
    closeCompassPopover
  };
})();
