(() => {
  "use strict";

  // =========================================================================
  // Personal OS — Life OS Onboarding Tour (Life Canvas closed loop)
  // - Zero-build Vanilla JS, Material 3 / Fluent 2 aesthetic, Light & Dark.
  // - Bilingual EN / VI (follows localStorage "localTodo.lang" / <html lang>).
  // - Shared by Demo, Static, Local & Cloud; reopen via sidebar Tour btn or Settings.
  // =========================================================================

  const SEEN_KEY = "personalOS.demoTourSeen";
  const STATIC_SEEN_KEY = "personalOS.staticTourSeen";

  function isStaticMode() {
    return Boolean(
      (window.PersonalOSAuth && typeof window.PersonalOSAuth.isStaticMode === "function" && window.PersonalOSAuth.isStaticMode()) ||
      (window.PersonalOSStatic && typeof window.PersonalOSStatic.isActive === "function" && window.PersonalOSStatic.isActive())
    );
  }

  function isDemoMode() {
    return Boolean(document.getElementById("demo-mode-banner")) || /demo/i.test(String(document.body?.dataset?.appMode || ""));
  }

  function isCloudMode() {
    return Boolean(
      window.PersonalOSAuth && typeof window.PersonalOSAuth.isCloudMode === "function" && window.PersonalOSAuth.isCloudMode()
    );
  }

  function storageNote(lang) {
    const vi = lang === "vi";
    if (isDemoMode()) {
      return vi
        ? "Bạn đang ở bản Demo: dữ liệu chỉ tạm thời và tự xoá sau 30 phút không hoạt động."
        : "You're in Demo mode: data is temporary and clears after 30 minutes of inactivity.";
    }
    if (isStaticMode()) {
      return vi
        ? "Dữ liệu lưu riêng tư ngay trên trình duyệt này — nhớ xuất JSON sao lưu định kỳ trong Cài đặt."
        : "Data is stored privately in this browser — export a JSON backup from Settings now and then.";
    }
    if (isCloudMode()) {
      return vi
        ? "Dữ liệu được đồng bộ an toàn trên Cloud với tài khoản của bạn."
        : "Your data syncs securely to the Cloud under your account.";
    }
    return vi
      ? "Dữ liệu lưu cục bộ trên máy tính này (SQLite) — riêng tư và dùng được cả khi offline."
      : "Data is stored locally on this computer (SQLite) — private and offline-ready.";
  }

  const COPY = {
    en: {
      badge: "Life OS Guide",
      stepOf: (i, n) => `${i} / ${n}`,
      startTour: "See the 1-min loop",
      drawCanvasNow: "Draw my Life Canvas",
      exploreOwn: "Skip",
      back: "Back",
      next: "Next",
      skip: "Skip",
      done: "Start my loop",
      tryNlpBtn: "Try NLP example",
      tryNlpDone: "Example filled!",
      nlpSample: "Deep work on Q1 plan tomorrow 9am 90m p1",
      steps: [
        {
          id: "welcome",
          title: "Start from your Life Canvas",
          body: "Personal OS runs on one closed loop: Life Canvas → Weekly Must-Win plan → 3 MITs in action every day → Evening reflection. Each layer feeds the next, so your days quietly add up to the life you chose."
        },
        {
          id: "life-canvas",
          title: "Life Canvas & the 3-second Compass",
          body: "Look back through 5 questions, pick 3 Focus Areas for the year, and set at most 6 goals — each with the Resources that will carry you. Then press 🧭 Compass (Alt + C) anytime to decide Yes/No on a new request in 3 seconds."
        },
        {
          id: "my-day-mits",
          title: "My Day: 3 MITs first",
          body: "My Day has 2 tiers: lock your focus on 🎯 3 MITs Today before touching operational tasks. New requests pass the Yes/No gate first. Type naturally — dates, times, duration, p1–p4 are recognized instantly."
        },
        {
          id: "weekly-ritual",
          title: "Weekly 2-Phase Ritual",
          body: "Switch to 📔 Reflect. Phase 1: look back with 4 questions and the tiered Wheel of Life. Phase 2: drag your 3 Must-Win Outcomes straight into golden hours on next week's 7-day calendar grid."
        },
        {
          id: "daily-wrapup",
          title: "Close the loop every evening",
          body: "Spend 5–15 minutes with 🌙 Wrap-up (Alt + E): tactile Sticky Notes, the 144-emotion Mood Meter, and tomorrow's 3 MITs locked in. In reviews, 🪞 Alignment Mirror and ✨ AI Co-Coach reflect how your energy tracks your Canvas. Replay this guide from Settings anytime."
        }
      ]
    },
    vi: {
      badge: "Hướng dẫn vận hành BTCĐ",
      stepOf: (i, n) => `${i} / ${n}`,
      startTour: "Xem vòng lặp 1 phút",
      drawCanvasNow: "Vẽ BTCĐ ngay",
      exploreOwn: "Bỏ qua",
      back: "Quay lại",
      next: "Tiếp theo",
      skip: "Bỏ qua",
      done: "Bắt đầu vòng lặp",
      tryNlpBtn: "Thử mẫu NLP",
      tryNlpDone: "Đã điền mẫu!",
      nlpSample: "Làm sâu kế hoạch Q1 ngày mai 9h 90p p1",
      steps: [
        {
          id: "welcome",
          title: "Bắt đầu từ Bức Tranh Cuộc Đời",
          body: "Personal OS vận hành theo một vòng lặp khép kín: Bức Tranh Cuộc Đời → Kế hoạch Tuần Must-Win → Hành động 3 MITs mỗi ngày → Phản tư khép ngày. Mỗi tầng nuôi tầng kế tiếp, để từng ngày nhỏ cộng dồn thành cuộc đời bạn đã chọn."
        },
        {
          id: "life-canvas",
          title: "Bức Tranh Cuộc Đời & La bàn 3 giây",
          body: "Nhìn lại qua 5 câu hỏi, chọn 3 Lĩnh vực Trọng tâm cho năm, đặt tối đa 6 mục tiêu kèm Nguồn lực hỗ trợ. Sau đó bấm 🧭 La bàn (Alt + C) bất cứ lúc nào để quyết định Yes/No cho một lời mời mới trong 3 giây."
        },
        {
          id: "my-day-mits",
          title: "Ngày của tôi: 3 MITs trước tiên",
          body: "Màn hình 2 tầng: khoá sự tập trung vào 🎯 3 MITs Hôm nay trước khi xử lý việc vận hành. Việc phát sinh đi qua Trạm gác Yes/No. Gõ tự nhiên — ngày, giờ, thời lượng, p1–p4 được nhận diện ngay."
        },
        {
          id: "weekly-ritual",
          title: "Nghi thức Tuần 2 Nhịp",
          body: "Chuyển sang 📔 Sổ phản tư. Nhịp 1: nhìn lại tuần qua 4 câu hỏi & Bánh Xe phân tầng. Nhịp 2: kéo 3 Must-Win Outcomes thả thẳng vào giờ vàng trên Lưới Lịch 7 ngày của tuần tới."
        },
        {
          id: "daily-wrapup",
          title: "Khép vòng mỗi tối",
          body: "Dành 5–15 phút với 🌙 Khép ngày (Alt + E): Sticky Notes giấy nhám, Mood Meter 144 cảm xúc và chốt sẵn 3 MITs cho ngày mai. Ở trang Tổng kết, 🪞 Gương soi quỹ đạo và ✨ AI Co-Coach giúp bạn soi lại năng lượng so với BTCĐ. Mở lại hướng dẫn này bất cứ lúc nào trong Cài đặt."
        }
      ]
    }
  };

  function getLang() {
    try {
      const saved = localStorage.getItem("localTodo.lang");
      if (saved === "vi" || saved === "en") return saved;
    } catch (_) {}
    return document.documentElement.lang === "vi" ? "vi" : "en";
  }

  function getCopy() {
    const lang = getLang();
    const base = COPY[lang] || COPY.en;
    const steps = base.steps.map((st, i) => (i === 0 ? { ...st, body: `${st.body} ${storageNote(lang)}` } : st));
    return { ...base, steps };
  }

  const STEP_TARGETS = [
    { id: "welcome", selector: null, placement: "center" },
    {
      id: "life-canvas",
      selector: '#smart-lists [data-view="goals"], #btn-life-compass',
      placement: "right",
      inSidebar: true
    },
    {
      id: "my-day-mits",
      selector: ".myday-mits-section, #add-task-section",
      placement: "bottom"
    },
    {
      id: "weekly-ritual",
      selector: '#sidebar-mode-switcher [data-ws-mode="reflect"], #sidebar-mode-switcher',
      placement: "right",
      inSidebar: true
    },
    { id: "daily-wrapup", selector: "#btn-settings", placement: "right", inSidebar: true }
  ];

  const tourState = {
    active: false,
    stepIndex: 0,
    styleEl: null,
    rootEl: null,
    spotlightEl: null,
    cardEl: null,
    openedViewMenu: false,
    openedMobileSidebar: false,
    onKeyDown: null,
    onResize: null
  };

  function ensureStyles() {
    if (document.getElementById("pos-tour-style")) return;
    const style = document.createElement("style");
    style.id = "pos-tour-style";
    style.textContent = `
      #pos-tour-root {
        position: fixed;
        inset: 0;
        z-index: 9800;
        pointer-events: none;
        font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      }
      #pos-tour-backdrop-click {
        position: fixed;
        inset: 0;
        pointer-events: auto;
        background: transparent;
      }
      #pos-tour-backdrop-full {
        position: fixed;
        inset: 0;
        background: rgba(12, 16, 28, 0.54);
        backdrop-filter: blur(2px);
        -webkit-backdrop-filter: blur(2px);
        pointer-events: auto;
        transition: opacity 0.2s ease;
      }
      #pos-tour-spotlight {
        position: fixed;
        border-radius: 14px;
        box-shadow: 0 0 0 9999px rgba(12, 16, 28, 0.56), 0 0 0 2px rgba(79, 140, 255, 0.9), 0 8px 32px rgba(0, 0, 0, 0.28);
        pointer-events: none;
        transition: top 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
                    left 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
                    width 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
                    height 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      #pos-tour-card {
        position: fixed;
        width: min(368px, calc(100vw - 24px));
        background: #ffffff;
        color: #1b1f29;
        border: 1px solid rgba(15, 23, 42, 0.12);
        border-radius: 18px;
        padding: 18px 20px 16px;
        box-shadow: 0 20px 48px rgba(15, 23, 42, 0.24), 0 4px 12px rgba(15, 23, 42, 0.08);
        pointer-events: auto;
        transition: top 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
                    left 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
                    opacity 0.18s ease;
      }
      body[data-theme="dark"] #pos-tour-card,
      :root[data-theme="dark"] #pos-tour-card {
        background: #1f2430;
        color: #eef2fa;
        border-color: rgba(255, 255, 255, 0.14);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
      }
      .pos-tour-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
      }
      .pos-tour-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
        background: rgba(37, 100, 207, 0.12);
        color: #1e56b5;
      }
      body[data-theme="dark"] .pos-tour-badge,
      :root[data-theme="dark"] .pos-tour-badge {
        background: rgba(96, 165, 250, 0.18);
        color: #93c5fd;
      }
      .pos-tour-counter {
        font-size: 12px;
        font-weight: 600;
        opacity: 0.65;
      }
      .pos-tour-title {
        margin: 0 0 8px;
        font-size: 16.5px;
        font-weight: 700;
        line-height: 1.3;
        letter-spacing: -0.01em;
      }
      .pos-tour-body {
        margin: 0 0 14px;
        font-size: 13.5px;
        line-height: 1.52;
        opacity: 0.86;
      }
      .pos-tour-extra {
        margin-bottom: 14px;
      }
      .pos-tour-try-btn {
        appearance: none;
        border: 1px dashed rgba(37, 100, 207, 0.5);
        background: rgba(37, 100, 207, 0.08);
        color: #1e56b5;
        border-radius: 10px;
        padding: 6px 12px;
        font: 600 12.5px/1.2 inherit;
        cursor: pointer;
        transition: background 0.15s ease, transform 0.1s ease;
      }
      .pos-tour-try-btn:hover {
        background: rgba(37, 100, 207, 0.15);
      }
      body[data-theme="dark"] .pos-tour-try-btn,
      :root[data-theme="dark"] .pos-tour-try-btn {
        color: #93c5fd;
        border-color: rgba(147, 197, 253, 0.45);
        background: rgba(96, 165, 250, 0.14);
      }
      .pos-tour-dots {
        display: flex;
        align-items: center;
        gap: 5px;
        margin-bottom: 14px;
      }
      .pos-tour-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: currentColor;
        opacity: 0.2;
        transition: width 0.2s ease, opacity 0.2s ease;
      }
      .pos-tour-dot.active {
        width: 18px;
        opacity: 0.9;
        background: #2564cf;
      }
      body[data-theme="dark"] .pos-tour-dot.active,
      :root[data-theme="dark"] .pos-tour-dot.active {
        background: #60a5fa;
      }
      .pos-tour-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      .pos-tour-actions-right {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
        margin-left: auto;
      }
      .pos-tour-btn {
        appearance: none;
        border: 1px solid rgba(15, 23, 42, 0.14);
        background: transparent;
        color: inherit;
        border-radius: 999px;
        padding: 7px 14px;
        font: 600 13px/1.2 inherit;
        cursor: pointer;
        transition: background 0.15s ease, opacity 0.15s ease;
      }
      .pos-tour-btn:hover {
        background: rgba(15, 23, 42, 0.06);
      }
      body[data-theme="dark"] .pos-tour-btn,
      :root[data-theme="dark"] .pos-tour-btn {
        border-color: rgba(255, 255, 255, 0.18);
      }
      body[data-theme="dark"] .pos-tour-btn:hover,
      :root[data-theme="dark"] .pos-tour-btn:hover {
        background: rgba(255, 255, 255, 0.09);
      }
      .pos-tour-btn-ghost {
        border-color: transparent;
        opacity: 0.72;
        padding-left: 8px;
        padding-right: 8px;
      }
      .pos-tour-btn-ghost:hover {
        opacity: 1;
      }
      .pos-tour-btn-primary {
        border-color: transparent;
        background: #2564cf;
        color: #ffffff;
        padding: 7px 16px;
      }
      .pos-tour-btn-primary:hover {
        background: #1d54b4;
      }
      body[data-theme="dark"] .pos-tour-btn-primary,
      :root[data-theme="dark"] .pos-tour-btn-primary {
        background: #3b82f6;
        color: #ffffff;
      }
      body[data-theme="dark"] .pos-tour-btn-primary:hover,
      :root[data-theme="dark"] .pos-tour-btn-primary:hover {
        background: #2563eb;
      }
    `;
    document.head.appendChild(style);
    tourState.styleEl = style;
  }

  function cleanupStepSideEffects() {
    if (tourState.openedViewMenu) {
      const menu = document.getElementById("view-mode-menu");
      const btn = document.getElementById("btn-view-mode");
      if (menu) menu.classList.add("hidden");
      if (btn) btn.setAttribute("aria-expanded", "false");
      tourState.openedViewMenu = false;
    }
    if (tourState.openedMobileSidebar) {
      const closeBtn = document.getElementById("btn-close-sidebar");
      if (closeBtn) closeBtn.click();
      tourState.openedMobileSidebar = false;
    }
  }

  function isElementVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return false;
    return rect.right > 0 && rect.left < window.innerWidth && rect.bottom > 0 && rect.top < window.innerHeight;
  }

  function findTargetEl(stepMeta) {
    if (!stepMeta || !stepMeta.selector) return null;
    const selectors = stepMeta.selector.split(",").map((s) => s.trim());
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && isElementVisible(el)) return el;
    }
    return null;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function positionElements(targetEl, placement) {
    const spotlight = tourState.spotlightEl;
    const fullBg = document.getElementById("pos-tour-backdrop-full");
    const card = tourState.cardEl;
    if (!card) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;

    if (!targetEl) {
      if (spotlight) spotlight.style.display = "none";
      if (fullBg) fullBg.style.display = "block";
      const cw = card.offsetWidth || 360;
      const ch = card.offsetHeight || 220;
      card.style.left = `${Math.round((vw - cw) / 2)}px`;
      card.style.top = `${Math.round(clamp((vh - ch) / 2, margin, vh - ch - margin))}px`;
      return;
    }

    if (fullBg) fullBg.style.display = "none";
    const pad = 6;
    const rect = targetEl.getBoundingClientRect();
    const sx = clamp(rect.left - pad, 4, vw - 8);
    const sy = clamp(rect.top - pad, 4, vh - 8);
    const sw = Math.min(rect.width + pad * 2, vw - sx - 4);
    const sh = Math.min(rect.height + pad * 2, vh - sy - 4);

    if (spotlight) {
      spotlight.style.display = "block";
      spotlight.style.left = `${Math.round(sx)}px`;
      spotlight.style.top = `${Math.round(sy)}px`;
      spotlight.style.width = `${Math.round(sw)}px`;
      spotlight.style.height = `${Math.round(sh)}px`;
    }

    const cw = card.offsetWidth || 360;
    const ch = card.offsetHeight || 230;
    const gap = 14;
    let left = margin;
    let top = margin;

    if (placement === "right" && sx + sw + gap + cw + margin <= vw) {
      left = sx + sw + gap;
      top = clamp(sy + sh / 2 - ch / 2, margin + 36, vh - ch - margin);
    } else if (placement === "bottom" && sy + sh + gap + ch + margin <= vh) {
      left = clamp(sx + sw / 2 - cw / 2, margin, vw - cw - margin);
      top = sy + sh + gap;
    } else if (sy - gap - ch >= margin + 36) {
      left = clamp(sx + sw / 2 - cw / 2, margin, vw - cw - margin);
      top = sy - gap - ch;
    } else if (sx + sw + gap + cw + margin <= vw) {
      left = sx + sw + gap;
      top = clamp(sy, margin + 36, vh - ch - margin);
    } else {
      left = clamp((vw - cw) / 2, margin, vw - cw - margin);
      top = clamp(vh - ch - margin, margin + 36, vh - ch - margin);
    }

    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  function renderStep() {
    if (!tourState.active || !tourState.cardEl) return;
    cleanupStepSideEffects();

    const copy = getCopy();
    const total = STEP_TARGETS.length;
    const idx = clamp(tourState.stepIndex, 0, total - 1);
    tourState.stepIndex = idx;

    const meta = STEP_TARGETS[idx];
    const stepText = copy.steps[idx];

    // Ensure sidebar is visible on mobile if step points into sidebar
    if (meta.inSidebar && window.innerWidth <= 900) {
      const openBtn = document.getElementById("btn-open-sidebar");
      const sidebar = document.getElementById("sidebar");
      if (openBtn && sidebar && !sidebar.classList.contains("open")) {
        openBtn.click();
        tourState.openedMobileSidebar = true;
      }
    }

    // Briefly open view-mode popover on step 4 so visitors see the 4 views
    if (meta.openViewMenu) {
      const menu = document.getElementById("view-mode-menu");
      const btn = document.getElementById("btn-view-mode");
      if (menu && menu.classList.contains("hidden")) {
        menu.classList.remove("hidden");
        if (btn) btn.setAttribute("aria-expanded", "true");
        tourState.openedViewMenu = true;
      }
    }

    const card = tourState.cardEl;
    const isWelcome = idx === 0;
    const isLast = idx === total - 1;

    const dotsHtml = STEP_TARGETS.map(
      (_, i) => `<span class="pos-tour-dot${i === idx ? " active" : ""}"></span>`
    ).join("");

    const extraHtml =
      meta.id === "my-day-mits"
        ? `<div class="pos-tour-extra"><button type="button" class="pos-tour-try-btn" id="pos-tour-try-nlp">✨ ${copy.tryNlpBtn}</button></div>`
        : "";

    const actionsHtml = isWelcome
      ? `
        <button type="button" class="pos-tour-btn pos-tour-btn-ghost" data-tour-act="skip">${copy.exploreOwn}</button>
        <div class="pos-tour-actions-right">
          <button type="button" class="pos-tour-btn" data-tour-act="canvas">${copy.drawCanvasNow}</button>
          <button type="button" class="pos-tour-btn pos-tour-btn-primary" data-tour-act="next">${copy.startTour} →</button>
        </div>
      `
      : `
        <button type="button" class="pos-tour-btn pos-tour-btn-ghost" data-tour-act="skip">${copy.skip}</button>
        <div class="pos-tour-actions-right">
          <button type="button" class="pos-tour-btn" data-tour-act="prev">${copy.back}</button>
          <button type="button" class="pos-tour-btn pos-tour-btn-primary" data-tour-act="${isLast ? "done" : "next"}">${isLast ? copy.done : copy.next + " →"}</button>
        </div>
      `;

    card.innerHTML = `
      <div class="pos-tour-top">
        <span class="pos-tour-badge">✦ ${copy.badge}</span>
        <span class="pos-tour-counter">${copy.stepOf(idx + 1, total)}</span>
      </div>
      <h2 class="pos-tour-title">${stepText.title}</h2>
      <p class="pos-tour-body">${stepText.body}</p>
      ${extraHtml}
      <div class="pos-tour-dots" aria-hidden="true">${dotsHtml}</div>
      <div class="pos-tour-actions">${actionsHtml}</div>
    `;

    card.querySelectorAll("[data-tour-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-tour-act");
        if (act === "next") {
          tourState.stepIndex = Math.min(total - 1, tourState.stepIndex + 1);
          renderStep();
        } else if (act === "prev") {
          tourState.stepIndex = Math.max(0, tourState.stepIndex - 1);
          renderStep();
        } else if (act === "canvas") {
          stop();
          openLifeCanvasStudio();
        } else {
          stop();
        }
      });
    });

    const tryBtn = document.getElementById("pos-tour-try-nlp");
    if (tryBtn) {
      tryBtn.addEventListener("click", () => {
        const input = document.getElementById("add-task-input");
        if (input) {
          input.value = copy.nlpSample;
          input.focus();
          input.dispatchEvent(new Event("input", { bubbles: true }));
          tryBtn.textContent = `✓ ${copy.tryNlpDone}`;
          tryBtn.disabled = true;
        }
      });
    }

    const targetEl = findTargetEl(meta);
    if (targetEl && typeof targetEl.scrollIntoView === "function") {
      try {
        targetEl.scrollIntoView({ block: "nearest", inline: "nearest" });
      } catch (_) {}
    }

    requestAnimationFrame(() => {
      positionElements(findTargetEl(meta), meta.placement);
    });
  }

  function openLifeCanvasStudio() {
    const yr = new Date().getFullYear();
    if (window.LifeCanvas && typeof window.LifeCanvas.openStudio === "function") {
      try {
        window.LifeCanvas.openStudio(yr);
        return;
      } catch (_) {}
    }
    const goalsNav = document.querySelector('#smart-lists [data-view="goals"]');
    if (goalsNav) goalsNav.click();
  }

  function start(options = {}) {
    if (tourState.active) {
      tourState.stepIndex = 0;
      renderStep();
      return;
    }
    ensureStyles();

    const root = document.createElement("div");
    root.id = "pos-tour-root";
    root.innerHTML = `
      <div id="pos-tour-backdrop-click"></div>
      <div id="pos-tour-backdrop-full" style="display:none"></div>
      <div id="pos-tour-spotlight" style="display:none"></div>
      <div id="pos-tour-card" role="dialog" aria-modal="true" aria-label="Personal OS Tutorial"></div>
    `;
    document.body.appendChild(root);

    tourState.active = true;
    tourState.stepIndex = Number(options.startStep || 0);
    tourState.rootEl = root;
    tourState.spotlightEl = document.getElementById("pos-tour-spotlight");
    tourState.cardEl = document.getElementById("pos-tour-card");

    const clickBackdrop = document.getElementById("pos-tour-backdrop-click");
    if (clickBackdrop) {
      clickBackdrop.addEventListener("click", () => stop());
    }
    const fullBg = document.getElementById("pos-tour-backdrop-full");
    if (fullBg) {
      fullBg.addEventListener("click", () => stop());
    }

    tourState.onKeyDown = (e) => {
      if (!tourState.active) return;
      if (e.key === "Escape") {
        e.preventDefault();
        stop();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (tourState.stepIndex < STEP_TARGETS.length - 1) {
          tourState.stepIndex += 1;
          renderStep();
        } else {
          stop();
        }
      } else if (e.key === "ArrowLeft" && tourState.stepIndex > 0) {
        e.preventDefault();
        tourState.stepIndex -= 1;
        renderStep();
      }
    };
    window.addEventListener("keydown", tourState.onKeyDown);

    tourState.onResize = () => {
      if (!tourState.active) return;
      const meta = STEP_TARGETS[tourState.stepIndex];
      positionElements(findTargetEl(meta), meta.placement);
    };
    window.addEventListener("resize", tourState.onResize);
    window.addEventListener("scroll", tourState.onResize, true);

    renderStep();
  }

  function stop() {
    if (!tourState.active) return;
    cleanupStepSideEffects();
    try {
      if (isStaticMode()) {
        localStorage.setItem(STATIC_SEEN_KEY, "1");
      } else {
        sessionStorage.setItem(SEEN_KEY, "1");
      }
    } catch (_) {}
    if (tourState.onKeyDown) {
      window.removeEventListener("keydown", tourState.onKeyDown);
      tourState.onKeyDown = null;
    }
    if (tourState.onResize) {
      window.removeEventListener("resize", tourState.onResize);
      window.removeEventListener("scroll", tourState.onResize, true);
      tourState.onResize = null;
    }
    if (tourState.rootEl) {
      tourState.rootEl.remove();
      tourState.rootEl = null;
    }
    tourState.spotlightEl = null;
    tourState.cardEl = null;
    tourState.active = false;
  }

  function maybeAutoStart() {
    try {
      if (isStaticMode()) {
        if (localStorage.getItem(STATIC_SEEN_KEY) === "1") return;
      } else {
        if (sessionStorage.getItem(SEEN_KEY) === "1") return;
      }
    } catch (_) {}
    setTimeout(() => {
      if (!tourState.active) start({ startStep: 0 });
    }, 500);
  }

  function resetSeen() {
    try {
      sessionStorage.removeItem(SEEN_KEY);
      localStorage.removeItem(STATIC_SEEN_KEY);
    } catch (_) {}
  }

  window.PersonalOSTutorial = {
    start,
    stop,
    maybeAutoStart,
    resetSeen
  };
})();
