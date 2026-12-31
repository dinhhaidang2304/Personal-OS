(() => {
  "use strict";

  // =========================================================================
  // Personal OS — Interactive Spotlight Tour (Demo Mode)
  // - Zero-build Vanilla JS, Material 3 / Fluent 2 aesthetic, Light & Dark.
  // - Bilingual EN / VI (follows localStorage "localTodo.lang" / <html lang>).
  // - Auto-starts once per session in APP_MODE=demo; reopen anytime via Tour btn.
  // =========================================================================

  const SEEN_KEY = "personalOS.demoTourSeen";
  const STATIC_SEEN_KEY = "personalOS.staticTourSeen";

  function isStaticMode() {
    return Boolean(
      (window.PersonalOSAuth && typeof window.PersonalOSAuth.isStaticMode === "function" && window.PersonalOSAuth.isStaticMode()) ||
      (window.PersonalOSStatic && typeof window.PersonalOSStatic.isActive === "function" && window.PersonalOSStatic.isActive())
    );
  }

  const COPY = {
    en: {
      badge: "Quick Tour",
      stepOf: (i, n) => `${i} / ${n}`,
      startTour: "Start 1-min Tour",
      exploreOwn: "Skip & Explore",
      back: "Back",
      next: "Next",
      skip: "Skip",
      done: "Start Exploring",
      tryNlpBtn: "Try NLP example",
      tryNlpDone: "Example filled!",
      nlpSample: "Prepare demo tomorrow 9am 1h p1",
      steps: [
        {
          id: "welcome",
          title: "Welcome to Personal OS",
          body: "This is your private sandbox. Every visitor gets an empty, isolated workspace that automatically clears after 30 minutes of inactivity — feel free to create, drag, and experiment."
        },
        {
          id: "nlp",
          title: "Smart Quick-Add with NLP",
          body: "Type naturally like Todoist: dates, times, duration, priority (p1–p4), deadlines ({Fri}), or recurrence (every mon, wed). Click \"Try NLP example\" below to see live inline highlighting."
        },
        {
          id: "sidebar",
          title: "Smart Lists & Custom Folders",
          body: "Organize tasks across My Day, Important, Planned, and Tasks — or add custom Lists & Folders below. You can drag tasks directly onto any list and set custom backgrounds."
        },
        {
          id: "views",
          title: "4 Views & Calendar Time-Blocking",
          body: "Each list remembers its own view: List, Board (Kanban), Calendar, or Timeline. In Calendar view, drag tasks onto the 24h time-grid or drag directly on empty slots to time-block."
        },
        {
          id: "goals",
          title: "Goals & Vision Board",
          body: "Set your yearly North Star and visual Goal cards with cover images. Track both Project milestones and Lifestyle habits with heatmaps and daily streaks across Year, Quarter, Month, and Week."
        },
        {
          id: "reflect",
          title: "Reflection Diary & Tiered Reviews",
          body: "Switch to Reflect mode for tactile Sticky Notes, a 144-emotion Mood Meter, and structured Weekly → Monthly → Quarterly → Yearly Reviews paired with the Wheel of Life."
        },
        {
          id: "settings",
          title: "Personalize & Keyboard Shortcuts",
          body: "Open Settings anytime to switch Material 3 ↔ Fluent 2, Light/Dark theme, or EN ↔ VI. Pro tips: press Ctrl+K to search instantly and Ctrl+\\ to toggle the sidebar."
        }
      ]
    },
    vi: {
      badge: "Hướng dẫn nhanh",
      stepOf: (i, n) => `${i} / ${n}`,
      startTour: "Xem hướng dẫn 1 phút",
      exploreOwn: "Bỏ qua & Tự khám phá",
      back: "Quay lại",
      next: "Tiếp theo",
      skip: "Bỏ qua",
      done: "Bắt đầu dùng thử",
      tryNlpBtn: "Thử mẫu NLP",
      tryNlpDone: "Đã điền mẫu!",
      nlpSample: "Chuẩn bị demo ngày mai 9h 1h p1",
      steps: [
        {
          id: "welcome",
          title: "Chào mừng đến với Personal OS",
          body: "Đây là bản dùng thử tách biệt hoàn toàn. Bạn bắt đầu với dữ liệu trống và có thể thoải mái tạo, kéo-thả, thử nghiệm — toàn bộ dữ liệu sẽ tự xoá sau 30 phút không hoạt động."
        },
        {
          id: "nlp",
          title: "Thêm việc thông minh với NLP",
          body: "Gõ tự nhiên như Todoist: ngày, giờ, thời lượng, độ ưu tiên (p1–p4), hạn chót ({30/12}) hoặc lặp lại (thứ 2, 4, 6). Bấm \"Thử mẫu NLP\" bên dưới để xem nhận diện trực tiếp."
        },
        {
          id: "sidebar",
          title: "Danh sách thông minh & Thư mục",
          body: "Quản lý nhanh qua Ngày của tôi, Quan trọng, Đã lập kế hoạch, Tác vụ — hoặc tạo thêm Danh sách & Thư mục bên dưới. Bạn có thể kéo-thả task thẳng vào bất kỳ danh sách nào."
        },
        {
          id: "views",
          title: "4 Chế độ xem & Calendar Time-Blocking",
          body: "Mỗi danh sách lưu độc lập chế độ Danh sách, Bảng (Kanban), Lịch hoặc Tiến độ. Trong chế độ Lịch, bạn có thể kéo task vào khung giờ hoặc kéo trực tiếp trên lưới 24h để tạo lịch."
        },
        {
          id: "goals",
          title: "Mục tiêu & Vision Board",
          body: "Đặt North Star và thẻ tầm nhìn có ảnh bìa cho năm, chia nhỏ theo Quý / Tháng / Tuần với cả cột mốc Dự án (Project) lẫn Thói quen (Lifestyle heatmap & streak)."
        },
        {
          id: "reflect",
          title: "Sổ phản tư & Tổng kết bậc thang",
          body: "Chuyển sang chế độ Sổ phản tư để viết nhật ký Sticky Notes, chọn Mood Meter 144 cảm xúc và làm Tổng kết Tuần → Tháng → Quý → Năm kèm Bánh Xe Cuộc Sống."
        },
        {
          id: "settings",
          title: "Cá nhân hoá & Phím tắt",
          body: "Mở Cài đặt để đổi giao diện Material 3 ↔ Fluent 2, Sáng/Tối hoặc Tiếng Anh ↔ Tiếng Việt. Mẹo: nhấn Ctrl+K để tìm kiếm nhanh và Ctrl+\\ để ẩn/hiện thanh bên."
        }
      ]
    }
  };

  const STATIC_COPY = {
    en: {
      badge: "Welcome Guide",
      stepOf: (i, n) => `${i} / ${n}`,
      startTour: "Start 1-min Guide",
      exploreOwn: "Skip & Start",
      back: "Back",
      next: "Next",
      skip: "Skip",
      done: "Start Using Personal OS",
      tryNlpBtn: "Try quick example",
      tryNlpDone: "Example filled!",
      nlpSample: "Team meeting tomorrow 9am 1h p1",
      steps: [
        {
          id: "welcome",
          title: "Welcome to Personal OS!",
          body: "Everything you write is saved privately right in this browser — free forever, no account needed, and works even offline. Tip: export a JSON backup in Settings once in a while so you never lose data if you switch devices."
        },
        {
          id: "nlp",
          title: "Add Tasks Like Everyday Speech",
          body: "Just type what you need to do along with a date or time (for example: \"Team meeting tomorrow 9am 1h\") and press Enter. Click \"Try quick example\" below to see it in action!"
        },
        {
          id: "sidebar",
          title: "Organize Your Lists & Folders",
          body: "Keep today's priorities in My Day, star key tasks in Important, or create your own Lists and Folders below. You can drag and drop any task straight into a list."
        },
        {
          id: "views",
          title: "Calendar Time-Blocking Made Simple",
          body: "Click the Calendar icon here to see your tasks by Day, Week, or Month. Drag any task onto an open time slot to plan your day — and connect Google Calendar in Settings to see your meetings side by side."
        },
        {
          id: "goals",
          title: "Goals & Daily Habits",
          body: "Set your big yearly goals with inspiring cover photos, break them into milestones, and check off daily habits to build your streak."
        },
        {
          id: "reflect",
          title: "Daily Journal & Life Reviews",
          body: "Switch to Reflect mode to jot down daily thoughts, track your emotions on the Mood Meter, and do Weekly / Monthly / Yearly reviews with the Wheel of Life."
        },
        {
          id: "settings",
          title: "Google Calendar, Backup & Themes",
          body: "Open Settings anytime to connect Google Calendar (with a simple 3-step guide inside), export/restore JSON backups, switch Light/Dark theme, or change language. You can replay this guide anytime from the sidebar!"
        }
      ]
    },
    vi: {
      badge: "Hướng dẫn cho người mới",
      stepOf: (i, n) => `${i} / ${n}`,
      startTour: "Xem hướng dẫn 1 phút",
      exploreOwn: "Bỏ qua & Dùng ngay",
      back: "Quay lại",
      next: "Tiếp theo",
      skip: "Bỏ qua",
      done: "Bắt đầu sử dụng",
      tryNlpBtn: "Thử mẫu nhanh",
      tryNlpDone: "Đã điền mẫu!",
      nlpSample: "Họp nhóm ngày mai 9h 1h p1",
      steps: [
        {
          id: "welcome",
          title: "Chào mừng đến với Personal OS!",
          body: "Toàn bộ dữ liệu của bạn được lưu riêng tư ngay trên trình duyệt này — hoàn toàn miễn phí, không cần tạo tài khoản và dùng được cả khi mất mạng. Mẹo nhỏ: nhớ xuất file sao lưu JSON định kỳ trong mục Cài đặt nếu bạn muốn chuyển sang máy khác nhé!"
        },
        {
          id: "nlp",
          title: "Thêm việc nhanh như nói chuyện",
          body: "Chỉ cần gõ tên việc kèm ngày/giờ tự nhiên (ví dụ: \"Họp nhóm ngày mai 9h 1h\") rồi nhấn Enter, app sẽ tự xếp lịch giúp bạn. Bấm \"Thử mẫu nhanh\" bên dưới để xem thử!"
        },
        {
          id: "sidebar",
          title: "Sắp xếp danh sách gọn gàng",
          body: "Theo dõi việc cần làm trong Ngày của tôi, đánh dấu sao Quan trọng, hoặc tự tạo thêm Danh sách & Thư mục riêng ở bên dưới. Bạn có thể kéo thả việc trực tiếp vào bất kỳ danh sách nào."
        },
        {
          id: "views",
          title: "Lịch Time-Blocking cực dễ dùng",
          body: "Bấm biểu tượng Lịch (Calendar) ở góc này để xem công việc theo Ngày / Tuần / Tháng. Bạn có thể kéo thả việc vào khung giờ trống để chia giờ làm việc, và gắn thêm Google Calendar trong Cài đặt để thấy lịch họp song song!"
        },
        {
          id: "goals",
          title: "Mục tiêu & Thói quen mỗi ngày",
          body: "Đặt mục tiêu năm kèm ảnh bìa truyền cảm hứng, chia nhỏ thành từng bước cụ thể và tick thói quen hằng ngày để giữ chuỗi (streak)."
        },
        {
          id: "reflect",
          title: "Nhật ký cảm xúc & Tổng kết",
          body: "Chuyển sang Sổ phản tư để viết nhật ký mỗi ngày, ghi nhận cảm xúc và làm Tổng kết Tuần → Tháng → Quý → Năm cùng Bánh Xe Cuộc Sống."
        },
        {
          id: "settings",
          title: "Google Calendar, Sao lưu & Giao diện",
          body: "Mở Cài đặt bất cứ lúc nào để kết nối Google Calendar (có sẵn hướng dẫn 3 bước rất dễ làm), xuất/nhập bản sao lưu JSON, đổi chế độ Sáng/Tối hoặc Tiếng Việt/Anh. Bạn có thể bấm nút \"Hướng dẫn\" ở góc trái để xem lại bất cứ lúc nào!"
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
    if (isStaticMode()) {
      return STATIC_COPY[lang] || STATIC_COPY.vi;
    }
    return COPY[lang] || COPY.en;
  }

  const STEP_TARGETS = [
    { id: "welcome", selector: null, placement: "center" },
    { id: "nlp", selector: "#add-task-section", placement: "bottom" },
    { id: "sidebar", selector: "#smart-lists", placement: "right", inSidebar: true },
    { id: "views", selector: "#btn-view-mode", placement: "bottom", openViewMenu: true },
    { id: "goals", selector: '#smart-lists [data-view="goals"]', placement: "right", inSidebar: true },
    {
      id: "reflect",
      selector: '#sidebar-mode-switcher [data-ws-mode="reflect"], #sidebar-mode-switcher',
      placement: "right",
      inSidebar: true
    },
    { id: "settings", selector: "#btn-settings", placement: "right", inSidebar: true }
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
        gap: 8px;
      }
      .pos-tour-actions-right {
        display: flex;
        align-items: center;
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
      meta.id === "nlp"
        ? `<div class="pos-tour-extra"><button type="button" class="pos-tour-try-btn" id="pos-tour-try-nlp">✨ ${copy.tryNlpBtn}</button></div>`
        : "";

    const actionsHtml = isWelcome
      ? `
        <button type="button" class="pos-tour-btn pos-tour-btn-ghost" data-tour-act="skip">${copy.exploreOwn}</button>
        <div class="pos-tour-actions-right">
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
