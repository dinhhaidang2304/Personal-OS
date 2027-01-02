(() => {
  "use strict";

  const I18n = window.TodoI18n;
  const NLP = window.TodoNLP;
  const systemDarkMq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function resolveEffectiveTheme(pref) {
    if (pref === "dark" || pref === "light") return pref;
    return systemDarkMq && systemDarkMq.matches ? "dark" : "light";
  }

  const LIST_THEMES = [
    { id: "blue", color: "#2564cf" },
    { id: "purple", color: "#744da9" },
    { id: "pink", color: "#b83b6e" },
    { id: "red", color: "#c43e3e" },
    { id: "green", color: "#2b884b" },
    { id: "teal", color: "#0f7d82" },
    { id: "orange", color: "#c9621e" },
    { id: "slate", color: "#4c5b6e" }
  ];

  const LIST_EMOJIS = [
    "☰", "📋", "💼", "🏡", "🛒", "🎯",
    "📚", "💡", "✈️", "💪", "💰", "🎉",
    "🛠️", "💻", "🎨", "🍽️", "🏥", "📌"
  ];

  function svgBgUri(svg) {
    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }

  const ICONS = {
    sun: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.8v1.5M10 15.7v1.5M2.8 10h1.5M15.7 10h1.5M4.9 4.9l1.1 1.1M14 14l1.1 1.1M15.1 4.9L14 6M6 14l-1.1 1.1"/></svg>`,
    star: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M10 2.7l2.2 4.5 5 .7-3.6 3.5.9 4.9L10 14l-4.5 2.3.9-4.9-3.6-3.5 5-.7z"/></svg>`,
    calendar: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.2" width="14" height="12.8" rx="2"/><path d="M3 8.2h14M6.8 2.5v2.8M13.2 2.5v2.8"/></svg>`,
    home: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 9.4L10 3.4l6.8 6"/><path d="M5.2 8.2v8.3h9.6V8.2"/></svg>`,
    search: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="8.8" cy="8.8" r="5.3"/><path d="M13 13l3.8 3.8"/></svg>`,
    folder: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M2.8 5.2a1.6 1.6 0 011.6-1.6h3.4l1.6 1.8h6.2a1.6 1.6 0 011.6 1.6v7.8a1.6 1.6 0 01-1.6 1.6H4.4a1.6 1.6 0 01-1.6-1.6z"/></svg>`,
    folderOpen: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M2.8 5.2a1.5 1.5 0 011.5-1.5h3.2l1.5 1.7h6a1.5 1.5 0 011.5 1.5v1.6H4.7l-1.9 6.6z"/><path d="M4.5 8.5h12.6l-1.5 6.8a1.2 1.2 0 01-1.2 1H3.6a1 1 0 01-1-1.3z"/></svg>`,
    edit: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.6 3.6l2.8 2.8-9.2 9.2H4.4v-2.8z"/></svg>`,
    trash: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h12M8 5.5V4a1 1 0 011-1h2a1 1 0 011 1v1.5M5.8 5.5l.7 10.4a1.1 1.1 0 001.1 1h4.8a1.1 1.1 0 001.1-1l.7-10.4"/></svg>`,
    more: `<svg class="ui-svg" viewBox="0 0 20 20" fill="currentColor"><circle cx="4.5" cy="10" r="1.4"/><circle cx="10" cy="10" r="1.4"/><circle cx="15.5" cy="10" r="1.4"/></svg>`,
    flag: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 3v14M4.5 3.8h9.2l-1.8 3.2 1.8 3.2H4.5"/></svg>`,
    hourglass: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8M6 16.5h8M6.8 3.5c0 3 3.2 4.5 3.2 6.5s-3.2 3.5-3.2 6.5M13.2 3.5c0 3-3.2 4.5-3.2 6.5s3.2 3.5 3.2 6.5"/></svg>`,
    chart: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16V10M8.5 16V6M13 16V11.5M17 16V4"/></svg>`,
    chevronLeft: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 5l-5 5 5 5"/></svg>`,
    chevronRight: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 5l5 5-5 5"/></svg>`,
    chevronDown: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8l4 4 4-4"/></svg>`,
    close: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/></svg>`,
    viewList: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 5.5h12M4 10h12M4 14.5h12"/></svg>`,
    viewBoard: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="3.5" width="3.8" height="11" rx="1"/><rect x="8.1" y="3.5" width="3.8" height="8" rx="1"/><rect x="13.2" y="3.5" width="3.8" height="13" rx="1"/></svg>`,
    viewCalendar: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.2" width="14" height="12.8" rx="2"/><path d="M3 8.2h14M6.8 2.5v2.8M13.2 2.5v2.8"/></svg>`,
    viewTimeline: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3.5 5.5h7M6.5 10h9M4.5 14.5h6"/></svg>`,
    target: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="4"/><circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    archive: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.8" y="3.5" width="14.4" height="3.5" rx="1"/><path d="M4.2 7v8.2a1.3 1.3 0 001.3 1.3h9a1.3 1.3 0 001.3-1.3V7"/><path d="M8.2 10.6h3.6"/></svg>`,
    unarchive: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.8" y="3.5" width="14.4" height="3.5" rx="1"/><path d="M4.2 7v8.2a1.3 1.3 0 001.3 1.3h9a1.3 1.3 0 001.3-1.3V7"/><path d="M10 13.8V9.4M7.8 11.4L10 9.2l2.2 2.2"/></svg>`,
    sparkles: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5l1.6 4.4L16 8.5l-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6z"/><path d="M15.5 13l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/></svg>`,
    plus: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M10 4.5v11M4.5 10h11"/></svg>`,
    sync: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M16.2 10a6.2 6.2 0 01-10.6 4.4M3.8 10a6.2 6.2 0 0110.6-4.4"/><path d="M14.5 3.2v2.8h-2.8M5.5 16.8V14h2.8"/></svg>`,
    stepsToggle: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5l1.5 1.5L8 4.5"/><path d="M10.5 6h5.5"/><path d="M4 10.5l1.5 1.5L8 9.5"/><path d="M10.5 11h5.5"/><circle cx="5.5" cy="15.5" r="1.4"/><path d="M10.5 15.5h5.5"/></svg>`,
    chevronsRight: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.2 5.5L10.7 10l-4.5 4.5M11.2 5.5L15.7 10l-4.5 4.5"/></svg>`,
    chevronsLeft: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13.8 5.5L9.3 10l4.5 4.5M8.8 5.5L4.3 10l4.5 4.5"/></svg>`,
    panelList: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3.5" width="14" height="13" rx="2"/><path d="M7 7.5h6M7 10.5h6M7 13.5h4"/></svg>`,
    calSmall: `<svg class="ui-svg tg-svg-mini" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2.2" y="3.2" width="11.6" height="10.4" rx="1.8"/><path d="M2.2 6.5h11.6M5.4 1.8v2.4M10.6 1.8v2.4"/></svg>`,
    checkMark: `<svg class="ui-svg tg-check-svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.3L5.7 10l5.3-5.8"/></svg>`,
    tagFilter: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 6.5h3v7h-3M15.5 6.5h-3v7h3M3.5 16.5L16.5 3.5"/></svg>`,
    trophy: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8v4.2a4 4 0 01-8 0V3.5z"/><path d="M6 5H3.5v1.6a2.5 2.5 0 002.5 2.5M14 5h2.5v1.6a2.5 2.5 0 01-2.5 2.5"/><path d="M10 11.7v3.8M7.2 15.5h5.6"/></svg>`,
    sliders: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6h3.5M11 6h5.5M3.5 14h6.5M14 14h2.5"/><circle cx="9" cy="6" r="1.8"/><circle cx="12" cy="14" r="1.8"/></svg>`,
    inbox: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 11.5L5.2 4.5h9.6l2 7v4a1.4 1.4 0 01-1.4 1.4H4.6a1.4 1.4 0 01-1.4-1.4v-4z"/><path d="M3.2 11.5h4l1.3 2h3l1.3-2h4"/></svg>`,
    mirror: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="10" cy="9.2" rx="5.2" ry="6.2"/><path d="M8 6.8l2.6-2.4M7.6 10.2l4.4-4M7.2 17h5.6M10 15.4V17"/></svg>`,
    compass: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><polygon points="12.8,7.2 11.2,11.2 7.2,12.8 8.8,8.8"/></svg>`,
    shield: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.8l5.8 2.4v4.4c0 3.7-2.4 6.4-5.8 7.6-3.4-1.2-5.8-3.9-5.8-7.6V5.2L10 2.8z"/></svg>`,
    moon: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15.8 12.6A6.5 6.5 0 017.4 4.2a6.6 6.6 0 108.4 8.4z"/></svg>`,
    sprout: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16.8V9.2"/><path d="M10 9.6C10 6.2 7.2 4 3.8 4c0 3.4 2.2 5.6 6.2 5.6z"/><path d="M10 11.4c0-3 2.5-5.2 6.2-5.2 0 3.2-2.2 5.2-6.2 5.2z"/></svg>`,
    journal: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 3.2h9.6a1.4 1.4 0 011.4 1.4v10.8a1.4 1.4 0 01-1.4 1.4H5.2a1.4 1.4 0 01-1.4-1.4V4.6a1.4 1.4 0 011.4-1.4z"/><path d="M7.2 3.2v13.6M9.8 7.2h3.8M9.8 10.4h3.8"/></svg>`,
    pin: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.4 3.6l4 4-2.2 2.2.8 3.6-2.4-1.2-3.4 3.4-1.2-1.2 3.4-3.4-1.2-2.4 3.6.8z"/><path d="M6.8 13.2L3.5 16.5"/></svg>`,
    repeat: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 6.5H6.8a3.3 3.3 0 00-3.3 3.3v.4"/><path d="M13 4l2.5 2.5L13 9"/><path d="M4.5 13.5h8.7a3.3 3.3 0 003.3-3.3v-.4"/><path d="M7 16l-2.5-2.5L7 11"/></svg>`,
    clock: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7"/><path d="M10 6.2v4.1l2.8 1.6"/></svg>`,
    undo: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 8.5h7.2a4.3 4.3 0 110 8.6H8"/><path d="M7.5 5.5l-3 3 3 3"/></svg>`,
    close: `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/></svg>`
  };

  const GOAL_ICONS = ["🎯", "🚀", "🏃", "💪", "💰", "📚", "🧠", "💼", "🌱", "🧘", "🎨", "✈️", "🏡", "⭐", "🔥", "🏆"];
  const GOAL_AREAS = ["career", "health", "finance", "learning", "personal", "creative"];

  function setTrustedSvg(el, iconKey) {
    if (!el) return;
    el.innerHTML = ICONS[iconKey] || "";
  }

  function setIconLabel(el, iconKey, text) {
    if (!el) return;
    el.textContent = "";
    if (iconKey && ICONS[iconKey]) {
      const wrap = document.createElement("span");
      wrap.className = "ui-inline-ic";
      wrap.setAttribute("aria-hidden", "true");
      wrap.innerHTML = ICONS[iconKey];
      el.appendChild(wrap);
    }
    if (text) {
      el.appendChild(document.createTextNode(text));
    }
  }

  const BACKGROUND_PRESETS = [
    { id: null, label: "Default", css: "" },
    {
      id: "preset:aurora",
      label: "Aurora",
      css: "linear-gradient(135deg, #0f2027 0%, #203a43 45%, #2c5364 70%, #3b7be5 100%)"
    },
    {
      id: "preset:sunset",
      label: "Sunset",
      css: "linear-gradient(135deg, #ff7e5f 0%, #feb47b 45%, #c43e6c 100%)"
    },
    {
      id: "preset:ocean",
      label: "Ocean",
      css: "linear-gradient(135deg, #0b6367 0%, #1d8a99 50%, #3b7be5 100%)"
    },
    {
      id: "preset:forest",
      label: "Forest",
      css: "linear-gradient(135deg, #134e5e 0%, #2b884b 60%, #71b280 100%)"
    },
    {
      id: "preset:mountains",
      label: "Mountains",
      css: svgBgUri(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">` +
        `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e3c72"/><stop offset="55%" stop-color="#5b86e5"/><stop offset="100%" stop-color="#f6d365"/></linearGradient></defs>` +
        `<rect width="1200" height="800" fill="url(#sky)"/>` +
        `<circle cx="900" cy="210" r="70" fill="#fff5d6" opacity="0.75"/>` +
        `<path d="M0 560 L210 340 L420 510 L660 280 L940 500 L1200 360 L1200 800 L0 800 Z" fill="#2c4470" opacity="0.65"/>` +
        `<path d="M0 640 L280 430 L520 580 L810 380 L1060 560 L1200 470 L1200 800 L0 800 Z" fill="#1b2c4d" opacity="0.88"/>` +
        `<path d="M0 720 L340 570 L640 670 L950 530 L1200 660 L1200 800 L0 800 Z" fill="#101a30"/>` +
        `</svg>`
      )
    },
    {
      id: "preset:night",
      label: "Night",
      css: svgBgUri(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">` +
        `<defs><linearGradient id="n" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b1026"/><stop offset="50%" stop-color="#1b264f"/><stop offset="100%" stop-color="#3a1c71"/></linearGradient></defs>` +
        `<rect width="1200" height="800" fill="url(#n)"/>` +
        `<circle cx="180" cy="140" r="2.2" fill="#fff"/><circle cx="340" cy="95" r="1.8" fill="#fff"/><circle cx="520" cy="170" r="2.5" fill="#fff"/>` +
        `<circle cx="710" cy="110" r="1.6" fill="#fff"/><circle cx="880" cy="190" r="2" fill="#fff"/><circle cx="1040" cy="130" r="2.4" fill="#fff"/>` +
        `<circle cx="960" cy="240" r="52" fill="#f8f9fa" opacity="0.85"/>` +
        `<path d="M0 620 Q300 540 600 620 T1200 600 L1200 800 L0 800 Z" fill="#0d1329" opacity="0.85"/>` +
        `</svg>`
      )
    },
    {
      id: "preset:waves",
      label: "Waves",
      css: svgBgUri(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">` +
        `<defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2564cf"/><stop offset="50%" stop-color="#0f7d82"/><stop offset="100%" stop-color="#744da9"/></linearGradient></defs>` +
        `<rect width="1200" height="800" fill="url(#w)"/>` +
        `<path d="M0 440 C260 340 480 540 760 440 C980 360 1090 460 1200 410 L1200 800 L0 800 Z" fill="#ffffff" opacity="0.14"/>` +
        `<path d="M0 560 C320 480 540 660 880 560 C1040 510 1130 580 1200 550 L1200 800 L0 800 Z" fill="#ffffff" opacity="0.18"/>` +
        `<path d="M0 680 C280 620 580 740 940 660 C1080 630 1150 670 1200 650 L1200 800 L0 800 Z" fill="#0b1f44" opacity="0.24"/>` +
        `</svg>`
      )
    }
  ];

  function loadCachedViewSettings() {
    try {
      const raw = localStorage.getItem("localTodo.viewSettings");
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  const AUTO_LIST_PALETTE = [
    "#2564cf", "#0f7d82", "#744da9", "#2b884b", "#c9621e", "#b83b6e", "#4c5b6e"
  ];

  const state = {
    folders: [],
    lists: [],
    tasks: [],
    goals: [],
    yearVisions: {},
    wheelReviews: [],
    lifeAreas: [],
    goalHorizon: localStorage.getItem("localTodo.goalHorizon") || "year", // year | quarter | month | week
    goalYear: new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear(),
    goalQuarter: Math.floor(new Date().getMonth() / 3) + 1,
    goalMonth: new Date().getMonth() + 1,
    goalWeekStart: null,
    goalAreaFilter: "all",
    collapsedGoals: (() => {
      try { return new Set(JSON.parse(localStorage.getItem("localTodo.collapsedGoals") || "[]")); }
      catch (_) { return new Set(); }
    })(),
    lifeAreaNewIcon: "🌟",
    lifeAreaNewColor: "blue",
    editingLifeAreaId: null,
    editingGoalId: null,
    goalModalIcon: "🎯",
    goalModalColor: "blue",
    goalModalCoverImage: null,
    goalModalOnSaved: null,
    hasUnsplashKey: false,
    coverTab: "search",
    coverSearchQuery: "",
    coverSearchPage: 1,
    coverSearchItems: [],
    coverSearchHasMore: false,
    coverSearchProvider: "openverse",
    coverSearchFallback: false,
    coverSearchLoading: false,
    coverSearchError: "",
    coverDownloadingId: null,
    coverSelectedRemoteId: null,
    visionDetailGoalId: null,
    visionDetailNotes: {},
    northStarSaveTimer: null,
    pendingNorthStarSave: null,
    editingSubGoalId: null,
    subGoalParentId: null,
    subGoalModalKind: "project",
    subGoalModalOnSaved: null,
    goalAiTargetId: null,
    goalAiSuggestions: [],
    viewPrefs: {},
    viewSettings: loadCachedViewSettings(),
    editingFolderId: null,
    editingListId: null,
    archivedListsExpanded: false,
    sidebarPopoverListId: null,
    listPopoverTab: "style",
    viewControlsTab: "sort",
    collapsedCustomGroups: new Set(),
    openDetailQuickProp: null,
    collapsedDetailStepsTasks: new Set(),
    expandedInlineStepsTasks: new Set(),
    activeView: "my-day",
    boardGroupBy: localStorage.getItem("localTodo.boardGroup") || "status",
    calendarMode: localStorage.getItem("localTodo.calMode") || (window.innerWidth <= 768 ? "day" : "week"),
    calendarCursor: null,
    calendarSelectedDay: null,
    calListFilter: null,
    calScrollTop: null,
    calSideRailScrollTop: 0,
    mobileCalFilterOpen: false,
    calSideRailCollapsed: localStorage.getItem("localTodo.calSideRailCollapsed") === "true",
    mitFocusMode: localStorage.getItem("personalOS.mitFocusMode") === "1",
    triageOpen: false,
    calHideListPrefix: localStorage.getItem("localTodo.calHideListPrefix") === "true",
    externalCalendars: [],
    externalEvents: [],
    externalEventsRange: "",
    externalEventsLoading: false,
    timelineRange: localStorage.getItem("localTodo.tlRange") || "1m",
    timelineStart: null,
    showCalendarSteps: localStorage.getItem("localTodo.calSteps") !== "false",
    showTimelineSteps: localStorage.getItem("localTodo.tlSteps") !== "false",
    collapsedTimelineTasks: new Set(),
    expandedTimelineTasks: new Set(),
    unscheduledCollapsed: false,
    searchQuery: "",
    selectedTaskId: null,
    completedCollapsed: false,
    collapsedPlannedGroups: new Set(),
    collapsedMyDayOverdue: false,
    suggestionsBacklogOpen: false,
    sidebarCollapsed: localStorage.getItem("localTodo.sidebarCollapsed") === "true",
    suggestionsOpen: false,
    theme: localStorage.getItem("localTodo.theme") || "auto",
    designStyle: "glass",
    lang: I18n.getLang(),
    soundEnabled: localStorage.getItem("localTodo.sound") !== "false",
    soundStyle: localStorage.getItem("localTodo.soundStyle") || "ding",
    notifEnabled: localStorage.getItem("localTodo.notif") !== "false",
    defaultReminderOffset: localStorage.getItem("localTodo.defaultReminderOffset") || "0",
    nlpEnabled: localStorage.getItem("localTodo.nlp") !== "false",
    nlpIgnoredSpans: [],
    nlpAutocomplete: { open: false, items: [], index: 0, hashStart: -1, hashEnd: -1 },
    justCreatedTaskId: null,
    justStarredTaskId: null,
    justCompletedStepId: null,
    completingTaskIds: new Set(),
    notePreviewMode: false,
    pendingStepDeadline: null,
    datePicker: null,
    selectPopover: null,
    reminderPopover: null,
    draggingTaskId: null,
    reportWeekStart: null,
    reportFilter: "all",
    reportGroupBy: "list",
    weeklyAiSummary: null,
    aiConfig: null,
    aiParsedTasks: [],
    networkInfo: null,
    draft: {
      myDay: false,
      important: false,
      dueDate: null,
      deadline: null,
      durationMinutes: null,
      priority: "none"
    },
    deferredInstallPrompt: null,
    noteSaveTimer: null,
    audioCtx: null
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    sidebar: $("sidebar"),
    sidebarBackdrop: $("sidebar-backdrop"),
    btnOpenSidebar: $("btn-open-sidebar"),
    btnCloseSidebar: $("btn-close-sidebar"),
    btnCollapseSidebar: $("btn-collapse-sidebar"),
    brandSub: $("brand-sub"),
    searchInput: $("search-input"),
    btnClearSearch: $("btn-clear-search"),
    smartLists: $("smart-lists"),
    navLabelMyDay: $("nav-label-my-day"),
    navLabelImportant: $("nav-label-important"),
    navLabelPlanned: $("nav-label-planned"),
    navLabelTasks: $("nav-label-tasks"),
    navLabelWeeklyReport: $("nav-label-weekly-report"),
    navLabelGoals: $("nav-label-goals"),
    foldersContainer: $("folders-container"),
    ungroupedDropZone: $("ungrouped-drop-zone"),
    customLists: $("custom-lists"),
    archivedListsSection: $("archived-lists-section"),
    newFolderForm: $("new-folder-form"),
    newFolderInput: $("new-folder-input"),
    btnCancelFolder: $("btn-cancel-folder"),
    btnNewFolder: $("btn-new-folder"),
    newListInput: $("new-list-input"),
    btnSettings: $("btn-settings"),
    settingsBtnLabel: $("settings-btn-label"),
    btnInstallPwa: $("btn-install-pwa"),

    viewIcon: $("view-icon"),
    viewTitle: $("view-title"),
    viewTitleInput: $("view-title-input"),
    viewSubtitle: $("view-subtitle"),
    btnViewMode: $("btn-view-mode"),
    viewModeIcon: $("view-mode-icon"),
    viewModeMenu: $("view-mode-menu"),
    viewModeMenuTitle: $("view-mode-menu-title"),
    tabLabelList: $("tab-label-list"),
    tabLabelBoard: $("tab-label-board"),
    tabLabelCalendar: $("tab-label-calendar"),
    tabLabelTimeline: $("tab-label-timeline"),
    btnSuggestions: $("btn-suggestions"),
    suggestionsBadge: $("suggestions-badge"),
    btnSort: $("btn-sort"),
    sortActiveDot: $("sort-active-dot"),
    sortMenu: $("sort-menu"),
    btnListOptions: $("btn-list-options"),
    listOptionsMenu: $("list-options-menu"),
    listOptTabStyle: $("list-opt-tab-style"),
    listOptTabBg: $("list-opt-tab-bg"),
    listOptPaneStyle: $("list-opt-pane-style"),
    listOptPaneBg: $("list-opt-pane-bg"),
    listOptIconTitle: $("list-opt-icon-title"),
    listOptColorTitle: $("list-opt-color-title"),
    listOptBgTitle: $("list-opt-bg-title"),
    listBgPicker: $("list-bg-picker"),
    listOptFolderTitle: $("list-opt-folder-title"),
    listFolderSelect: $("list-folder-select"),
    btnBgPicker: $("btn-bg-picker"),
    bgPickerMenu: $("bg-picker-menu"),
    smartBgTitle: $("smart-bg-title"),
    smartBgPicker: $("smart-bg-picker"),
    mainArea: $("main-area"),
    sidebarListPopover: $("sidebar-list-popover"),
    emojiPicker: $("emoji-picker"),
    colorPicker: $("color-picker"),
    btnRenameList: $("btn-rename-list"),
    btnArchiveList: $("btn-archive-list"),
    btnDeleteList: $("btn-delete-list"),

    archivedListBanner: $("archived-list-banner"),
    archivedListBannerText: $("archived-list-banner-text"),
    btnBannerUnarchive: $("btn-banner-unarchive"),
    addTaskSection: $("add-task-section"),
    addTaskForm: $("add-task-form"),
    addTaskInput: $("add-task-input"),
    nlpInputBackdrop: $("nlp-input-backdrop"),
    nlpAutocomplete: $("nlp-autocomplete"),
    btnAiParse: $("btn-ai-parse"),
    btnAiParseText: $("btn-ai-parse-text"),
    nlpPreviewBar: $("nlp-preview-bar"),
    btnAddTaskSubmit: $("btn-add-task-submit"),
    addTaskOptions: $("add-task-options"),
    nlpHintLine: $("nlp-hint-line"),
    draftMyDay: $("draft-my-day"),
    draftMyDayText: $("draft-myday-text"),
    draftImportant: $("draft-important"),
    draftImportantText: $("draft-important-text"),
    draftDueToday: $("draft-due-today"),
    draftDueTomorrow: $("draft-due-tomorrow"),
    draftDueNextWeek: $("draft-due-nextweek"),
    draftDueBtn: $("draft-due-btn"),
    draftDueBtnText: $("draft-due-btn-text"),
    draftDueClear: $("draft-due-clear"),
    draftPriorityBtn: $("draft-priority-btn"),
    draftPriorityBtnText: $("draft-priority-btn-text"),
    draftDurationBtn: $("draft-duration-btn"),
    draftDurationBtnText: $("draft-duration-btn-text"),
    draftDeadlineBtn: $("draft-deadline-btn"),
    draftDeadlineBtnText: $("draft-deadline-btn-text"),
    draftDeadlineClear: $("draft-deadline-clear"),

    tasksContainer: $("tasks-container"),
    suggestionsDrawer: $("suggestions-drawer"),
    suggestionsTitle: $("suggestions-title"),
    suggestionsSub: $("suggestions-sub"),
    suggestionsList: $("suggestions-list"),
    btnCloseSuggestions: $("btn-close-suggestions"),

    detailPanel: $("detail-panel"),
    detailBody: $("detail-body"),
    detailHeading: $("detail-heading"),
    btnCloseDetail: $("btn-close-detail"),
    detailCompleteBtn: $("detail-complete-btn"),
    detailTitleInput: $("detail-title-input"),
    detailStarBtn: $("detail-star-btn"),
    detailStatusGroup: $("detail-status-group"),
    detailDoingBtn: $("detail-doing-btn"),
    detailDoingLabel: $("detail-doing-label"),
    detailPriorityLabel: $("detail-priority-label"),
    detailPriorityGroup: $("detail-priority-group"),
    detailPriorityBtn: $("detail-priority-btn"),
    detailPriorityDisplay: $("detail-priority-display"),
    detailWhenItem: $("detail-when-item"),
    detailWhenBtn: $("detail-when-btn"),
    detailWhenDisplay: $("detail-when-display"),
    detailWhenClear: $("detail-when-clear"),
    detailWhenDrawer: $("detail-when-drawer"),
    detailReminderItem: $("detail-reminder-item"),
    detailRecurrenceItem: $("detail-recurrence-item"),
    detailAddPropsRow: $("detail-add-props-row"),
    detailAddDeadlineBtn: $("detail-add-deadline-btn"),
    detailAddReminderBtn: $("detail-add-reminder-btn"),
    detailAddRepeatBtn: $("detail-add-repeat-btn"),
    detailStepsLabel: $("detail-steps-label"),
    detailStepsToggle: $("detail-steps-toggle"),
    detailStepsCount: $("detail-steps-count"),
    detailStepsProgress: $("detail-steps-progress"),
    detailStepsProgressFill: $("detail-steps-progress-fill"),
    btnAiSteps: $("btn-ai-steps"),
    btnAiStepsText: $("btn-ai-steps-text"),
    aiStepsPreview: $("ai-steps-preview"),
    detailStepsList: $("detail-steps-list"),
    addStepForm: $("add-step-form"),
    addStepInput: $("add-step-input"),
    addStepDeadlineBtn: $("add-step-deadline-btn"),
    detailMyDayBtn: $("detail-myday-btn"),
    detailMyDayLabel: $("detail-myday-label"),
    detailMyDayRemove: $("detail-myday-remove"),
    detailMitBtn: $("detail-mit-btn"),
    detailMitLabel: $("detail-mit-label"),
    detailMitRemove: $("detail-mit-remove"),

    detailStartLabel: $("detail-start-label"),
    detailStartBtn: $("detail-start-btn"),
    detailStartDisplay: $("detail-start-display"),
    detailStartClear: $("detail-start-clear"),

    detailEndLabel: $("detail-end-label"),
    detailEndBtn: $("detail-end-btn"),
    detailEndClear: $("detail-end-clear"),
    detailEndDisplay: $("detail-end-display"),

    detailTimeLabel: $("detail-time-label"),
    detailTimeInput: $("detail-time-input"),
    detailTimeClear: $("detail-time-clear"),

    detailDurationLabel: $("detail-duration-label"),
    detailDurationNum: $("detail-duration-num"),
    detailDurationUnit: $("detail-duration-unit"),
    durOptM: $("dur-opt-m"),
    durOptH: $("dur-opt-h"),
    durOptD: $("dur-opt-d"),
    detailDurationClear: $("detail-duration-clear"),

    detailDeadlineCard: $("detail-deadline-card"),
    detailDeadlineLabel: $("detail-deadline-label"),
    detailDeadlineStatus: $("detail-deadline-status"),
    detailDeadlineBtn: $("detail-deadline-btn"),
    detailDeadlineClear: $("detail-deadline-clear"),
    detailDeadlineDisplay: $("detail-deadline-display"),

    detailReminderLabel: $("detail-reminder-label"),
    detailReminderBtn: $("detail-reminder-btn"),
    detailReminderDisplay: $("detail-reminder-display"),
    detailReminderClear: $("detail-reminder-clear"),
    detailReminderList: $("detail-reminder-list"),

    detailRecurrenceLabel: $("detail-recurrence-label"),
    detailRecurrenceBtn: $("detail-recurrence-btn"),
    detailRecurrenceDisplay: $("detail-recurrence-display"),
    detailRecurrenceClear: $("detail-recurrence-clear"),
    detailCompleteForeverWrap: $("detail-complete-forever-wrap"),
    detailCompleteForeverBtn: $("detail-complete-forever-btn"),
    detailCompleteForeverText: $("detail-complete-forever-text"),

    detailListLabel: $("detail-list-label"),
    detailListBtn: $("detail-list-btn"),
    detailListDisplay: $("detail-list-display"),
    detailGoalLabel: $("detail-goal-label"),
    detailGoalBtn: $("detail-goal-btn"),
    detailGoalDisplay: $("detail-goal-display"),
    detailGoalClear: $("detail-goal-clear"),
    detailNoteLabel: $("detail-note-label"),
    noteMdToolbar: $("note-md-toolbar"),
    mdBtnBold: $("md-btn-bold"),
    mdBtnItalic: $("md-btn-italic"),
    mdBtnCode: $("md-btn-code"),
    mdBtnBullet: $("md-btn-bullet"),
    mdBtnCheck: $("md-btn-check"),
    mdBtnLink: $("md-btn-link"),
    btnNotePreview: $("btn-note-preview"),
    detailNoteInput: $("detail-note-input"),
    detailNotePreview: $("detail-note-preview"),
    noteSaveStatus: $("note-save-status"),
    detailCreatedAt: $("detail-created-at"),
    detailDeleteBtn: $("detail-delete-btn"),
    detailDeleteText: $("detail-delete-text"),

    contextMenu: $("context-menu"),
    fluentDatePopover: $("fluent-date-popover"),
    fluentSelectPopover: $("fluent-select-popover"),
    fluentRecurrencePopover: $("fluent-recurrence-popover"),
    fluentReminderPopover: $("fluent-reminder-popover"),
    settingsModal: $("settings-modal"),
    settingsModalTitle: $("settings-modal-title"),
    btnCloseSettings: $("btn-close-settings"),
    settingsSecCloudWrap: $("settings-sec-cloud-wrap"),
    settingsSecCloud: $("settings-sec-cloud"),
    cloudUserAvatar: $("cloud-user-avatar"),
    cloudUserAvatarFallback: $("cloud-user-avatar-fallback"),
    cloudUserName: $("cloud-user-name"),
    cloudUserEmail: $("cloud-user-email"),
    cloudSyncPill: $("cloud-sync-pill"),
    btnCloudLogout: $("btn-cloud-logout"),
    cloudLogoutText: $("cloud-logout-text"),
    settingsSecRemoteWrap: $("settings-sec-remote-wrap"),
    diaryMigrateSettingsBox: $("diary-migrate-settings-box"),
    settingsSecAppearance: $("settings-sec-appearance"),
    settingsStyleLabel: $("settings-style-label"),
    settingsStyleDesc: $("settings-style-desc"),
    segStyleFluent: $("seg-style-fluent"),
    segStyleMaterial: $("seg-style-material"),
    segStyleGlass: $("seg-style-glass"),
    settingsThemeLabel: $("settings-theme-label"),
    segThemeLight: $("seg-theme-light"),
    segThemeDark: $("seg-theme-dark"),
    segThemeAuto: $("seg-theme-auto"),
    segThemeLightText: $("seg-theme-light-text"),
    segThemeDarkText: $("seg-theme-dark-text"),
    segThemeAutoText: $("seg-theme-auto-text"),
    settingsLangLabel: $("settings-lang-label"),
    segLangVi: $("seg-lang-vi"),
    segLangEn: $("seg-lang-en"),
    settingsSecPrefs: $("settings-sec-prefs"),
    settingsNlpTitle: $("settings-nlp-title"),
    settingsNlpDesc: $("settings-nlp-desc"),
    switchNlp: $("switch-nlp"),
    settingsSoundTitle: $("settings-sound-title"),
    settingsSoundDesc: $("settings-sound-desc"),
    soundStyleSelect: $("sound-style-select"),
    soundOptDing: $("sound-opt-ding"),
    soundOptTodoist: $("sound-opt-todoist"),
    soundOptMarimba: $("sound-opt-marimba"),
    soundOptPop: $("sound-opt-pop"),
    btnTestSound: $("btn-test-sound"),
    switchSound: $("switch-sound"),
    settingsNotifTitle: $("settings-notif-title"),
    settingsNotifDesc: $("settings-notif-desc"),
    notifPermBadge: $("notif-perm-badge"),
    btnTestNotif: $("btn-test-notif"),
    switchNotif: $("switch-notif"),
    settingsDefaultRemTitle: $("settings-default-rem-title"),
    settingsDefaultRemDesc: $("settings-default-rem-desc"),
    defaultReminderSelect: $("default-reminder-select"),
    defRemOptOff: $("def-rem-opt-off"),
    defRemOpt0: $("def-rem-opt-0"),
    defRemOpt5: $("def-rem-opt-5"),
    defRemOpt10: $("def-rem-opt-10"),
    defRemOpt15: $("def-rem-opt-15"),
    defRemOpt30: $("def-rem-opt-30"),
    defRemOpt60: $("def-rem-opt-60"),
    defRemOpt120: $("def-rem-opt-120"),
    defRemOpt1440: $("def-rem-opt-1440"),
    settingsPwaRow: $("settings-pwa-row"),
    settingsPwaTitle: $("settings-pwa-title"),
    installPwaText: $("install-pwa-text"),
    settingsSecAi: $("settings-sec-ai"),
    aiStatusBadge: $("ai-status-badge"),
    aiKeyMasked: $("ai-key-masked"),
    aiModelLabel: $("ai-model-label"),
    aiModelSelect: $("ai-model-select"),
    aiApiKeyInput: $("ai-api-key-input"),
    btnSaveAiKey: $("btn-save-ai-key"),
    btnTestAi: $("btn-test-ai"),
    btnClearAiKey: $("btn-clear-ai-key"),
    unsplashStatusBadge: $("unsplash-status-badge"),
    unsplashKeyInput: $("unsplash-key-input"),
    btnSaveUnsplashKey: $("btn-save-unsplash-key"),
    btnClearUnsplashKey: $("btn-clear-unsplash-key"),
    aiHintText: $("ai-hint-text"),
    settingsSecCalendars: $("settings-sec-calendars"),
    extCalDesc: $("ext-cal-desc"),
    btnExtCalSyncAll: $("btn-ext-cal-sync-all"),
    extCalList: $("ext-cal-list"),
    extCalAddForm: $("ext-cal-add-form"),
    extCalNameInput: $("ext-cal-name-input"),
    extCalColorSelect: $("ext-cal-color-select"),
    extCalUrlInput: $("ext-cal-url-input"),
    btnExtCalAdd: $("btn-ext-cal-add"),
    extCalHint: $("ext-cal-hint"),
    settingsSecRemote: $("settings-sec-remote"),
    tsStatusBadge: $("ts-status-badge"),
    tsModeNote: $("ts-mode-note"),
    tsUrlRow: $("ts-url-row"),
    tsUrlCode: $("ts-url-code"),
    btnCopyTsUrl: $("btn-copy-ts-url"),
    tsSetupHint: $("ts-setup-hint"),
    settingsSecData: $("settings-sec-data"),
    backupModalDesc: $("backup-modal-desc"),
    exportTitle: $("export-title"),
    exportSub: $("export-sub"),
    btnExportJson: $("btn-export-json"),
    exportBtnText: $("export-btn-text"),
    importTitle: $("import-title"),
    importSub: $("import-sub"),
    importModeSelect: $("import-mode-select"),
    importOptReplace: $("import-opt-replace"),
    importOptMerge: $("import-opt-merge"),
    importBtnLabel: $("import-btn-label"),
    importFileInput: $("import-file-input"),
    aiParseModal: $("ai-parse-modal"),
    aiParseTitle: $("ai-parse-title"),
    btnCloseAiParse: $("btn-close-ai-parse"),
    aiParseDesc: $("ai-parse-desc"),
    aiParseTextarea: $("ai-parse-textarea"),
    btnAiParseRun: $("btn-ai-parse-run"),
    btnAiParseRunText: $("btn-ai-parse-run-text"),
    aiParseStatus: $("ai-parse-status"),
    aiParseResults: $("ai-parse-results"),
    aiParseFooter: $("ai-parse-footer"),
    btnAiParseCreate: $("btn-ai-parse-create"),

    // Goals Modals
    goalModal: $("goal-modal"),
    goalModalTitle: $("goal-modal-title"),
    btnCloseGoalModal: $("btn-close-goal-modal"),
    goalModalForm: $("goal-modal-form"),
    goalInputTitle: $("goal-input-title"),
    goalInputWhy: $("goal-input-why"),
    goalInputYear: $("goal-input-year"),
    goalInputArea: $("goal-input-area"),
    goalIconPicker: $("goal-icon-picker"),
    goalColorPicker: $("goal-color-picker"),
    goalCoverDropzone: $("goal-cover-dropzone"),
    goalCoverTabs: $("goal-cover-tabs"),
    btnCoverTabSearch: $("btn-cover-tab-search"),
    btnCoverTabUpload: $("btn-cover-tab-upload"),
    btnCoverTabColor: $("btn-cover-tab-color"),
    goalCoverPaneSearch: $("goal-cover-pane-search"),
    goalCoverPaneUpload: $("goal-cover-pane-upload"),
    goalCoverPaneColor: $("goal-cover-pane-color"),
    goalCoverSearchInput: $("goal-cover-search-input"),
    btnGoalCoverSearch: $("btn-goal-cover-search"),
    goalCoverChips: $("goal-cover-chips"),
    goalCoverProviderBadge: $("goal-cover-provider-badge"),
    btnCoverOpenUnsplashSettings: $("btn-cover-open-unsplash-settings"),
    goalCoverSearchStatus: $("goal-cover-search-status"),
    goalCoverResultsGrid: $("goal-cover-results-grid"),
    goalCoverLoadMoreWrap: $("goal-cover-load-more-wrap"),
    btnGoalCoverLoadMore: $("btn-goal-cover-load-more"),
    goalCoverColorPreview: $("goal-cover-color-preview"),
    goalCoverColorHint: $("goal-cover-color-hint"),
    goalCoverPreviewWrap: $("goal-cover-preview-wrap"),
    goalCoverPreviewImg: $("goal-cover-preview-img"),
    btnRemoveGoalCover: $("btn-remove-goal-cover"),
    goalCoverEmptyState: $("goal-cover-empty-state"),
    goalCoverPickText: $("goal-cover-pick-text"),
    goalCoverFileInput: $("goal-cover-file-input"),
    goalCoverPasteHint: $("goal-cover-paste-hint"),
    btnDeleteGoalModal: $("btn-delete-goal-modal"),
    btnCancelGoalModal: $("btn-cancel-goal-modal"),
    btnSaveGoalModal: $("btn-save-goal-modal"),

    visionDetailModal: $("vision-detail-modal"),
    visionDetailContent: $("vision-detail-content"),

    subgoalModal: $("subgoal-modal"),
    subgoalModalTitle: $("subgoal-modal-title"),
    btnCloseSubgoalModal: $("btn-close-subgoal-modal"),
    subgoalModalForm: $("subgoal-modal-form"),
    segSgProject: $("seg-sg-project"),
    segSgLifestyle: $("seg-sg-lifestyle"),
    subgoalInputTitle: $("subgoal-input-title"),
    subgoalProjectFields: $("subgoal-project-fields"),
    subgoalLifestyleFields: $("subgoal-lifestyle-fields"),
    subgoalInputHorizon: $("subgoal-input-horizon"),
    subgoalQuarterWrap: $("subgoal-quarter-wrap"),
    subgoalInputQuarter: $("subgoal-input-quarter"),
    subgoalMonthWrap: $("subgoal-month-wrap"),
    subgoalInputMonth: $("subgoal-input-month"),
    subgoalInputMetricTarget: $("subgoal-input-metric-target"),
    subgoalInputMetricUnit: $("subgoal-input-metric-unit"),
    subgoalInputCadenceTarget: $("subgoal-input-cadence-target"),
    subgoalInputCadencePeriod: $("subgoal-input-cadence-period"),
    subgoalInputCurrentLevel: $("subgoal-input-current-level"),
    subgoalAutoTaskWrap: $("subgoal-auto-task-wrap"),
    subgoalAutoTaskCheck: $("subgoal-auto-task-check"),
    subgoalAutoTaskLabel: $("subgoal-auto-task-label"),
    btnDeleteSubgoalModal: $("btn-delete-subgoal-modal"),
    btnCancelSubgoalModal: $("btn-cancel-subgoal-modal"),
    btnSaveSubgoalModal: $("btn-save-subgoal-modal"),

    goalAiModal: $("goal-ai-modal"),
    goalAiModalTitle: $("goal-ai-modal-title"),
    btnCloseGoalAiModal: $("btn-close-goal-ai-modal"),
    goalAiStatus: $("goal-ai-status"),
    goalAiResults: $("goal-ai-results"),
    goalAiFooter: $("goal-ai-footer"),
    btnGoalAiApply: $("btn-goal-ai-apply"),

    lifeAreasModal: $("life-areas-modal"),
    lifeAreasModalTitle: $("life-areas-modal-title"),
    btnCloseLifeAreasModal: $("btn-close-life-areas-modal"),
    lifeAreasList: $("life-areas-list"),
    lifeAreaAddForm: $("life-area-add-form"),
    lifeAreaLblNew: $("life-area-lbl-new"),
    lifeAreaNameInput: $("life-area-name-input"),
    btnAddLifeArea: $("btn-add-life-area"),
    lifeAreaIconPicker: $("life-area-icon-picker"),
    lifeAreaColorPicker: $("life-area-color-picker"),
    toastContainer: $("toast-container")
  };

  // Date helpers
  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseISODate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function addDaysISO(baseISO, days) {
    const dt = parseISODate(baseISO);
    dt.setDate(dt.getDate() + days);
    return toISODate(dt);
  }

  function diffDaysISO(aISO, bISO) {
    const a = parseISODate(aISO);
    const b = parseISODate(bISO);
    return Math.round((b - a) / 86400000);
  }

  function getMondayOfWeekISO(baseISO) {
    const dt = parseISODate(baseISO);
    const day = dt.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    dt.setDate(dt.getDate() + diff);
    return toISODate(dt);
  }

  function getThisWeekendISO(baseISO = todayISO()) {
    const dt = parseISODate(baseISO);
    const day = dt.getDay(); // 0=Sun..6=Sat
    if (day === 6) return addDaysISO(baseISO, 1); // Saturday -> Sunday
    if (day === 0) return addDaysISO(baseISO, 6); // Sunday -> next Saturday
    return addDaysISO(baseISO, 6 - day); // Mon..Fri -> this Saturday
  }

  function getNextWeekISO(baseISO = todayISO()) {
    const tomorrow = addDaysISO(baseISO, 1);
    let nextMon = addDaysISO(getMondayOfWeekISO(baseISO), 7);
    if (nextMon === tomorrow) {
      nextMon = addDaysISO(nextMon, 7);
    }
    return nextMon;
  }

  function formatCompactWeekdayDate(iso) {
    if (!iso) return "";
    const dt = parseISODate(iso);
    const wdShort = I18n.getWeekdaysShort(state.lang)[(dt.getDay() + 6) % 7];
    return `${wdShort} ${dt.getDate()}/${dt.getMonth() + 1}`;
  }

  function shiftRemindAtDate(remindAt, targetISO) {
    if (!remindAt) return undefined;
    const raw = String(remindAt);
    if (raw.includes("T")) {
      const timePart = raw.split("T", 2)[1];
      return `${targetISO}T${timePart}`;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return targetISO;
    return undefined;
  }

  function computeReschedulePatch(task, targetISO) {
    if (!targetISO) {
      return {
        start_date: null,
        end_date: null,
        due_date: task.deadline || null
      };
    }

    const oldStart = task.start_date || null;
    const oldEnd = getTaskEnd(task);
    const patch = { end_date: targetISO };

    if (oldStart && oldEnd && oldEnd > oldStart) {
      // Preserve multi-day duration span
      const spanDays = Math.max(0, diffDaysISO(oldStart, oldEnd));
      patch.start_date = targetISO;
      patch.end_date = addDaysISO(targetISO, spanDays);
    } else if (oldStart) {
      patch.start_date = targetISO;
    }

    const shiftedReminders = shiftRemindersDate(task.reminders, targetISO);
    if (shiftedReminders !== undefined) {
      patch.reminders = shiftedReminders;
    } else {
      const shiftedRemind = shiftRemindAtDate(task.remind_at, targetISO);
      if (shiftedRemind !== undefined) {
        patch.remind_at = shiftedRemind;
      }
    }

    return patch;
  }

  function captureScheduleSnapshot(task) {
    return {
      id: task.id,
      patch: {
        start_date: task.start_date || null,
        end_date: task.end_date || null,
        due_date: task.due_date || null,
        remind_at: task.remind_at || null,
        reminders: Array.isArray(task.reminders) ? task.reminders.map((r) => ({ ...r })) : null
      }
    };
  }

  async function rescheduleTasksBatch(tasks, targetISO, labelText, mode = "absolute") {
    const list = (Array.isArray(tasks) ? tasks : [tasks]).filter(Boolean);
    if (!list.length) return;

    const snapshots = list.map(captureScheduleSnapshot);
    let updatedCount = 0;
    const today = todayISO();

    try {
      const results = await Promise.all(
        list.map((task) => {
          let effectiveTarget = targetISO;
          if (mode === "plus1") {
            const base = getTaskEnd(task) || task.start_date || today;
            effectiveTarget = addDaysISO(base < today ? today : base, 1);
          }
          if (effectiveTarget === today) {
            removeMyDayHidden(task.id, today);
            removeSuggestionDismissed(task.id, today);
          }
          const patch = computeReschedulePatch(task, effectiveTarget);
          return apiRequest(`/api/tasks/${task.id}`, {
            method: "PATCH",
            body: JSON.stringify(patch)
          });
        })
      );
      for (const updated of results) {
        if (updated && updated.id) {
          upsertTaskInState(updated);
          updatedCount++;
        }
      }
      renderAll();

      const toastMsg = !targetISO && mode === "absolute"
        ? t("ctxClearedDateToast")
        : (updatedCount === 1
          ? t("ctxRescheduledOneToast", labelText)
          : t("ctxRescheduledManyToast", updatedCount, labelText));

      showToast(toastMsg, false, {
        label: t("undoBtn"),
        durationMs: 6000,
        onClick: async () => {
          try {
            const restored = await Promise.all(
              snapshots.map((snap) =>
                apiRequest(`/api/tasks/${snap.id}`, {
                  method: "PATCH",
                  body: JSON.stringify(snap.patch)
                })
              )
            );
            for (const r of restored) {
              if (r && r.id) upsertTaskInState(r);
            }
            renderAll();
            showToast(t("ctxRestoredScheduleToast"));
          } catch (err) {
            showToast(err.message, true);
          }
        }
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  state.calendarCursor = todayISO();
  state.timelineStart = addDaysISO(todayISO(), -3);
  state.reportWeekStart = getMondayOfWeekISO(todayISO());

  function t(key, ...args) {
    return I18n.t(key, ...args);
  }

  function getTaskEnd(task) {
    return task.end_date || task.due_date || null;
  }

  // Day-scoped localStorage helpers for Hybrid My Day & Curated Suggestions
  const MY_DAY_HIDDEN_KEY = "localTodo.myDayHidden";
  const SUG_DISMISSED_KEY = "localTodo.suggestionsDismissed";

  function readDayScopedSet(storageKey, today = todayISO()) {
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (raw && raw.date === today && Array.isArray(raw.ids)) {
        return new Set(raw.ids);
      }
    } catch (_) {}
    return new Set();
  }

  function writeDayScopedSet(storageKey, set, today = todayISO()) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ date: today, ids: Array.from(set) }));
    } catch (_) {}
  }

  function getMyDayHiddenSet(today = todayISO()) {
    return readDayScopedSet(MY_DAY_HIDDEN_KEY, today);
  }
  function addMyDayHidden(taskId, today = todayISO()) {
    const s = getMyDayHiddenSet(today);
    s.add(taskId);
    writeDayScopedSet(MY_DAY_HIDDEN_KEY, s, today);
  }
  function removeMyDayHidden(taskId, today = todayISO()) {
    const s = getMyDayHiddenSet(today);
    if (s.delete(taskId)) writeDayScopedSet(MY_DAY_HIDDEN_KEY, s, today);
  }
  function clearMyDayHidden(today = todayISO()) {
    writeDayScopedSet(MY_DAY_HIDDEN_KEY, new Set(), today);
  }

  function getSuggestionsDismissedSet(today = todayISO()) {
    return readDayScopedSet(SUG_DISMISSED_KEY, today);
  }
  function addSuggestionDismissed(taskId, today = todayISO()) {
    const s = getSuggestionsDismissedSet(today);
    s.add(taskId);
    writeDayScopedSet(SUG_DISMISSED_KEY, s, today);
  }
  function removeSuggestionDismissed(taskId, today = todayISO()) {
    const s = getSuggestionsDismissedSet(today);
    if (s.delete(taskId)) writeDayScopedSet(SUG_DISMISSED_KEY, s, today);
  }
  function clearSuggestionsDismissed(today = todayISO()) {
    writeDayScopedSet(SUG_DISMISSED_KEY, new Set(), today);
  }

  function getSuggestionsData(today = todayISO()) {
    if (!window.MyDay) {
      return { groups: [], curatedCount: 0, backlog: [], dismissedCount: 0 };
    }
    return window.MyDay.buildSuggestions({
      tasks: state.tasks.filter((task) => !isTaskInArchivedList(task)),
      wheelReviews: state.wheelReviews,
      today,
      hiddenTodayIds: getMyDayHiddenSet(today),
      dismissedIds: getSuggestionsDismissedSet(today)
    });
  }

  async function toggleTaskMyDay(task) {
    if (!task) return;
    const today = todayISO();
    const hiddenSet = getMyDayHiddenSet(today);
    const membership = window.MyDay
      ? window.MyDay.getMyDayMembership(task, today, hiddenSet)
      : { bucket: task.my_day_date === today ? "today" : null };

    if (membership.bucket === "today" || membership.bucket === "mit") {
      const wasAutoScheduled = Boolean(window.MyDay && window.MyDay.isAutoScheduledToday(task, today));
      const hadMyDayDate = task.my_day_date === today;
      const wasMit = task.mit_date === today;
      if (wasAutoScheduled) {
        addMyDayHidden(task.id, today);
      }
      if (hadMyDayDate || wasMit) {
        const patch = {};
        if (hadMyDayDate) patch.my_day_date = null;
        if (wasMit) {
          patch.mit_date = null;
          patch.mit_rank = null;
        }
        await updateTask(task.id, patch);
      } else {
        renderAll();
      }
      if (wasAutoScheduled) {
        showToast(t("myDayHiddenTodayToast"), false, {
          label: t("undoBtn"),
          durationMs: 6000,
          onClick: async () => {
            removeMyDayHidden(task.id, today);
            if (hadMyDayDate) {
              await updateTask(task.id, { my_day_date: today });
            } else {
              renderAll();
            }
          }
        });
      }
    } else {
      removeMyDayHidden(task.id, today);
      removeSuggestionDismissed(task.id, today);
      await updateTask(task.id, { my_day_date: today });
    }
  }

  function getEarliestStepDeadline(task) {
    let earliest = null;
    for (const s of task.steps || []) {
      if (s.deadline && (!earliest || s.deadline < earliest)) {
        earliest = s.deadline;
      }
    }
    return earliest;
  }

  function isTimelineTaskExpanded(task) {
    if (!state.showTimelineSteps || !task.steps || task.steps.length === 0) return false;
    if (state.collapsedTimelineTasks.has(task.id)) return false;
    if (state.expandedTimelineTasks.has(task.id)) return true;
    return task.steps.some((s) => Boolean(s.deadline));
  }

  function isTaskDeadlineBreached(task, today) {
    if (!task.deadline || task.completed) return false;
    const endDate = getTaskEnd(task);
    return task.deadline < today || Boolean(endDate && endDate > task.deadline);
  }

  function minutesToParts(minutes) {
    if (!minutes || minutes < 1) return { num: "", unit: "m" };
    if (minutes >= 1440 && minutes % 1440 === 0) {
      return { num: String(minutes / 1440), unit: "d" };
    }
    if (minutes >= 60 && minutes % 60 === 0) {
      return { num: String(minutes / 60), unit: "h" };
    }
    return { num: String(minutes), unit: "m" };
  }

  function partsToMinutes(numVal, unit) {
    const num = Number(numVal);
    if (!num || num < 1) return null;
    if (unit === "d") return Math.round(num * 1440);
    if (unit === "h") return Math.round(num * 60);
    return Math.round(num);
  }

  // Toast & Sound
  function showToast(message, isError = false, action = null) {
    const el = document.createElement("div");
    el.className = isError ? "toast error" : "toast";
    const textSpan = document.createElement("span");
    textSpan.textContent = message;
    el.appendChild(textSpan);

    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      el.classList.add("toast-leaving");
      setTimeout(() => el.remove(), 220);
    };

    if (action && action.label && typeof action.onClick === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-undo-btn";
      btn.textContent = action.label;
      btn.addEventListener("click", () => {
        dismiss();
        action.onClick();
      });
      el.appendChild(btn);
    }

    els.toastContainer.appendChild(el);
    const ttl = action && action.durationMs ? action.durationMs : (action ? 5500 : 3000);
    setTimeout(dismiss, ttl);
  }

  function withAudioContext(fn) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      const ctx = state.audioCtx;
      if (ctx.state === "suspended") {
        ctx.resume().then(() => {
          try {
            fn(ctx);
          } catch (_) {}
        }).catch(() => {});
      } else {
        fn(ctx);
      }
    } catch (_) {}
  }

  function scheduleTone(ctx, startAt, freq, endFreq, duration, gainPeak, type = "sine") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startAt + Math.min(duration, 0.08));
    }
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  function getChimeReverbBuffer(ctx) {
    if (state.chimeReverbBuffer) return state.chimeReverbBuffer;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 0.95);
    const buf = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, 3.2);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass so the tail sounds warm like a cozy wooden room, not hissy
        lp = lp * 0.68 + white * 0.32;
        data[i] = lp * env;
      }
    }
    state.chimeReverbBuffer = buf;
    return buf;
  }

  function getChimeBus(ctx) {
    const dry = ctx.createGain();
    dry.gain.value = 0.88;
    dry.connect(ctx.destination);

    // Subtle stereo room reverb for real acoustic bell warmth (Wunderlist feel)
    const conv = ctx.createConvolver();
    conv.buffer = getChimeReverbBuffer(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    const revFilter = ctx.createBiquadFilter();
    revFilter.type = "lowpass";
    revFilter.frequency.value = 4600;

    dry.connect(revFilter);
    revFilter.connect(conv);
    conv.connect(wet);
    wet.connect(ctx.destination);

    return dry;
  }

  function playMalletStrike(ctx, dest, startAt, centerFreq = 3200, gainPeak = 0.055) {
    const len = Math.floor(ctx.sampleRate * 0.022);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = centerFreq;
    bp.Q.value = 1.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainPeak, startAt);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.022);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(startAt);
  }

  function playBellNote(ctx, dest, startAt, freq, duration, peak, partials = [[1, 1.0, 1.0], [2, 0.34, 0.55], [3, 0.12, 0.35]]) {
    for (const [ratio, gainMul, durMul] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      // Micro pitch-settle gives an authentic physically-struck bell/bar feel
      const targetFreq = freq * ratio;
      osc.frequency.setValueAtTime(targetFreq * 1.005, startAt);
      osc.frequency.exponentialRampToValueAtTime(targetFreq, startAt + 0.018);

      const noteDur = Math.max(0.07, duration * durMul);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(peak * gainMul, startAt + 0.0025);
      gain.gain.exponentialRampToValueAtTime(peak * gainMul * 0.32, startAt + Math.min(0.085, noteDur * 0.18));
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + noteDur);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(startAt);
      osc.stop(startAt + noteDur + 0.04);
    }
  }

  function playCompleteSound(force = false) {
    if (!force && !state.soundEnabled) return;
    withAudioContext((ctx) => {
      const now = ctx.currentTime + 0.005;
      const style = state.soundStyle || "ding";
      const bus = getChimeBus(ctx);

      if (style === "todoist") {
        // Crisp single-sparkle Todoist-style glass ping (A6 + faint E7 shimmer)
        playMalletStrike(ctx, bus, now, 3800, 0.045);
        playBellNote(ctx, bus, now, 1760.0, 0.52, 0.17, [
          [1, 1.0, 1.0],
          [1.498, 0.20, 0.52],
          [2.0, 0.22, 0.35],
          [3.01, 0.07, 0.18]
        ]);
        playBellNote(ctx, bus, now + 0.016, 2637.02, 0.38, 0.075, [
          [1, 1.0, 1.0],
          [2.0, 0.15, 0.35]
        ]);
      } else if (style === "marimba") {
        playMalletStrike(ctx, bus, now, 1800, 0.04);
        scheduleTone(ctx, now, 523.25, null, 0.24, 0.19, "triangle");
        scheduleTone(ctx, now + 0.052, 659.25, null, 0.26, 0.18, "triangle");
        scheduleTone(ctx, now + 0.105, 783.99, null, 0.34, 0.19, "triangle");
        playBellNote(ctx, bus, now + 0.158, 1046.5, 0.50, 0.13, [[1, 1.0, 1.0], [2, 0.22, 0.42]]);
      } else if (style === "pop") {
        scheduleTone(ctx, now, 520, 980, 0.10, 0.20, "sine");
        playBellNote(ctx, bus, now + 0.032, 1318.51, 0.34, 0.14, [[1, 1.0, 1.0], [2, 0.22, 0.45]]);
      } else {
        // Default: iconic Wunderlist-style warm metallic desk-bell / glockenspiel "DING!"
        // Authentic inharmonic bell partials + subtle mallet click + warm room reverb tail
        playMalletStrike(ctx, bus, now, 3200, 0.06);
        // Primary bell fundamental (F#6 / G6 warm sweet spot — lush & deeply satisfying)
        playBellNote(ctx, bus, now, 1479.98, 1.05, 0.22, [
          [1.0, 1.0, 1.0],
          [2.0, 0.32, 0.42],
          [2.756, 0.16, 0.18],   // authentic brass/glockenspiel shimmer partial
          [3.0, 0.11, 0.16],
          [4.07, 0.06, 0.10]
        ]);
        // Subtle warm lower-fifth body (B5) so the bell feels full and rich, never thin
        playBellNote(ctx, bus, now, 987.77, 0.72, 0.085, [
          [1.0, 1.0, 1.0],
          [2.0, 0.20, 0.35]
        ]);
        // Tiny sparkling upper harmonic kiss (B6) 14ms later for that unmistakable joyful finish
        playBellNote(ctx, bus, now + 0.014, 1975.53, 0.68, 0.075, [
          [1.0, 1.0, 1.0],
          [2.0, 0.14, 0.25]
        ]);
      }
    });
  }

  function playStepCompleteSound() {
    if (!state.soundEnabled) return;
    withAudioContext((ctx) => {
      const now = ctx.currentTime + 0.005;
      const bus = getChimeBus(ctx);
      playMalletStrike(ctx, bus, now, 3600, 0.03);
      playBellNote(ctx, bus, now, 1760.0, 0.32, 0.12, [
        [1.0, 1.0, 1.0],
        [2.0, 0.22, 0.35],
        [2.76, 0.09, 0.14]
      ]);
    });
  }

  function playReminderSound() {
    if (!state.soundEnabled) return;
    withAudioContext((ctx) => {
      const now = ctx.currentTime + 0.005;
      scheduleTone(ctx, now, 880, null, 0.22, 0.18, "sine");
      scheduleTone(ctx, now + 0.14, 1174.66, null, 0.34, 0.20, "sine");
      scheduleTone(ctx, now + 0.28, 1318.51, null, 0.40, 0.15, "sine");
    });
  }

  const REMINDER_PRESET_OFFSETS = [0, 5, 10, 15, 30, 60, 120, 1440];
  const REMINDER_STALE_WINDOW_MS = 24 * 60 * 60 * 1000;

  function generateReminderId() {
    return "rem_" + Math.random().toString(36).slice(2, 10);
  }

  function parseLocalDateTimeISO(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(isoStr.trim());
    if (!m) return null;
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0, 0);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  function formatLocalDateTimeISO(dt) {
    return `${toISODate(dt)}T${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
  }

  function formatReminderOffset(offsetMinutes) {
    const mins = Math.max(0, Math.round(Number(offsetMinutes) || 0));
    if (mins === 0) return t("reminderAtTime");
    if (mins % 1440 === 0) return t("reminderDayBefore", mins / 1440);
    if (mins % 60 === 0) return t("reminderHourBefore", mins / 60);
    return t("reminderMinBefore", mins);
  }

  function getTaskReminders(task) {
    if (!task) return [];
    if (Array.isArray(task.reminders) && task.reminders.length > 0) {
      return task.reminders;
    }
    if (task.remind_at) {
      return [{ id: "legacy", type: "absolute", at: String(task.remind_at).slice(0, 16) }];
    }
    return [];
  }

  function getTaskAnchorDate(task) {
    if (!task) return null;
    return task.start_date || getTaskEnd(task) || task.deadline || null;
  }

  function resolveSingleReminderAt(task, rem) {
    if (!rem || typeof rem !== "object") return null;
    if (rem.type === "absolute") {
      const s = String(rem.at || "").trim().slice(0, 16);
      return parseLocalDateTimeISO(s) ? s : null;
    }
    if (rem.type === "relative") {
      const anchorDate = getTaskAnchorDate(task);
      const anchorTime = task && task.scheduled_time ? String(task.scheduled_time).trim().slice(0, 5) : "";
      if (!anchorDate || !/^\d{2}:\d{2}$/.test(anchorTime)) return null;
      const anchorDt = parseLocalDateTimeISO(`${anchorDate}T${anchorTime}`);
      if (!anchorDt) return null;
      const offset = Math.max(0, Math.round(Number(rem.offset_minutes) || 0));
      const fireDt = new Date(anchorDt.getTime() - offset * 60000);
      return formatLocalDateTimeISO(fireDt);
    }
    return null;
  }

  function computePrimaryRemindAt(task, reminders) {
    if (!Array.isArray(reminders) || reminders.length === 0) return null;
    const resolved = [];
    for (const rem of reminders) {
      const at = resolveSingleReminderAt(task, rem);
      if (at) resolved.push(at);
    }
    if (!resolved.length) return null;
    resolved.sort();
    return resolved[0];
  }

  function sortAndDedupeReminders(list) {
    const out = [];
    const seen = new Set();
    for (const item of list || []) {
      if (!item || typeof item !== "object") continue;
      if (item.type === "relative") {
        const offset = Math.max(0, Math.round(Number(item.offset_minutes) || 0));
        const key = `rel:${offset}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ id: item.id || generateReminderId(), type: "relative", offset_minutes: offset });
      } else if (item.type === "absolute" && item.at) {
        const at = String(item.at).slice(0, 16);
        if (!parseLocalDateTimeISO(at)) continue;
        const key = `abs:${at}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ id: item.id || generateReminderId(), type: "absolute", at });
      }
    }
    out.sort((a, b) => {
      if (a.type !== b.type) return a.type === "relative" ? -1 : 1;
      if (a.type === "relative") return a.offset_minutes - b.offset_minutes;
      return String(a.at).localeCompare(String(b.at));
    });
    return out.slice(0, 10);
  }

  function shiftRemindersDate(reminders, targetISO) {
    if (!Array.isArray(reminders) || reminders.length === 0) return undefined;
    return reminders.map((rem) => {
      if (rem && rem.type === "absolute" && rem.at && String(rem.at).includes("T")) {
        return { ...rem, at: `${targetISO}T${String(rem.at).split("T", 2)[1].slice(0, 5)}` };
      }
      return { ...rem };
    });
  }

  function formatReminderDisplay(remindAt) {
    if (!remindAt || typeof remindAt !== "string") return "";
    const parts = remindAt.split("T");
    if (parts.length < 2) return I18n.formatDueDate(remindAt, state.lang);
    const datePart = parts[0];
    const timePart = parts[1].slice(0, 5);
    return `${I18n.formatDueDate(datePart, state.lang)} ${timePart}`;
  }

  function formatReminderChip(task, rem) {
    if (!rem) return { label: "", meta: "", needsTime: false };
    if (rem.type === "relative") {
      const resolved = resolveSingleReminderAt(task, rem);
      return {
        label: formatReminderOffset(rem.offset_minutes),
        meta: resolved ? formatReminderDisplay(resolved) : t("reminderWaitingTime"),
        needsTime: !resolved
      };
    }
    return {
      label: formatReminderDisplay(rem.at),
      meta: "",
      needsTime: false
    };
  }

  function formatReminderMetaSummary(task) {
    const rems = getTaskReminders(task);
    if (!rems.length) return "";
    const first = rems[0];
    const label = first.type === "relative"
      ? formatReminderOffset(first.offset_minutes)
      : formatReminderDisplay(first.at);
    return rems.length > 1 ? `${label} +${rems.length - 1}` : label;
  }

  function getNotifiedReminders() {
    try {
      const raw = localStorage.getItem("localTodo.notifiedReminders");
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function markReminderNotified(key, value = "1") {
    try {
      const map = getNotifiedReminders();
      map[key] = value;
      // Keep storage bounded to recent 250 entries
      const keys = Object.keys(map);
      if (keys.length > 250) {
        for (const k of keys.slice(0, keys.length - 250)) delete map[k];
      }
      localStorage.setItem("localTodo.notifiedReminders", JSON.stringify(map));
    } catch (_) {}
  }

  function getSnoozedReminders() {
    try {
      const raw = localStorage.getItem("localTodo.snoozedReminders");
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function setSnoozedReminder(taskId, minutes) {
    try {
      const target = new Date(Date.now() + minutes * 60000);
      const iso = formatLocalDateTimeISO(target);
      const map = getSnoozedReminders();
      map[taskId] = iso;
      localStorage.setItem("localTodo.snoozedReminders", JSON.stringify(map));
      showToast(t("notifSnoozedToast", minutes));
    } catch (_) {}
  }

  function clearSnoozedReminder(taskId) {
    try {
      const map = getSnoozedReminders();
      if (taskId in map) {
        delete map[taskId];
        localStorage.setItem("localTodo.snoozedReminders", JSON.stringify(map));
      }
    } catch (_) {}
  }

  function focusAndOpenTask(taskId) {
    if (!taskId) return;
    const task = getTaskById(taskId);
    if (!task) return;
    state.selectedTaskId = task.id;
    state.suggestionsOpen = false;
    renderAll();
  }

  function showReminderToast(task, subtitle) {
    if (!els.toastContainer) return;
    const el = document.createElement("div");
    el.className = "toast toast-reminder";

    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      el.classList.add("toast-leaving");
      setTimeout(() => el.remove(), 220);
    };

    const top = document.createElement("div");
    top.className = "toast-rem-top";
    const body = document.createElement("div");
    body.className = "toast-rem-body";
    body.addEventListener("click", () => {
      dismiss();
      focusAndOpenTask(task.id);
    });
    const titleEl = document.createElement("div");
    titleEl.className = "toast-rem-title";
    titleEl.textContent = `🔔 ${task.title}`;
    const subEl = document.createElement("div");
    subEl.className = "toast-rem-sub";
    subEl.textContent = subtitle || t("notifDueBody");
    body.append(titleEl, subEl);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-rem-close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", dismiss);
    top.append(body, closeBtn);

    const actions = document.createElement("div");
    actions.className = "toast-rem-actions";

    const snooze10 = document.createElement("button");
    snooze10.type = "button";
    snooze10.className = "toast-rem-btn";
    snooze10.textContent = t("notifSnooze10m");
    snooze10.addEventListener("click", () => {
      dismiss();
      setSnoozedReminder(task.id, 10);
    });

    const snooze60 = document.createElement("button");
    snooze60.type = "button";
    snooze60.className = "toast-rem-btn";
    snooze60.textContent = t("notifSnooze1h");
    snooze60.addEventListener("click", () => {
      dismiss();
      setSnoozedReminder(task.id, 60);
    });

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "toast-rem-btn";
    openBtn.textContent = t("notifOpenTask");
    openBtn.addEventListener("click", () => {
      dismiss();
      focusAndOpenTask(task.id);
    });

    const doneBtn = document.createElement("button");
    doneBtn.type = "button";
    doneBtn.className = "toast-rem-btn primary";
    doneBtn.textContent = t("notifCompleteTask");
    doneBtn.addEventListener("click", () => {
      dismiss();
      clearSnoozedReminder(task.id);
      toggleTaskCompleted(task);
    });

    actions.append(snooze10, snooze60, openBtn, doneBtn);
    el.append(top, actions);
    els.toastContainer.appendChild(el);
    setTimeout(dismiss, 20000);
  }

  async function sendDesktopNotification(title, body, opts = {}) {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    const notifOpts = {
      body,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      tag: opts.tag || `local-todo-rem-${opts.taskId || "test"}`,
      data: { taskId: opts.taskId || null }
    };
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === "function") {
          const swOpts = { ...notifOpts };
          if (opts.taskId) {
            swOpts.actions = [
              { action: "snooze10", title: t("notifSnooze10m") },
              { action: "complete", title: t("notifCompleteTask") }
            ];
          }
          await reg.showNotification(title, swOpts);
          return true;
        }
      }
    } catch (_) {}
    try {
      const n = new Notification(title, notifOpts);
      n.onclick = () => {
        window.focus();
        if (opts.taskId) focusAndOpenTask(opts.taskId);
        n.close();
      };
      return true;
    } catch (_) {
      return false;
    }
  }

  function fireReminderNotification(task, subtitle, tag) {
    if (!state.notifEnabled) return;
    playReminderSound();
    showReminderToast(task, subtitle);
    sendDesktopNotification(task.title, subtitle, { taskId: task.id, tag });
  }

  function checkDueReminders() {
    if (!state.tasks || state.tasks.length === 0) return;
    const now = new Date();
    const nowMs = now.getTime();
    const nowLocalISO = formatLocalDateTimeISO(now);
    const notified = getNotifiedReminders();
    const snoozed = getSnoozedReminders();

    for (const task of state.tasks) {
      if (task.completed) {
        if (task.id in snoozed) clearSnoozedReminder(task.id);
        continue;
      }

      // Check snoozed reminder first
      const snoozeISO = snoozed[task.id];
      if (snoozeISO && snoozeISO <= nowLocalISO) {
        const sDt = parseLocalDateTimeISO(snoozeISO);
        clearSnoozedReminder(task.id);
        if (sDt && nowMs - sDt.getTime() <= REMINDER_STALE_WINDOW_MS) {
          const subtitle = `${formatReminderDisplay(snoozeISO)} · ${t("notifDueBody")}`;
          fireReminderNotification(task, subtitle, `local-todo-snooze-${task.id}`);
        }
      }

      const rems = getTaskReminders(task);
      for (const rem of rems) {
        const resolvedISO = resolveSingleReminderAt(task, rem);
        if (!resolvedISO || resolvedISO > nowLocalISO) continue;
        const key = `${task.id}::${resolvedISO}`;
        if (notified[key] || notified[task.id] === resolvedISO) continue;

        markReminderNotified(key, "1");
        const remDt = parseLocalDateTimeISO(resolvedISO);
        if (!remDt || nowMs - remDt.getTime() > REMINDER_STALE_WINDOW_MS) continue;

        const subtitle = (rem.type === "relative" && task.scheduled_time)
          ? t("notifStartsInBody", formatReminderOffset(rem.offset_minutes), task.scheduled_time)
          : `${formatReminderDisplay(resolvedISO)} · ${t("notifDueBody")}`;
        fireReminderNotification(task, subtitle, `local-todo-rem-${task.id}-${rem.id || resolvedISO}`);
      }
    }
  }

  function triggerViewTransition() {
    if (!els.tasksContainer) return;
    els.tasksContainer.classList.remove("anim-view-enter");
    void els.tasksContainer.offsetWidth;
    els.tasksContainer.classList.add("anim-view-enter");
  }

  // API helper (Cloud-aware: attaches Bearer token + X-Client-Id via PersonalOSAuth)
  function isCloudMode() {
    return Boolean(window.PersonalOSAuth && window.PersonalOSAuth.isCloudMode());
  }

  function isStaticMode() {
    return Boolean(
      (window.PersonalOSAuth && typeof window.PersonalOSAuth.isStaticMode === "function" && window.PersonalOSAuth.isStaticMode()) ||
      (window.PersonalOSStatic && typeof window.PersonalOSStatic.isActive === "function" && window.PersonalOSStatic.isActive())
    );
  }

  async function apiRequest(url, options = {}) {
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    const baseHeaders = isFormData ? {} : { "Content-Type": "application/json" };
    const opts = {
      ...options,
      headers: { ...baseHeaders, ...(options.headers || {}) }
    };
    const res = window.PersonalOSAuth && typeof window.PersonalOSAuth.authenticatedFetch === "function"
      ? await window.PersonalOSAuth.authenticatedFetch(url, opts)
      : await fetch(url, opts);
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }
    if (!res.ok) {
      const msg = (data && data.error) || `${t("serverErrorPrefix")} (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  function updateBrandSub() {
    if (!els.brandSub) return;
    els.brandSub.classList.remove("cloud-syncing", "cloud-offline");
    if (isStaticMode()) {
      els.brandSub.textContent = t("brandSubStatic");
      return;
    }
    if (!isCloudMode()) {
      els.brandSub.textContent = t("brandSub");
      return;
    }
    const status = window.PersonalOSAuth ? window.PersonalOSAuth.getSyncStatus() : "synced";
    if (status === "syncing") {
      els.brandSub.textContent = t("brandSubCloudSyncing");
      els.brandSub.classList.add("cloud-syncing");
    } else if (status === "offline") {
      els.brandSub.textContent = t("brandSubCloudOffline");
      els.brandSub.classList.add("cloud-offline");
    } else {
      els.brandSub.textContent = t("brandSubCloudSynced");
    }
  }

  function renderCloudAccountSettings() {
    const cloud = isCloudMode();
    const isStatic = isStaticMode();
    if (els.settingsSecCloudWrap) {
      els.settingsSecCloudWrap.classList.toggle("hidden", !cloud);
    }
    if (els.settingsSecRemoteWrap) {
      els.settingsSecRemoteWrap.classList.toggle("hidden", cloud || isStatic);
    }
    const updSec = $("settings-sec-update-wrap");
    if (updSec) {
      updSec.classList.toggle("hidden", cloud || isStatic);
    }
    if (cloud || isStatic) {
      const updBanner = $("update-available-banner");
      if (updBanner) updBanner.classList.add("hidden");
    }
    if (els.diaryMigrateSettingsBox) {
      if (cloud || isStatic) {
        els.diaryMigrateSettingsBox.classList.add("hidden");
      }
    }
    if (els.backupModalDesc) {
      els.backupModalDesc.textContent = cloud
        ? t("backupModalDescCloud")
        : (isStatic ? t("backupModalDescStatic") : t("backupModalDesc"));
    }
    if (!cloud) return;

    if (els.settingsSecCloud) els.settingsSecCloud.textContent = t("settingsSecCloud");
    if (els.cloudLogoutText) els.cloudLogoutText.textContent = t("cloudLogoutBtn");

    const user = window.PersonalOSAuth ? window.PersonalOSAuth.getUser() : null;
    const displayName = (user && (user.name || user.email)) || "Personal OS";
    const email = (user && user.email) || "";
    if (els.cloudUserName) els.cloudUserName.textContent = displayName;
    if (els.cloudUserEmail) els.cloudUserEmail.textContent = email;

    if (els.cloudUserAvatar && els.cloudUserAvatarFallback) {
      if (user && user.picture) {
        els.cloudUserAvatar.src = user.picture;
        els.cloudUserAvatar.classList.remove("hidden");
        els.cloudUserAvatarFallback.classList.add("hidden");
      } else {
        els.cloudUserAvatar.classList.add("hidden");
        els.cloudUserAvatarFallback.classList.remove("hidden");
        els.cloudUserAvatarFallback.textContent = (displayName || "G").trim().charAt(0).toUpperCase();
      }
    }

    if (els.cloudSyncPill) {
      const status = window.PersonalOSAuth ? window.PersonalOSAuth.getSyncStatus() : "synced";
      if (status === "syncing") {
        els.cloudSyncPill.textContent = t("cloudSyncSyncing");
        els.cloudSyncPill.className = "ts-status-pill connected";
      } else if (status === "offline") {
        els.cloudSyncPill.textContent = t("cloudSyncOffline");
        els.cloudSyncPill.className = "ts-status-pill offline";
      } else {
        els.cloudSyncPill.textContent = t("cloudSyncSynced");
        els.cloudSyncPill.className = "ts-status-pill connected";
      }
    }
  }

  // State helpers
  function getActiveCustomList() {
    if (!state.activeView.startsWith("list:")) return null;
    const id = state.activeView.slice(5);
    return state.lists.find((l) => l.id === id) || null;
  }

  function getListById(id) {
    return state.lists.find((l) => l.id === id) || null;
  }

  function isListArchived(lst) {
    return Boolean(lst && lst.archived);
  }

  function isTaskInArchivedList(task) {
    if (!task || !task.list_id) return false;
    return isListArchived(getListById(task.list_id));
  }

  function getActiveLists() {
    return state.lists.filter((l) => !l.archived);
  }

  function getArchivedLists() {
    return state.lists.filter((l) => Boolean(l.archived));
  }

  function getTaskById(id) {
    return state.tasks.find((tItem) => tItem.id === id) || null;
  }

  function getArchivedListIdsSet() {
    const out = new Set();
    for (const l of state.lists || []) {
      if (l && l.archived) out.add(l.id);
    }
    return out;
  }

  function getTriagedTaskIdsSet() {
    try {
      const raw = localStorage.getItem("personalOS.triagedTaskIds");
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch (_) {
      return new Set();
    }
  }

  function addTriagedTaskId(taskId) {
    if (!taskId) return;
    const set = getTriagedTaskIdsSet();
    set.add(String(taskId));
    try {
      localStorage.setItem("personalOS.triagedTaskIds", JSON.stringify(Array.from(set).slice(-500)));
    } catch (_) {}
  }

  function getYearVisionForDate(dateIso) {
    const yr = String(dateIso || todayISO()).slice(0, 4);
    return (state.yearVisions && state.yearVisions[yr]) || null;
  }

  function syncLocalMitSlotConflict(updated) {
    if (!updated || !updated.mit_date || !updated.mit_rank) return;
    for (const tItem of state.tasks) {
      if (
        tItem &&
        tItem.id !== updated.id &&
        tItem.mit_date === updated.mit_date &&
        Number(tItem.mit_rank) === Number(updated.mit_rank)
      ) {
        tItem.mit_date = null;
        tItem.mit_rank = null;
      }
    }
  }

  function upsertTaskInState(updated) {
    if (!updated) return;
    syncLocalMitSlotConflict(updated);
    const idx = state.tasks.findIndex((tItem) => tItem.id === updated.id);
    if (idx === -1) state.tasks.unshift(updated);
    else state.tasks[idx] = updated;
  }

  function getTaskStatus(task) {
    if (task.completed || task.status === "done") return "done";
    if (task.status === "in_progress") return "in_progress";
    return "todo";
  }

  function applyStaticI18n() {
    document.documentElement.lang = state.lang;
    updateBrandSub();
    els.btnCloseSidebar.title = t("closeMenu");
    els.btnOpenSidebar.title = t("openMenu");
    if (els.btnCollapseSidebar) els.btnCollapseSidebar.title = t("collapseSidebarTitle");
    els.searchInput.placeholder = window.innerWidth <= 768 ? t("mobileSearchPlaceholder") : t("searchPlaceholder");
    els.btnClearSearch.title = t("clearSearch");

    els.navLabelMyDay.textContent = t("smartMyDay");
    els.navLabelImportant.textContent = t("smartImportant");
    els.navLabelPlanned.textContent = t("smartPlanned");
    els.navLabelTasks.textContent = t("smartTasks");
    if ($("nav-label-calendar")) $("nav-label-calendar").textContent = t("smartCalendar");
    if ($("nav-label-projects")) $("nav-label-projects").textContent = t("smartProjects");
    if (els.navLabelWeeklyReport) els.navLabelWeeklyReport.textContent = t("smartWeeklyReport");
    if (els.navLabelGoals) els.navLabelGoals.textContent = t("smartGoals");
    const compassBtn = $("btn-life-compass");
    const compassLbl = $("life-compass-btn-lbl");
    if (compassBtn) {
      compassBtn.title = t("lcCompassBtnTitle");
      compassBtn.setAttribute("aria-label", t("lcCompassBtnTitle"));
    }
    if (compassLbl) compassLbl.textContent = t("lcCompassBtnLabel");
    els.newListInput.placeholder = t("newListPlaceholder");
    els.newFolderInput.placeholder = t("newFolderPlaceholder");
    els.btnNewFolder.title = t("newFolderTitle");
    els.settingsBtnLabel.textContent = t("settingsBtn");
    els.btnSettings.title = t("settingsBtn");
    if ($("settings-sec-update")) $("settings-sec-update").textContent = t("settingsSecUpdate");
    if ($("btn-check-update") && !$("btn-check-update").disabled) {
      $("btn-check-update").textContent = t("updateCheckBtn");
    }
    if ($("btn-apply-update")) $("btn-apply-update").textContent = t("updateApplyBtn");
    if ($("btn-banner-update-later")) $("btn-banner-update-later").textContent = t("updateLaterBtn");

    const mMyDay = $("mobile-nav-lbl-myday");
    const mPlanned = $("mobile-nav-lbl-planned");
    const mTasks = $("mobile-nav-lbl-tasks");
    const mReflect = $("mobile-nav-lbl-reflect");
    const mMenu = $("mobile-nav-lbl-menu");
    const mMore = $("btn-mobile-more");
    if (mMyDay) mMyDay.textContent = t("mobileNavToday");
    if (mPlanned) mPlanned.textContent = t("mobileNavCalendar");
    if (mTasks) mTasks.textContent = t("mobileNavTasks");
    if (mReflect) mReflect.textContent = t("mobileNavReflect");
    if (mMenu) mMenu.textContent = t("mobileNavMenu");
    if (mMore) mMore.title = t("mobileMoreTitle");

    els.tabLabelList.textContent = t("viewList");
    els.tabLabelBoard.textContent = t("viewBoard");
    els.tabLabelCalendar.textContent = t("viewCalendar");
    els.tabLabelTimeline.textContent = t("viewTimeline");
    if ($("vc-tab-label-list")) $("vc-tab-label-list").textContent = t("viewList");
    if ($("vc-tab-label-board")) $("vc-tab-label-board").textContent = t("viewBoard");
    if ($("vc-tab-label-calendar")) $("vc-tab-label-calendar").textContent = t("viewCalendar");
    if ($("vc-tab-label-timeline")) $("vc-tab-label-timeline").textContent = t("viewTimeline");
    if ($("vc-view-mode-title")) $("vc-view-mode-title").textContent = t("viewModeTitle");
    if ($("detail-schedule-label")) $("detail-schedule-label").textContent = t("detailScheduleLabel");
    if (els.viewModeMenuTitle) els.viewModeMenuTitle.textContent = t("viewModeTitle");

    els.btnSuggestions.title = t("suggestionsBtn");
    els.btnListOptions.title = t("editListTitle");
    els.suggestionsTitle.textContent = t("suggestionsTitle");
    els.suggestionsSub.textContent = t("suggestionsSub");

    if ($("vc-tab-sort-label")) $("vc-tab-sort-label").textContent = t("sortTabLabel");
    if ($("vc-tab-filter-label")) $("vc-tab-filter-label").textContent = t("filterTabLabel");
    if ($("vc-tab-group-label")) $("vc-tab-group-label").textContent = t("groupTabLabel");
    $("sort-opt-default").textContent = t("sortDefault");
    $("sort-opt-important").textContent = t("sortImportant");
    if ($("sort-opt-priority")) $("sort-opt-priority").textContent = t("sortPriority");
    $("sort-opt-due_date").textContent = t("sortDueDate");
    $("sort-opt-deadline").textContent = t("sortDeadline");
    $("sort-opt-title").textContent = t("sortTitle");
    $("sort-opt-created_at").textContent = t("sortCreated");

    if ($("filter-sec-priority")) $("filter-sec-priority").textContent = t("filterSecPriority");
    if ($("filter-sec-status")) $("filter-sec-status").textContent = t("filterSecStatus");
    if ($("filter-sec-due")) $("filter-sec-due").textContent = t("filterSecDue");
    if ($("filter-sec-flags")) $("filter-sec-flags").textContent = t("filterSecFlags");
    if ($("filter-prio-all")) $("filter-prio-all").textContent = t("filterAll");
    if ($("filter-prio-high")) $("filter-prio-high").textContent = t("filterPrioHigh");
    if ($("filter-prio-medium")) $("filter-prio-medium").textContent = t("filterPrioMedium");
    if ($("filter-prio-low")) $("filter-prio-low").textContent = t("filterPrioLow");
    if ($("filter-prio-none")) $("filter-prio-none").textContent = t("filterPrioNone");
    if ($("filter-status-all")) $("filter-status-all").textContent = t("filterAll");
    if ($("filter-status-incomplete")) $("filter-status-incomplete").textContent = t("filterStatusIncomplete");
    if ($("filter-status-in_progress")) $("filter-status-in_progress").textContent = t("filterStatusInProgress");
    if ($("filter-status-completed")) $("filter-status-completed").textContent = t("filterStatusCompleted");
    if ($("filter-due-all")) $("filter-due-all").textContent = t("filterAll");
    if ($("filter-due-overdue")) $("filter-due-overdue").textContent = t("filterDueOverdue");
    if ($("filter-due-today")) $("filter-due-today").textContent = t("filterDueToday");
    if ($("filter-due-has_date")) $("filter-due-has_date").textContent = t("filterDueHasDate");
    if ($("filter-due-no_date")) $("filter-due-no_date").textContent = t("filterDueNoDate");
    if ($("filter-flag-important")) $("filter-flag-important").textContent = t("filterFlagImportant");
    if ($("filter-flag-recurring")) setIconLabel($("filter-flag-recurring"), "repeat", t("filterFlagRecurring"));
    if ($("filter-flag-has_deadline")) {
      setIconLabel($("filter-flag-has_deadline"), "target", t("filterFlagDeadline"));
      $("filter-flag-has_deadline").title = t("filterFlagDeadlineTitle");
    }

    if ($("group-opt-none")) $("group-opt-none").textContent = t("groupNone");
    if ($("group-opt-priority")) $("group-opt-priority").textContent = t("groupPriority");
    if ($("group-opt-due_date")) $("group-opt-due_date").textContent = t("groupDueDate");
    if ($("group-opt-list")) $("group-opt-list").textContent = t("groupList");
    if ($("group-opt-status")) $("group-opt-status").textContent = t("groupStatus");
    if ($("group-opt-important")) $("group-opt-important").textContent = t("groupImportant");
    if ($("btn-vc-reset")) $("btn-vc-reset").textContent = t("vcResetAll");

    els.listOptTabStyle.textContent = t("tabStyle");
    els.listOptTabBg.textContent = t("tabBackground");
    els.listOptIconTitle.textContent = t("iconSection");
    els.listOptColorTitle.textContent = t("colorSection");
    els.listOptBgTitle.textContent = t("backgroundSection");
    els.smartBgTitle.textContent = t("backgroundSection");
    els.btnBgPicker.title = t("bgBtnTitle");
    els.listOptFolderTitle.textContent = t("folderSection");
    els.btnRenameList.textContent = t("renameList");
    if (els.btnArchiveList) {
      const activeLst = getActiveCustomList();
      els.btnArchiveList.textContent = (activeLst && activeLst.archived) ? t("unarchiveList") : t("archiveList");
    }
    els.btnDeleteList.textContent = t("deleteList");
    if (els.archivedListBannerText) els.archivedListBannerText.textContent = t("archivedListBanner");
    if (els.btnBannerUnarchive) els.btnBannerUnarchive.textContent = t("unarchiveListShort");

    els.addTaskInput.placeholder = window.innerWidth <= 768
      ? t("mobileAddPlaceholder")
      : (state.nlpEnabled ? t("addTaskPlaceholder") : t("addTaskPlaceholderNoNlp"));
    els.nlpHintLine.textContent = t("nlpHintText");
    els.nlpHintLine.classList.toggle("hidden", !state.nlpEnabled);
    els.btnAddTaskSubmit.textContent = t("addSubmit");

    els.draftMyDayText.textContent = t("smartMyDay");
    els.draftImportantText.textContent = t("smartImportant");
    els.draftDueToday.textContent = t("today");
    els.draftDueTomorrow.textContent = t("tomorrow");
    els.draftDueNextWeek.textContent = t("nextWeek");
    $("dur-preset-30").textContent = I18n.formatDuration(30, state.lang);
    if (els.draftDueBtn) els.draftDueBtn.title = t("endDateLabel");
    if (els.draftPriorityBtn) els.draftPriorityBtn.title = t("priorityLabel");
    if (els.draftDurationBtn) els.draftDurationBtn.title = t("durationLabel");
    if (els.draftDeadlineBtn) els.draftDeadlineBtn.title = t("deadlineLabel");

    els.detailHeading.textContent = t("detailHeading");
    if ($("status-btn-todo")) $("status-btn-todo").textContent = t("colTodo");
    if ($("status-btn-in_progress")) $("status-btn-in_progress").textContent = t("colInProgress");
    if ($("status-btn-done")) $("status-btn-done").textContent = t("colDone");
    if (els.detailDoingLabel) els.detailDoingLabel.textContent = t("detailDoingChip");
    if (els.detailWhenBtn) els.detailWhenBtn.title = t("detailWhenTitle");
    if (els.detailAddDeadlineBtn) els.detailAddDeadlineBtn.textContent = t("detailAddDeadline");
    if (els.detailAddReminderBtn) els.detailAddReminderBtn.textContent = t("detailAddReminder");
    if (els.detailAddRepeatBtn) els.detailAddRepeatBtn.textContent = t("detailAddRepeat");

    if (els.detailPriorityLabel) els.detailPriorityLabel.textContent = t("priorityLabel");
    if ($("prio-btn-high")) { $("prio-btn-high").textContent = "P1"; $("prio-btn-high").title = state.lang === "vi" ? "P1 — Cao" : "P1 — High"; }
    if ($("prio-btn-medium")) { $("prio-btn-medium").textContent = "P2"; $("prio-btn-medium").title = state.lang === "vi" ? "P2 — Trung bình" : "P2 — Medium"; }
    if ($("prio-btn-low")) { $("prio-btn-low").textContent = "P3"; $("prio-btn-low").title = state.lang === "vi" ? "P3 — Thấp" : "P3 — Low"; }
    if ($("prio-btn-none")) { $("prio-btn-none").textContent = "P4"; $("prio-btn-none").title = state.lang === "vi" ? "P4 — Không ưu tiên" : "P4 — None"; }

    els.detailStepsLabel.textContent = t("detailStepsLabel");
    if (els.btnAiStepsText) els.btnAiStepsText.textContent = t("aiStepsBtn");
    if (els.btnAiParse) els.btnAiParse.title = t("aiParseBtnTitle");
    if (els.btnAiParseText) els.btnAiParseText.textContent = t("aiParseBtnLabel");
    if (els.aiParseTitle) els.aiParseTitle.textContent = t("aiParseTitle");
    if (els.aiParseDesc) els.aiParseDesc.textContent = t("aiParseDesc");
    if (els.aiParseTextarea) els.aiParseTextarea.placeholder = t("aiParsePlaceholder");
    if (els.btnAiParseRunText) els.btnAiParseRunText.textContent = t("aiParseRunBtn");
    els.addStepInput.placeholder = t("addStepPlaceholder");
    if (els.addStepDeadlineBtn) {
      els.addStepDeadlineBtn.title = state.pendingStepDeadline
        ? I18n.formatDueDate(state.pendingStepDeadline, state.lang)
        : t("stepDeadlineTitle");
    }

    els.detailStartLabel.textContent = t("startDateLabel");
    els.detailEndLabel.textContent = t("endDateLabel");
    if (els.detailTimeLabel) els.detailTimeLabel.textContent = t("scheduledTimeLabel");
    if (els.settingsSecCalendars) els.settingsSecCalendars.textContent = t("extCalSectionTitle");
    if (els.extCalDesc) els.extCalDesc.textContent = t("extCalDesc");
    if (els.btnExtCalSyncAll) els.btnExtCalSyncAll.textContent = t("extCalSyncAllBtn");
    if (els.extCalNameInput) els.extCalNameInput.placeholder = t("extCalNamePlaceholder");
    if (els.extCalUrlInput) els.extCalUrlInput.placeholder = t("extCalUrlPlaceholder");
    if (els.btnExtCalAdd) els.btnExtCalAdd.textContent = t("extCalAddBtn");
    if (els.extCalHint) els.extCalHint.textContent = isCloudMode() ? t("cloudSecretManagedCalHint") : t("extCalHint");
    if ($("ext-cal-guide-summary")) $("ext-cal-guide-summary").textContent = t("extCalGuideSummary");
    if ($("ext-cal-guide-step-1")) $("ext-cal-guide-step-1").innerHTML = t("extCalGuideStep1");
    if ($("ext-cal-guide-step-2")) $("ext-cal-guide-step-2").textContent = t("extCalGuideStep2");
    if ($("ext-cal-guide-step-3")) $("ext-cal-guide-step-3").innerHTML = t("extCalGuideStep3");
    if ($("btn-ext-cal-file-import")) $("btn-ext-cal-file-import").textContent = t("extCalFileImportBtn");
    if ($("ext-cal-file-note")) $("ext-cal-file-note").textContent = t("extCalFileImportNote");
    if ($("ext-cal-tb-guide-summary")) $("ext-cal-tb-guide-summary").textContent = t("extCalTbGuideSummary");
    if ($("ext-cal-tb-step-1")) $("ext-cal-tb-step-1").innerHTML = t("extCalTbGuideStep1");
    if ($("ext-cal-tb-step-2")) $("ext-cal-tb-step-2").innerHTML = t("extCalTbGuideStep2");
    if ($("ext-cal-tb-step-3")) $("ext-cal-tb-step-3").innerHTML = t("extCalTbGuideStep3");
    if ($("static-tour-btn-label")) $("static-tour-btn-label").textContent = t("staticTourBtn");
    if ($("btn-static-tour")) $("btn-static-tour").title = t("staticTourBtn");
    if ($("settings-guide-title")) $("settings-guide-title").textContent = t("settingsLifeOsGuideTitle");
    if ($("settings-guide-desc")) $("settings-guide-desc").textContent = t("settingsLifeOsGuideDesc");
    if ($("btn-settings-life-os-guide")) setIconLabel($("btn-settings-life-os-guide"), "compass", t("settingsLifeOsGuideBtn"));

    els.detailDurationLabel.textContent = t("durationLabel");
    els.durOptM.textContent = t("unitMin");
    els.durOptH.textContent = t("unitHour");
    els.durOptD.textContent = t("unitDay");

    els.detailDeadlineLabel.textContent = t("deadlineLabel");
    if (els.detailReminderLabel) els.detailReminderLabel.textContent = t("reminderLabel");
    if (els.detailRecurrenceLabel) els.detailRecurrenceLabel.textContent = t("recurrenceLabel");
    if (els.detailCompleteForeverText) els.detailCompleteForeverText.textContent = t("completeForeverBtn");
    if (els.detailCompleteForeverBtn) els.detailCompleteForeverBtn.title = t("completeForeverTitle");

    if (els.detailListLabel) els.detailListLabel.textContent = t("listLabel");
    if (els.detailGoalLabel) els.detailGoalLabel.textContent = t("goalLinkLabel");
    document.querySelectorAll(".prop-quick-toggle").forEach((btn) => {
      btn.title = t("quickPickTitle");
    });
    document.querySelectorAll(".prop-date-btn").forEach((btn) => {
      btn.title = t("pickDateTitle");
    });
    els.detailNoteLabel.textContent = t("noteLabel");
    els.detailNoteInput.placeholder = t("notePlaceholder");
    if (els.mdBtnBold) els.mdBtnBold.title = t("mdBoldTitle");
    if (els.mdBtnItalic) els.mdBtnItalic.title = t("mdItalicTitle");
    if (els.mdBtnCode) els.mdBtnCode.title = t("mdCodeTitle");
    if (els.mdBtnBullet) els.mdBtnBullet.title = t("mdBulletTitle");
    if (els.mdBtnCheck) els.mdBtnCheck.title = t("mdCheckTitle");
    if (els.mdBtnLink) els.mdBtnLink.title = t("mdLinkTitle");
    if (els.btnNotePreview) {
      els.btnNotePreview.textContent = state.notePreviewMode ? t("noteModeEdit") : t("noteModePreview");
      els.btnNotePreview.classList.toggle("active", state.notePreviewMode);
    }
    els.detailDeleteText.textContent = t("deleteTaskBtn");

    els.settingsModalTitle.textContent = t("settingsModalTitle");
    els.settingsSecAppearance.textContent = t("settingsAppearance");
    if (els.settingsStyleLabel) els.settingsStyleLabel.textContent = t("designStyleLabel");
    if (els.settingsStyleDesc) els.settingsStyleDesc.textContent = t("designStyleDesc");
    if (els.segStyleFluent) els.segStyleFluent.textContent = t("designStyleFluent");
    if (els.segStyleMaterial) els.segStyleMaterial.textContent = t("designStyleMaterial");
    if (els.segStyleGlass) els.segStyleGlass.textContent = t("designStyleGlass");
    els.settingsThemeLabel.textContent = t("themeLabel");
    els.segThemeLightText.textContent = t("themeLight");
    els.segThemeDarkText.textContent = t("themeDark");
    if (els.segThemeAutoText) els.segThemeAutoText.textContent = t("themeAuto");
    els.settingsLangLabel.textContent = t("languageLabel");
    els.settingsSecPrefs.textContent = t("settingsPreferences");
    els.settingsNlpTitle.textContent = t("nlpSettingTitle");
    els.settingsNlpDesc.textContent = t("nlpSettingDesc");
    els.settingsSoundTitle.textContent = t("soundSettingTitle");
    els.settingsSoundDesc.textContent = t("soundSettingDesc");
    if (els.soundOptDing) els.soundOptDing.textContent = t("soundStyleDing");
    if (els.soundOptTodoist) els.soundOptTodoist.textContent = t("soundStyleTodoist");
    if (els.soundOptMarimba) els.soundOptMarimba.textContent = t("soundStyleMarimba");
    if (els.soundOptPop) els.soundOptPop.textContent = t("soundStylePop");
    if (els.btnTestSound) els.btnTestSound.title = t("soundTestTitle");
    if (els.settingsNotifTitle) els.settingsNotifTitle.textContent = t("notifSettingTitle");
    if (els.settingsNotifDesc) els.settingsNotifDesc.textContent = t("notifSettingDesc");
    if (els.btnTestNotif) els.btnTestNotif.textContent = t("notifTestBtn");
    if (els.settingsDefaultRemTitle) els.settingsDefaultRemTitle.textContent = t("defaultReminderTitle");
    if (els.settingsDefaultRemDesc) els.settingsDefaultRemDesc.textContent = t("defaultReminderDesc");
    if (els.defRemOptOff) els.defRemOptOff.textContent = t("defaultReminderOff");
    if (els.defRemOpt0) els.defRemOpt0.textContent = formatReminderOffset(0);
    if (els.defRemOpt5) els.defRemOpt5.textContent = formatReminderOffset(5);
    if (els.defRemOpt10) els.defRemOpt10.textContent = formatReminderOffset(10);
    if (els.defRemOpt15) els.defRemOpt15.textContent = formatReminderOffset(15);
    if (els.defRemOpt30) els.defRemOpt30.textContent = formatReminderOffset(30);
    if (els.defRemOpt60) els.defRemOpt60.textContent = formatReminderOffset(60);
    if (els.defRemOpt120) els.defRemOpt120.textContent = formatReminderOffset(120);
    if (els.defRemOpt1440) els.defRemOpt1440.textContent = formatReminderOffset(1440);
    els.settingsPwaTitle.textContent = t("pwaSettingTitle");
    els.installPwaText.textContent = t("pwaInstallBtn");
    if (els.settingsSecAi) els.settingsSecAi.textContent = t("settingsSecAi");
    if (els.aiModelLabel) els.aiModelLabel.textContent = t("aiModelLabel");
    if (els.aiApiKeyInput) els.aiApiKeyInput.placeholder = t("aiKeyPlaceholder");
    if (els.btnSaveAiKey) els.btnSaveAiKey.textContent = t("aiSaveBtn");
    if ($("settings-sec-unsplash")) $("settings-sec-unsplash").textContent = t("settingsSecUnsplash");
    if (els.unsplashKeyInput) els.unsplashKeyInput.placeholder = t("unsplashKeyPlaceholder");
    if (els.btnSaveUnsplashKey) els.btnSaveUnsplashKey.textContent = t("aiSaveBtn");
    if (els.btnClearUnsplashKey) els.btnClearUnsplashKey.textContent = t("aiClearBtn");
    if ($("unsplash-hint-text")) $("unsplash-hint-text").textContent = t("unsplashHintText");
    renderUnsplashConfig();
    if (els.btnTestAi) els.btnTestAi.textContent = t("aiTestBtn");
    if (els.btnClearAiKey) els.btnClearAiKey.textContent = t("aiClearBtn");
    if (els.aiHintText) els.aiHintText.textContent = t("aiHintText");
    if ($("ai-guide-summary")) $("ai-guide-summary").textContent = t("aiGuideSummary");
    if ($("ai-guide-step-1")) $("ai-guide-step-1").innerHTML = t("aiGuideStep1");
    if ($("ai-guide-step-2")) $("ai-guide-step-2").innerHTML = t("aiGuideStep2");
    if ($("ai-guide-step-3")) $("ai-guide-step-3").innerHTML = t("aiGuideStep3");
    if (els.settingsSecRemote) els.settingsSecRemote.textContent = t("settingsSecRemote");
    if (els.btnCopyTsUrl) els.btnCopyTsUrl.textContent = t("tsCopyUrlBtn");
    if (els.tsSetupHint) els.tsSetupHint.textContent = t("tsSetupHint");
    els.settingsSecData.textContent = t("settingsData");
    els.backupModalDesc.textContent = isCloudMode()
      ? t("backupModalDescCloud")
      : (isStaticMode() ? t("backupModalDescStatic") : t("backupModalDesc"));
    renderCloudAccountSettings();
    els.exportTitle.textContent = t("exportTitle");
    els.exportSub.textContent = t("exportSub");
    els.exportBtnText.textContent = t("exportBtn");
    els.importTitle.textContent = t("importTitle");
    els.importSub.textContent = t("importSub");
    els.importOptReplace.textContent = t("importReplace");
    els.importOptMerge.textContent = t("importMerge");
    els.importBtnLabel.textContent = t("importBtn");
    if (typeof syncAllEnhancedSelects === "function") syncAllEnhancedSelects();
  }

  function renderSettingsControls() {
    if (els.segStyleFluent) els.segStyleFluent.classList.toggle("active", state.designStyle === "fluent");
    if (els.segStyleMaterial) els.segStyleMaterial.classList.toggle("active", state.designStyle === "material");
    if (els.segStyleGlass) els.segStyleGlass.classList.toggle("active", state.designStyle === "glass");
    els.segThemeLight.classList.toggle("active", state.theme === "light");
    els.segThemeDark.classList.toggle("active", state.theme === "dark");
    if (els.segThemeAuto) els.segThemeAuto.classList.toggle("active", state.theme === "auto");
    els.segLangVi.classList.toggle("active", state.lang === "vi");
    els.segLangEn.classList.toggle("active", state.lang === "en");

    els.switchNlp.classList.toggle("active", state.nlpEnabled);
    els.switchNlp.setAttribute("aria-checked", String(state.nlpEnabled));
    els.switchSound.classList.toggle("active", state.soundEnabled);
    els.switchSound.setAttribute("aria-checked", String(state.soundEnabled));
    if (els.soundStyleSelect) {
      els.soundStyleSelect.value = state.soundStyle;
      els.soundStyleSelect.disabled = !state.soundEnabled;
    }
    if (els.btnTestSound) {
      els.btnTestSound.disabled = !state.soundEnabled;
    }
    if (els.switchNotif) {
      els.switchNotif.classList.toggle("active", state.notifEnabled);
      els.switchNotif.setAttribute("aria-checked", String(state.notifEnabled));
    }
    if (els.notifPermBadge) {
      const perm = ("Notification" in window) ? Notification.permission : "denied";
      els.notifPermBadge.classList.remove("granted", "denied");
      if (perm === "granted") {
        els.notifPermBadge.textContent = t("notifPermGranted");
        els.notifPermBadge.classList.add("granted");
      } else if (perm === "denied") {
        els.notifPermBadge.textContent = t("notifPermDenied");
        els.notifPermBadge.classList.add("denied");
      } else {
        els.notifPermBadge.textContent = t("notifPermDefault");
      }
    }
    if (els.defaultReminderSelect) {
      els.defaultReminderSelect.value = state.defaultReminderOffset || "0";
    }
    if (typeof syncAllEnhancedSelects === "function") syncAllEnhancedSelects();
  }

  function applyThemeAndAccent() {
    const effectiveTheme = resolveEffectiveTheme(state.theme);
    state.designStyle = "glass";
    try { localStorage.setItem("localTodo.designStyle", "glass"); } catch (_) {}
    document.body.dataset.theme = effectiveTheme;
    document.body.dataset.style = "glass";
    document.body.style.colorScheme = effectiveTheme;
    document.body.classList.toggle("sidebar-collapsed", Boolean(state.sidebarCollapsed));
    renderSettingsControls();

    let accent = "blue";
    if (state.searchQuery.trim()) {
      accent = "slate";
    } else if (state.activeView === "important") {
      accent = "pink";
    } else if (state.activeView === "planned") {
      accent = "teal";
    } else if (state.activeView === "weekly-report") {
      accent = "purple";
    } else if (state.activeView === "goals") {
      accent = "green";
    } else if (state.activeView === "my-day" || state.activeView === "tasks") {
      accent = "blue";
    } else {
      const lst = getActiveCustomList();
      if (lst && lst.theme) accent = lst.theme;
    }
    document.body.dataset.accent = accent;
    applyMainBackground();
  }

  function resolveBackgroundCss(bgId) {
    if (!bgId) return "";
    if (bgId.startsWith("custom:")) {
      const filename = bgId.slice(7);
      const apiPath = `/api/backgrounds/${encodeURIComponent(filename)}`;
      const resolved = window.PersonalOSStatic && typeof window.PersonalOSStatic.resolveAssetUrl === "function"
        ? window.PersonalOSStatic.resolveAssetUrl(apiPath)
        : apiPath;
      return `url("${resolved}")`;
    }
    const found = BACKGROUND_PRESETS.find((p) => p.id === bgId);
    return found ? found.css : "";
  }

  function getCurrentBackgroundId() {
    if (state.searchQuery.trim()) return null;
    const customList = getActiveCustomList();
    if (customList) return customList.background || null;
    return state.viewPrefs[state.activeView] || null;
  }

  const PRESET_THEME_COLORS = {
    "preset:aurora": "#11222a",
    "preset:sunset": "#b95e49",
    "preset:ocean": "#0b5258",
    "preset:forest": "#14464f",
    "preset:mountains": "#1a325c",
    "preset:night": "#0c1229",
    "preset:waves": "#1e4fa3"
  };

  function updateMobileThemeColor() {
    const metaTheme = document.getElementById("meta-theme-color") || document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) return;
    const isDarkTheme = document.body.dataset.theme === "dark";
    const styleName = document.body.dataset.style || "material";
    const isMaterial = styleName === "material";
    const isGlass = styleName === "glass";
    const isReflect = document.body.classList.contains("reflection-mode");
    const hasCustomBg = Boolean(els.mainArea && els.mainArea.classList.contains("has-custom-bg"));
    let color = isDarkTheme
      ? (isGlass ? "#111622" : isMaterial ? "#111318" : "#1d1d1f")
      : (isGlass ? "#eef2f8" : isMaterial ? "#f7f9fc" : "#f3f3f3");
    if (hasCustomBg && !isReflect && !isGlass) {
      const bgId = getCurrentBackgroundId();
      if (bgId && PRESET_THEME_COLORS[bgId]) {
        color = PRESET_THEME_COLORS[bgId];
      } else {
        color = isDarkTheme ? "#1b2230" : "#2c3444";
      }
    }
    metaTheme.setAttribute("content", color);
  }

  function applyMainBackground() {
    const bgId = getCurrentBackgroundId();
    const css = resolveBackgroundCss(bgId);
    if (css) {
      els.mainArea.classList.add("has-custom-bg");
      els.mainArea.style.backgroundImage = css;
      document.body.style.setProperty("--app-ambient-bg", css);
    } else {
      els.mainArea.classList.remove("has-custom-bg");
      els.mainArea.style.backgroundImage = "";
      document.body.style.removeProperty("--app-ambient-bg");
    }
    document.body.classList.toggle("has-ambient-wallpaper", Boolean(css));
    updateMobileThemeColor();
  }

  async function uploadBackgroundFile(file) {
    if (!file) return null;
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error(t("bgUploadError")));
      reader.readAsDataURL(file);
    });
    const res = await apiRequest("/api/backgrounds", {
      method: "POST",
      body: JSON.stringify({ data_url: dataUrl })
    });
    return res.background;
  }

  function renderBgPickerInto(container, currentBg, onSelect) {
    container.textContent = "";
    const grid = document.createElement("div");
    grid.className = "bg-swatch-grid";

    for (const preset of BACKGROUND_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isCurrent = (currentBg || null) === preset.id;
      btn.className = "bg-swatch" + (preset.id === null ? " default-swatch" : "") + (isCurrent ? " active" : "");
      if (preset.id === null) {
        btn.textContent = t("bgDefault");
      } else {
        btn.style.backgroundImage = preset.css;
      }
      btn.title = preset.id === null ? t("bgDefault") : preset.label;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelect(preset.id);
      });
      grid.appendChild(btn);
    }

    const uploadLbl = document.createElement("label");
    uploadLbl.className = "bg-upload-btn";
    uploadLbl.textContent = t("bgUploadBtn");
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/png,image/jpeg,image/webp,image/gif";
    fileInput.hidden = true;
    fileInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const bgId = await uploadBackgroundFile(file);
        if (bgId) {
          await onSelect(bgId);
          showToast(t("bgUploadedToast"));
        }
      } catch (err) {
        showToast(`${t("bgUploadError")}: ${err.message}`, true);
      } finally {
        fileInput.value = "";
      }
    });
    uploadLbl.appendChild(fileInput);

    container.append(grid, uploadLbl);
  }

  async function updateSmartViewBg(viewKey, bgId) {
    try {
      const res = await apiRequest(`/api/view-prefs/${viewKey}`, {
        method: "PATCH",
        body: JSON.stringify({ background: bgId })
      });
      state.viewPrefs[viewKey] = res.background;
      renderHeader();
      applyMainBackground();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // Filtering & Sorting
  function filterTasksForView(view, query) {
    const q = query.trim().toLowerCase();
    const today = todayISO();

    if (q) {
      return state.tasks.filter((task) => {
        const inTitle = task.title.toLowerCase().includes(q);
        const inNote = (task.note || "").toLowerCase().includes(q);
        const inSteps = (task.steps || []).some((s) => s.title.toLowerCase().includes(q));
        return inTitle || inNote || inSteps;
      });
    }

    if (view === "my-day") {
      const hiddenSet = getMyDayHiddenSet(today);
      if (window.MyDay) {
        return state.tasks.filter((task) => !isTaskInArchivedList(task) && window.MyDay.getMyDayMembership(task, today, hiddenSet).inMyDay);
      }
      return state.tasks.filter((task) => !isTaskInArchivedList(task) && task.my_day_date === today);
    }
    if (view === "important") {
      return state.tasks.filter((task) => !isTaskInArchivedList(task) && task.important);
    }
    if (view === "planned") {
      return state.tasks.filter((task) => !isTaskInArchivedList(task) && Boolean(task.deadline || getTaskEnd(task) || task.start_date || getEarliestStepDeadline(task)));
    }
    if (view === "calendar") {
      return state.tasks.filter((task) => !isTaskInArchivedList(task));
    }
    if (view === "projects") {
      return state.tasks.filter((task) => !isTaskInArchivedList(task));
    }
    if (view === "tasks") {
      return state.tasks.filter((task) => task.list_id === null);
    }
    if (view.startsWith("list:")) {
      const listId = view.slice(5);
      return state.tasks.filter((task) => task.list_id === listId);
    }
    return [];
  }

  const PRIORITY_ORDER = { high: 3, medium: 2, low: 1, none: 0 };

  function getEffectiveViewKey() {
    return state.searchQuery.trim() ? "__search__" : state.activeView;
  }

  function getAllowedViewModes(viewKey = getEffectiveViewKey()) {
    if (viewKey === "calendar") return ["calendar"];
    if (viewKey === "projects") return ["board", "timeline"];
    if (viewKey === "my-day" && window.innerWidth > 768) return ["list"];
    return ["list", "board", "calendar", "timeline"];
  }

  function getViewMode(viewKey = getEffectiveViewKey()) {
    const allowed = getAllowedViewModes(viewKey);
    if (allowed.length === 1) return allowed[0];
    const cfg = state.viewSettings && state.viewSettings[viewKey];
    const stored = cfg && cfg.view_mode;
    return allowed.includes(stored) ? stored : allowed[0];
  }

  function getSortBy(viewKey = getEffectiveViewKey()) {
    const cfg = state.viewSettings && state.viewSettings[viewKey];
    return (cfg && cfg.sort_by) || "default";
  }

  function getGroupBy(viewKey = getEffectiveViewKey()) {
    const cfg = state.viewSettings && state.viewSettings[viewKey];
    return (cfg && cfg.group_by) || "none";
  }

  function getFilterBy(viewKey = getEffectiveViewKey()) {
    const cfg = state.viewSettings && state.viewSettings[viewKey];
    const fb = cfg && cfg.filter_by;
    return fb && typeof fb === "object" ? fb : {};
  }

  function hasActiveFilter(viewKey = getEffectiveViewKey()) {
    const fb = getFilterBy(viewKey);
    return Boolean(
      (fb.priority && fb.priority !== "all") ||
      (fb.status && fb.status !== "all") ||
      (fb.due && fb.due !== "all") ||
      fb.important ||
      fb.recurring ||
      fb.has_deadline
    );
  }

  function hasActiveViewControls(viewKey = getEffectiveViewKey()) {
    return getSortBy(viewKey) !== "default" || getGroupBy(viewKey) !== "none" || hasActiveFilter(viewKey);
  }

  function updateViewFilter(patch, viewKey = getEffectiveViewKey()) {
    const cur = { ...getFilterBy(viewKey), ...patch };
    const clean = {};
    if (cur.priority && cur.priority !== "all") clean.priority = cur.priority;
    if (cur.status && cur.status !== "all") clean.status = cur.status;
    if (cur.due && cur.due !== "all") clean.due = cur.due;
    if (cur.important) clean.important = true;
    if (cur.recurring) clean.recurring = true;
    if (cur.has_deadline) clean.has_deadline = true;
    setViewSetting(viewKey, { filter_by: Object.keys(clean).length ? clean : null });
  }

  function applyTaskFilters(tasks, viewKey = getEffectiveViewKey()) {
    const fb = getFilterBy(viewKey);
    if (!hasActiveFilter(viewKey)) return tasks;
    const today = todayISO();
    return tasks.filter((task) => {
      if (fb.priority && fb.priority !== "all") {
        if ((task.priority || "none") !== fb.priority) return false;
      }
      if (fb.status && fb.status !== "all") {
        const st = getTaskStatus(task);
        if (fb.status === "incomplete" && task.completed) return false;
        if (fb.status === "in_progress" && st !== "in_progress") return false;
        if (fb.status === "completed" && !task.completed) return false;
      }
      if (fb.due && fb.due !== "all") {
        const endDate = getTaskEnd(task) || task.start_date || null;
        const primaryDate = task.deadline || endDate || getEarliestStepDeadline(task);
        if (fb.due === "overdue") {
          if (task.completed || !primaryDate || primaryDate >= today) return false;
        } else if (fb.due === "today") {
          const isToday = endDate === today || task.start_date === today || task.deadline === today;
          if (!isToday) return false;
        } else if (fb.due === "has_date") {
          if (!primaryDate) return false;
        } else if (fb.due === "no_date") {
          if (primaryDate) return false;
        }
      }
      if (fb.important && !task.important) return false;
      if (fb.recurring && !task.recurrence) return false;
      if (fb.has_deadline && !task.deadline) return false;
      return true;
    });
  }

  function setViewSetting(viewKey, patch) {
    if (!viewKey) return;
    if (!state.viewSettings) state.viewSettings = {};
    state.viewSettings[viewKey] = {
      ...(state.viewSettings[viewKey] || {}),
      ...patch
    };
    try {
      localStorage.setItem("localTodo.viewSettings", JSON.stringify(state.viewSettings));
    } catch (_) {}
    if (viewKey !== "__search__") {
      apiRequest(`/api/view-settings/${encodeURIComponent(viewKey)}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      }).catch(() => {});
    }
  }

  function getListVisualColor(listId) {
    if (!listId) return "#4c5b6e";
    const lst = getListById(listId);
    if (!lst) return "#2564cf";
    if (lst.theme && lst.theme !== "blue") {
      const found = LIST_THEMES.find((c) => c.id === lst.theme);
      if (found) return found.color;
    }
    const blueLists = state.lists.filter((l) => !l.theme || l.theme === "blue");
    const idx = Math.max(0, blueLists.findIndex((l) => l.id === lst.id));
    return AUTO_LIST_PALETTE[idx % AUTO_LIST_PALETTE.length];
  }

  function sortTasks(list) {
    const arr = [...list];
    const sortBy = getSortBy();
    if (sortBy === "important") {
      arr.sort((a, b) => Number(b.important) - Number(a.important) || a.position - b.position);
    } else if (sortBy === "priority") {
      arr.sort(
        (a, b) =>
          (PRIORITY_ORDER[b.priority || "none"] || 0) - (PRIORITY_ORDER[a.priority || "none"] || 0) ||
          a.position - b.position
      );
    } else if (sortBy === "due_date") {
      arr.sort((a, b) => {
        const da = getTaskEnd(a) || a.start_date;
        const db = getTaskEnd(b) || b.start_date;
        if (!da && !db) return a.position - b.position;
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db);
      });
    } else if (sortBy === "deadline") {
      arr.sort((a, b) => {
        if (!a.deadline && !b.deadline) return a.position - b.position;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return a.deadline.localeCompare(b.deadline);
      });
    } else if (sortBy === "title") {
      arr.sort((a, b) => a.title.localeCompare(b.title, state.lang));
    } else if (sortBy === "created_at") {
      arr.sort((a, b) => b.created_at.localeCompare(a.created_at));
    } else {
      arr.sort((a, b) => a.position - b.position || b.created_at.localeCompare(a.created_at));
    }
    return arr;
  }

  // NLP Live Preview, Todoist Inline Highlight Backdrop & #List Autocomplete
  function renderNlpHighlightBackdrop(rawVal, spans) {
    if (!els.nlpInputBackdrop) return;
    if (!state.nlpEnabled || !rawVal || !spans || spans.length === 0) {
      els.nlpInputBackdrop.textContent = "";
      return;
    }

    els.nlpInputBackdrop.textContent = "";
    let cursor = 0;
    for (const sp of spans) {
      if (sp.start > cursor) {
        els.nlpInputBackdrop.appendChild(document.createTextNode(rawVal.slice(cursor, sp.start)));
      }
      const mark = document.createElement("mark");
      let extraCls = `nlp-hl-${sp.kind}`;
      if (sp.kind === "priority" && sp.priority === "high") {
        extraCls += " nlp-hl-prio-high";
      }
      mark.className = `nlp-hl ${extraCls}`;
      mark.textContent = rawVal.slice(sp.start, sp.end);
      els.nlpInputBackdrop.appendChild(mark);
      cursor = Math.max(cursor, sp.end);
    }
    if (cursor < rawVal.length) {
      els.nlpInputBackdrop.appendChild(document.createTextNode(rawVal.slice(cursor)));
    }
    els.nlpInputBackdrop.scrollLeft = els.addTaskInput.scrollLeft;
  }

  function closeHashAutocomplete() {
    state.nlpAutocomplete = { open: false, items: [], index: 0, hashStart: -1, hashEnd: -1 };
    if (els.nlpAutocomplete) {
      els.nlpAutocomplete.classList.add("hidden");
      els.nlpAutocomplete.textContent = "";
    }
  }

  function renderHashAutocomplete() {
    const ac = state.nlpAutocomplete;
    if (!els.nlpAutocomplete || !ac.open || ac.items.length === 0) {
      closeHashAutocomplete();
      return;
    }
    els.nlpAutocomplete.textContent = "";
    ac.items.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nlp-ac-item" + (idx === ac.index ? " active" : "");
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === ac.index));

      if (item.color) {
        const dot = document.createElement("span");
        dot.className = "nlp-ac-dot";
        dot.style.background = item.color;
        btn.appendChild(dot);
      }

      const iconSpan = document.createElement("span");
      iconSpan.className = "nlp-ac-icon";
      iconSpan.textContent = item.icon || "☰";
      btn.appendChild(iconSpan);

      const nameSpan = document.createElement("span");
      nameSpan.className = "nlp-ac-name";
      nameSpan.textContent = item.name;
      btn.appendChild(nameSpan);

      btn.addEventListener("mousedown", (e) => {
        e.preventDefault(); // Keep input focused
        applyHashAutocompleteSelection(item);
      });
      els.nlpAutocomplete.appendChild(btn);
    });
    els.nlpAutocomplete.classList.remove("hidden");
  }

  function applyHashAutocompleteSelection(item) {
    const ac = state.nlpAutocomplete;
    if (!item || ac.hashStart < 0) {
      closeHashAutocomplete();
      return;
    }
    const val = els.addTaskInput.value;
    const token = item.insertText.includes(" ") ? `#"${item.insertText}" ` : `#${item.insertText} `;
    const before = val.slice(0, ac.hashStart);
    const after = val.slice(ac.hashEnd).replace(/^\s+/, "");
    const nextVal = before + token + after;
    const nextCaret = (before + token).length;

    els.addTaskInput.value = nextVal;
    els.addTaskInput.focus();
    try {
      els.addTaskInput.setSelectionRange(nextCaret, nextCaret);
    } catch (_) {}
    closeHashAutocomplete();
    els.btnAddTaskSubmit.classList.toggle("hidden", !nextVal.trim());
    renderNlpPreview();
  }

  function updateHashAutocomplete() {
    if (!state.nlpEnabled || !els.nlpAutocomplete) {
      closeHashAutocomplete();
      return;
    }
    const val = els.addTaskInput.value;
    const caret = els.addTaskInput.selectionStart != null ? els.addTaskInput.selectionStart : val.length;
    const left = val.slice(0, caret);
    const m = left.match(/(?:^|\s)#([^\s"]*)$/);
    if (!m) {
      closeHashAutocomplete();
      return;
    }
    const query = m[1].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
    const hashStart = left.length - m[1].length - 1;
    const hashEnd = caret;

    const candidates = [
      ...getActiveLists().map((l) => ({
        id: l.id,
        name: l.name,
        insertText: l.name,
        icon: l.icon || "☰",
        color: (LIST_THEMES.find((c) => c.id === l.theme) || {}).color || "#2564cf"
      })),
      {
        id: null,
        name: t("smartTasks"),
        insertText: "Tasks",
        icon: "🏠",
        color: "#6b7280"
      }
    ];

    const filtered = candidates.filter((c) => {
      if (!query) return true;
      const normName = c.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
      const normInsert = c.insertText.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
      return normName.includes(query) || normInsert.includes(query);
    });

    if (filtered.length === 0) {
      closeHashAutocomplete();
      return;
    }

    // If user already typed an exact complete list name followed by another character, skip
    state.nlpAutocomplete = {
      open: true,
      items: filtered.slice(0, 8),
      index: 0,
      hashStart,
      hashEnd
    };
    renderHashAutocomplete();
  }

  function renderNlpPreview() {
    const val = els.addTaskInput.value;
    if (!state.nlpEnabled || !val.trim()) {
      state.nlpIgnoredSpans = [];
      renderNlpHighlightBackdrop("", []);
      els.nlpPreviewBar.classList.add("hidden");
      els.nlpPreviewBar.textContent = "";
      return;
    }

    const parsed = NLP.parse(val, {
      lists: getActiveLists(),
      todayISO: todayISO(),
      ignoredSpans: state.nlpIgnoredSpans
    });

    renderNlpHighlightBackdrop(val, parsed.spans);

    const findSpan = (kinds) => {
      const set = new Set(Array.isArray(kinds) ? kinds : [kinds]);
      return parsed.spans.find((s) => set.has(s.kind)) || null;
    };

    const chips = [];

    if (parsed.recurrence) {
      const recLabel = NLP.formatRecurrence(parsed.recurrence, state.lang);
      const startInfo = parsed.endDate
        ? ` · ${I18n.formatDueDate(parsed.endDate, state.lang)}`
        : "";
      chips.push({
        text: `🔁 ${recLabel}${startInfo}`,
        cls: "recurrence",
        span: findSpan("recurrence")
      });
    } else if (parsed.startDate && parsed.endDate && parsed.startDate !== parsed.endDate) {
      chips.push({
        text: `📊 ${t("nlpChipRange")}: ${I18n.formatDateRange(parsed.startDate, parsed.endDate, state.lang)}`,
        cls: "",
        span: findSpan(["range", "startDate", "endDate"])
      });
    } else if (parsed.endDate) {
      chips.push({
        text: `📅 ${t("nlpChipEnd")}: ${I18n.formatDueDate(parsed.endDate, state.lang)}`,
        cls: "",
        span: findSpan(["date", "endDate", "time"])
      });
    } else if (parsed.startDate) {
      chips.push({
        text: `📅 ${t("nlpChipStart")}: ${I18n.formatDueDate(parsed.startDate, state.lang)}`,
        cls: "",
        span: findSpan("startDate")
      });
    }

    if (parsed.time) {
      chips.push({
        text: `🔔 ${parsed.time}`,
        cls: "time",
        span: findSpan("time")
      });
    }

    if (parsed.durationMinutes) {
      chips.push({
        text: `⏱ ${t("nlpChipDuration")}: ${I18n.formatDuration(parsed.durationMinutes, state.lang)}`,
        cls: "duration",
        span: findSpan("duration")
      });
    }

    if (parsed.deadline) {
      chips.push({
        text: `⏳ ${t("nlpChipDeadline")}: ${I18n.formatDueDate(parsed.deadline, state.lang)}`,
        cls: "deadline",
        span: findSpan("deadline")
      });
    }

    if (parsed.important) {
      chips.push({
        text: `★ ${t("nlpChipImportant")}`,
        cls: "warn",
        span: findSpan("important")
      });
    }
    if (parsed.priority && parsed.priority !== "none") {
      const prioMap = { high: t("priorityHigh"), medium: t("priorityMedium"), low: t("priorityLow") };
      const prioIcon = parsed.priority === "high" ? "▲" : parsed.priority === "medium" ? "●" : "▼";
      const cls = parsed.priority === "high" ? "deadline" : parsed.priority === "medium" ? "warn" : "";
      chips.push({
        text: `${prioIcon} ${t("nlpChipPriority")}: ${prioMap[parsed.priority] || parsed.priority}`,
        cls,
        span: findSpan("priority")
      });
    }
    if (parsed.myDay) {
      chips.push({
        text: `☀ ${t("nlpChipMyDay")}`,
        cls: "",
        span: findSpan("myDay")
      });
    }
    if (parsed.status === "in_progress") {
      chips.push({
        text: `◑ ${t("nlpChipInProgress")}`,
        cls: "progress",
        span: findSpan("status")
      });
    }
    if (parsed.listId !== undefined) {
      const lst = parsed.listId ? getListById(parsed.listId) : null;
      const label = lst ? `${lst.icon || "☰"} ${lst.name}` : t("smartTasks");
      chips.push({
        text: `# ${label}`,
        cls: "",
        span: findSpan("list")
      });
    }

    if (chips.length === 0) {
      els.nlpPreviewBar.classList.add("hidden");
      els.nlpPreviewBar.textContent = "";
      return;
    }

    els.nlpPreviewBar.textContent = "";
    for (const c of chips) {
      const chipBtn = document.createElement("button");
      chipBtn.type = "button";
      chipBtn.className = `nlp-chip ${c.cls}`.trim();
      chipBtn.title = t("nlpIgnoreChipTitle");
      const lbl = document.createElement("span");
      lbl.textContent = c.text;
      chipBtn.appendChild(lbl);
      if (c.span) {
        const x = document.createElement("span");
        x.className = "nlp-chip-dismiss";
        x.textContent = "×";
        chipBtn.appendChild(x);
        chipBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          state.nlpIgnoredSpans.push({
            kind: c.span.kind,
            start: c.span.start,
            end: c.span.end,
            raw: c.span.raw
          });
          renderNlpPreview();
          els.addTaskInput.focus();
        });
      }
      els.nlpPreviewBar.appendChild(chipBtn);
    }
    els.nlpPreviewBar.classList.remove("hidden");
  }

  async function handleTaskDropOnSidebarTarget(targetType, targetId, taskId) {
    const task = getTaskById(taskId);
    if (!task) return;
    const today = todayISO();

    if (targetType === "smart") {
      if (targetId === "my-day") {
        removeMyDayHidden(task.id, today);
        removeSuggestionDismissed(task.id, today);
        if (task.my_day_date !== today) {
          await updateTask(task.id, { my_day_date: today });
          showToast(t("addedTaskToMyDay"));
        } else {
          renderAll();
        }
      } else if (targetId === "important") {
        if (!task.important) {
          await updateTask(task.id, { important: true });
          showToast(t("markedTaskImportant"));
        }
      } else if (targetId === "planned") {
        if (!getTaskEnd(task)) {
          await updateTask(task.id, { end_date: today });
          showToast(t("scheduledTaskToday"));
        }
      } else if (targetId === "tasks") {
        if (task.list_id !== null) {
          await updateTask(task.id, { list_id: null });
          showToast(t("movedTaskToList", t("smartTasks")));
        }
      }
      return;
    }

    if (targetType === "list") {
      const lst = getListById(targetId);
      if (!lst || task.list_id === lst.id) return;
      await updateTask(task.id, { list_id: lst.id });
      showToast(t("movedTaskToList", lst.name));
    }
  }

  function renderSidebarListPopover() {
    const listId = state.sidebarPopoverListId;
    const lst = listId ? getListById(listId) : null;
    if (!lst) {
      els.sidebarListPopover.classList.add("hidden");
      return;
    }

    els.sidebarListPopover.textContent = "";

    const tabs = document.createElement("div");
    tabs.className = "popover-tabs";

    const tabStyle = document.createElement("button");
    tabStyle.type = "button";
    tabStyle.className = "popover-tab" + (state.listPopoverTab === "style" ? " active" : "");
    tabStyle.textContent = t("tabStyle");
    tabStyle.addEventListener("click", () => {
      state.listPopoverTab = "style";
      renderSidebarListPopover();
    });

    const tabBg = document.createElement("button");
    tabBg.type = "button";
    tabBg.className = "popover-tab" + (state.listPopoverTab === "bg" ? " active" : "");
    tabBg.textContent = t("tabBackground");
    tabBg.addEventListener("click", () => {
      state.listPopoverTab = "bg";
      renderSidebarListPopover();
    });

    tabs.append(tabStyle, tabBg);
    els.sidebarListPopover.appendChild(tabs);

    if (state.listPopoverTab === "style") {
      const iconTitle = document.createElement("div");
      iconTitle.className = "popover-section-title";
      iconTitle.textContent = t("iconSection");
      const emojiGrid = document.createElement("div");
      emojiGrid.className = "emoji-grid";
      for (const emoji of LIST_EMOJIS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "emoji-btn" + (lst.icon === emoji ? " active" : "");
        btn.textContent = emoji;
        btn.addEventListener("click", () => updateList(lst.id, { icon: emoji }));
        emojiGrid.appendChild(btn);
      }

      const colorTitle = document.createElement("div");
      colorTitle.className = "popover-section-title";
      colorTitle.textContent = t("colorSection");
      const colorGrid = document.createElement("div");
      colorGrid.className = "color-grid";
      for (const theme of LIST_THEMES) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "color-swatch" + (lst.theme === theme.id ? " active" : "");
        btn.style.background = theme.color;
        btn.addEventListener("click", () => updateList(lst.id, { theme: theme.id }));
        colorGrid.appendChild(btn);
      }

      els.sidebarListPopover.append(iconTitle, emojiGrid, colorTitle, colorGrid);
    } else {
      const bgTitle = document.createElement("div");
      bgTitle.className = "popover-section-title";
      bgTitle.textContent = t("backgroundSection");
      const bgWrap = document.createElement("div");
      renderBgPickerInto(bgWrap, lst.background, (bgId) => updateList(lst.id, { background: bgId }));
      els.sidebarListPopover.append(bgTitle, bgWrap);
    }

    const folderTitle = document.createElement("div");
    folderTitle.className = "popover-section-title";
    folderTitle.style.marginTop = "10px";
    folderTitle.textContent = t("folderSection");
    const folderSelect = document.createElement("select");
    folderSelect.className = "detail-select compact-folder-select";
    const noneOpt = document.createElement("option");
    noneOpt.value = "";
    noneOpt.textContent = t("noFolderOption");
    folderSelect.appendChild(noneOpt);
    for (const f of state.folders) {
      const opt = document.createElement("option");
      opt.value = f.id;
      opt.textContent = f.name;
      folderSelect.appendChild(opt);
    }
    folderSelect.value = lst.folder_id || "";
    folderSelect.addEventListener("change", () => {
      updateList(lst.id, { folder_id: folderSelect.value || null });
    });

    const div = document.createElement("div");
    div.className = "popover-divider";

    const archBtn = document.createElement("button");
    archBtn.type = "button";
    archBtn.className = "popover-item";
    setTrustedSvg(archBtn, lst.archived ? "unarchive" : "archive");
    const archTxt = document.createElement("span");
    archTxt.textContent = lst.archived ? t("unarchiveList") : t("archiveList");
    archBtn.appendChild(archTxt);
    archBtn.addEventListener("click", () => {
      closeAllPopovers();
      toggleArchiveList(lst.id, !lst.archived);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "popover-item danger";
    setTrustedSvg(delBtn, "trash");
    const delTxt = document.createElement("span");
    delTxt.textContent = t("deleteList");
    delBtn.appendChild(delTxt);
    delBtn.addEventListener("click", () => {
      closeAllPopovers();
      deleteList(lst.id);
    });

    els.sidebarListPopover.append(
      folderTitle, folderSelect,
      div, archBtn, delBtn
    );
  }

  function openSidebarListPopover(anchorRect, listId) {
    closeAllPopovers();
    state.sidebarPopoverListId = listId;
    renderSidebarListPopover();
    els.sidebarListPopover.classList.remove("hidden");

    const popRect = els.sidebarListPopover.getBoundingClientRect();
    const left = Math.min(anchorRect.right + 8, window.innerWidth - popRect.width - 12);
    const top = Math.min(anchorRect.top, window.innerHeight - popRect.height - 12);
    els.sidebarListPopover.style.left = `${Math.max(8, left)}px`;
    els.sidebarListPopover.style.top = `${Math.max(8, top)}px`;
  }

  function createCustomListNavItem(lst) {
    const li = document.createElement("li");
    li.className = "nav-list-row";
    const viewKey = `list:${lst.id}`;

    if (state.editingListId === lst.id) {
      const rowBox = document.createElement("div");
      rowBox.className = "nav-item";
      const iconSpan = document.createElement("span");
      iconSpan.className = "nav-icon";
      iconSpan.textContent = lst.icon || "☰";

      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "sidebar-list-rename-input";
      inp.value = lst.name;
      inp.maxLength = 80;
      const commit = async () => {
        const nextName = inp.value.trim();
        state.editingListId = null;
        if (nextName && nextName !== lst.name) {
          await updateList(lst.id, { name: nextName });
        } else {
          renderSidebar();
        }
      };
      inp.addEventListener("blur", commit);
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          inp.blur();
        } else if (e.key === "Escape") {
          state.editingListId = null;
          renderSidebar();
        }
      });

      rowBox.append(iconSpan, inp);
      li.appendChild(rowBox);
      setTimeout(() => {
        inp.focus();
        inp.select();
      }, 0);
      return li;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-item" + (lst.archived ? " is-archived" : "");
    if (!state.searchQuery.trim() && state.activeView === viewKey) {
      btn.classList.add("active");
    }
    btn.dataset.view = viewKey;
    btn.draggable = !lst.archived;
    if (!lst.archived) {
      btn.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("application/x-localtodo-list", lst.id);
        e.dataTransfer.effectAllowed = "move";
      });

      // Accept dragged tasks
      btn.addEventListener("dragover", (e) => {
        if (!e.dataTransfer.types.includes("application/x-localtodo-task")) return;
        e.preventDefault();
        btn.classList.add("drag-over-task");
      });
      btn.addEventListener("dragleave", () => btn.classList.remove("drag-over-task"));
      btn.addEventListener("drop", async (e) => {
        btn.classList.remove("drag-over-task");
        if (!e.dataTransfer.types.includes("application/x-localtodo-task")) return;
        e.preventDefault();
        e.stopPropagation();
        const taskId = e.dataTransfer.getData("application/x-localtodo-task") || e.dataTransfer.getData("text/plain");
        if (taskId) await handleTaskDropOnSidebarTarget("list", lst.id, taskId);
      });
    }

    const iconSpan = document.createElement("span");
    iconSpan.className = "nav-icon";
    iconSpan.textContent = lst.icon || "☰";

    const labelSpan = document.createElement("span");
    labelSpan.className = "nav-label";
    labelSpan.textContent = lst.name;
    labelSpan.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      state.editingListId = lst.id;
      renderSidebar();
    });

    const countSpan = document.createElement("span");
    countSpan.className = "nav-count";
    const c = state.tasks.filter((task) => !task.completed && task.list_id === lst.id).length;
    countSpan.textContent = c > 0 ? String(c) : "";

    const actions = document.createElement("span");
    actions.className = "sidebar-list-actions";

    if (lst.archived) {
      const unarchBtn = document.createElement("button");
      unarchBtn.type = "button";
      unarchBtn.className = "sidebar-list-action-btn";
      setTrustedSvg(unarchBtn, "unarchive");
      unarchBtn.title = t("unarchiveList");
      unarchBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleArchiveList(lst.id, false);
      });
      actions.appendChild(unarchBtn);
    } else {
      const renameBtn = document.createElement("button");
      renameBtn.type = "button";
      renameBtn.className = "sidebar-list-action-btn";
      setTrustedSvg(renameBtn, "edit");
      renameBtn.title = t("renameListShort");
      renameBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.editingListId = lst.id;
        renderSidebar();
      });
      actions.appendChild(renameBtn);
    }

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "sidebar-list-action-btn";
    setTrustedSvg(editBtn, "more");
    editBtn.title = t("editListTitle");
    editBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openSidebarListPopover(btn.getBoundingClientRect(), lst.id);
    });

    actions.appendChild(editBtn);
    btn.append(iconSpan, labelSpan, countSpan, actions);
    btn.addEventListener("click", () => selectView(viewKey));
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      openSidebarListPopover({ right: e.clientX, top: e.clientY }, lst.id);
    });

    li.appendChild(btn);
    return li;
  }

  // Rendering: Sidebar & Header
  function renderSidebar() {
    const today = todayISO();
    const weekStart = getMondayOfWeekISO(today);
    const weekEnd = addDaysISO(weekStart, 6);
    const weeklyDoneCount = state.tasks.filter((task) => {
      if (!task.completed || !task.completed_at) return false;
      const dt = new Date(task.completed_at);
      if (Number.isNaN(dt.getTime())) return false;
      const dISO = toISODate(dt);
      return dISO >= weekStart && dISO <= weekEnd;
    }).length;
    const activeTasksForSmart = state.tasks.filter((task) => !isTaskInArchivedList(task));
    const myDayCount = window.MyDay
      ? window.MyDay.computeMyDaySummary(activeTasksForSmart, today, getMyDayHiddenSet(today)).activeCount
      : activeTasksForSmart.filter((task) => !task.completed && task.my_day_date === today).length;
    const counts = {
      "my-day": myDayCount,
      important: activeTasksForSmart.filter((task) => !task.completed && task.important).length,
      planned: activeTasksForSmart.filter((task) => !task.completed && Boolean(task.deadline || getTaskEnd(task) || task.start_date || getEarliestStepDeadline(task))).length,
      calendar: activeTasksForSmart.filter((task) => !task.completed && Boolean(task.deadline || getTaskEnd(task) || task.start_date || getEarliestStepDeadline(task))).length,
      projects: activeTasksForSmart.filter((task) => !task.completed).length,
      tasks: state.tasks.filter((task) => !task.completed && task.list_id === null).length,
      "weekly-report": weeklyDoneCount,
      goals: (state.goals || []).filter((g) => g.status === "active").length
    };

    els.smartLists.querySelectorAll(".nav-item").forEach((btn) => {
      const view = btn.dataset.view;
      btn.classList.toggle("active", !state.searchQuery.trim() && state.activeView === view);
      const badge = btn.querySelector(".nav-count");
      if (badge) badge.textContent = counts[view] > 0 ? String(counts[view]) : "";
    });

    // Render Folders & their child lists
    els.foldersContainer.textContent = "";
    const folderIds = new Set(state.folders.map((f) => f.id));
    const activeLists = getActiveLists();

    for (const folder of state.folders) {
      const childLists = activeLists.filter((l) => l.folder_id === folder.id);
      const childIds = new Set(childLists.map((l) => l.id));
      const aggCount = state.tasks.filter((task) => !task.completed && childIds.has(task.list_id)).length;

      const group = document.createElement("div");
      group.className = "folder-group" + (folder.collapsed ? " collapsed" : "");
      group.dataset.folderId = folder.id;

      let folderExpandTimer = null;
      group.addEventListener("dragover", (e) => {
        if (e.dataTransfer.types.includes("application/x-localtodo-list")) {
          e.preventDefault();
          group.classList.add("drag-over");
        } else if (e.dataTransfer.types.includes("application/x-localtodo-task") && folder.collapsed && !folderExpandTimer) {
          folderExpandTimer = setTimeout(() => {
            folderExpandTimer = null;
            updateFolder(folder.id, { collapsed: false });
          }, 350);
        }
      });
      group.addEventListener("dragleave", (e) => {
        if (!group.contains(e.relatedTarget)) {
          group.classList.remove("drag-over");
          if (folderExpandTimer) {
            clearTimeout(folderExpandTimer);
            folderExpandTimer = null;
          }
        }
      });
      group.addEventListener("drop", async (e) => {
        const listId = e.dataTransfer.getData("application/x-localtodo-list");
        group.classList.remove("drag-over");
        if (!listId) return;
        e.preventDefault();
        const updates = { folder_id: folder.id };
        await updateList(listId, updates);
        if (folder.collapsed) {
          await updateFolder(folder.id, { collapsed: false });
        }
      });

      const header = document.createElement("div");
      header.className = "folder-header";

      const chev = document.createElement("span");
      chev.className = "folder-chevron";
      setTrustedSvg(chev, "chevronDown");

      const fIcon = document.createElement("span");
      fIcon.className = "folder-icon";
      setTrustedSvg(fIcon, folder.collapsed ? "folder" : "folderOpen");

      header.append(chev, fIcon);

      if (state.editingFolderId === folder.id) {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "folder-rename-input";
        inp.value = folder.name;
        inp.maxLength = 80;
        const commit = async () => {
          const nextName = inp.value.trim();
          state.editingFolderId = null;
          if (nextName && nextName !== folder.name) {
            await updateFolder(folder.id, { name: nextName });
          } else {
            renderSidebar();
          }
        };
        inp.addEventListener("click", (e) => e.stopPropagation());
        inp.addEventListener("blur", commit);
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            inp.blur();
          } else if (e.key === "Escape") {
            state.editingFolderId = null;
            renderSidebar();
          }
        });
        header.appendChild(inp);
        setTimeout(() => {
          inp.focus();
          inp.select();
        }, 0);
      } else {
        const nameSpan = document.createElement("span");
        nameSpan.className = "folder-name";
        nameSpan.textContent = folder.name;
        header.appendChild(nameSpan);

        if (folder.collapsed && aggCount > 0) {
          const cnt = document.createElement("span");
          cnt.className = "nav-count";
          cnt.textContent = String(aggCount);
          header.appendChild(cnt);
        }

        const actions = document.createElement("div");
        actions.className = "folder-actions";

        const renameBtn = document.createElement("button");
        renameBtn.type = "button";
        renameBtn.className = "folder-action-btn";
        setTrustedSvg(renameBtn, "edit");
        renameBtn.title = t("renameFolderTitle");
        renameBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          state.editingFolderId = folder.id;
          renderSidebar();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "folder-action-btn danger";
        setTrustedSvg(delBtn, "trash");
        delBtn.title = t("deleteFolderTitle");
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          deleteFolder(folder.id);
        });

        actions.append(renameBtn, delBtn);
        header.appendChild(actions);
      }

      header.addEventListener("click", () => {
        if (state.editingFolderId === folder.id) return;
        updateFolder(folder.id, { collapsed: !folder.collapsed });
      });

      const listUl = document.createElement("ul");
      listUl.className = "folder-lists";
      if (childLists.length === 0) {
        const hintLi = document.createElement("li");
        hintLi.className = "folder-empty-hint";
        hintLi.textContent = t("folderEmptyHint");
        listUl.appendChild(hintLi);
      } else {
        for (const lst of childLists) {
          listUl.appendChild(createCustomListNavItem(lst));
        }
      }

      group.append(header, listUl);
      els.foldersContainer.appendChild(group);
    }

    // Top-level (ungrouped) custom lists
    els.customLists.textContent = "";
    const ungrouped = activeLists.filter((l) => !l.folder_id || !folderIds.has(l.folder_id));
    for (const lst of ungrouped) {
      els.customLists.appendChild(createCustomListNavItem(lst));
    }

    // Archived lists collapsible section
    if (els.archivedListsSection) {
      const archivedLists = getArchivedLists();
      els.archivedListsSection.textContent = "";
      if (archivedLists.length === 0) {
        els.archivedListsSection.classList.add("hidden");
      } else {
        const activeCustom = getActiveCustomList();
        const isViewingArchived = Boolean(activeCustom && activeCustom.archived && !state.searchQuery.trim());
        const isExpanded = Boolean(state.archivedListsExpanded || isViewingArchived);
        els.archivedListsSection.classList.remove("hidden");
        els.archivedListsSection.classList.toggle("collapsed", !isExpanded);

        const headerBtn = document.createElement("button");
        headerBtn.type = "button";
        headerBtn.className = "archived-lists-header";
        headerBtn.setAttribute("aria-expanded", String(isExpanded));

        const chev = document.createElement("span");
        chev.className = "archived-lists-chevron";
        setTrustedSvg(chev, "chevronDown");

        const iconSpan = document.createElement("span");
        iconSpan.className = "archived-lists-icon";
        setTrustedSvg(iconSpan, "archive");

        const titleSpan = document.createElement("span");
        titleSpan.className = "archived-lists-title";
        titleSpan.textContent = t("archivedListsSection");

        const cntSpan = document.createElement("span");
        cntSpan.className = "nav-count";
        cntSpan.textContent = String(archivedLists.length);

        headerBtn.append(chev, iconSpan, titleSpan, cntSpan);
        headerBtn.addEventListener("click", () => {
          state.archivedListsExpanded = !isExpanded;
          renderSidebar();
        });

        const listUl = document.createElement("ul");
        listUl.className = "nav-list archived-lists-list";
        for (const lst of archivedLists) {
          listUl.appendChild(createCustomListNavItem(lst));
        }

        els.archivedListsSection.append(headerBtn, listUl);
      }
    }

    if (state.sidebarPopoverListId) {
      renderSidebarListPopover();
    }
  }

  function renderHeader() {
    if (document.body.classList.contains("reflection-mode")) return;
    const q = state.searchQuery.trim();
    const customList = getActiveCustomList();
    const currentViewMode = getViewMode();
    const currentSortBy = getSortBy();

    const viewMeta = {
      list: { icon: "viewList", label: "viewList" },
      board: { icon: "viewBoard", label: "viewBoard" },
      calendar: { icon: "viewCalendar", label: "viewCalendar" },
      timeline: { icon: "viewTimeline", label: "viewTimeline" }
    }[currentViewMode] || { icon: "viewList", label: "viewList" };

    const allowedModes = getAllowedViewModes();
    setTrustedSvg(els.viewModeIcon, viewMeta.icon);
    els.btnViewMode.title = `${t("viewModeTitle")}: ${t(viewMeta.label)}`;
    document.querySelectorAll(".view-mode-opt").forEach((opt) => {
      opt.classList.toggle("active", opt.dataset.viewMode === currentViewMode);
    });
    els.sortMenu.classList.toggle("vc-view-locked", allowedModes.length <= 1);
    const vcGrid = els.sortMenu.querySelector(".vc-view-mode-grid");
    if (vcGrid) vcGrid.classList.toggle("vc-cols-2", allowedModes.length === 2);
    els.sortMenu.querySelectorAll(".view-mode-opt").forEach((opt) => {
      opt.classList.toggle("hidden", !allowedModes.includes(opt.dataset.viewMode));
    });

    els.viewTitle.classList.remove("editable");
    els.viewTitleInput.classList.add("hidden");
    els.viewTitle.classList.remove("hidden");

    const sortKeys = {
      default: "sortDefault",
      important: "sortImportant",
      priority: "sortPriority",
      due_date: "sortDueDate",
      deadline: "sortDeadline",
      title: "sortTitle",
      created_at: "sortCreated"
    };
    const groupKeys = {
      none: "groupNone",
      priority: "groupPriority",
      due_date: "groupDueDate",
      list: "groupList",
      status: "groupStatus",
      important: "groupImportant"
    };
    const currentGroupBy = getGroupBy();
    const currentFilterBy = getFilterBy();
    const sortActive = currentSortBy !== "default";
    const filterActive = hasActiveFilter();
    const groupActive = currentGroupBy !== "none";
    const anyCtrlActive = sortActive || filterActive || groupActive;

    const tipParts = allowedModes.length > 1 ? [`${t("viewModeTitle")}: ${t(viewMeta.label)}`] : [];
    if (sortActive) tipParts.push(`${t("vcChipSort")}: ${t(sortKeys[currentSortBy] || "sortDefault")}`);
    if (filterActive) tipParts.push(t("vcChipFilter"));
    if (groupActive) tipParts.push(`${t("vcChipGroup")}: ${t(groupKeys[currentGroupBy] || "groupNone")}`);
    els.btnSort.title = tipParts.length ? tipParts.join(" · ") : t("sortBtnTitle");
    els.sortActiveDot.classList.toggle("hidden", !anyCtrlActive);

    // Sync 3-tab view controls popover
    const activeTab = state.viewControlsTab || "sort";
    els.sortMenu.querySelectorAll("[data-vc-tab]").forEach((tabBtn) => {
      const isAct = tabBtn.dataset.vcTab === activeTab;
      tabBtn.classList.toggle("active", isAct);
      tabBtn.setAttribute("aria-selected", isAct ? "true" : "false");
    });
    if ($("vc-pane-sort")) $("vc-pane-sort").classList.toggle("hidden", activeTab !== "sort");
    if ($("vc-pane-filter")) $("vc-pane-filter").classList.toggle("hidden", activeTab !== "filter");
    if ($("vc-pane-group")) $("vc-pane-group").classList.toggle("hidden", activeTab !== "group");
    if ($("vc-dot-sort")) $("vc-dot-sort").classList.toggle("hidden", !sortActive);
    if ($("vc-dot-filter")) $("vc-dot-filter").classList.toggle("hidden", !filterActive);
    if ($("vc-dot-group")) $("vc-dot-group").classList.toggle("hidden", !groupActive);
    if ($("vc-reset-wrap")) $("vc-reset-wrap").classList.toggle("hidden", !anyCtrlActive);

    els.sortMenu.querySelectorAll("[data-sort]").forEach((item) => {
      item.classList.toggle("active", item.dataset.sort === currentSortBy);
    });
    els.sortMenu.querySelectorAll("[data-group]").forEach((item) => {
      item.classList.toggle("active", item.dataset.group === currentGroupBy);
    });
    const curPrio = currentFilterBy.priority || "all";
    const curStat = currentFilterBy.status || "all";
    const curDue = currentFilterBy.due || "all";
    els.sortMenu.querySelectorAll("[data-filter-priority]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filterPriority === curPrio);
    });
    els.sortMenu.querySelectorAll("[data-filter-status]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filterStatus === curStat);
    });
    els.sortMenu.querySelectorAll("[data-filter-due]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filterDue === curDue);
    });
    els.sortMenu.querySelectorAll("[data-filter-flag]").forEach((btn) => {
      btn.classList.toggle("active", Boolean(currentFilterBy[btn.dataset.filterFlag]));
    });

    els.btnSuggestions.classList.toggle("active", state.suggestionsOpen);
    if (els.suggestionsBadge) {
      els.suggestionsBadge.classList.add("hidden");
    }

    if (q) {
      $("goals-header-controls")?.remove();
      const isSearchCalAny = currentViewMode === "calendar";
      const isSearchCalTG = currentViewMode === "calendar" && (state.calendarMode === "day" || state.calendarMode === "week");
      if (!isSearchCalAny) {
        $("cal-header-controls")?.remove();
        $("main-header")?.classList.remove("is-cal-unified");
        $("main-area")?.classList.remove("is-cal-unified");
      }
      if (!isSearchCalTG) {
        $("main-header")?.classList.remove("is-cal-timegrid");
        $("main-area")?.classList.remove("is-cal-timegrid");
        closeCalendarQuickAddPopover();
      }
      setTrustedSvg(els.viewIcon, "search");
      els.viewTitle.textContent = `${t("searchPrefix")}: "${q}"`;
      els.viewSubtitle.textContent = isSearchCalTG ? "" : t("searchSubtitle");
      els.btnViewMode.classList.remove("hidden");
      els.btnSort.classList.remove("hidden");
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.add("hidden");
      els.btnListOptions.classList.add("hidden");
      els.addTaskSection.classList.add("hidden");
      if (els.archivedListBanner) els.archivedListBanner.classList.add("hidden");
      if (isSearchCalAny) renderCalendarHeaderControls();
      return;
    }

    const isReport = state.activeView === "weekly-report";
    const isGoals = state.activeView === "goals";
    const isSpecial = isReport || isGoals;
    const isArchivedCustom = Boolean(customList && customList.archived);
    const isCalAny = isCalendarViewActive();
    const isCalTimeGrid = isCalendarTimeGridActive();
    if (!isGoals) {
      $("goals-header-controls")?.remove();
      $("main-header")?.classList.remove("is-goals-view");
    }
    if (isGoals) {
      $("main-header")?.classList.add("is-goals-view");
      if (window.LifeCanvas && typeof window.LifeCanvas.closeCompassPopover === "function") {
        window.LifeCanvas.closeCompassPopover();
      }
    }
    if (!isCalAny) {
      $("cal-header-controls")?.remove();
      $("main-header")?.classList.remove("is-cal-unified");
      $("main-area")?.classList.remove("is-cal-unified");
    }
    if (!isCalTimeGrid) {
      $("main-header")?.classList.remove("is-cal-timegrid");
      $("main-area")?.classList.remove("is-cal-timegrid");
      closeCalendarQuickAddPopover();
    }
    els.btnViewMode.classList.toggle("hidden", isSpecial);
    els.btnSort.classList.toggle("hidden", isSpecial);
    els.addTaskSection.classList.toggle("hidden", isSpecial || currentViewMode === "board" || isArchivedCustom || isCalTimeGrid);
    if (els.archivedListBanner) {
      els.archivedListBanner.classList.toggle("hidden", !isArchivedCustom);
      if (isArchivedCustom) {
        if (els.archivedListBannerText) els.archivedListBannerText.textContent = t("archivedListBanner");
        if (els.btnBannerUnarchive) els.btnBannerUnarchive.textContent = t("unarchiveListShort");
      }
    }

    if (isReport) {
      setTrustedSvg(els.viewIcon, "chart");
      els.viewTitle.textContent = t("smartWeeklyReport");
      els.viewSubtitle.textContent = t("weeklyReportSubtitle");
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["weekly-report"], (bgId) => updateSmartViewBg("weekly-report", bgId));
    } else if (isGoals) {
      setTrustedSvg(els.viewIcon, "target");
      els.viewTitle.textContent = t("smartGoals");
      els.viewSubtitle.textContent = "";
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["goals"], (bgId) => updateSmartViewBg("goals", bgId));
      renderGoalsHeaderControls();
    } else if (state.activeView === "my-day") {
      const today = todayISO();
      const isMobile = window.innerWidth <= 768;
      setTrustedSvg(els.viewIcon, "sun");
      els.viewTitle.textContent = t("smartMyDay");
      const subParts = [isMobile
        ? new Date().toLocaleDateString(state.lang === "vi" ? "vi-VN" : "en-US", { weekday: "short", day: "numeric", month: "numeric" })
        : I18n.formatHeaderToday(state.lang)];
      if (window.MyDay) {
        const summary = window.MyDay.computeMyDaySummary(state.tasks, today, getMyDayHiddenSet(today), getArchivedListIdsSet());
        if (summary.activeCount > 0) subParts.push(t("myDayTasksCount", summary.activeCount));
        if (!isMobile && summary.totalMinutes > 0) subParts.push(`~${I18n.formatDuration(summary.totalMinutes, state.lang)}`);
      }
      els.viewSubtitle.textContent = subParts.join(" · ");
      els.btnSuggestions.classList.remove("hidden");
      if (els.suggestionsBadge) {
        const sugData = getSuggestionsData(today);
        if (sugData.curatedCount > 0) {
          els.suggestionsBadge.textContent = sugData.curatedCount > 99 ? "99+" : String(sugData.curatedCount);
          els.suggestionsBadge.classList.remove("hidden");
        } else {
          els.suggestionsBadge.classList.add("hidden");
        }
      }
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["my-day"], (bgId) => updateSmartViewBg("my-day", bgId));
    } else if (state.activeView === "important") {
      setTrustedSvg(els.viewIcon, "star");
      els.viewTitle.textContent = t("smartImportant");
      els.viewSubtitle.textContent = t("importantSubtitle");
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["important"], (bgId) => updateSmartViewBg("important", bgId));
    } else if (state.activeView === "planned") {
      setTrustedSvg(els.viewIcon, "calendar");
      els.viewTitle.textContent = t("smartPlanned");
      els.viewSubtitle.textContent = t("plannedSubtitle");
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["planned"], (bgId) => updateSmartViewBg("planned", bgId));
    } else if (state.activeView === "calendar") {
      setTrustedSvg(els.viewIcon, "calendar");
      els.viewTitle.textContent = t("smartCalendar");
      els.viewSubtitle.textContent = "";
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["calendar"], (bgId) => updateSmartViewBg("calendar", bgId));
    } else if (state.activeView === "projects") {
      setTrustedSvg(els.viewIcon, "viewBoard");
      els.viewTitle.textContent = t("smartProjects");
      els.viewSubtitle.textContent = t("projectsSubtitle");
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["projects"], (bgId) => updateSmartViewBg("projects", bgId));
    } else if (state.activeView === "tasks") {
      setTrustedSvg(els.viewIcon, "inbox");
      els.viewTitle.textContent = t("smartTasks");
      els.viewSubtitle.textContent = t("tasksSubtitle");
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.remove("hidden");
      els.btnListOptions.classList.add("hidden");
      renderBgPickerInto(els.smartBgPicker, state.viewPrefs["tasks"], (bgId) => updateSmartViewBg("tasks", bgId));
    } else if (customList) {
      els.viewIcon.textContent = customList.icon || "☰";
      els.viewTitle.textContent = customList.name;
      els.viewTitle.classList.add("editable");
      const parentFolder = customList.folder_id
        ? state.folders.find((f) => f.id === customList.folder_id)
        : null;
      const subParts = [];
      if (parentFolder) subParts.push(parentFolder.name);
      if (customList.archived) subParts.push(t("archivedListTag"));
      els.viewSubtitle.textContent = subParts.join(" · ");
      els.btnSuggestions.classList.add("hidden");
      els.btnBgPicker.classList.add("hidden");
      els.btnListOptions.classList.remove("hidden");
      renderListOptionsMenu(customList);
    }

    if (isCalAny) {
      els.viewSubtitle.textContent = "";
      renderCalendarHeaderControls();
    }
  }

  function renderListOptionsMenu(customList) {
    els.listOptTabStyle.classList.toggle("active", state.listPopoverTab === "style");
    els.listOptTabBg.classList.toggle("active", state.listPopoverTab === "bg");
    els.listOptPaneStyle.classList.toggle("hidden", state.listPopoverTab !== "style");
    els.listOptPaneBg.classList.toggle("hidden", state.listPopoverTab !== "bg");

    els.emojiPicker.textContent = "";
    for (const emoji of LIST_EMOJIS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emoji-btn" + (customList.icon === emoji ? " active" : "");
      btn.textContent = emoji;
      btn.addEventListener("click", () => updateList(customList.id, { icon: emoji }));
      els.emojiPicker.appendChild(btn);
    }

    els.colorPicker.textContent = "";
    for (const theme of LIST_THEMES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-swatch" + (customList.theme === theme.id ? " active" : "");
      btn.style.background = theme.color;
      btn.addEventListener("click", () => updateList(customList.id, { theme: theme.id }));
      els.colorPicker.appendChild(btn);
    }

    renderBgPickerInto(els.listBgPicker, customList.background, (bgId) => updateList(customList.id, { background: bgId }));

    els.listFolderSelect.textContent = "";
    const noneOpt = document.createElement("option");
    noneOpt.value = "";
    noneOpt.textContent = t("noFolderOption");
    els.listFolderSelect.appendChild(noneOpt);
    for (const f of state.folders) {
      const opt = document.createElement("option");
      opt.value = f.id;
      opt.textContent = f.name;
      els.listFolderSelect.appendChild(opt);
    }
    els.listFolderSelect.value = customList.folder_id || "";
    if (typeof syncEnhancedSelect === "function") syncEnhancedSelect(els.listFolderSelect);
    if (els.btnArchiveList) {
      els.btnArchiveList.textContent = customList.archived ? t("unarchiveList") : t("archiveList");
    }
  }

  function renderDraftOptions() {
    els.draftMyDay.classList.toggle("active", state.draft.myDay);
    els.draftImportant.classList.toggle("active", state.draft.important);
    els.draftImportant.querySelector("span").textContent = state.draft.important ? "★" : "☆";

    const today = todayISO();
    const tomorrow = addDaysISO(today, 1);
    const nextWeek = addDaysISO(today, 7);

    document.querySelectorAll("[data-draft-due]").forEach((btn) => {
      const kind = btn.dataset.draftDue;
      const target = kind === "today" ? today : kind === "tomorrow" ? tomorrow : nextWeek;
      btn.classList.toggle("active", state.draft.dueDate === target);
    });

    if (els.draftDueBtn && els.draftDueBtnText) {
      els.draftDueBtnText.textContent = state.draft.dueDate
        ? I18n.formatDueDate(state.draft.dueDate, state.lang)
        : (window.innerWidth <= 768 ? t("mobileDueShort") : t("pickDateTitle"));
      els.draftDueBtn.classList.toggle("active", Boolean(state.draft.dueDate));
    }
    els.draftDueClear.classList.toggle("hidden", !state.draft.dueDate);
    if (els.draftPriorityBtn && els.draftPriorityBtnText) {
      const pMap = {
        none: `${t("priorityLabel")}...`,
        high: `▲ ${t("priorityHigh")}`,
        medium: `● ${t("priorityMedium")}`,
        low: `▼ ${t("priorityLow")}`
      };
      const pr = state.draft.priority || "none";
      els.draftPriorityBtnText.textContent = pr === "none" && window.innerWidth <= 768
        ? t("mobilePriorityShort")
        : (pMap[pr] || pMap.none);
      els.draftPriorityBtn.classList.toggle("active", pr !== "none");
    }
    if (els.draftDurationBtn && els.draftDurationBtnText) {
      els.draftDurationBtnText.textContent = state.draft.durationMinutes
        ? I18n.formatDuration(state.draft.durationMinutes, state.lang)
        : t("durationNone");
      els.draftDurationBtn.classList.toggle("active", Boolean(state.draft.durationMinutes));
    }
    if (els.draftDeadlineBtn && els.draftDeadlineBtnText) {
      els.draftDeadlineBtnText.textContent = state.draft.deadline
        ? `${t("deadlineLabel")}: ${I18n.formatDueDate(state.draft.deadline, state.lang)}`
        : t("deadlineLabel");
      els.draftDeadlineBtn.classList.toggle("active", Boolean(state.draft.deadline));
    }
    els.draftDeadlineClear.classList.toggle("hidden", !state.draft.deadline);
  }

  const META_ICONS_SVG = {
    calendar: `<svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    clock: `<svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>`,
    bell: `<svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    repeat: `<svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 2 21 6 17 10"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 22 3 18 7 14"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
    target: `<svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>`,
    hourglass: `<svg class="meta-svg-ic" viewBox="0 0 24 24" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12M6 21h12M7 3c0 4 5 6 5 9s-5 5-5 9M17 3c0 4-5 6-5 9s5 5 5 9"/></svg>`
  };

  function splitLeadingEmoji(raw) {
    const s = String(raw || "").trim();
    const m = s.match(/^((?:[\p{Extended_Pictographic}\u2600-\u27BF]\uFE0F?(?:\u200D[\p{Extended_Pictographic}\u2600-\u27BF]\uFE0F?)*)+)\s+(.*)$/u);
    return m ? { icon: m[1], label: m[2] } : { icon: "", label: s };
  }

  function setChipContent(el, text, iconKey, opts = {}) {
    el.textContent = "";
    if (opts && opts.title) {
      el.title = opts.title;
      el.setAttribute("aria-label", opts.title);
    }
    if (opts && opts.listIcon) {
      const iconSpan = document.createElement("span");
      iconSpan.className = "meta-list-icon";
      iconSpan.setAttribute("aria-hidden", "true");
      iconSpan.textContent = opts.listIcon;
      el.appendChild(iconSpan);
    }
    if (iconKey && META_ICONS_SVG[iconKey]) {
      const wrap = document.createElement("span");
      wrap.className = "meta-svg-wrap";
      wrap.setAttribute("aria-hidden", "true");
      wrap.innerHTML = META_ICONS_SVG[iconKey];
      if (wrap.firstElementChild) el.appendChild(wrap.firstElementChild);
      if (text) {
        const txtSpan = document.createElement("span");
        txtSpan.className = opts && opts.ellipsis ? "meta-chip-label" : "meta-chip-text";
        txtSpan.textContent = text;
        el.appendChild(txtSpan);
      }
    } else if (opts && (opts.ellipsis || opts.listIcon) && text) {
      const txtSpan = document.createElement("span");
      txtSpan.className = "meta-chip-label";
      txtSpan.textContent = text;
      el.appendChild(txtSpan);
    } else {
      el.textContent = text || "";
    }
  }

  function buildTaskMetaItems(task, includeSourceList = true, opts = {}) {
    const metaItems = [];
    const today = todayISO();
    const endDate = getTaskEnd(task);
    const isTodayContext = !state.searchQuery.trim() && (
      state.activeView === "my-day" ||
      (state.activeView === "planned" && opts && opts.groupKey === "today")
    );

    if (getTaskStatus(task) === "in_progress") {
      metaItems.push({ text: `◑ ${t("inProgressChip")}`, cls: "in-progress" });
    }

    // Unified date + time + duration cluster (suppresses redundant "Today" in My Day / Planned Today)
    const hasDate = Boolean(task.start_date || endDate);
    const isOverdue = !task.completed && Boolean(endDate && endDate < today);
    const isSingleToday = hasDate && (!task.start_date || task.start_date === today) && (!endDate || endDate === today);
    const showDate = hasDate && (!isTodayContext || isOverdue || !isSingleToday);

    const timeParts = [];
    if (showDate) {
      timeParts.push(I18n.formatDateRange(task.start_date, endDate, state.lang));
    }
    if (task.scheduled_time) {
      timeParts.push(task.scheduled_time);
    }
    if (task.duration_minutes) {
      timeParts.push(I18n.formatDuration(task.duration_minutes, state.lang));
    }

    if (timeParts.length > 0) {
      let timeCls = "meta-time-cluster";
      if (isOverdue) timeCls += " overdue";
      else if (showDate && isSingleToday) timeCls += " due-today";
      else if (task.scheduled_time) timeCls += " time-block";
      metaItems.push({
        icon: showDate ? "calendar" : "clock",
        text: timeParts.join(" · "),
        cls: timeCls
      });
    }

    const taskReminders = getTaskReminders(task);
    if (taskReminders.length > 0 && !task.completed) {
      const remSummary = formatReminderMetaSummary(task);
      metaItems.push({
        icon: "bell",
        text: remSummary,
        cls: "reminder is-compact-icon",
        title: remSummary
      });
    }

    if (task.recurrence) {
      const recSummary = NLP.formatRecurrence(task.recurrence, state.lang);
      metaItems.push({
        icon: "repeat",
        text: recSummary,
        cls: "recurrence is-compact-icon",
        title: recSummary
      });
    }

    if (task.deadline) {
      const breached = isTaskDeadlineBreached(task, today);
      metaItems.push({
        icon: "hourglass",
        text: I18n.formatDueDate(task.deadline, state.lang),
        cls: breached ? "deadline-danger" : "deadline"
      });
    }

    if (task.my_day_date === today && !isTodayContext && (state.activeView !== "my-day" || state.searchQuery.trim())) {
      metaItems.push({ text: `☀ ${t("smartMyDay")}`, cls: "meta-plain meta-myday" });
    }

    if (includeSourceList) {
      if (task.list_id) {
        const lst = getListById(task.list_id);
        if (lst) {
          const parsed = splitLeadingEmoji(lst.name);
          const listIcon = lst.icon && lst.icon !== "☰" ? lst.icon : parsed.icon;
          const labelText = parsed.label || lst.name;
          metaItems.push({
            text: labelText,
            listIcon,
            title: labelText,
            ellipsis: true,
            cls: "meta-plain meta-list-name"
          });
        }
      } else if (state.activeView !== "tasks") {
        const tasksLabel = t("smartTasks");
        metaItems.push({
          text: tasksLabel,
          title: tasksLabel,
          ellipsis: true,
          cls: "meta-plain meta-list-name"
        });
      }
    }

    if (task.goal_id) {
      const g = (state.goals || []).find((x) => x.id === task.goal_id);
      if (g) {
        metaItems.push({
          icon: "target",
          text: g.title,
          cls: "goal-tag",
          title: g.title,
          ellipsis: true
        });
      }
    }

    if (task.steps && task.steps.length > 0) {
      const doneSteps = task.steps.filter((s) => s.completed).length;
      metaItems.push({ text: `☑ ${doneSteps}/${task.steps.length}`, cls: "meta-plain meta-steps" });
    }

    if (task.note && task.note.trim()) {
      metaItems.push({ text: `📝 ${t("notesChip")}`, cls: "meta-plain meta-note" });
    }

    return metaItems;
  }

  // Rendering: List View
  function createTaskRowElement(task, opts = {}) {
    const row = document.createElement("div");
    row.className = "task-row";
    if (task.priority && task.priority !== "none") row.classList.add(`prio-${task.priority}`);
    if (task.completed) row.classList.add("completed");
    if (state.selectedTaskId === task.id) row.classList.add("selected");
    if (state.justCreatedTaskId === task.id) row.classList.add("anim-task-enter");
    row.dataset.taskId = task.id;
    row.draggable = true;
    row.addEventListener("dragstart", (e) => {
      state.draggingTaskId = task.id;
      e.dataTransfer.setData("application/x-localtodo-task", task.id);
      e.dataTransfer.setData("text/plain", task.id);
      e.dataTransfer.effectAllowed = "move";
      row.classList.add("dragging");
    });
    row.addEventListener("dragend", () => {
      state.draggingTaskId = null;
      row.classList.remove("dragging");
      document.querySelectorAll(".drop-as-step").forEach((el) => el.classList.remove("drop-as-step"));
    });
    row.addEventListener("dragover", (e) => {
      if (!state.draggingTaskId || state.draggingTaskId === task.id) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "move";
      row.dataset.dropHint = t("dropAsStepHint");
      row.classList.add("drop-as-step");
    });
    row.addEventListener("dragleave", (e) => {
      if (!row.contains(e.relatedTarget)) {
        row.classList.remove("drop-as-step");
      }
    });
    row.addEventListener("drop", async (e) => {
      const sourceId = e.dataTransfer.getData("application/x-localtodo-task") || state.draggingTaskId;
      row.classList.remove("drop-as-step");
      if (!sourceId || sourceId === task.id) return;
      e.preventDefault();
      e.stopPropagation();
      state.draggingTaskId = null;
      await absorbTaskAsStep(sourceId, task.id);
    });

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    const prioCls = `priority-${task.priority || "none"}`;
    checkBtn.className = `task-checkbox ${prioCls}` + (task.completed ? " checked" : "");
    checkBtn.setAttribute("aria-label", task.completed ? t("markIncompleteLabel") : t("markCompleteLabel"));
    checkBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTaskCompleted(task, checkBtn);
    });

    const content = document.createElement("div");
    content.className = "task-content";

    const titleEl = document.createElement("div");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;
    content.appendChild(titleEl);

    const includeList = Boolean(state.searchQuery.trim()) || !state.activeView.startsWith("list:");
    const metaItems = buildTaskMetaItems(task, includeList, opts);

    if (metaItems.length > 0) {
      const metaEl = document.createElement("div");
      metaEl.className = "task-meta";
      for (const item of metaItems) {
        const span = document.createElement("span");
        span.className = "meta-chip" + (item.cls ? ` ${item.cls}` : "");
        setChipContent(span, item.text, item.icon, { title: item.title, ellipsis: item.ellipsis, listIcon: item.listIcon });
        metaEl.appendChild(span);
      }
      content.appendChild(metaEl);
    }

    // Inline priority steps preview in My Day view
    if (
      state.activeView === "my-day" &&
      !state.searchQuery.trim() &&
      !task.completed &&
      Array.isArray(task.steps) &&
      task.steps.length > 0
    ) {
      const today = todayISO();
      const tomorrow = addDaysISO(today, 1);
      const pendingSteps = task.steps
        .filter((s) => !s.completed)
        .slice()
        .sort((a, b) => {
          const da = a.deadline || "9999-12-31";
          const db = b.deadline || "9999-12-31";
          if (da !== db) return da.localeCompare(db);
          return (a.position || 0) - (b.position || 0);
        });

      if (pendingSteps.length > 0) {
        const isExpanded = state.expandedInlineStepsTasks.has(task.id);
        const visibleLimit = isExpanded ? pendingSteps.length : 3;
        const shownSteps = pendingSteps.slice(0, visibleLimit);
        const hiddenCount = Math.max(0, pendingSteps.length - shownSteps.length);

        const stepsWrap = document.createElement("div");
        stepsWrap.className = "task-inline-steps";

        for (const step of shownSteps) {
          const sRow = document.createElement("div");
          sRow.className = "task-inline-step-row";

          const sCb = document.createElement("button");
          sCb.type = "button";
          sCb.className = "task-inline-step-cb";
          sCb.setAttribute("aria-label", t("markCompleteLabel"));
          sCb.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleStepCompleted(step);
          });

          const sTitle = document.createElement("span");
          sTitle.className = "task-inline-step-title";
          sTitle.textContent = step.title;

          sRow.append(sCb, sTitle);

          if (step.deadline) {
            const sDl = document.createElement("span");
            let dlCls = "task-inline-step-dl";
            if (step.deadline < today) dlCls += " overdue";
            else if (step.deadline === today) dlCls += " today";
            else if (step.deadline === tomorrow) dlCls += " tomorrow";
            sDl.className = dlCls;
            const full = I18n.formatDueDate(step.deadline, state.lang);
            sDl.textContent = state.lang === "en" ? full.replace(/,\s*\d{4}$/, "") : full.replace(/\/\d{4}$/, "");
            sDl.title = full;
            sRow.appendChild(sDl);
          }

          stepsWrap.appendChild(sRow);
        }

        if (hiddenCount > 0 || (isExpanded && pendingSteps.length > 3)) {
          const moreBtn = document.createElement("button");
          moreBtn.type = "button";
          moreBtn.className = "task-inline-steps-more";
          moreBtn.textContent = isExpanded ? t("myDayCollapseSteps") : t("myDayMoreSteps", hiddenCount);
          moreBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (isExpanded) state.expandedInlineStepsTasks.delete(task.id);
            else state.expandedInlineStepsTasks.add(task.id);
            renderTasks();
          });
          stepsWrap.appendChild(moreBtn);
        }

        content.appendChild(stepsWrap);
      }
    }

    const starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = "star-btn" + (task.important ? " starred" : "") + (state.justStarredTaskId === task.id ? " anim-star-pop" : "");
    starBtn.textContent = task.important ? "★" : "☆";
    starBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTaskImportant(task);
    });

    if (state.activeView === "my-day" && !task.completed && task.mit_date !== todayISO()) {
      const mitQuickBtn = document.createElement("button");
      mitQuickBtn.type = "button";
      mitQuickBtn.className = "task-row-mit-btn mit-promote-btn";
      setTrustedSvg(mitQuickBtn, "target");
      mitQuickBtn.title = t("mitSetBtn");
      mitQuickBtn.setAttribute("aria-label", t("mitSetBtn"));
      mitQuickBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openMitReplaceOrAssign(task, mitQuickBtn, todayISO());
      });
      row.append(checkBtn, content, mitQuickBtn, starBtn);
    } else {
      row.append(checkBtn, content, starBtn);
    }
    row.addEventListener("click", () => selectTask(task.id));
    row.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      openContextMenu(e.clientX, e.clientY, task);
    });

    return row;
  }

  function renderCollapsibleSection(label, tasks, isCollapsed, onToggle, extraClass = "", headerAction = null, rowOpts = {}) {
    const frag = document.createDocumentFragment();
    const headerRow = headerAction ? document.createElement("div") : null;
    if (headerRow) {
      headerRow.className = "section-header-row";
    }

    const headerBtn = document.createElement("button");
    headerBtn.type = "button";
    headerBtn.className = `section-header-btn ${extraClass} ${isCollapsed ? "collapsed" : ""}`.trim();

    const chev = document.createElement("span");
    chev.className = "section-chevron";
    chev.textContent = "▼";

    const text = document.createElement("span");
    text.textContent = `${label} (${tasks.length})`;

    headerBtn.append(chev, text);
    headerBtn.addEventListener("click", onToggle);

    if (headerRow) {
      headerRow.append(headerBtn, headerAction);
      frag.appendChild(headerRow);
    } else {
      frag.appendChild(headerBtn);
    }

    if (!isCollapsed) {
      const listDiv = document.createElement("div");
      listDiv.className = "task-group-list";
      for (const task of tasks) {
        listDiv.appendChild(createTaskRowElement(task, rowOpts));
      }
      frag.appendChild(listDiv);
    }
    return frag;
  }

  function renderEmptyState() {
    const box = document.createElement("div");
    box.className = "empty-state";

    const emoji = document.createElement("div");
    emoji.className = "empty-emoji";
    const title = document.createElement("h3");
    title.className = "empty-title";
    const desc = document.createElement("p");
    desc.className = "empty-desc";

    if (state.searchQuery.trim()) {
      emoji.textContent = "🔎";
      title.textContent = t("emptySearchTitle");
      desc.textContent = t("emptySearchDesc");
    } else if (state.activeView === "my-day") {
      emoji.textContent = "☀️";
      title.textContent = t("emptyMyDayTitle");
      desc.textContent = t("emptyMyDayDesc");
    } else if (state.activeView === "important") {
      emoji.textContent = "⭐";
      title.textContent = t("emptyImportantTitle");
      desc.textContent = t("emptyImportantDesc");
    } else if (state.activeView === "planned") {
      emoji.textContent = "📅";
      title.textContent = t("emptyPlannedTitle");
      desc.textContent = t("emptyPlannedDesc");
    } else {
      emoji.textContent = "📝";
      title.textContent = t("emptyListTitle");
      desc.textContent = t("emptyListDesc");
    }

    box.append(emoji, title, desc);
    return box;
  }

  function renderActiveControlsBar() {
    const viewKey = getEffectiveViewKey();
    const fb = getFilterBy(viewKey);
    const gb = getGroupBy(viewKey);
    const chips = [];

    if (fb.priority && fb.priority !== "all") {
      const pMap = { high: "filterPrioHigh", medium: "filterPrioMedium", low: "filterPrioLow", none: "filterPrioNone" };
      chips.push({
        label: `${t("filterSecPriority")}: ${t(pMap[fb.priority] || "filterAll")}`,
        onRemove: () => { updateViewFilter({ priority: "all" }); renderHeader(); renderTasks(); }
      });
    }
    if (fb.status && fb.status !== "all") {
      const sMap = { incomplete: "filterStatusIncomplete", in_progress: "filterStatusInProgress", completed: "filterStatusCompleted" };
      chips.push({
        label: `${t("filterSecStatus")}: ${t(sMap[fb.status] || "filterAll")}`,
        onRemove: () => { updateViewFilter({ status: "all" }); renderHeader(); renderTasks(); }
      });
    }
    if (fb.due && fb.due !== "all") {
      const dMap = { overdue: "filterDueOverdue", today: "filterDueToday", has_date: "filterDueHasDate", no_date: "filterDueNoDate" };
      chips.push({
        label: `${t("filterSecDue")}: ${t(dMap[fb.due] || "filterAll")}`,
        onRemove: () => { updateViewFilter({ due: "all" }); renderHeader(); renderTasks(); }
      });
    }
    if (fb.important) {
      chips.push({
        label: t("filterFlagImportant"),
        onRemove: () => { updateViewFilter({ important: false }); renderHeader(); renderTasks(); }
      });
    }
    if (fb.recurring) {
      chips.push({
        label: t("filterFlagRecurring"),
        onRemove: () => { updateViewFilter({ recurring: false }); renderHeader(); renderTasks(); }
      });
    }
    if (fb.has_deadline) {
      chips.push({
        label: t("filterFlagDeadline"),
        onRemove: () => { updateViewFilter({ has_deadline: false }); renderHeader(); renderTasks(); }
      });
    }
    if (gb !== "none" && getViewMode() === "list") {
      const gMap = {
        priority: "groupPriority",
        due_date: "groupDueDate",
        list: "groupList",
        status: "groupStatus",
        important: "groupImportant"
      };
      chips.push({
        label: `${t("vcChipGroup")}: ${t(gMap[gb] || "groupNone")}`,
        onRemove: () => { setViewSetting(viewKey, { group_by: "none" }); renderHeader(); renderTasks(); }
      });
    }

    if (chips.length === 0) return null;

    const bar = document.createElement("div");
    bar.className = "vctrl-active-bar";
    for (const ch of chips) {
      const pill = document.createElement("span");
      pill.className = "vctrl-active-chip";
      const txt = document.createElement("span");
      txt.textContent = ch.label;
      const xBtn = document.createElement("button");
      xBtn.type = "button";
      xBtn.className = "vctrl-active-chip-x";
      xBtn.textContent = "×";
      xBtn.setAttribute("aria-label", "Remove");
      xBtn.addEventListener("click", ch.onRemove);
      pill.append(txt, xBtn);
      bar.appendChild(pill);
    }

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "vctrl-clear-all-btn";
    clearBtn.textContent = t("vcClearFilters");
    clearBtn.addEventListener("click", () => {
      setViewSetting(viewKey, { filter_by: null, group_by: "none" });
      renderHeader();
      renderTasks();
    });
    bar.appendChild(clearBtn);
    return bar;
  }

  function renderFilteredEmptyState() {
    const box = document.createElement("div");
    box.className = "empty-state";
    const emoji = document.createElement("div");
    emoji.className = "empty-emoji";
    emoji.textContent = "🔍";
    const title = document.createElement("h3");
    title.textContent = t("vcEmptyFilteredTitle");
    const desc = document.createElement("p");
    desc.textContent = t("vcEmptyFilteredDesc");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "primary-btn";
    btn.style.marginTop = "12px";
    btn.textContent = t("vcClearFilters");
    btn.addEventListener("click", () => {
      setViewSetting(getEffectiveViewKey(), { filter_by: null });
      renderHeader();
      renderTasks();
    });
    box.append(emoji, title, desc, btn);
    return box;
  }

  function buildCustomGroups(tasks, groupBy) {
    const groups = [];
    if (groupBy === "priority") {
      const defs = [
        { key: "prio:high", label: `▲ ${t("priorityHigh")}`, items: [] },
        { key: "prio:medium", label: `● ${t("priorityMedium")}`, items: [] },
        { key: "prio:low", label: `▼ ${t("priorityLow")}`, items: [] },
        { key: "prio:none", label: t("groupNoPriority"), items: [] }
      ];
      const byKey = { high: defs[0], medium: defs[1], low: defs[2], none: defs[3] };
      for (const task of tasks) {
        (byKey[task.priority || "none"] || defs[3]).items.push(task);
      }
      return defs;
    }
    if (groupBy === "due_date") {
      const today = todayISO();
      const tomorrow = addDaysISO(today, 1);
      const weekEnd = addDaysISO(today, 7);
      const defs = [
        { key: "due:overdue", label: t("overdue"), extra: "overdue-header", isOverdue: true, items: [] },
        { key: "due:today", label: t("today"), items: [] },
        { key: "due:tomorrow", label: t("tomorrow"), items: [] },
        { key: "due:week", label: t("thisWeek"), items: [] },
        { key: "due:later", label: t("later"), items: [] },
        { key: "due:none", label: t("groupNoDate"), items: [] }
      ];
      for (const task of tasks) {
        const d = task.recurrence
          ? (getTaskEnd(task) || task.start_date || task.deadline || getEarliestStepDeadline(task))
          : (task.deadline || getTaskEnd(task) || task.start_date || getEarliestStepDeadline(task));
        if (!d) defs[5].items.push(task);
        else if (d < today && !task.completed) defs[0].items.push(task);
        else if (d === today) defs[1].items.push(task);
        else if (d === tomorrow) defs[2].items.push(task);
        else if (d <= weekEnd) defs[3].items.push(task);
        else defs[4].items.push(task);
      }
      return defs;
    }
    if (groupBy === "list") {
      const map = new Map();
      const inbox = { key: "list:__inbox__", label: `🏠 ${t("smartTasks")}`, items: [] };
      for (const lst of state.lists) {
        map.set(lst.id, { key: `list:${lst.id}`, label: `${lst.icon || "☰"} ${lst.name}`, items: [] });
      }
      for (const task of tasks) {
        if (task.list_id && map.has(task.list_id)) map.get(task.list_id).items.push(task);
        else inbox.items.push(task);
      }
      if (inbox.items.length > 0) groups.push(inbox);
      for (const g of map.values()) {
        if (g.items.length > 0) groups.push(g);
      }
      return groups;
    }
    if (groupBy === "status") {
      const defs = [
        { key: "status:todo", label: t("ctxStatusTodoShort"), items: [] },
        { key: "status:in_progress", label: t("ctxStatusInProgressShort"), items: [] },
        { key: "status:done", label: t("ctxStatusDoneShort"), items: [] }
      ];
      const byKey = { todo: defs[0], in_progress: defs[1], done: defs[2] };
      for (const task of tasks) {
        (byKey[getTaskStatus(task)] || defs[0]).items.push(task);
      }
      return defs;
    }
    if (groupBy === "important") {
      const defs = [
        { key: "imp:yes", label: `★ ${t("smartImportant")}`, items: [] },
        { key: "imp:no", label: t("groupNotImportant"), items: [] }
      ];
      for (const task of tasks) {
        (task.important ? defs[0] : defs[1]).items.push(task);
      }
      return defs;
    }
    return groups;
  }

  function renderListView(filtered, unfilteredCount = filtered.length) {
    const groupBy = getGroupBy();
    const filterStatus = getFilterBy().status || "all";
    const isMyDayTwoTier =
      state.activeView === "my-day" &&
      !state.searchQuery.trim() &&
      groupBy === "none" &&
      !hasActiveFilter() &&
      Boolean(window.MyDay);

    if (isMyDayTwoTier) {
      renderMyDayTwoTierView(filtered);
      return;
    }

    const incomplete = sortTasks(filtered.filter((task) => !task.completed));
    const completed = sortTasks(filtered.filter((task) => task.completed));

    if (incomplete.length === 0 && completed.length === 0) {
      if (hasActiveFilter() && unfilteredCount > 0) {
        els.tasksContainer.appendChild(renderFilteredEmptyState());
      } else {
        els.tasksContainer.appendChild(renderEmptyState());
      }
      return;
    }

    if (groupBy !== "none") {
      const groupAll = groupBy === "status" || filterStatus === "completed";
      const sourceItems = groupAll ? sortTasks(filtered) : incomplete;
      const groups = buildCustomGroups(sourceItems, groupBy);
      for (const g of groups) {
        if (g.items.length === 0) continue;
        const collapsed = state.collapsedCustomGroups.has(g.key);
        let headerAction = null;
        if (g.isOverdue) {
          const reschedBtn = document.createElement("button");
          reschedBtn.type = "button";
          reschedBtn.className = "overdue-reschedule-btn";
          reschedBtn.textContent = t("ctxRescheduleBtn");
          reschedBtn.title = t("ctxRescheduleTitle");
          reschedBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            openReschedulePopover(reschedBtn, g.items);
          });
          headerAction = reschedBtn;
        }
        els.tasksContainer.appendChild(
          renderCollapsibleSection(
            g.label,
            g.items,
            collapsed,
            () => {
              if (state.collapsedCustomGroups.has(g.key)) state.collapsedCustomGroups.delete(g.key);
              else state.collapsedCustomGroups.add(g.key);
              renderTasks();
            },
            g.extra || "",
            headerAction
          )
        );
      }
      if (!groupAll && completed.length > 0) {
        els.tasksContainer.appendChild(
          renderCollapsibleSection(
            t("completedSection"),
            completed,
            state.completedCollapsed,
            () => {
              state.completedCollapsed = !state.completedCollapsed;
              renderTasks();
            }
          )
        );
      }
      return;
    }

    if (state.activeView === "planned" && !state.searchQuery.trim()) {
      const today = todayISO();
      const tomorrow = addDaysISO(today, 1);
      const weekEnd = addDaysISO(today, 7);

      const groups = [
        { key: "overdue", label: t("overdue"), extra: "overdue-header", items: [] },
        { key: "today", label: t("today"), extra: "", items: [] },
        { key: "tomorrow", label: t("tomorrow"), extra: "", items: [] },
        { key: "week", label: t("thisWeek"), extra: "", items: [] },
        { key: "later", label: t("later"), extra: "", items: [] }
      ];

      for (const task of incomplete) {
        const d = task.recurrence
          ? (getTaskEnd(task) || task.start_date || task.deadline || getEarliestStepDeadline(task))
          : (task.deadline || getTaskEnd(task) || task.start_date || getEarliestStepDeadline(task));
        if (d < today) groups[0].items.push(task);
        else if (d === today) groups[1].items.push(task);
        else if (d === tomorrow) groups[2].items.push(task);
        else if (d <= weekEnd) groups[3].items.push(task);
        else groups[4].items.push(task);
      }

      for (const g of groups) {
        if (g.items.length === 0) continue;
        const collapsed = state.collapsedPlannedGroups.has(g.key);
        let headerAction = null;
        if (g.key === "overdue") {
          const reschedBtn = document.createElement("button");
          reschedBtn.type = "button";
          reschedBtn.className = "overdue-reschedule-btn";
          reschedBtn.textContent = t("ctxRescheduleBtn");
          reschedBtn.title = t("ctxRescheduleTitle");
          reschedBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            openReschedulePopover(reschedBtn, g.items);
          });
          headerAction = reschedBtn;
        }
        els.tasksContainer.appendChild(
          renderCollapsibleSection(
            g.label,
            g.items,
            collapsed,
            () => {
              if (state.collapsedPlannedGroups.has(g.key)) state.collapsedPlannedGroups.delete(g.key);
              else state.collapsedPlannedGroups.add(g.key);
              renderTasks();
            },
            g.extra,
            headerAction,
            { groupKey: g.key }
          )
        );
      }
    } else if (state.activeView === "my-day" && !state.searchQuery.trim() && window.MyDay) {
      const today = todayISO();
      const hiddenSet = getMyDayHiddenSet(today);
      const overdueItems = [];
      const todayItems = [];
      for (const task of incomplete) {
        const m = window.MyDay.getMyDayMembership(task, today, hiddenSet);
        if (m.bucket === "overdue") overdueItems.push(task);
        else todayItems.push(task);
      }

      if (overdueItems.length > 0) {
        const reschedBtn = document.createElement("button");
        reschedBtn.type = "button";
        reschedBtn.className = "overdue-reschedule-btn";
        reschedBtn.textContent = t("ctxRescheduleBtn");
        reschedBtn.title = t("ctxRescheduleTitle");
        reschedBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openReschedulePopover(reschedBtn, overdueItems);
        });
        els.tasksContainer.appendChild(
          renderCollapsibleSection(
            t("overdue"),
            overdueItems,
            state.collapsedMyDayOverdue,
            () => {
              state.collapsedMyDayOverdue = !state.collapsedMyDayOverdue;
              renderTasks();
            },
            "overdue-header",
            reschedBtn
          )
        );
      }

      if (todayItems.length > 0) {
        if (overdueItems.length > 0) {
          const todayLbl = document.createElement("div");
          todayLbl.className = "my-day-section-label";
          todayLbl.textContent = `${t("myDayTodaySection")} (${todayItems.length})`;
          els.tasksContainer.appendChild(todayLbl);
        }
        const activeGroup = document.createElement("div");
        activeGroup.className = "task-group-list";
        for (const task of todayItems) {
          activeGroup.appendChild(createTaskRowElement(task));
        }
        els.tasksContainer.appendChild(activeGroup);
      }
    } else {
      const activeGroup = document.createElement("div");
      activeGroup.className = "task-group-list";
      for (const task of incomplete) {
        activeGroup.appendChild(createTaskRowElement(task));
      }
      els.tasksContainer.appendChild(activeGroup);
    }

    if (completed.length > 0) {
      const forceExpanded = (getFilterBy().status === "completed");
      els.tasksContainer.appendChild(
        renderCollapsibleSection(
          t("completedSection"),
          completed,
          forceExpanded ? false : state.completedCollapsed,
          () => {
            state.completedCollapsed = !state.completedCollapsed;
            renderTasks();
          }
        )
      );
    }
  }

  // -------------------------------------------------------------------------
  // 2-Tier My Day View: Tier 1 (3 MITs) + Triage Strip + Tier 2 (Operations)
  // -------------------------------------------------------------------------
  let mitPopoverEl = null;

  function closeMitPopover() {
    if (mitPopoverEl) {
      mitPopoverEl.remove();
      mitPopoverEl = null;
    }
  }

  function mountFloatingMitPopover(anchorEl, className = "mit-picker-popover") {
    closeMitPopover();
    const pop = document.createElement("div");
    pop.className = `popover ${className}`;
    pop.setAttribute("role", "dialog");
    pop.addEventListener("click", (e) => e.stopPropagation());
    document.body.appendChild(pop);
    mitPopoverEl = pop;

    const positionNow = () => {
      if (!mitPopoverEl) return;
      const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: window.innerWidth / 2 - 160, bottom: 120, top: 120, right: window.innerWidth / 2 + 160 };
      const mRect = pop.getBoundingClientRect();
      const pad = 10;
      let left = Math.max(pad, Math.min(rect.left, window.innerWidth - mRect.width - pad));
      let top = rect.bottom + 6;
      if (top + mRect.height > window.innerHeight - pad) {
        const above = rect.top - mRect.height - 6;
        top = above >= pad ? above : Math.max(pad, window.innerHeight - mRect.height - pad);
      }
      pop.style.left = `${left}px`;
      pop.style.top = `${top}px`;
    };

    return { pop, positionNow };
  }

  async function assignTaskToMitSlot(taskId, dateIso, rank, opts = {}) {
    const task = getTaskById(taskId);
    if (!task) return null;
    const targetRank = Number(rank);
    if (![1, 2, 3].includes(targetRank)) return null;
    const slots = window.MyDay.getMitSlotsForDate(state.tasks, dateIso, getArchivedListIdsSet());
    const displaced = slots[targetRank - 1]?.task || null;
    const prevSameDayRank = task.mit_date === dateIso ? Number(task.mit_rank) : null;

    removeMyDayHidden(task.id, dateIso);
    removeSuggestionDismissed(task.id, dateIso);

    const updated = await updateTask(task.id, {
      mit_date: dateIso,
      mit_rank: targetRank,
      my_day_date: dateIso
    });
    if (!updated) return null;

    if (displaced && displaced.id !== task.id) {
      if (opts.swap && prevSameDayRank && prevSameDayRank !== targetRank) {
        await updateTask(displaced.id, {
          mit_date: dateIso,
          mit_rank: prevSameDayRank,
          my_day_date: dateIso
        });
      } else if (displaced.my_day_date !== dateIso) {
        await updateTask(displaced.id, {
          mit_date: null,
          mit_rank: null,
          my_day_date: dateIso
        });
      }
    }

    if (typeof opts.onDone === "function") opts.onDone(updated);
    window.dispatchEvent(new CustomEvent("localtodo:mits-changed", { detail: { dateIso } }));
    return updated;
  }

  async function removeTaskFromMit(taskId, dateIso = todayISO(), opts = {}) {
    const task = getTaskById(taskId);
    if (!task) return null;
    const patch = { mit_date: null, mit_rank: null };
    if (opts.keepInMyDay !== false && dateIso) {
      patch.my_day_date = dateIso;
    }
    const updated = await updateTask(task.id, patch);
    if (updated) {
      if (typeof opts.onDone === "function") opts.onDone(updated);
      window.dispatchEvent(new CustomEvent("localtodo:mits-changed", { detail: { dateIso } }));
    }
    return updated;
  }

  function openMitSlotSwitchPopover(task, anchorEl, dateIso, onDone) {
    closeAllPopovers();
    const { pop, positionNow } = mountFloatingMitPopover(anchorEl, "mit-slot-switch-popover");
    const slots = window.MyDay.getMitSlotsForDate(state.tasks, dateIso, getArchivedListIdsSet());

    const hdr = document.createElement("div");
    hdr.className = "ctx-section-label";
    hdr.textContent = t("mitSwitchSlotTitle");
    pop.appendChild(hdr);

    for (const s of slots) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isCur = s.task && s.task.id === task.id;
      btn.className = "popover-item mit-slot-opt-btn" + (isCur ? " active" : "");
      const badge = document.createElement("span");
      badge.className = "mit-rank-pill";
      badge.textContent = String(s.rank);
      const lbl = document.createElement("span");
      lbl.className = "mit-slot-opt-text";
      lbl.textContent = isCur
        ? t("mitCurrentSlotLabel", s.rank)
        : s.task
          ? t("mitSwapWithLabel", s.rank, s.task.title)
          : t("mitMoveToSlotLabel", s.rank);
      btn.append(badge, lbl);
      btn.disabled = isCur;
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        closeMitPopover();
        await assignTaskToMitSlot(task.id, dateIso, s.rank, { swap: true, onDone });
      });
      pop.appendChild(btn);
    }

    const div = document.createElement("div");
    div.className = "popover-divider";
    pop.appendChild(div);

    const rmBtn = document.createElement("button");
    rmBtn.type = "button";
    rmBtn.className = "popover-item danger";
    rmBtn.textContent = `× ${t("mitRemoveBtn")}`;
    rmBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      closeMitPopover();
      await removeTaskFromMit(task.id, dateIso, { onDone });
      showToast(t("mitRemovedToast"));
    });
    pop.appendChild(rmBtn);
    positionNow();
  }

  function openMitReplaceOrAssign(task, anchorEl, dateIso = todayISO(), opts = {}) {
    if (!task || !window.MyDay) return;
    if (task.mit_date === dateIso) {
      openMitSlotSwitchPopover(task, anchorEl, dateIso, opts.onDone);
      return;
    }
    const slots = window.MyDay.getMitSlotsForDate(state.tasks, dateIso, getArchivedListIdsSet());
    const emptySlot = slots.find((s) => !s.task);
    if (emptySlot) {
      assignTaskToMitSlot(task.id, dateIso, emptySlot.rank, { onDone: opts.onDone }).then((res) => {
        if (res) showToast(t("mitPinnedToast", emptySlot.rank));
      });
      return;
    }

    closeAllPopovers();
    const { pop, positionNow } = mountFloatingMitPopover(anchorEl, "mit-replace-popover");

    const hdr = document.createElement("div");
    hdr.className = "ctx-section-label";
    hdr.textContent = t("mitReplacePrompt");
    pop.appendChild(hdr);

    for (const s of slots) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "popover-item mit-slot-opt-btn";
      const badge = document.createElement("span");
      badge.className = "mit-rank-pill";
      badge.textContent = String(s.rank);
      const lbl = document.createElement("span");
      lbl.className = "mit-slot-opt-text";
      lbl.textContent = s.task ? `${t("mitReplaceSlotPrefix", s.rank)}: ${s.task.title}` : `MIT #${s.rank}`;
      btn.append(badge, lbl);
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        closeMitPopover();
        const res = await assignTaskToMitSlot(task.id, dateIso, s.rank, { onDone: opts.onDone });
        if (res) showToast(t("mitPinnedToast", s.rank));
      });
      pop.appendChild(btn);
    }
    positionNow();
  }

  function openMitPickerPopover(anchorEl, { dateIso = todayISO(), rank = 1, onDone = null } = {}) {
    if (!window.MyDay) return;
    closeAllPopovers();
    const { pop, positionNow } = mountFloatingMitPopover(anchorEl, "mit-picker-popover");

    const header = document.createElement("div");
    header.className = "mit-picker-header";
    header.textContent = t("mitPickerHeader", rank);
    pop.appendChild(header);

    const inputRow = document.createElement("div");
    inputRow.className = "mit-picker-input-row";
    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "mit-picker-input";
    inp.placeholder = t("mitPickerInputPlaceholder", rank);
    inp.setAttribute("aria-label", t("mitPickerInputPlaceholder", rank));

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "mit-picker-create-btn";
    addBtn.textContent = t("mitPickerCreateBtn");

    inputRow.append(inp, addBtn);
    pop.appendChild(inputRow);

    const listHost = document.createElement("div");
    listHost.className = "mit-picker-list";
    pop.appendChild(listHost);

    const candData = window.MyDay.buildMitCandidates({
      tasks: state.tasks,
      goals: state.goals,
      yearVision: getYearVisionForDate(dateIso),
      wheelReviews: state.wheelReviews,
      targetDate: dateIso,
      today: todayISO(),
      archivedListIds: getArchivedListIdsSet()
    });

    const goalById = new Map((state.goals || []).map((g) => [g.id, g]));

    const reasonLabel = (reason) => {
      if (reason === "must_win") return `🔥 ${t("mitReasonMustWin")}`;
      if (reason === "weekly_focus") return `🎯 ${t("mitReasonWeeklyFocus")}`;
      if (reason === "focus_area") return `★ ${t("mitReasonFocusArea")}`;
      if (reason === "scheduled") return `📅 ${t("mitReasonScheduled")}`;
      if (reason === "overdue") return `⏰ ${t("overdue")}`;
      if (reason === "urgent") return `⚡ ${t("mitReasonUrgent")}`;
      return "";
    };

    const submitNewMit = async () => {
      const raw = inp.value.trim();
      if (!raw) return;
      addBtn.disabled = true;
      closeMitPopover();
      const created = await createTaskWithSmartDefaults(raw, {
        mit_date: dateIso,
        mit_rank: rank,
        my_day_date: dateIso
      });
      if (created) {
        showToast(t("mitPinnedToast", rank));
        if (typeof onDone === "function") onDone(created);
        window.dispatchEvent(new CustomEvent("localtodo:mits-changed", { detail: { dateIso } }));
      }
    };

    addBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      submitNewMit();
    });

    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        submitNewMit();
      } else if (e.key === "Escape") {
        e.stopPropagation();
        closeMitPopover();
      }
    });

    const renderList = (queryStr = "") => {
      listHost.textContent = "";
      const q = queryStr.trim().toLowerCase();
      const matchFn = (tk) => !q || (tk.title || "").toLowerCase().includes(q);

      const renderGroup = (titleText, items, cap = 12) => {
        const matched = items.filter(matchFn).slice(0, cap);
        if (!matched.length) return 0;
        const gLbl = document.createElement("div");
        gLbl.className = "mit-picker-group-lbl";
        gLbl.textContent = titleText;
        listHost.appendChild(gLbl);

        for (const tk of matched) {
          const itemBtn = document.createElement("button");
          itemBtn.type = "button";
          itemBtn.className = "mit-picker-item";

          const titleSpan = document.createElement("span");
          titleSpan.className = "mit-picker-item-title";
          titleSpan.textContent = tk.title;

          const metaSpan = document.createElement("span");
          metaSpan.className = "mit-picker-item-meta";
          const rLbl = reasonLabel(candData.reasonsById[tk.id]);
          const gObj = tk.goal_id ? goalById.get(tk.goal_id) : null;
          const metaParts = [];
          if (rLbl) metaParts.push(rLbl);
          if (gObj) metaParts.push(`🎯 ${gObj.title}`);
          if (tk.scheduled_time) metaParts.push(`🕒 ${tk.scheduled_time}`);
          metaSpan.textContent = metaParts.join(" · ");

          itemBtn.append(titleSpan);
          if (metaParts.length) itemBtn.append(metaSpan);

          itemBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            closeMitPopover();
            const res = await assignTaskToMitSlot(tk.id, dateIso, rank, { onDone });
            if (res) showToast(t("mitPinnedToast", rank));
          });
          listHost.appendChild(itemBtn);
        }
        return matched.length;
      };

      let shown = 0;
      shown += renderGroup(t("mitGroupMustWin"), candData.mustWinFocus, q ? 20 : 8);
      shown += renderGroup(t("mitGroupScheduledUrgent"), candData.scheduledOrUrgent, q ? 20 : 8);
      if (q || shown < 5) {
        shown += renderGroup(t("mitGroupOther"), candData.otherTasks, q ? 20 : Math.max(4, 8 - shown));
      }

      if (shown === 0) {
        const empty = document.createElement("div");
        empty.className = "mit-picker-empty";
        empty.textContent = q ? t("mitPickerNoMatchEnter", queryStr.trim()) : t("mitPickerEmpty");
        listHost.appendChild(empty);
      }
      positionNow();
    };

    inp.addEventListener("input", () => renderList(inp.value));
    renderList("");
    requestAnimationFrame(() => {
      positionNow();
      inp.focus();
    });
  }

  function openTriageFocusPopover(task, anchorEl, today) {
    closeAllPopovers();
    const { pop, positionNow } = mountFloatingMitPopover(anchorEl, "triage-action-popover");
    const slots = window.MyDay.getMitSlotsForDate(state.tasks, today, getArchivedListIdsSet());
    const emptySlot = slots.find((s) => !s.task);

    const mitHdr = document.createElement("div");
    mitHdr.className = "ctx-section-label";
    mitHdr.textContent = t("triageFocusMitSection");
    pop.appendChild(mitHdr);

    if (emptySlot) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "popover-item";
      btn.textContent = `🎯 ${t("triagePinToMitSlot", emptySlot.rank)}`;
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        closeMitPopover();
        const res = await assignTaskToMitSlot(task.id, today, emptySlot.rank);
        if (res) showToast(t("mitPinnedToast", emptySlot.rank));
      });
      pop.appendChild(btn);
    } else {
      for (const s of slots) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "popover-item";
        btn.textContent = `🎯 ${t("mitReplaceSlotPrefix", s.rank)}: ${s.task ? s.task.title : ""}`;
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          closeMitPopover();
          const res = await assignTaskToMitSlot(task.id, today, s.rank);
          if (res) showToast(t("mitPinnedToast", s.rank));
        });
        pop.appendChild(btn);
      }
    }

    const activeGoals = (state.goals || []).filter((g) => g && g.status !== "archived" && g.status !== "deferred");
    if (activeGoals.length > 0) {
      const div = document.createElement("div");
      div.className = "popover-divider";
      pop.appendChild(div);

      const gHdr = document.createElement("div");
      gHdr.className = "ctx-section-label";
      gHdr.textContent = t("triageFocusGoalSection");
      pop.appendChild(gHdr);

      const gWrap = document.createElement("div");
      gWrap.className = "triage-goal-scroll";
      for (const g of activeGoals.slice(0, 12)) {
        const gb = document.createElement("button");
        gb.type = "button";
        gb.className = "popover-item";
        gb.textContent = `${g.icon || "🎯"} ${g.title}`;
        gb.addEventListener("click", async (e) => {
          e.stopPropagation();
          closeMitPopover();
          await updateTask(task.id, { goal_id: g.id });
          showToast(t("triageLinkedGoalToast", g.title));
        });
        gWrap.appendChild(gb);
      }
      pop.appendChild(gWrap);
    }

    positionNow();
  }

  function setTriagePopoverItem(btn, iconKey, label) {
    btn.textContent = "";
    const ic = document.createElement("span");
    ic.className = "triage-pop-ic";
    ic.setAttribute("aria-hidden", "true");
    setTrustedSvg(ic, iconKey);
    const lbl = document.createElement("span");
    lbl.className = "triage-pop-lbl";
    lbl.textContent = label;
    btn.append(ic, lbl);
  }

  function openTriageOpsPopover(task, anchorEl, today) {
    closeAllPopovers();
    const { pop, positionNow } = mountFloatingMitPopover(anchorEl, "triage-action-popover");

    const addTodayBtn = document.createElement("button");
    addTodayBtn.type = "button";
    addTodayBtn.className = "popover-item";
    setTriagePopoverItem(addTodayBtn, "sun", t("triageAddToOpsToday"));
    addTodayBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      closeMitPopover();
      await updateTask(task.id, { my_day_date: today });
      showToast(t("triageMovedOpsToast"));
    });

    const dismissBtn = document.createElement("button");
    dismissBtn.type = "button";
    dismissBtn.className = "popover-item";
    setTriagePopoverItem(dismissBtn, "checkMark", t("triageMarkHandledLater"));
    dismissBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeMitPopover();
      addTriagedTaskId(task.id);
      renderTasks();
      showToast(t("triageDismissedToast"));
    });

    pop.append(addTodayBtn, dismissBtn);
    positionNow();
  }

  function openTriageNoPopover(task, anchorEl, today) {
    closeAllPopovers();
    const { pop, positionNow } = mountFloatingMitPopover(anchorEl, "triage-action-popover");
    const nextMonday = addDaysISO(getMondayOfWeekISO(today), 7);

    const deferBtn = document.createElement("button");
    deferBtn.type = "button";
    deferBtn.className = "popover-item";
    setTriagePopoverItem(deferBtn, "calendar", `${t("triageDeferNextMonday")} (${formatCompactWeekdayDate(nextMonday)})`);
    deferBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      closeMitPopover();
      await updateTask(task.id, { start_date: nextMonday });
      showToast(t("triageDeferredToast", formatCompactWeekdayDate(nextMonday)));
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "popover-item danger";
    setTriagePopoverItem(delBtn, "trash", t("triageDeleteTask"));
    delBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      closeMitPopover();
      await deleteTask(task.id);
    });

    pop.append(deferBtn, delBtn);
    positionNow();
  }

  function createMitSlotCard(slot, today, goalById) {
    const card = document.createElement("div");
    const task = slot.task;

    if (!task) {
      card.className = "mit-slot-card is-empty";
      card.setAttribute("role", "button");
      card.tabIndex = 0;

      const rankBadge = document.createElement("span");
      rankBadge.className = "mit-rank-badge is-empty";
      rankBadge.textContent = String(slot.rank);

      const promptSpan = document.createElement("span");
      promptSpan.className = "mit-empty-prompt";
      promptSpan.textContent = t("mitEmptySlotPrompt", slot.rank);

      card.append(rankBadge, promptSpan);
      const triggerPick = (e) => {
        e.stopPropagation();
        openMitPickerPopover(card, { dateIso: today, rank: slot.rank });
      };
      card.addEventListener("click", triggerPick);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerPick(e);
        }
      });
      return card;
    }

    card.className =
      "mit-slot-card is-filled" +
      (task.completed ? " is-completed" : "") +
      (state.selectedTaskId === task.id ? " selected" : "");
    card.dataset.taskId = task.id;

    const rankBadge = document.createElement("span");
    rankBadge.className = "mit-rank-badge" + (task.completed ? " is-done" : "");
    rankBadge.textContent = String(slot.rank);

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = `task-checkbox mit-checkbox priority-${task.priority || "none"}` + (task.completed ? " checked" : "");
    checkBtn.setAttribute("aria-label", task.completed ? t("markIncompleteLabel") : t("markCompleteLabel"));
    checkBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTaskCompleted(task, checkBtn);
    });

    const body = document.createElement("div");
    body.className = "mit-card-body";

    const titleEl = document.createElement("div");
    titleEl.className = "mit-card-title";
    titleEl.textContent = task.title;
    body.appendChild(titleEl);

    const pills = [];
    const goalObj = task.goal_id ? goalById.get(task.goal_id) : null;
    if (goalObj) {
      pills.push({ icon: "target", text: goalObj.title, cls: "is-goal" });
      if (goalObj.area) {
        const aLbl = getGoalAreaLabel(goalObj.area);
        if (aLbl) pills.push({ text: `★ ${aLbl}`, cls: "is-area" });
      }
    }
    if (task.scheduled_time || task.duration_minutes) {
      const parts = [];
      if (task.scheduled_time) parts.push(task.scheduled_time);
      if (task.duration_minutes) parts.push(I18n.formatDuration(task.duration_minutes, state.lang));
      pills.push({ icon: "clock", text: parts.join(" · "), cls: "is-time" });
    }
    if (Array.isArray(task.steps) && task.steps.length > 0) {
      const doneSteps = task.steps.filter((s) => s.completed).length;
      pills.push({ text: `${doneSteps}/${task.steps.length} ${t("stepsUnitShort")}`, cls: "is-steps" });
    }
    if (pills.length > 0) {
      const pillRow = document.createElement("div");
      pillRow.className = "mit-card-pills";
      for (const p of pills) {
        const sp = document.createElement("span");
        sp.className = `mit-pill ${p.cls}`;
        if (p.icon) setIconLabel(sp, p.icon, p.text);
        else sp.textContent = p.text;
        pillRow.appendChild(sp);
      }
      body.appendChild(pillRow);
    }

    const actions = document.createElement("div");
    actions.className = "mit-card-actions";

    const switchBtn = document.createElement("button");
    switchBtn.type = "button";
    switchBtn.className = "mit-act-btn";
    switchBtn.textContent = "⇅";
    switchBtn.title = t("mitSwitchSlotTitle");
    switchBtn.setAttribute("aria-label", t("mitSwitchSlotTitle"));
    switchBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openMitSlotSwitchPopover(task, switchBtn, today);
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "mit-act-btn danger";
    removeBtn.textContent = "×";
    removeBtn.title = t("mitRemoveBtn");
    removeBtn.setAttribute("aria-label", t("mitRemoveBtn"));
    removeBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await removeTaskFromMit(task.id, today);
      showToast(t("mitRemovedToast"));
    });

    actions.append(switchBtn, removeBtn);

    card.append(rankBadge, checkBtn, body, actions);
    card.addEventListener("click", () => selectTask(task.id));
    card.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      openContextMenu(e.clientX, e.clientY, task);
    });

    return card;
  }

  function renderMyDayTwoTierView() {
    const today = todayISO();
    const hiddenSet = getMyDayHiddenSet(today);
    const archivedIds = getArchivedListIdsSet();
    const summary = window.MyDay.computeMyDaySummary(state.tasks, today, hiddenSet, archivedIds);
    const goalById = new Map((state.goals || []).map((g) => [g.id, g]));

    const overdueItems = sortTasks(summary.overdueTasks);
    const todayItems = sortTasks(summary.todayTasks);
    const completedOps = sortTasks(summary.completedTasks);
    const triageTasks = window.MyDay.getTriageTasks(
      state.tasks,
      today,
      getTriagedTaskIdsSet(),
      archivedIds
    );

    const allThreeDone = summary.mitTotalCount === 3 && summary.mitCompletedCount === 3;
    // Tier 1: 3 MITs Section
    const mitsSec = document.createElement("section");
    mitsSec.className = "myday-mits-section" + (state.mitFocusMode ? " is-focus-mode" : "") + (allThreeDone ? " is-all-done" : "");

    const mitsHeader = document.createElement("div");
    mitsHeader.className = "myday-mits-header";

    const headerLeft = document.createElement("div");
    headerLeft.className = "myday-mits-title-wrap";

    const titleH = document.createElement("h2");
    titleH.className = "myday-mits-title";
    setIconLabel(titleH, "target", t("mitSectionTitle"));

    const progBadge = document.createElement("span");
    progBadge.className = "myday-mits-badge" + (allThreeDone ? " is-all-done is-full" : (summary.mitTotalCount === 3 ? " is-full" : ""));
    progBadge.textContent = `${summary.mitCompletedCount}/3`;

    headerLeft.append(titleH, progBadge);

    const focusToggle = document.createElement("button");
    focusToggle.type = "button";
    focusToggle.className = "mit-focus-toggle-btn" + (state.mitFocusMode ? " active" : "");
    focusToggle.setAttribute("aria-pressed", String(state.mitFocusMode));
    focusToggle.textContent = t("mitFocusToggleBtn");
    focusToggle.title = t("mitFocusToggleTitle");
    focusToggle.addEventListener("click", () => {
      state.mitFocusMode = !state.mitFocusMode;
      localStorage.setItem("personalOS.mitFocusMode", state.mitFocusMode ? "1" : "0");
      renderTasks();
    });

    mitsHeader.append(headerLeft, focusToggle);
    mitsSec.appendChild(mitsHeader);

    const slotsGrid = document.createElement("div");
    slotsGrid.className = "myday-mits-slots";
    for (const slot of summary.mitSlots) {
      slotsGrid.appendChild(createMitSlotCard(slot, today, goalById));
    }
    mitsSec.appendChild(slotsGrid);
    els.tasksContainer.appendChild(mitsSec);

    const hiddenOpsCount = overdueItems.length + todayItems.length + triageTasks.length;
    if (state.mitFocusMode) {
      const banner = document.createElement("div");
      banner.className = "mit-focus-banner";
      const txt = document.createElement("span");
      txt.textContent = t("mitFocusHiddenBanner", hiddenOpsCount);
      const showBtn = document.createElement("button");
      showBtn.type = "button";
      showBtn.className = "mit-focus-restore-btn";
      showBtn.textContent = t("mitFocusRestoreBtn");
      showBtn.addEventListener("click", () => {
        state.mitFocusMode = false;
        localStorage.setItem("personalOS.mitFocusMode", "0");
        renderTasks();
      });
      banner.append(txt, showBtn);
      els.tasksContainer.appendChild(banner);
      return;
    }

    // Tier 2A: Triage Yes/No Strip
    if (triageTasks.length > 0) {
      const det = document.createElement("details");
      det.className = "myday-triage-strip";
      if (state.triageOpen) det.open = true;
      det.addEventListener("toggle", () => {
        state.triageOpen = det.open;
      });

      const sumEl = document.createElement("summary");
      sumEl.className = "myday-triage-summary";

      const sumLeft = document.createElement("span");
      sumLeft.className = "myday-triage-summary-text";
      setIconLabel(sumLeft, "inbox", t("triageSummaryLabel", triageTasks.length));

      const reviewToggle = document.createElement("span");
      reviewToggle.className = "myday-triage-review-btn";
      reviewToggle.setAttribute("aria-hidden", "true");
      const reviewLbl = document.createElement("span");
      reviewLbl.textContent = t("triageReviewBtn", triageTasks.length);
      const reviewChev = document.createElement("span");
      reviewChev.className = "myday-triage-chev";
      reviewChev.innerHTML = ICONS.chevronDown;
      reviewToggle.append(reviewLbl, reviewChev);

      sumEl.append(sumLeft, reviewToggle);
      det.appendChild(sumEl);

      // Slim Compass reminder strip inside expanded Triage (North Star + 3 Focus Areas)
      const yrKey = String(new Date().getFullYear());
      const yrVision = (state.yearVisions && state.yearVisions[yrKey]) || null;
      const nsText = yrVision && yrVision.north_star ? String(yrVision.north_star).trim() : "";
      const focusAreaIds = yrVision && Array.isArray(yrVision.focus_areas) ? yrVision.focus_areas.slice(0, 3) : [];

      const compassBar = document.createElement("div");
      compassBar.className = "myday-triage-compass-bar";

      const compassIconBtn = document.createElement("button");
      compassIconBtn.type = "button";
      compassIconBtn.className = "myday-triage-compass-icon-btn";
      compassIconBtn.title = t("lcCompassBtnTitle");
      compassIconBtn.setAttribute("aria-label", t("lcCompassBtnTitle"));
      setTrustedSvg(compassIconBtn, "compass");
      compassIconBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (window.LifeCanvas && typeof window.LifeCanvas.toggleCompassPopover === "function") {
          window.LifeCanvas.toggleCompassPopover(compassIconBtn);
        } else {
          $("btn-life-compass")?.click();
        }
      });

      const compassText = document.createElement("div");
      compassText.className = "myday-triage-compass-text";
      if (nsText || focusAreaIds.length > 0) {
        if (nsText) {
          const nsSpan = document.createElement("span");
          nsSpan.className = "myday-triage-ns";
          nsSpan.textContent = nsText;
          compassText.appendChild(nsSpan);
        }
        if (focusAreaIds.length > 0) {
          const faWrap = document.createElement("span");
          faWrap.className = "myday-triage-focus-areas";
          for (const aid of focusAreaIds) {
            const chip = document.createElement("span");
            chip.className = "myday-triage-focus-chip";
            chip.textContent = getGoalAreaLabel(aid) || aid;
            faWrap.appendChild(chip);
          }
          compassText.appendChild(faWrap);
        }
      } else {
        const emptySpan = document.createElement("span");
        emptySpan.className = "myday-triage-compass-empty";
        emptySpan.textContent = t("triageCompassEmptyHint");
        compassText.appendChild(emptySpan);
      }

      compassBar.append(compassIconBtn, compassText);
      det.appendChild(compassBar);

      const triageList = document.createElement("div");
      triageList.className = "myday-triage-list";
      for (const tTask of triageTasks) {
        const row = document.createElement("div");
        row.className = "myday-triage-row";

        const titleBtn = document.createElement("button");
        titleBtn.type = "button";
        titleBtn.className = "myday-triage-task-title";
        titleBtn.textContent = tTask.title;
        titleBtn.addEventListener("click", () => selectTask(tTask.id));

        const actWrap = document.createElement("div");
        actWrap.className = "myday-triage-actions";

        const btnFocus = document.createElement("button");
        btnFocus.type = "button";
        btnFocus.className = "triage-dec-btn is-focus";
        setIconLabel(btnFocus, "target", t("triageBtnFocus"));
        btnFocus.addEventListener("click", (e) => {
          e.stopPropagation();
          openTriageFocusPopover(tTask, btnFocus, today);
        });

        const btnOps = document.createElement("button");
        btnOps.type = "button";
        btnOps.className = "triage-dec-btn is-ops";
        setIconLabel(btnOps, "sliders", t("triageBtnOps"));
        btnOps.addEventListener("click", (e) => {
          e.stopPropagation();
          openTriageOpsPopover(tTask, btnOps, today);
        });

        const btnNo = document.createElement("button");
        btnNo.type = "button";
        btnNo.className = "triage-dec-btn is-no";
        setIconLabel(btnNo, "close", t("triageBtnNo"));
        btnNo.addEventListener("click", (e) => {
          e.stopPropagation();
          openTriageNoPopover(tTask, btnNo, today);
        });

        actWrap.append(btnFocus, btnOps, btnNo);
        row.append(titleBtn, actWrap);
        triageList.appendChild(row);
      }

      det.appendChild(triageList);
      els.tasksContainer.appendChild(det);
    }

    // Tier 2B: Operations Section (Overdue + Today Ops + Completed non-MIT)
    const opsSec = document.createElement("section");
    opsSec.className = "myday-ops-section";

    if (overdueItems.length > 0) {
      const reschedBtn = document.createElement("button");
      reschedBtn.type = "button";
      reschedBtn.className = "overdue-reschedule-btn";
      reschedBtn.textContent = t("ctxRescheduleBtn");
      reschedBtn.title = t("ctxRescheduleTitle");
      reschedBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openReschedulePopover(reschedBtn, overdueItems);
      });
      opsSec.appendChild(
        renderCollapsibleSection(
          t("overdue"),
          overdueItems,
          state.collapsedMyDayOverdue,
          () => {
            state.collapsedMyDayOverdue = !state.collapsedMyDayOverdue;
            renderTasks();
          },
          "overdue-header",
          reschedBtn
        )
      );
    }

    if (todayItems.length > 0) {
      const opsLbl = document.createElement("div");
      opsLbl.className = "my-day-section-label myday-ops-label";
      setIconLabel(opsLbl, "sliders", `${t("myDayOpsSection")} (${todayItems.length})`);
      opsSec.appendChild(opsLbl);

      const activeGroup = document.createElement("div");
      activeGroup.className = "task-group-list myday-ops-list";
      for (const task of todayItems) {
        activeGroup.appendChild(createTaskRowElement(task));
      }
      opsSec.appendChild(activeGroup);
    } else if (overdueItems.length === 0 && summary.mitTotalCount === 0 && completedOps.length === 0) {
      const hint = document.createElement("div");
      hint.className = "myday-ops-calm-hint";
      hint.textContent = t("myDayOpsCalmHint");
      opsSec.appendChild(hint);
    }

    if (completedOps.length > 0) {
      opsSec.appendChild(
        renderCollapsibleSection(
          t("completedSection"),
          completedOps,
          state.completedCollapsed,
          () => {
            state.completedCollapsed = !state.completedCollapsed;
            renderTasks();
          }
        )
      );
    }

    if (opsSec.childNodes.length > 0) {
      els.tasksContainer.appendChild(opsSec);
    }
  }

  // Rendering: Board View (Kanban)
  function renderBoardView(filtered) {
    const toolbar = document.createElement("div");
    toolbar.className = "view-toolbar";

    const groupCtrl = document.createElement("div");
    groupCtrl.className = "toolbar-group";

    const isCustomList = state.activeView.startsWith("list:");
    if (!isCustomList && !state.searchQuery.trim()) {
      const btnStatus = document.createElement("button");
      btnStatus.type = "button";
      btnStatus.className = "toolbar-btn" + (state.boardGroupBy === "status" ? " active" : "");
      btnStatus.textContent = t("boardGroupStatus");
      btnStatus.addEventListener("click", () => {
        state.boardGroupBy = "status";
        localStorage.setItem("localTodo.boardGroup", "status");
        renderTasks();
      });

      const btnList = document.createElement("button");
      btnList.type = "button";
      btnList.className = "toolbar-btn" + (state.boardGroupBy === "list" ? " active" : "");
      btnList.textContent = t("boardGroupList");
      btnList.addEventListener("click", () => {
        state.boardGroupBy = "list";
        localStorage.setItem("localTodo.boardGroup", "list");
        renderTasks();
      });

      groupCtrl.append(btnStatus, btnList);
    }

    toolbar.appendChild(groupCtrl);
    els.tasksContainer.appendChild(toolbar);

    const groupMode = (isCustomList || state.searchQuery.trim()) ? "status" : state.boardGroupBy;
    let columns = [];

    if (groupMode === "list") {
      columns.push({
        key: "__tasks__",
        title: `📥 ${t("smartTasks")}`,
        dotClass: "todo",
        accentColor: getListVisualColor(null),
        patchOnDrop: { list_id: null },
        defaultCreate: { list_id: null },
        items: sortTasks(filtered.filter((task) => task.list_id === null))
      });
      for (const lst of getActiveLists()) {
        columns.push({
          key: lst.id,
          title: `${lst.icon || "☰"} ${lst.name}`,
          dotClass: "in_progress",
          accentColor: getListVisualColor(lst.id),
          patchOnDrop: { list_id: lst.id },
          defaultCreate: { list_id: lst.id },
          items: sortTasks(filtered.filter((task) => task.list_id === lst.id))
        });
      }
    } else {
      columns = [
        {
          key: "todo",
          title: t("colTodo"),
          dotClass: "todo",
          accentColor: "#5b8def",
          patchOnDrop: { status: "todo" },
          defaultCreate: { status: "todo" },
          items: sortTasks(filtered.filter((task) => getTaskStatus(task) === "todo"))
        },
        {
          key: "in_progress",
          title: t("colInProgress"),
          dotClass: "in_progress",
          accentColor: "#e59a24",
          patchOnDrop: { status: "in_progress" },
          defaultCreate: { status: "in_progress" },
          items: sortTasks(filtered.filter((task) => getTaskStatus(task) === "in_progress"))
        },
        {
          key: "done",
          title: t("colDone"),
          dotClass: "done",
          accentColor: "#2ea86b",
          patchOnDrop: { status: "done" },
          defaultCreate: { status: "done" },
          items: sortTasks(filtered.filter((task) => getTaskStatus(task) === "done"))
        }
      ];
    }

    const wrapper = document.createElement("div");
    wrapper.className = "board-wrapper" + (groupMode === "status" ? " board-by-status" : "");

    for (const col of columns) {
      const colEl = document.createElement("div");
      colEl.className = "board-column";
      colEl.dataset.colKey = col.key;
      if (col.accentColor) {
        colEl.style.setProperty("--board-col-accent", col.accentColor);
      }

      colEl.addEventListener("dragover", (e) => {
        e.preventDefault();
        colEl.classList.add("drag-over");
      });
      colEl.addEventListener("dragleave", (e) => {
        if (!colEl.contains(e.relatedTarget)) colEl.classList.remove("drag-over");
      });
      colEl.addEventListener("drop", async (e) => {
        e.preventDefault();
        colEl.classList.remove("drag-over");
        const taskId = e.dataTransfer.getData("text/plain");
        if (!taskId) return;
        const task = getTaskById(taskId);
        if (!task) return;
        if (col.patchOnDrop.status === "done" && !task.completed) playCompleteSound();
        await updateTask(taskId, col.patchOnDrop);
      });

      const header = document.createElement("div");
      header.className = "board-col-header";

      const titleWrap = document.createElement("div");
      titleWrap.className = "board-col-title-wrap";
      const dot = document.createElement("span");
      dot.className = `col-dot ${col.dotClass}`;
      const titleSpan = document.createElement("span");
      titleSpan.textContent = col.title;
      titleWrap.append(dot, titleSpan);

      const countSpan = document.createElement("span");
      countSpan.className = "board-col-count";
      countSpan.textContent = String(col.items.length);

      header.append(titleWrap, countSpan);

      const cardsWrap = document.createElement("div");
      cardsWrap.className = "board-col-cards";

      if (col.items.length === 0) {
        const emptyHint = document.createElement("div");
        emptyHint.className = "board-empty-hint";
        emptyHint.textContent = t("boardEmptyCol");
        cardsWrap.appendChild(emptyHint);
      } else {
        for (const task of col.items) {
          cardsWrap.appendChild(createBoardCard(task));
        }
      }

      const addForm = document.createElement("form");
      addForm.className = "board-add-form";
      const addInput = document.createElement("input");
      addInput.type = "text";
      addInput.className = "board-add-input";
      addInput.placeholder = t("boardAddPlaceholder");
      addForm.appendChild(addInput);

      addForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const raw = addInput.value.trim();
        if (!raw) return;
        addInput.value = "";
        await createTaskWithSmartDefaults(raw, col.defaultCreate);
      });

      colEl.append(header, cardsWrap, addForm);
      wrapper.appendChild(colEl);
    }

    els.tasksContainer.appendChild(wrapper);
  }

  function createBoardCard(task) {
    const card = document.createElement("div");
    card.className = "board-card";
    if (task.priority && task.priority !== "none") card.classList.add(`prio-${task.priority}`);
    if (task.completed) card.classList.add("completed");
    if (state.selectedTaskId === task.id) card.classList.add("selected");
    if (state.justCreatedTaskId === task.id) card.classList.add("anim-task-enter");
    card.draggable = true;

    card.addEventListener("dragstart", (e) => {
      state.draggingTaskId = task.id;
      e.dataTransfer.setData("application/x-localtodo-task", task.id);
      e.dataTransfer.setData("text/plain", task.id);
      e.dataTransfer.effectAllowed = "move";
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => {
      state.draggingTaskId = null;
      card.classList.remove("dragging");
      document.querySelectorAll(".drop-as-step").forEach((el) => el.classList.remove("drop-as-step"));
    });
    card.addEventListener("dragover", (e) => {
      if (!state.draggingTaskId || state.draggingTaskId === task.id) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "move";
      card.dataset.dropHint = t("dropAsStepHint");
      card.classList.add("drop-as-step");
    });
    card.addEventListener("dragleave", (e) => {
      if (!card.contains(e.relatedTarget)) {
        card.classList.remove("drop-as-step");
      }
    });
    card.addEventListener("drop", async (e) => {
      const sourceId = e.dataTransfer.getData("application/x-localtodo-task") || state.draggingTaskId;
      card.classList.remove("drop-as-step");
      if (!sourceId || sourceId === task.id) return;
      e.preventDefault();
      e.stopPropagation();
      state.draggingTaskId = null;
      await absorbTaskAsStep(sourceId, task.id);
    });

    const top = document.createElement("div");
    top.className = "board-card-top";

    const cb = document.createElement("button");
    cb.type = "button";
    cb.className = `task-checkbox priority-${task.priority || "none"}` + (task.completed ? " checked" : "");
    cb.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTaskCompleted(task, cb);
    });

    const title = document.createElement("div");
    title.className = "board-card-title";
    title.textContent = task.title;

    const star = document.createElement("button");
    star.type = "button";
    star.className = "star-btn" + (task.important ? " starred" : "") + (state.justStarredTaskId === task.id ? " anim-star-pop" : "");
    star.textContent = task.important ? "★" : "☆";
    star.style.fontSize = "16px";
    star.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTaskImportant(task);
    });

    top.append(cb, title, star);
    card.appendChild(top);

    const meta = buildTaskMetaItems(task, true).filter(
      (m) => !m.text.startsWith("◑ ") && !m.text.startsWith("📝 ")
    );

    if (meta.length > 0) {
      const metaEl = document.createElement("div");
      metaEl.className = "board-card-meta";
      for (const m of meta) {
        const span = document.createElement("span");
        span.className = "meta-chip" + (m.cls ? ` ${m.cls}` : "");
        setChipContent(span, m.text, m.icon, { title: m.title, ellipsis: m.ellipsis, listIcon: m.listIcon });
        metaEl.appendChild(span);
      }
      card.appendChild(metaEl);
    }

    card.addEventListener("click", () => selectTask(task.id));
    card.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      openContextMenu(e.clientX, e.clientY, task);
    });

    return card;
  }

  // =========================================================================
  // EXTERNAL CALENDARS (Google Calendar 1-way iCal .ics Sync)
  // =========================================================================

  function getThemeHex(themeId) {
    return (LIST_THEMES.find((c) => c.id === themeId) || {}).color || "#2564cf";
  }

  async function loadExternalCalendars() {
    try {
      const res = await apiRequest("/api/calendars");
      state.externalCalendars = res.calendars || [];
      renderExternalCalendarsSettings();
    } catch (_) {}
  }

  let externalEventsReqSeq = 0;

  async function loadExternalEventsForRange(startISO, endISO, force = false) {
    const enabledCount = (state.externalCalendars || []).filter((c) => c.enabled).length;
    if (enabledCount === 0) {
      externalEventsReqSeq++;
      state.externalEvents = [];
      state.externalEventsRange = "";
      state.externalEventsLoadingRange = "";
      state.externalEventsLoading = false;
      return;
    }
    const rangeKey = `${startISO}|${endISO}`;
    if (!force && state.externalEventsRange === rangeKey) return;
    if (!force && state.externalEventsLoadingRange === rangeKey) return;
    const reqId = ++externalEventsReqSeq;
    state.externalEventsLoadingRange = rangeKey;
    state.externalEventsLoading = true;
    try {
      const res = await apiRequest(`/api/calendar-events?start=${encodeURIComponent(startISO)}&end=${encodeURIComponent(endISO)}`);
      if (reqId !== externalEventsReqSeq) return;
      state.externalEvents = res.events || [];
      state.externalEventsRange = rangeKey;
      state.externalEventsLoadingRange = "";
      state.externalEventsLoading = false;
      if (getViewMode() === "calendar") {
        renderTasks();
      }
      window.dispatchEvent(new CustomEvent("localtodo:external-events-loaded", { detail: { rangeKey, startISO, endISO } }));
    } catch (_) {
      if (reqId === externalEventsReqSeq) {
        state.externalEventsLoadingRange = "";
        state.externalEventsLoading = false;
      }
    }
  }

  async function syncAllExternalCalendars(btnEl = null) {
    const labelSpan = btnEl ? btnEl.querySelector("span:last-child") : null;
    const prevText = labelSpan ? labelSpan.textContent : (btnEl ? btnEl.textContent : "");
    if (btnEl) {
      btnEl.disabled = true;
      if (labelSpan) labelSpan.textContent = t("calSyncing");
      else btnEl.textContent = t("calSyncing");
    }
    try {
      const res = await apiRequest("/api/calendars/sync-all", { method: "POST", body: JSON.stringify({}) });
      state.externalCalendars = res.calendars || [];
      state.externalEventsRange = "";
      renderExternalCalendarsSettings();
      showToast(t("calSyncedToast", res.synced || 0));
      renderHeader();
      renderTasks();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        if (labelSpan) labelSpan.textContent = prevText || t("calSyncBtn").replace(/^↻\s*/, "");
        else btnEl.textContent = prevText || t("calSyncBtn");
      }
    }
  }

  function renderExternalCalendarsSettings() {
    if (!els.extCalList) return;
    if (els.extCalAddForm) {
      els.extCalAddForm.classList.remove("hidden");
    }
    if (els.extCalHint) {
      els.extCalHint.textContent = isCloudMode()
        ? t("cloudSecretManagedCalHint")
        : (isStaticMode() ? t("extCalHintStatic") : t("extCalHint"));
    }
    els.extCalList.textContent = "";
    const cals = state.externalCalendars || [];
    if (cals.length === 0) {
      const emp = document.createElement("div");
      emp.className = "muted-small";
      emp.style.padding = "4px 2px";
      emp.textContent = t("extCalEmpty");
      els.extCalList.appendChild(emp);
      return;
    }
    for (const cal of cals) {
      const row = document.createElement("div");
      row.className = "ext-cal-row";
      const dot = document.createElement("span");
      dot.className = "fsp-color-dot";
      dot.style.background = getThemeHex(cal.color);

      const info = document.createElement("div");
      info.className = "ext-cal-info";
      const titleLine = document.createElement("div");
      titleLine.className = "ext-cal-name";
      titleLine.textContent = cal.name;
      const meta = document.createElement("div");
      meta.className = "muted-small";
      if (cal.last_error) {
        meta.style.color = "var(--danger)";
        meta.textContent = `⚠ ${cal.last_error}`;
      } else {
        const syncedStr = cal.last_synced_at
          ? new Date(cal.last_synced_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "—";
        meta.textContent = `${t("extCalEventsCount", cal.event_count || 0)} · ${syncedStr}`;
      }
      info.append(titleLine, meta);

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.role = "switch";
      toggleBtn.setAttribute("aria-checked", String(cal.enabled));
      toggleBtn.className = "fluent-switch" + (cal.enabled ? " active" : "");
      const thumb = document.createElement("span");
      thumb.className = "fluent-switch-thumb";
      toggleBtn.appendChild(thumb);
      toggleBtn.addEventListener("click", async () => {
        try {
          const updated = await apiRequest(`/api/calendars/${cal.id}`, {
            method: "PATCH",
            body: JSON.stringify({ enabled: !cal.enabled })
          });
          const idx = state.externalCalendars.findIndex((x) => x.id === cal.id);
          if (idx !== -1) state.externalCalendars[idx] = updated;
          state.externalEventsRange = "";
          renderExternalCalendarsSettings();
          renderTasks();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const syncBtn = document.createElement("button");
      syncBtn.type = "button";
      syncBtn.className = "icon-btn";
      syncBtn.title = t("calSyncBtn");
      syncBtn.textContent = "↻";
      syncBtn.addEventListener("click", async () => {
        syncBtn.disabled = true;
        try {
          const updated = await apiRequest(`/api/calendars/${cal.id}/sync`, { method: "POST", body: JSON.stringify({}) });
          const idx = state.externalCalendars.findIndex((x) => x.id === cal.id);
          if (idx !== -1) state.externalCalendars[idx] = updated;
          state.externalEventsRange = "";
          renderExternalCalendarsSettings();
          renderTasks();
        } catch (err) {
          showToast(err.message, true);
        } finally {
          syncBtn.disabled = false;
        }
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-btn danger-icon-btn";
      setTrustedSvg(delBtn, "trash");
      delBtn.addEventListener("click", async () => {
        if (!window.confirm(t("extCalDeleteConfirm", cal.name))) return;
        try {
          await apiRequest(`/api/calendars/${cal.id}`, { method: "DELETE" });
          state.externalCalendars = state.externalCalendars.filter((x) => x.id !== cal.id);
          state.externalEventsRange = "";
          renderExternalCalendarsSettings();
          renderTasks();
          showToast(t("extCalDeletedToast", cal.name));
        } catch (err) {
          showToast(err.message, true);
        }
      });

      if (cal.managed_via_secret_manager) {
        row.append(dot, info, syncBtn, toggleBtn);
      } else {
        row.append(dot, info, syncBtn, toggleBtn, delBtn);
      }
      els.extCalList.appendChild(row);
    }
  }

  function timeToMinutes(hhmm) {
    if (!hhmm || typeof hhmm !== "string" || !hhmm.includes(":")) return null;
    const [h, m] = hhmm.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  }

  function minutesToHHMM(total) {
    const clamped = Math.max(0, Math.min(23 * 60 + 45, total));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  // Google Calendar-style overlap column solver for timed blocks in a single day
  function layoutTimedBlocks(items) {
    if (!items.length) return [];
    const sorted = [...items].sort((a, b) => a.startMin - b.startMin || (b.endMin - b.startMin) - (a.endMin - a.startMin));
    const clusters = [];
    let curCluster = [];
    let curMaxEnd = -1;
    for (const item of sorted) {
      if (curCluster.length === 0 || item.startMin < curMaxEnd) {
        curCluster.push(item);
        curMaxEnd = Math.max(curMaxEnd, item.endMin);
      } else {
        clusters.push(curCluster);
        curCluster = [item];
        curMaxEnd = item.endMin;
      }
    }
    if (curCluster.length) clusters.push(curCluster);

    const out = [];
    for (const cluster of clusters) {
      const colEnds = [];
      for (const item of cluster) {
        let placed = -1;
        for (let c = 0; c < colEnds.length; c++) {
          if (colEnds[c] <= item.startMin) {
            placed = c;
            break;
          }
        }
        if (placed === -1) {
          placed = colEnds.length;
          colEnds.push(item.endMin);
        } else {
          colEnds[placed] = item.endMin;
        }
        item._col = placed;
      }
      const totalCols = colEnds.length;
      for (const item of cluster) {
        out.push({ ...item, col: item._col, cols: totalCols });
      }
    }
    return out;
  }

  function isCalendarViewActive() {
    const isSpecial = !state.searchQuery.trim() && (state.activeView === "weekly-report" || state.activeView === "goals");
    return !isSpecial && getViewMode() === "calendar";
  }

  function isCalendarTimeGridActive() {
    return isCalendarViewActive() && (state.calendarMode === "day" || state.calendarMode === "week");
  }

  function formatCalendarTaskTitle(task) {
    if (!task || !task.title) return "";
    if (!state.calHideListPrefix || !task.list_id) return task.title;
    const m = task.title.match(/^\s*\[([^\]]+)\]\s*(.+)$/);
    if (!m) return task.title;
    const lst = getListById(task.list_id);
    if (!lst || !lst.name) return task.title;
    const norm = (s) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
    const prefix = norm(m[1]);
    const listName = norm(lst.name);
    if (prefix && listName && (listName === prefix || listName.includes(prefix) || prefix.includes(listName))) {
      return m[2].trim() || task.title;
    }
    return task.title;
  }

  function openAiParseModalFlow() {
    closeAllPopovers();
    state.aiParsedTasks = [];
    if (els.aiParseStatus) els.aiParseStatus.textContent = "";
    if (els.aiParseTextarea && els.addTaskInput.value.trim() && !els.aiParseTextarea.value.trim()) {
      els.aiParseTextarea.value = els.addTaskInput.value.trim();
    }
    renderAiParsedTasks();
    if (els.aiParseModal) {
      els.aiParseModal.classList.remove("hidden");
      if (els.aiParseTextarea) els.aiParseTextarea.focus();
    }
  }

  function getCalendarTitleInfo() {
    if (!state.calendarCursor) state.calendarCursor = todayISO();
    const cursorDt = parseISODate(state.calendarCursor);
    if (state.calendarMode === "day") {
      return {
        label: I18n.formatCalendarDayTitle(state.calendarCursor, state.lang),
        tooltip: I18n.formatCalendarDayTitle(state.calendarCursor, state.lang)
      };
    }
    if (state.calendarMode === "week") {
      const monday = getMondayOfWeekISO(state.calendarCursor);
      const sunday = addDaysISO(monday, 6);
      return {
        label: I18n.formatCalendarWeekRange(monday, sunday, state.lang),
        tooltip: `${I18n.formatCalendarDayTitle(monday, state.lang)} – ${I18n.formatCalendarDayTitle(sunday, state.lang)}`
      };
    }
    const mLabel = I18n.formatMonthYear(cursorDt.getFullYear(), cursorDt.getMonth(), state.lang);
    return { label: mLabel, tooltip: mLabel };
  }

  function attachInlineNlpBehavior({ inputEl, backdropEl, acEl, previewEl, onSubmit }) {
    if (!inputEl) return;
    let acState = { open: false, items: [], index: 0, hashStart: -1, hashEnd: -1 };

    const closeAc = () => {
      acState = { open: false, items: [], index: 0, hashStart: -1, hashEnd: -1 };
      if (acEl) {
        acEl.classList.add("hidden");
        acEl.textContent = "";
      }
    };

    const renderBackdrop = (rawVal, spans) => {
      if (!backdropEl) return;
      if (!state.nlpEnabled || !rawVal || !spans || spans.length === 0) {
        backdropEl.textContent = "";
        return;
      }
      backdropEl.textContent = "";
      let cursor = 0;
      for (const sp of spans) {
        if (sp.start > cursor) {
          backdropEl.appendChild(document.createTextNode(rawVal.slice(cursor, sp.start)));
        }
        const mark = document.createElement("mark");
        let extraCls = `nlp-hl-${sp.kind}`;
        if (sp.kind === "priority" && sp.priority === "high") extraCls += " nlp-hl-prio-high";
        mark.className = `nlp-hl ${extraCls}`;
        mark.textContent = rawVal.slice(sp.start, sp.end);
        backdropEl.appendChild(mark);
        cursor = Math.max(cursor, sp.end);
      }
      if (cursor < rawVal.length) {
        backdropEl.appendChild(document.createTextNode(rawVal.slice(cursor)));
      }
      backdropEl.scrollLeft = inputEl.scrollLeft;
    };

    const renderPreview = (rawVal) => {
      if (!state.nlpEnabled || !rawVal.trim()) {
        renderBackdrop("", []);
        if (previewEl) {
          previewEl.classList.add("hidden");
          previewEl.textContent = "";
        }
        return;
      }
      const parsed = NLP.parse(rawVal, { lists: getActiveLists(), todayISO: todayISO() });
      renderBackdrop(rawVal, parsed.spans);
      if (!previewEl) return;

      const chips = [];
      if (parsed.recurrence) {
        chips.push({ text: `🔁 ${NLP.formatRecurrence(parsed.recurrence, state.lang)}`, cls: "recurrence" });
      } else if (parsed.startDate && parsed.endDate && parsed.startDate !== parsed.endDate) {
        chips.push({ text: `📅 ${I18n.formatDateRange(parsed.startDate, parsed.endDate, state.lang)}`, cls: "" });
      } else if (parsed.endDate || parsed.startDate) {
        chips.push({ text: `📅 ${I18n.formatDueDate(parsed.endDate || parsed.startDate, state.lang)}`, cls: "" });
      }
      if (parsed.time) chips.push({ text: `🕐 ${parsed.time}`, cls: "reminder" });
      if (parsed.durationMinutes) chips.push({ text: `⏱ ${I18n.formatDuration(parsed.durationMinutes, state.lang)}`, cls: "duration" });
      if (parsed.deadline) chips.push({ text: `⏳ ${I18n.formatDueDate(parsed.deadline, state.lang)}`, cls: "deadline" });
      if (parsed.priority && parsed.priority !== "none") {
        const pMap = { high: t("priorityHigh"), medium: t("priorityMedium"), low: t("priorityLow") };
        chips.push({ text: `⚑ ${pMap[parsed.priority] || parsed.priority}`, cls: `priority-${parsed.priority}` });
      }
      if (parsed.listId !== undefined) {
        const lst = parsed.listId ? getListById(parsed.listId) : null;
        chips.push({ text: lst ? `${lst.icon || "☰"} ${lst.name}` : `🏠 ${t("smartTasks")}`, cls: "list" });
      }

      previewEl.textContent = "";
      if (chips.length === 0) {
        previewEl.classList.add("hidden");
        return;
      }
      for (const ch of chips) {
        const s = document.createElement("span");
        s.className = "nlp-chip" + (ch.cls ? ` ${ch.cls}` : "");
        s.textContent = ch.text;
        previewEl.appendChild(s);
      }
      previewEl.classList.remove("hidden");
    };

    const applyAc = (item) => {
      if (!item || acState.hashStart < 0) {
        closeAc();
        return;
      }
      const val = inputEl.value;
      const token = item.insertText.includes(" ") ? `#"${item.insertText}" ` : `#${item.insertText} `;
      const before = val.slice(0, acState.hashStart);
      const after = val.slice(acState.hashEnd).replace(/^\s+/, "");
      const nextVal = before + token + after;
      const nextCaret = (before + token).length;
      inputEl.value = nextVal;
      inputEl.focus();
      try { inputEl.setSelectionRange(nextCaret, nextCaret); } catch (_) {}
      closeAc();
      renderPreview(nextVal);
    };

    const renderAc = () => {
      if (!acEl || !acState.open || acState.items.length === 0) {
        closeAc();
        return;
      }
      acEl.textContent = "";
      acState.items.forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nlp-ac-item" + (idx === acState.index ? " active" : "");
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", String(idx === acState.index));
        if (item.color) {
          const dot = document.createElement("span");
          dot.className = "nlp-ac-dot";
          dot.style.background = item.color;
          btn.appendChild(dot);
        }
        const iconSpan = document.createElement("span");
        iconSpan.className = "nlp-ac-icon";
        iconSpan.textContent = item.icon || "☰";
        const nameSpan = document.createElement("span");
        nameSpan.className = "nlp-ac-name";
        nameSpan.textContent = item.name;
        btn.append(iconSpan, nameSpan);
        btn.addEventListener("mousedown", (e) => {
          e.preventDefault();
          applyAc(item);
        });
        acEl.appendChild(btn);
      });
      acEl.classList.remove("hidden");
    };

    const updateAc = () => {
      if (!state.nlpEnabled || !acEl) {
        closeAc();
        return;
      }
      const val = inputEl.value;
      const caret = inputEl.selectionStart != null ? inputEl.selectionStart : val.length;
      const left = val.slice(0, caret);
      const m = left.match(/(?:^|\s)#([^\s"]*)$/);
      if (!m) {
        closeAc();
        return;
      }
      const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
      const query = norm(m[1]);
      const hashStart = left.length - m[1].length - 1;
      const hashEnd = caret;
      const candidates = [
        ...getActiveLists().map((l) => ({
          id: l.id,
          name: l.name,
          insertText: l.name,
          icon: l.icon || "☰",
          color: (LIST_THEMES.find((c) => c.id === l.theme) || {}).color || "#2564cf"
        })),
        { id: null, name: t("smartTasks"), insertText: "Tasks", icon: "🏠", color: "#6b7280" }
      ];
      const filtered = candidates.filter((c) => !query || norm(c.name).includes(query) || norm(c.insertText).includes(query));
      if (filtered.length === 0) {
        closeAc();
        return;
      }
      acState = { open: true, items: filtered.slice(0, 7), index: 0, hashStart, hashEnd };
      renderAc();
    };

    inputEl.addEventListener("input", () => {
      renderPreview(inputEl.value);
      updateAc();
    });
    inputEl.addEventListener("scroll", () => {
      if (backdropEl) backdropEl.scrollLeft = inputEl.scrollLeft;
    });
    inputEl.addEventListener("click", updateAc);
    inputEl.addEventListener("blur", () => setTimeout(closeAc, 120));
    inputEl.addEventListener("keydown", (e) => {
      if (acState.open && acState.items.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          acState.index = (acState.index + 1) % acState.items.length;
          renderAc();
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          acState.index = (acState.index - 1 + acState.items.length) % acState.items.length;
          renderAc();
          return;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          applyAc(acState.items[acState.index]);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeAc();
          return;
        }
      }
      if (e.key === "Enter" && typeof onSubmit === "function") {
        e.preventDefault();
        const val = inputEl.value.trim();
        if (!val) return;
        onSubmit(val, () => {
          inputEl.value = "";
          closeAc();
          renderPreview("");
        });
      }
    });
  }

  let _calQuickAddCleanup = null;

  function closeCalendarQuickAddPopover() {
    if (typeof _calQuickAddCleanup === "function") {
      const fn = _calQuickAddCleanup;
      _calQuickAddCleanup = null;
      fn();
    } else {
      $("cal-quick-add-popover")?.remove();
    }
  }

  function openCalendarQuickAddPopover(anchorBtn) {
    if ($("cal-quick-add-popover")) {
      closeCalendarQuickAddPopover();
      return;
    }
    closeAllPopovers();

    const pop = document.createElement("div");
    pop.id = "cal-quick-add-popover";
    pop.className = "cal-quick-add-popover";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", t("calAddTaskBtn"));

    const form = document.createElement("form");
    form.className = "cal-qa-form";

    const row = document.createElement("div");
    row.className = "cal-qa-input-row";

    const wrap = document.createElement("div");
    wrap.className = "nlp-input-wrap cal-qa-nlp-wrap";

    const backdrop = document.createElement("div");
    backdrop.className = "nlp-input-backdrop";
    backdrop.setAttribute("aria-hidden", "true");

    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "cal-qa-input";
    inp.placeholder = t("calAddTaskPopoverPlaceholder");
    inp.maxLength = 300;
    inp.autocomplete = "off";
    inp.spellcheck = false;

    wrap.append(backdrop, inp);

    const submitBtn = document.createElement("button");
    submitBtn.type = "submit";
    submitBtn.className = "primary-btn cal-qa-submit";
    submitBtn.textContent = t("addSubmit");

    row.append(wrap, submitBtn);

    const acEl = document.createElement("div");
    acEl.className = "nlp-autocomplete cal-qa-ac hidden";
    acEl.setAttribute("role", "listbox");

    const previewEl = document.createElement("div");
    previewEl.className = "nlp-preview-bar cal-qa-preview hidden";

    const hintEl = document.createElement("div");
    hintEl.className = "cal-qa-hint";
    hintEl.textContent = t("calAddTaskPopoverHint");

    form.append(row, acEl, previewEl, hintEl);
    pop.appendChild(form);
    document.body.appendChild(pop);

    // Position anchored below the button without clipping viewport
    const aRect = anchorBtn.getBoundingClientRect();
    const popW = pop.offsetWidth || 380;
    const left = Math.max(12, Math.min(aRect.right - popW, window.innerWidth - popW - 12));
    const top = Math.min(aRect.bottom + 8, window.innerHeight - 170);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;

    const doSubmit = async (val, resetFn) => {
      if (!val) return;
      closeCalendarQuickAddPopover();
      await createTaskWithSmartDefaults(val);
      if (resetFn) resetFn();
    };

    attachInlineNlpBehavior({
      inputEl: inp,
      backdropEl: backdrop,
      acEl,
      previewEl,
      onSubmit: doSubmit
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = inp.value.trim();
      if (!val) return;
      doSubmit(val);
    });

    const onOutside = (ev) => {
      if (!pop.contains(ev.target) && !anchorBtn.contains(ev.target)) {
        closeCalendarQuickAddPopover();
      }
    };
    const onEsc = (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeCalendarQuickAddPopover();
      }
    };
    _calQuickAddCleanup = () => {
      pop.remove();
      document.removeEventListener("mousedown", onOutside, true);
      document.removeEventListener("keydown", onEsc, true);
    };

    setTimeout(() => {
      inp.focus();
      document.addEventListener("mousedown", onOutside, true);
      document.addEventListener("keydown", onEsc, true);
    }, 10);
  }

  function renderCalendarHeaderControls() {
    $("cal-header-controls")?.remove();
    const mainHeader = $("main-header");
    const mainArea = $("main-area");
    if (!mainHeader) return;

    if (!isCalendarViewActive()) {
      mainHeader.classList.remove("is-cal-unified");
      mainArea?.classList.remove("is-cal-unified");
      mainHeader.classList.remove("is-cal-timegrid");
      mainArea?.classList.remove("is-cal-timegrid");
      return;
    }

    const isTimeGrid = isCalendarTimeGridActive();
    mainHeader.classList.add("is-cal-unified");
    mainArea?.classList.add("is-cal-unified");
    mainHeader.classList.toggle("is-cal-timegrid", isTimeGrid);
    mainArea?.classList.toggle("is-cal-timegrid", isTimeGrid);

    if (!state.calendarCursor) state.calendarCursor = todayISO();
    const cursorDt = parseISODate(state.calendarCursor);
    const customList = getActiveCustomList();
    const isArchivedCustom = Boolean(customList && customList.archived);

    const host = document.createElement("div");
    host.id = "cal-header-controls";
    host.className = "cal-header-controls";

    // Google Calendar style navigation group: [Today] [<] [>] + Period Title
    const navGroup = document.createElement("div");
    navGroup.className = "cal-hdr-nav";

    const navPills = document.createElement("div");
    navPills.className = "cal-nav-cluster";

    const btnToday = document.createElement("button");
    btnToday.type = "button";
    btnToday.className = "toolbar-btn cal-today-btn";
    btnToday.textContent = t("today");
    btnToday.addEventListener("click", () => {
      state.calendarCursor = todayISO();
      state.calScrollTop = null;
      renderHeader();
      renderTasks();
    });

    const shiftCursor = (dir) => {
      if (state.calendarMode === "day") {
        state.calendarCursor = addDaysISO(state.calendarCursor, dir);
      } else if (state.calendarMode === "week") {
        state.calendarCursor = addDaysISO(state.calendarCursor, dir * 7);
      } else {
        const d = new Date(cursorDt.getFullYear(), cursorDt.getMonth() + dir, 1);
        state.calendarCursor = toISODate(d);
      }
      renderHeader();
      renderTasks();
    };

    const btnPrev = document.createElement("button");
    btnPrev.type = "button";
    btnPrev.className = "toolbar-btn cal-nav-icon-btn";
    btnPrev.setAttribute("aria-label", "Previous");
    setTrustedSvg(btnPrev, "chevronLeft");
    btnPrev.addEventListener("click", () => shiftCursor(-1));

    const btnNext = document.createElement("button");
    btnNext.type = "button";
    btnNext.className = "toolbar-btn cal-nav-icon-btn";
    btnNext.setAttribute("aria-label", "Next");
    setTrustedSvg(btnNext, "chevronRight");
    btnNext.addEventListener("click", () => shiftCursor(1));

    navPills.append(btnToday, btnPrev, btnNext);

    const titleInfo = getCalendarTitleInfo();
    const titleEl = document.createElement("span");
    titleEl.className = "cal-hdr-title";
    titleEl.textContent = titleInfo.label;
    titleEl.title = titleInfo.tooltip;

    navGroup.append(navPills, titleEl);

    // Right action cluster:
    // Desktop: [+ Add task (when rail collapsed)] [Week ▾] [⋯]
    // Mobile:  Segmented Day | Week | Month (unchanged)
    const actionGroup = document.createElement("div");
    actionGroup.className = "cal-hdr-actions";

    if (isTimeGrid && state.calSideRailCollapsed && !isArchivedCustom && !state.searchQuery.trim()) {
      const btnQuickAdd = document.createElement("button");
      btnQuickAdd.type = "button";
      btnQuickAdd.id = "btn-cal-quick-add";
      btnQuickAdd.className = "primary-btn cal-hdr-add-btn";
      const plusWrap = document.createElement("span");
      plusWrap.setAttribute("aria-hidden", "true");
      setTrustedSvg(plusWrap, "plus");
      const lbl = document.createElement("span");
      lbl.textContent = t("calAddTaskBtn");
      btnQuickAdd.append(plusWrap, lbl);
      btnQuickAdd.addEventListener("click", (e) => {
        e.stopPropagation();
        openCalendarQuickAddPopover(btnQuickAdd);
      });
      actionGroup.appendChild(btnQuickAdd);
    }

    const modeItems = [
      { id: "day", label: t("calDay") },
      { id: "week", label: t("calWeek") },
      { id: "month", label: t("calMonth") }
    ];
    const activeModeItem = modeItems.find((m) => m.id === state.calendarMode) || modeItems[1];

    // Desktop Mode Dropdown ([Week ▾])
    const modeDropWrap = document.createElement("div");
    modeDropWrap.className = "dropdown-wrap cal-mode-dropdown-wrap";
    const btnModeDrop = document.createElement("button");
    btnModeDrop.type = "button";
    btnModeDrop.id = "btn-cal-mode-dropdown";
    btnModeDrop.className = "toolbar-btn cal-mode-dropdown-btn";
    btnModeDrop.setAttribute("aria-haspopup", "menu");
    btnModeDrop.setAttribute("aria-expanded", "false");
    const modeTxt = document.createElement("span");
    modeTxt.textContent = activeModeItem.label;
    const modeChev = document.createElement("span");
    modeChev.className = "cal-mode-chev";
    modeChev.setAttribute("aria-hidden", "true");
    modeChev.innerHTML = `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8l4 4 4-4"/></svg>`;
    btnModeDrop.append(modeTxt, modeChev);

    const modeMenu = document.createElement("div");
    modeMenu.id = "cal-mode-menu";
    modeMenu.className = "popover-menu cal-mode-menu hidden";
    modeMenu.setAttribute("role", "menu");
    for (const m of modeItems) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "popover-item cal-mode-menu-item" + (state.calendarMode === m.id ? " active" : "");
      item.setAttribute("role", "menuitem");
      const lblSpan = document.createElement("span");
      lblSpan.textContent = m.label;
      item.appendChild(lblSpan);
      if (state.calendarMode === m.id) {
        const chk = document.createElement("span");
        chk.className = "cal-menu-check";
        chk.textContent = "✓";
        item.appendChild(chk);
      }
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        state.calendarMode = m.id;
        localStorage.setItem("localTodo.calMode", m.id);
        closeCalendarQuickAddPopover();
        closeAllPopovers();
        renderHeader();
        renderTasks();
      });
      modeMenu.appendChild(item);
    }
    btnModeDrop.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = modeMenu.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) {
        modeMenu.classList.remove("hidden");
        btnModeDrop.setAttribute("aria-expanded", "true");
      }
    });
    modeMenu.addEventListener("click", (e) => e.stopPropagation());
    modeDropWrap.append(btnModeDrop, modeMenu);
    actionGroup.appendChild(modeDropWrap);

    // Desktop Calendar Overflow Menu ([⋯])
    const hasExtCals = (state.externalCalendars || []).length > 0;
    const calMoreWrap = document.createElement("div");
    calMoreWrap.className = "dropdown-wrap cal-more-wrap";
    const btnCalMore = document.createElement("button");
    btnCalMore.type = "button";
    btnCalMore.id = "btn-cal-more";
    btnCalMore.className = "toolbar-btn cal-more-btn";
    btnCalMore.title = t("calMoreTitle");
    btnCalMore.setAttribute("aria-label", t("calMoreTitle"));
    btnCalMore.setAttribute("aria-haspopup", "menu");
    btnCalMore.setAttribute("aria-expanded", "false");
    btnCalMore.innerHTML = `<svg class="ui-svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="10" r="1.45"/><circle cx="10" cy="10" r="1.45"/><circle cx="15.5" cy="10" r="1.45"/></svg>`;

    const calMoreMenu = document.createElement("div");
    calMoreMenu.id = "cal-more-menu";
    calMoreMenu.className = "popover-menu cal-more-menu hidden";
    calMoreMenu.setAttribute("role", "menu");

    const addCalMenuItem = (label, onClick, { iconKey = null, checked = null } = {}) => {
      const it = document.createElement("button");
      it.type = "button";
      it.className = "popover-item cal-more-item";
      it.setAttribute("role", "menuitem");
      if (iconKey) {
        const ic = document.createElement("span");
        ic.className = "cal-more-ic";
        ic.setAttribute("aria-hidden", "true");
        setTrustedSvg(ic, iconKey);
        it.appendChild(ic);
      }
      const sp = document.createElement("span");
      sp.className = "cal-more-lbl";
      sp.textContent = label;
      it.appendChild(sp);
      if (checked !== null) {
        const chk = document.createElement("span");
        chk.className = "cal-menu-check" + (checked ? " is-on" : "");
        chk.textContent = checked ? "✓" : "";
        it.appendChild(chk);
      }
      it.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        onClick();
      });
      calMoreMenu.appendChild(it);
    };

    if (!isArchivedCustom && !state.searchQuery.trim()) {
      addCalMenuItem(t("aiParseBtnLabel"), () => openAiParseModalFlow(), { iconKey: "sparkles" });
    }
    addCalMenuItem(
      hasExtCals ? t("calSyncBtn").replace(/^↻\s*/, "") : t("calNoExtHint"),
      () => {
        if (hasExtCals) {
          syncAllExternalCalendars(btnCalMore);
        } else {
          renderExternalCalendarsSettings();
          loadExternalCalendars();
          els.settingsModal.classList.remove("hidden");
        }
      },
      { iconKey: "sync" }
    );
    const sep = document.createElement("div");
    sep.className = "popover-divider";
    calMoreMenu.appendChild(sep);
    addCalMenuItem(
      t("calToggleStepsTitle"),
      () => {
        state.showCalendarSteps = !state.showCalendarSteps;
        localStorage.setItem("localTodo.calSteps", String(state.showCalendarSteps));
        renderHeader();
        renderTasks();
      },
      { iconKey: "stepsToggle", checked: Boolean(state.showCalendarSteps) }
    );
    addCalMenuItem(
      t("calHideListPrefix"),
      () => {
        state.calHideListPrefix = !state.calHideListPrefix;
        localStorage.setItem("localTodo.calHideListPrefix", String(state.calHideListPrefix));
        renderTasks();
      },
      { iconKey: "tagFilter", checked: Boolean(state.calHideListPrefix) }
    );

    btnCalMore.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = calMoreMenu.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) {
        calMoreMenu.classList.remove("hidden");
        btnCalMore.setAttribute("aria-expanded", "true");
      }
    });
    calMoreMenu.addEventListener("click", (e) => e.stopPropagation());
    calMoreWrap.append(btnCalMore, calMoreMenu);
    actionGroup.appendChild(calMoreWrap);

    // Segmented Day | Week | Month (kept for Mobile <= 768px untouched)
    const seg = document.createElement("div");
    seg.className = "fluent-segmented cal-mode-seg cal-mobile-only-seg";
    seg.setAttribute("role", "group");
    for (const m of modeItems) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fluent-seg-btn" + (state.calendarMode === m.id ? " active" : "");
      b.textContent = m.label;
      b.addEventListener("click", () => {
        state.calendarMode = m.id;
        localStorage.setItem("localTodo.calMode", m.id);
        closeCalendarQuickAddPopover();
        renderHeader();
        renderTasks();
      });
      seg.appendChild(b);
    }
    actionGroup.appendChild(seg);

    host.append(navGroup, actionGroup);

    const actionsEl = mainHeader.querySelector(".header-actions");
    if (actionsEl) {
      mainHeader.insertBefore(host, actionsEl);
    } else {
      mainHeader.appendChild(host);
    }
  }

  function applyBlockDurationClasses(block, durMin) {
    block.classList.remove("tg-block-compact", "tg-block-sm", "tg-block-md", "tg-block-lg", "tg-block-xl");
    if (durMin <= 30) block.classList.add("tg-block-compact");
    else if (durMin <= 45) block.classList.add("tg-block-sm");
    else if (durMin <= 75) block.classList.add("tg-block-md");
    else if (durMin < 150) block.classList.add("tg-block-lg");
    else block.classList.add("tg-block-xl");
  }

  function renderTimeGridCalendarView(days, calFiltered, unscheduledTasks, opts = {}) {
    const HOUR_PX = 56;
    const GRID_TOP_PAD = 20;
    const today = todayISO();
    const isDay = days.length === 1;
    const isEmbedded = Boolean(opts && opts.containerEl);
    const targetContainer = isEmbedded ? opts.containerEl : els.tasksContainer;
    const hideSideRail = Boolean(opts && opts.hideSideRail);
    const mustWinSet = opts && opts.mustWinTaskIds instanceof Set ? opts.mustWinTaskIds : null;
    const onAfterMutate = opts && typeof opts.onAfterMutate === "function" ? opts.onAfterMutate : null;
    const notifyEmbeddedMutate = () => {
      if (onAfterMutate) {
        try { onAfterMutate(); } catch (_) {}
      }
    };
    const customList = getActiveCustomList();
    const isArchivedCustom = Boolean(customList && customList.archived);

    // Partition untimed tasks so NO task ever duplicates between All-day and Unscheduled tasks
    const timedTasks = calFiltered.filter((tk) => Boolean(tk.scheduled_time && (getTaskEnd(tk) || tk.start_date)));
    const untimedTasks = calFiltered.filter((tk) => !tk.scheduled_time);
    const isMultiDayAllDay = (tk) => {
      const s = tk.start_date || getTaskEnd(tk);
      const e = getTaskEnd(tk) || tk.start_date;
      return Boolean((s && e && s < e) || (tk.duration_minutes && tk.duration_minutes >= 1440));
    };
    const isPureDeadline = (tk) => Boolean(tk.deadline && !tk.start_date && !getTaskEnd(tk));

    const seenSide = new Set();
    const uniqueSide = [];
    for (const tk of [...untimedTasks, ...unscheduledTasks]) {
      if (tk.completed || tk.scheduled_time || isMultiDayAllDay(tk) || isPureDeadline(tk)) continue;
      if (seenSide.has(tk.id)) continue;
      seenSide.add(tk.id);
      uniqueSide.push(tk);
    }

    const visibleDaySet = new Set(days);
    uniqueSide.sort((a, b) => {
      const da = a.start_date || getTaskEnd(a) || "";
      const db = b.start_date || getTaskEnd(b) || "";
      const aRank = da && visibleDaySet.has(da) ? 0 : (da ? 1 : 2);
      const bRank = db && visibleDaySet.has(db) ? 0 : (db ? 1 : 2);
      if (aRank !== bRank) return aRank - bRank;
      if (da !== db) return da.localeCompare(db);
      return (a.position || 0) - (b.position || 0);
    });

    const unscheduledIdSet = new Set(uniqueSide.map((tk) => tk.id));
    const allDayOnlyTasks = untimedTasks.filter(
      (tk) => !unscheduledIdSet.has(tk.id) && Boolean(getTaskEnd(tk) || tk.start_date || tk.deadline)
    );

    const layout = document.createElement("div");
    layout.className = "tg-layout"
      + (isDay ? " day-mode" : " week-mode")
      + (hideSideRail ? " is-embedded-plan-grid" : (state.calSideRailCollapsed ? " rail-collapsed" : ""));

    const mainWrap = document.createElement("div");
    mainWrap.className = "tg-main" + (isDay ? " is-day-grid" : " is-week-grid");

    // Scrollable Time-Grid container (holds sticky Header + All-day + 24h grid so vertical lines ALWAYS align)
    const scrollEl = document.createElement("div");
    scrollEl.className = "tg-scroll";

    const stickyTop = document.createElement("div");
    stickyTop.className = "tg-sticky-top";

    // Header row (Day labels)
    const headRow = document.createElement("div");
    headRow.className = "tg-head-row";
    headRow.style.setProperty("--tg-cols", String(days.length));

    const gutterHead = document.createElement("div");
    gutterHead.className = "tg-gutter-head";
    headRow.appendChild(gutterHead);

    const wdShort = I18n.getWeekdaysShort(state.lang);
    for (const dayISO of days) {
      const dt = parseISODate(dayISO);
      const jsWd = dt.getDay();
      const wdIdx = jsWd === 0 ? 6 : jsWd - 1;
      const isWeekend = jsWd === 0 || jsWd === 6;
      const dh = document.createElement("button");
      dh.type = "button";
      dh.className = "tg-day-head" + (isWeekend ? " is-weekend" : "") + (dayISO === today ? " is-today" : "");
      const wdEl = document.createElement("span");
      wdEl.className = "tg-wd";
      wdEl.textContent = wdShort[wdIdx] || "";
      const numEl = document.createElement("span");
      numEl.className = "tg-day-num";
      numEl.textContent = String(dt.getDate());
      dh.append(wdEl, numEl);
      dh.addEventListener("click", () => {
        if (isEmbedded) return;
        state.calendarCursor = dayISO;
        if (!isDay) {
          state.calendarMode = "day";
          localStorage.setItem("localTodo.calMode", "day");
          renderHeader();
          renderTasks();
        }
      });
      headRow.appendChild(dh);
    }
    stickyTop.appendChild(headRow);

    // Sticky All-day / Deadlines strip (only external all-day events, multi-day spans, pure deadlines, completed untimed)
    const allDayRow = document.createElement("div");
    allDayRow.className = "tg-allday-row";
    allDayRow.style.setProperty("--tg-cols", String(days.length));
    const alGutter = document.createElement("div");
    alGutter.className = "tg-allday-gutter";
    alGutter.textContent = t("calAllDay");
    allDayRow.appendChild(alGutter);

    let hasAnyAllDay = false;
    for (const dayISO of days) {
      const dt = parseISODate(dayISO);
      const jsWd = dt.getDay();
      const isWeekend = jsWd === 0 || jsWd === 6;
      const cell = document.createElement("div");
      cell.className = "tg-allday-cell" + (isWeekend ? " is-weekend" : "") + (dayISO === today ? " is-today" : "");
      cell.addEventListener("dragover", (e) => {
        e.preventDefault();
        cell.classList.add("drag-over");
      });
      cell.addEventListener("dragleave", () => cell.classList.remove("drag-over"));
      cell.addEventListener("drop", async (e) => {
        e.preventDefault();
        cell.classList.remove("drag-over");
        let data;
        try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch (_) { return; }
        const task = getTaskById(data.id);
        if (!task) return;
        await updateTask(task.id, { start_date: dayISO, end_date: dayISO, scheduled_time: null });
        notifyEmbeddedMutate();
      });

      // External all-day events
      const extAllDay = (state.externalEvents || []).filter((ev) => ev.all_day && ev.start_date <= dayISO && ev.end_date >= dayISO);
      for (const ev of extAllDay) {
        hasAnyAllDay = true;
        const ep = document.createElement("div");
        ep.className = "tg-ext-allday-pill";
        ep.style.setProperty("--ext-color", getThemeHex(ev.calendar_color));
        const ic = document.createElement("span");
        ic.className = "tg-ext-icon";
        setTrustedSvg(ic, "calSmall");
        const tx = document.createElement("span");
        tx.className = "tg-ext-allday-text";
        tx.textContent = ev.title;
        ep.append(ic, tx);
        ep.title = `${ev.calendar_name}: ${ev.title}`;
        cell.appendChild(ep);
      }

      // Deduplicated all-day tasks (multi-day spans, pure deadlines, or completed untimed)
      const dayAllTasks = allDayOnlyTasks.filter((tk) => {
        const s = tk.start_date || getTaskEnd(tk);
        const e = getTaskEnd(tk) || tk.start_date;
        const onRange = s && e && s <= dayISO && e >= dayISO;
        return onRange || tk.deadline === dayISO;
      });
      for (const tk of dayAllTasks.slice(0, 6)) {
        hasAnyAllDay = true;
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "tg-allday-task" + (tk.completed ? " completed" : "") + (tk.deadline === dayISO && !getTaskEnd(tk) ? " is-deadline" : "");
        pill.style.setProperty("--list-color", getListVisualColor(tk.list_id));
        const disp = formatCalendarTaskTitle(tk);
        pill.textContent = (tk.deadline === dayISO && !getTaskEnd(tk) ? "⏳ " : "") + disp;
        pill.title = tk.title;
        pill.draggable = true;
        pill.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", JSON.stringify({ id: tk.id, kind: "timeblock" }));
        });
        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          selectTask(tk.id);
        });
        cell.appendChild(pill);
      }
      allDayRow.appendChild(cell);
    }
    if (hasAnyAllDay) {
      stickyTop.appendChild(allDayRow);
    }
    scrollEl.appendChild(stickyTop);

    const bodyGrid = document.createElement("div");
    bodyGrid.className = "tg-body-grid";
    bodyGrid.style.setProperty("--tg-cols", String(days.length));
    bodyGrid.style.height = `${24 * HOUR_PX + GRID_TOP_PAD * 2}px`;

    // Left time labels column
    const timeCol = document.createElement("div");
    timeCol.className = "tg-time-col";
    for (let h = 0; h < 24; h++) {
      const lbl = document.createElement("div");
      lbl.className = "tg-hour-label";
      lbl.style.top = `${h * HOUR_PX + GRID_TOP_PAD}px`;
      lbl.textContent = `${String(h).padStart(2, "0")}:00`;
      timeCol.appendChild(lbl);
    }
    bodyGrid.appendChild(timeCol);

    // Day columns
    const nowDt = new Date();
    const nowMin = nowDt.getHours() * 60 + nowDt.getMinutes();

    for (const dayISO of days) {
      const dt = parseISODate(dayISO);
      const jsWd = dt.getDay();
      const isWeekend = jsWd === 0 || jsWd === 6;
      const col = document.createElement("div");
      col.className = "tg-day-col" + (isWeekend ? " is-weekend" : "") + (dayISO === today ? " is-today" : "");
      col.dataset.day = dayISO;

      for (let h = 0; h < 24; h++) {
        const line = document.createElement("div");
        line.className = "tg-hour-line";
        line.style.top = `${h * HOUR_PX + GRID_TOP_PAD}px`;
        col.appendChild(line);
      }

      // Drop indicator ghost
      const dropHint = document.createElement("div");
      dropHint.className = "tg-drop-indicator hidden";
      col.appendChild(dropHint);

      const getSnappedMinutesFromEvent = (e) => {
        const rect = col.getBoundingClientRect();
        const y = Math.max(0, Math.min(24 * HOUR_PX - 15, e.clientY - rect.top - GRID_TOP_PAD));
        const rawMin = (y / HOUR_PX) * 60;
        return Math.round(rawMin / 15) * 15;
      };

      col.addEventListener("dragover", (e) => {
        e.preventDefault();
        const mins = getSnappedMinutesFromEvent(e);
        dropHint.style.top = `${(mins / 60) * HOUR_PX + GRID_TOP_PAD}px`;
        dropHint.textContent = minutesToHHMM(mins);
        dropHint.classList.remove("hidden");
      });
      col.addEventListener("dragleave", (e) => {
        if (!col.contains(e.relatedTarget)) dropHint.classList.add("hidden");
      });
      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        dropHint.classList.add("hidden");
        let data;
        try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch (_) { return; }
        const task = getTaskById(data.id);
        if (!task) return;
        const mins = getSnappedMinutesFromEvent(e);
        const hhmm = minutesToHHMM(mins);
        const dur = task.duration_minutes && task.duration_minutes < 1440 ? task.duration_minutes : 60;
        await updateTask(task.id, {
          start_date: dayISO,
          end_date: dayISO,
          scheduled_time: hhmm,
          duration_minutes: dur
        });
        notifyEmbeddedMutate();
      });

      // Live current-time red line
      if (dayISO === today) {
        const nowLine = document.createElement("div");
        nowLine.className = "tg-now-line";
        nowLine.style.top = `${(nowMin / 60) * HOUR_PX + GRID_TOP_PAD}px`;
        col.appendChild(nowLine);
      }

      // Drag-to-Create (mouse) & Tap-to-Create (touch, preserving smooth vertical scroll)
      col.addEventListener("selectstart", (e) => e.preventDefault());
      col.addEventListener("pointerdown", (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        if (e.target.closest(".tg-event-block, .tg-resize-handle, .tg-quick-create-popover")) return;

        const isTouch = e.pointerType === "touch";
        const anchorMin = getSnappedMinutesFromEvent(e);
        const startX = e.clientX;
        const startY = e.clientY;

        const openQuickCreatePopover = (startMin, initEndMin) => {
          document.querySelectorAll(".tg-quick-create-popover, .tg-create-ghost").forEach((el) => el.remove());

          let curStart = startMin;
          let curEnd = Math.min(24 * 60, Math.max(startMin + 15, initEndMin));
          let durationMinutes = Math.max(15, curEnd - curStart);

          const ghost = document.createElement("div");
          ghost.className = "tg-create-ghost";
          const syncGhost = () => {
            curEnd = Math.min(24 * 60, curStart + durationMinutes);
            ghost.style.top = `${(curStart / 60) * HOUR_PX + GRID_TOP_PAD}px`;
            ghost.style.height = `${Math.max(18, (durationMinutes / 60) * HOUR_PX - 2)}px`;
            ghost.textContent = `${minutesToHHMM(curStart)}–${minutesToHHMM(curEnd)} (${I18n.formatDuration(durationMinutes, state.lang)})`;
          };
          syncGhost();
          col.appendChild(ghost);

          const startHHMM = minutesToHHMM(curStart);
          const pop = document.createElement("form");
          pop.className = "tg-quick-create-popover";
          pop.addEventListener("pointerdown", (ev) => ev.stopPropagation());
          pop.addEventListener("click", (ev) => ev.stopPropagation());

          const meta = document.createElement("div");
          meta.className = "tg-qc-meta";
          const syncMeta = () => {
            meta.textContent = `🕐 ${I18n.formatDueDate(dayISO, state.lang)} · ${startHHMM}–${minutesToHHMM(curEnd)} (${I18n.formatDuration(durationMinutes, state.lang)})`;
          };
          syncMeta();

          const durRow = document.createElement("div");
          durRow.className = "tg-qc-dur-row";
          const durChips = [
            { mins: 30, label: state.lang === "vi" ? "30p" : "30m" },
            { mins: 60, label: state.lang === "vi" ? "1g" : "1h" },
            { mins: 90, label: state.lang === "vi" ? "1.5g" : "1.5h" }
          ];
          const durBtnEls = [];
          for (const dc of durChips) {
            const db = document.createElement("button");
            db.type = "button";
            db.className = "tg-qc-dur-chip" + (durationMinutes === dc.mins ? " active" : "");
            db.textContent = dc.label;
            db.addEventListener("click", () => {
              durationMinutes = dc.mins;
              syncGhost();
              syncMeta();
              durBtnEls.forEach((b, idx) => b.classList.toggle("active", durChips[idx].mins === durationMinutes));
            });
            durBtnEls.push(db);
            durRow.appendChild(db);
          }

          const inp = document.createElement("input");
          inp.type = "text";
          inp.className = "goal-text-input tg-qc-input";
          inp.placeholder = t("calDragCreatePlaceholder");
          inp.required = true;
          inp.maxLength = 200;

          const btns = document.createElement("div");
          btns.className = "tg-qc-actions";
          const cancelBtn = document.createElement("button");
          cancelBtn.type = "button";
          cancelBtn.className = "secondary-btn goal-small-btn";
          cancelBtn.textContent = t("calDragCreateCancel");
          const saveBtn = document.createElement("button");
          saveBtn.type = "submit";
          saveBtn.className = "primary-btn goal-small-btn";
          saveBtn.textContent = t("calDragCreateSave");
          btns.append(cancelBtn, saveBtn);
          pop.append(meta, durRow, inp, btns);

          const cleanup = () => {
            pop.remove();
            ghost.remove();
            document.removeEventListener("pointerdown", outsideHandler, true);
          };
          const outsideHandler = (ev) => {
            if (!pop.contains(ev.target)) cleanup();
          };
          cancelBtn.addEventListener("click", cleanup);
          inp.addEventListener("keydown", (ev) => {
            if (ev.key === "Escape") {
              ev.preventDefault();
              ev.stopPropagation();
              cleanup();
            }
          });
          pop.addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const titleVal = inp.value.trim();
            if (!titleVal) return;
            const finalDur = durationMinutes;
            cleanup();
            await createTaskWithSmartDefaults(titleVal, {
              start_date: dayISO,
              end_date: dayISO,
              scheduled_time: startHHMM,
              duration_minutes: finalDur
            });
            notifyEmbeddedMutate();
          });

          document.body.appendChild(pop);
          const popH = pop.offsetHeight || 164;
          if (window.innerWidth <= 768) {
            const vv = window.visualViewport;
            const vh = vv ? vv.height : window.innerHeight;
            const vt = vv ? vv.offsetTop : 0;
            pop.style.left = "16px";
            pop.style.right = "16px";
            pop.style.margin = "0 auto";
            pop.style.width = "auto";
            pop.style.maxWidth = "360px";
            const topPx = Math.max(16, Math.round(vt + Math.min(vh * 0.22, Math.max(16, vh - popH - 24))));
            pop.style.top = `${topPx}px`;
          } else {
            const gRect = ghost.getBoundingClientRect();
            const popW = pop.offsetWidth || 274;
            let left = gRect.right + 10;
            if (left + popW > window.innerWidth - 12) {
              left = Math.max(12, gRect.left - popW - 10);
            }
            const top = Math.max(12, Math.min(gRect.top, window.innerHeight - popH - 12));
            pop.style.left = `${left}px`;
            pop.style.top = `${top}px`;
          }

          setTimeout(() => {
            inp.focus();
            document.addEventListener("pointerdown", outsideHandler, true);
          }, 15);
        };

        if (isTouch) {
          const scrollWrap = col.closest(".tg-body-scroll, .main-scroll");
          const scrollBefore = scrollWrap ? scrollWrap.scrollTop : 0;
          let moved = false;
          const onTouchMove = (mv) => {
            if (!mv.isPrimary) return;
            if (Math.abs(mv.clientX - startX) > 10 || Math.abs(mv.clientY - startY) > 10) {
              moved = true;
            }
          };
          const cleanupTouch = () => {
            document.removeEventListener("pointermove", onTouchMove);
            document.removeEventListener("pointerup", onTouchUp);
            document.removeEventListener("pointercancel", onTouchCancel);
          };
          const onTouchCancel = () => {
            moved = true;
            cleanupTouch();
          };
          const onTouchUp = (up) => {
            if (!up.isPrimary) return;
            cleanupTouch();
            const scrollAfter = scrollWrap ? scrollWrap.scrollTop : 0;
            if (moved || Math.abs(scrollAfter - scrollBefore) > 4) return;
            openQuickCreatePopover(anchorMin, Math.min(24 * 60, anchorMin + 60));
          };
          document.addEventListener("pointermove", onTouchMove, { passive: true });
          document.addEventListener("pointerup", onTouchUp);
          document.addEventListener("pointercancel", onTouchCancel);
          return;
        }

        e.preventDefault();
        if (window.getSelection) {
          try { window.getSelection().removeAllRanges(); } catch (_) {}
        }

        document.querySelectorAll(".tg-quick-create-popover, .tg-create-ghost").forEach((el) => el.remove());

        let hasDragged = false;
        let curStart = anchorMin;
        let curEnd = Math.min(24 * 60, anchorMin + 30);

        const dragGhost = document.createElement("div");
        dragGhost.className = "tg-create-ghost";
        const updateGhost = () => {
          const dur = Math.max(15, curEnd - curStart);
          dragGhost.style.top = `${(curStart / 60) * HOUR_PX + GRID_TOP_PAD}px`;
          dragGhost.style.height = `${Math.max(18, (dur / 60) * HOUR_PX - 2)}px`;
          dragGhost.textContent = `${minutesToHHMM(curStart)}–${minutesToHHMM(curEnd)} (${I18n.formatDuration(dur, state.lang)})`;
        };

        const onMove = (mv) => {
          if (!mv.isPrimary) return;
          mv.preventDefault();
          if (window.getSelection) {
            try { window.getSelection().removeAllRanges(); } catch (_) {}
          }
          if (!hasDragged && Math.abs(mv.clientY - startY) < 8) return;
          if (!hasDragged) {
            hasDragged = true;
            col.appendChild(dragGhost);
          }
          const dragMin = getSnappedMinutesFromEvent(mv);
          if (dragMin >= anchorMin) {
            curStart = anchorMin;
            curEnd = Math.min(24 * 60, Math.max(anchorMin + 15, dragMin));
          } else {
            curStart = Math.max(0, dragMin);
            curEnd = Math.min(24 * 60, Math.max(curStart + 15, anchorMin));
          }
          updateGhost();
        };

        const onUp = (up) => {
          if (!up.isPrimary) return;
          document.removeEventListener("pointermove", onMove);
          document.removeEventListener("pointerup", onUp);
          document.removeEventListener("pointercancel", onUp);
          if (window.getSelection) {
            try { window.getSelection().removeAllRanges(); } catch (_) {}
          }
          if (!hasDragged) return;
          openQuickCreatePopover(curStart, curEnd);
        };

        document.addEventListener("pointermove", onMove);
        document.addEventListener("pointerup", onUp);
        document.addEventListener("pointercancel", onUp);
      });

      // Collect external timed events + timed tasks for this day
      const rawItems = [];
      for (const ev of (state.externalEvents || [])) {
        if (ev.all_day || ev.start_date !== dayISO || !ev.start_time) continue;
        const sMin = timeToMinutes(ev.start_time);
        let eMin = timeToMinutes(ev.end_time);
        if (sMin === null) continue;
        if (eMin === null || eMin <= sMin) eMin = Math.min(24 * 60, sMin + 60);
        rawItems.push({ kind: "ext", ev, startMin: sMin, endMin: Math.max(sMin + 20, eMin), dur: Math.max(15, eMin - sMin) });
      }
      for (const tk of timedTasks) {
        const d = tk.start_date || getTaskEnd(tk);
        if (d !== dayISO) continue;
        const sMin = timeToMinutes(tk.scheduled_time);
        if (sMin === null) continue;
        const dur = tk.duration_minutes && tk.duration_minutes < 1440 ? tk.duration_minutes : 60;
        rawItems.push({ kind: "task", task: tk, startMin: sMin, endMin: Math.min(24 * 60, sMin + Math.max(20, dur)), dur });
      }

      const laidOut = layoutTimedBlocks(rawItems);
      for (const item of laidOut) {
        const durMin = item.dur || (item.endMin - item.startMin);
        const topPx = (item.startMin / 60) * HOUR_PX + GRID_TOP_PAD;
        const heightPx = Math.max(24, ((item.endMin - item.startMin) / 60) * HOUR_PX - 2);
        const widthPct = 100 / item.cols;
        const leftPct = item.col * widthPct;

        if (item.kind === "ext") {
          const ev = item.ev;
          const block = document.createElement("div");
          block.className = "tg-event-block external" + (item.cols > 1 ? " is-narrow" : "");
          applyBlockDurationClasses(block, durMin);
          block.style.setProperty("--ext-color", getThemeHex(ev.calendar_color));
          block.style.top = `${topPx}px`;
          block.style.height = `${heightPx}px`;
          block.style.left = `calc(${leftPct}% + 2px)`;
          block.style.width = `calc(${widthPct}% - 4px)`;
          block.title = `${ev.calendar_name}\n${ev.title}\n${ev.start_time} – ${ev.end_time || ""}${ev.location ? `\n📍 ${ev.location}` : ""}`;

          const iconSpan = document.createElement("span");
          iconSpan.className = "tg-ext-icon";
          iconSpan.setAttribute("aria-hidden", "true");
          setTrustedSvg(iconSpan, "calSmall");

          const tSpan = document.createElement("div");
          tSpan.className = "tg-block-title";
          tSpan.textContent = ev.title;

          const tmSpan = document.createElement("div");
          tmSpan.className = "tg-block-time";
          tmSpan.textContent = durMin <= 30
            ? `· ${ev.start_time}`
            : `${ev.start_time}–${ev.end_time || ""}`;

          const head = document.createElement("div");
          head.className = "tg-block-head";
          head.append(iconSpan, tSpan);

          block.append(head, tmSpan);
          col.appendChild(block);
        } else {
          const tk = item.task;
          const displayTitle = formatCalendarTaskTitle(tk);
          const isMustWin = Boolean(mustWinSet && mustWinSet.has(tk.id));
          const block = document.createElement("div");
          block.className = "tg-event-block task-block"
            + (isMustWin ? " is-must-win-block" : "")
            + (item.cols > 1 ? " is-narrow" : "")
            + (tk.completed ? " completed" : "")
            + (state.selectedTaskId === tk.id ? " selected" : "");
          applyBlockDurationClasses(block, durMin);
          block.style.setProperty("--list-color", getListVisualColor(tk.list_id));
          block.style.top = `${topPx}px`;
          block.style.height = `${heightPx}px`;
          block.style.left = `calc(${leftPct}% + 2px)`;
          block.style.width = `calc(${widthPct}% - 4px)`;
          block.title = `${tk.title}\n${tk.scheduled_time}–${minutesToHHMM(item.startMin + item.dur)}`;
          block.draggable = true;
          block.addEventListener("dragstart", (e) => {
            e.dataTransfer.setData("text/plain", JSON.stringify({ id: tk.id, kind: "timeblock" }));
          });
          block.addEventListener("click", (e) => {
            e.stopPropagation();
            selectTask(tk.id);
          });

          const checkBtn = document.createElement("button");
          checkBtn.type = "button";
          checkBtn.className = "tg-task-check" + (tk.completed ? " checked" : "");
          checkBtn.setAttribute("aria-label", tk.completed ? t("markIncompleteLabel") : t("markCompleteLabel"));
          checkBtn.title = tk.completed ? t("markIncompleteLabel") : t("markCompleteLabel");
          setTrustedSvg(checkBtn, "checkMark");
          checkBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
          checkBtn.addEventListener("mousedown", (e) => e.stopPropagation());
          checkBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            e.preventDefault();
            await toggleTaskCompleted(tk, checkBtn);
            notifyEmbeddedMutate();
          });

          const tSpan = document.createElement("div");
          tSpan.className = "tg-block-title";
          tSpan.textContent = displayTitle;

          const tmSpan = document.createElement("div");
          tmSpan.className = "tg-block-time";
          const formatBlockTime = (d) => (d <= 30 ? `· ${tk.scheduled_time}` : `${tk.scheduled_time}–${minutesToHHMM(item.startMin + d)}`);
          tmSpan.textContent = formatBlockTime(durMin);

          const head = document.createElement("div");
          head.className = "tg-block-head";
          if (isMustWin) {
            const mwBadge = document.createElement("span");
            mwBadge.className = "tg-must-win-badge";
            mwBadge.setAttribute("aria-hidden", "true");
            setTrustedSvg(mwBadge, "trophy");
            head.append(checkBtn, mwBadge, tSpan);
          } else {
            head.append(checkBtn, tSpan);
          }

          block.append(head, tmSpan);

          // Resize bottom edge to change duration_minutes (15-min snap)
          const resizer = document.createElement("div");
          resizer.className = "tg-resize-handle";
          resizer.addEventListener("pointerdown", (e) => {
            e.stopPropagation();
            e.preventDefault();
            const startY = e.clientY;
            const origDur = item.dur;
            let liveDur = origDur;
            block.draggable = false;
            const onMove = (mv) => {
              const deltaMins = Math.round(((mv.clientY - startY) / HOUR_PX) * 60 / 15) * 15;
              liveDur = Math.max(15, Math.min(12 * 60, origDur + deltaMins));
              block.style.height = `${Math.max(24, (liveDur / 60) * HOUR_PX - 2)}px`;
              applyBlockDurationClasses(block, liveDur);
              tmSpan.textContent = formatBlockTime(liveDur);
            };
            const onUp = async () => {
              document.removeEventListener("pointermove", onMove);
              document.removeEventListener("pointerup", onUp);
              block.draggable = true;
              if (liveDur !== origDur) {
                await updateTask(tk.id, { duration_minutes: liveDur });
                notifyEmbeddedMutate();
              }
            };
            document.addEventListener("pointermove", onMove);
            document.addEventListener("pointerup", onUp);
          });
          block.appendChild(resizer);
          col.appendChild(block);
        }
      }

      bodyGrid.appendChild(col);
    }

    scrollEl.appendChild(bodyGrid);
    mainWrap.appendChild(scrollEl);
    layout.appendChild(mainWrap);

    // Collapsible Side Task Rail for Drag-to-Timeblock
    let rail = null;
    if (!hideSideRail) {
      rail = document.createElement("aside");
      rail.className = "tg-side-rail" + (state.calSideRailCollapsed ? " is-collapsed" : "");

    if (state.calSideRailCollapsed) {
      const tabBtn = document.createElement("button");
      tabBtn.type = "button";
      tabBtn.className = "tg-rail-expand-tab";
      tabBtn.title = `${t("calExpandSideRail")} (${uniqueSide.length})`;
      tabBtn.setAttribute("aria-label", `${t("calExpandSideRail")} (${uniqueSide.length})`);

      const arrowEl = document.createElement("span");
      arrowEl.className = "tg-rail-tab-arrow";
      setTrustedSvg(arrowEl, "chevronsLeft");

      const iconEl = document.createElement("span");
      iconEl.className = "tg-rail-tab-icon";
      setTrustedSvg(iconEl, "panelList");

      const badgeEl = document.createElement("span");
      badgeEl.className = "tg-rail-tab-badge" + (uniqueSide.length === 0 ? " is-zero" : "");
      badgeEl.textContent = String(uniqueSide.length);

      tabBtn.append(arrowEl, iconEl, badgeEl);
      tabBtn.addEventListener("click", () => {
        state.calSideRailCollapsed = false;
        localStorage.setItem("localTodo.calSideRailCollapsed", "false");
        closeCalendarQuickAddPopover();
        renderHeader();
        renderTasks();
      });
      rail.appendChild(tabBtn);
    } else {
      const railHead = document.createElement("div");
      railHead.className = "tg-side-header";

      const railHdr = document.createElement("div");
      railHdr.className = "tg-side-title";
      railHdr.textContent = `${t("calSidebarTasksTitle")} (${uniqueSide.length})`;

      const collapseBtn = document.createElement("button");
      collapseBtn.type = "button";
      collapseBtn.className = "icon-btn tg-rail-collapse-btn";
      collapseBtn.title = t("calCollapseSideRail");
      collapseBtn.setAttribute("aria-label", t("calCollapseSideRail"));
      setTrustedSvg(collapseBtn, "chevronsRight");
      collapseBtn.addEventListener("click", () => {
        state.calSideRailCollapsed = true;
        localStorage.setItem("localTodo.calSideRailCollapsed", "true");
        renderHeader();
        renderTasks();
      });

      railHead.append(railHdr, collapseBtn);

      const railHint = document.createElement("div");
      railHint.className = "muted-small tg-side-hint";
      railHint.textContent = t("calDropTimeHint");

      rail.append(railHead, railHint);

      if (!isArchivedCustom && !state.searchQuery.trim()) {
        const sideAddWrap = document.createElement("div");
        sideAddWrap.className = "tg-side-add-wrap";

        const sideAddForm = document.createElement("form");
        sideAddForm.className = "tg-side-add-form";

        const nlpWrap = document.createElement("div");
        nlpWrap.className = "nlp-input-wrap tg-side-nlp-wrap";

        const backdrop = document.createElement("div");
        backdrop.className = "nlp-input-backdrop";
        backdrop.setAttribute("aria-hidden", "true");

        const sideAddInput = document.createElement("input");
        sideAddInput.type = "text";
        sideAddInput.className = "goal-text-input tg-side-add-input";
        sideAddInput.placeholder = t("calSideAddPlaceholder");
        sideAddInput.maxLength = 300;
        sideAddInput.autocomplete = "off";
        sideAddInput.spellcheck = false;

        nlpWrap.append(backdrop, sideAddInput);

        const sideAddBtn = document.createElement("button");
        sideAddBtn.type = "submit";
        sideAddBtn.className = "primary-btn tg-side-add-btn";
        sideAddBtn.textContent = "+";
        sideAddBtn.title = t("addSubmit");

        sideAddForm.append(nlpWrap, sideAddBtn);

        const sideAc = document.createElement("div");
        sideAc.className = "nlp-autocomplete tg-side-ac hidden";
        sideAc.setAttribute("role", "listbox");

        const sidePreview = document.createElement("div");
        sidePreview.className = "nlp-preview-bar tg-side-preview hidden";

        const submitSideTask = async (val, resetFn) => {
          if (!val) return;
          if (resetFn) resetFn();
          await createTaskWithSmartDefaults(val);
        };

        attachInlineNlpBehavior({
          inputEl: sideAddInput,
          backdropEl: backdrop,
          acEl: sideAc,
          previewEl: sidePreview,
          onSubmit: submitSideTask
        });

        sideAddForm.addEventListener("submit", async (e) => {
          e.preventDefault();
          const val = sideAddInput.value.trim();
          if (!val) return;
          sideAddInput.value = "";
          backdrop.textContent = "";
          sidePreview.classList.add("hidden");
          sidePreview.textContent = "";
          await createTaskWithSmartDefaults(val);
        });

        sideAddWrap.append(sideAddForm, sideAc, sidePreview);
        rail.appendChild(sideAddWrap);
      }

      const railList = document.createElement("div");
      railList.className = "tg-side-list";
      if (uniqueSide.length === 0) {
        const emptyEl = document.createElement("div");
        emptyEl.className = "tg-side-empty";
        emptyEl.textContent = t("calSideEmpty");
        railList.appendChild(emptyEl);
      } else {
        for (const tk of uniqueSide.slice(0, 60)) {
          const chip = document.createElement("div");
          chip.className = "tg-side-task" + (state.selectedTaskId === tk.id ? " selected" : "");
          chip.style.setProperty("--list-color", getListVisualColor(tk.list_id));
          chip.title = tk.title;
          chip.draggable = true;
          chip.addEventListener("dragstart", (e) => {
            e.dataTransfer.setData("text/plain", JSON.stringify({ id: tk.id, kind: "timeblock" }));
          });
          chip.addEventListener("click", () => selectTask(tk.id));

          const tt = document.createElement("div");
          tt.className = "tg-side-task-title";
          tt.textContent = formatCalendarTaskTitle(tk);

          const metaRow = document.createElement("div");
          metaRow.className = "tg-side-task-meta";

          const refDate = tk.start_date || getTaskEnd(tk);
          if (refDate) {
            const dateBadge = document.createElement("span");
            const dateCls = refDate < today ? " is-overdue" : (refDate === today ? " is-today" : "");
            dateBadge.className = "tg-side-date-chip" + dateCls;
            dateBadge.textContent = I18n.formatShortWeekdayDay(refDate, state.lang);
            dateBadge.title = I18n.formatDueDate(refDate, state.lang);
            metaRow.appendChild(dateBadge);
          }

          const durBadge = document.createElement("span");
          durBadge.className = "tg-side-dur-chip";
          durBadge.textContent = tk.duration_minutes
            ? I18n.formatDuration(tk.duration_minutes, state.lang)
            : (state.lang === "en" ? "60m" : "60p");
          metaRow.appendChild(durBadge);

          chip.append(tt, metaRow);
          railList.appendChild(chip);
        }
      }
      rail.appendChild(railList);
    }

    layout.appendChild(rail);
    }
    if (isEmbedded) targetContainer.innerHTML = "";
    targetContainer.appendChild(layout);

    // Preserve user's scroll position across re-renders (drag-drop, edit, toggle, sync).
    // Only auto-scroll to default target hour on initial entry or when clicking "Today".
    const defaultTargetHour = days.includes(today) ? Math.max(6, Math.min(nowDt.getHours() - 1, 18)) : 7;
    const scrollProp = isEmbedded ? "embeddedPlanScrollTop" : "calScrollTop";
    const savedScrollTop = typeof state[scrollProp] === "number"
      ? state[scrollProp]
      : Math.max(0, defaultTargetHour * HOUR_PX);
    state[scrollProp] = savedScrollTop;

    scrollEl.scrollTop = savedScrollTop;
    const savedSideTop = typeof state.calSideRailScrollTop === "number" ? state.calSideRailScrollTop : 0;
    const sideListEl = rail ? rail.querySelector(".tg-side-list") : null;
    if (sideListEl) sideListEl.scrollTop = savedSideTop;

    requestAnimationFrame(() => {
      scrollEl.scrollTop = savedScrollTop;
      scrollEl.addEventListener("scroll", () => {
        state[scrollProp] = scrollEl.scrollTop;
      }, { passive: true });
      if (sideListEl) {
        sideListEl.scrollTop = savedSideTop;
        sideListEl.addEventListener("scroll", () => {
          state.calSideRailScrollTop = sideListEl.scrollTop;
        }, { passive: true });
      }
    });
  }

  function mountWeeklyPlanTimeGrid(containerEl, opts = {}) {
    if (!containerEl) return;
    const weekStartIso = String(opts.weekStartIso || "").trim();
    const startDt = parseISODate(weekStartIso);
    if (!startDt || Number.isNaN(startDt.getTime())) return;
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate() + i);
      days.push(toISODate(d));
    }
    const startIso = days[0];
    const endIso = days[6];
    loadExternalEventsForRange(startIso, endIso);

    const archivedIds = getArchivedListIdsSet();
    const calFiltered = (state.tasks || []).filter((tk) => {
      if (!tk) return false;
      if (tk.list_id && archivedIds.has(tk.list_id)) return false;
      const s = tk.start_date || getTaskEnd(tk);
      const e = getTaskEnd(tk) || tk.start_date;
      const inSpan = Boolean(s && e && s <= endIso && e >= startIso);
      const inDeadline = Boolean(tk.deadline && tk.deadline >= startIso && tk.deadline <= endIso);
      return inSpan || inDeadline;
    });

    renderTimeGridCalendarView(days, calFiltered, [], {
      containerEl,
      hideSideRail: true,
      mustWinTaskIds: opts.mustWinTaskIds instanceof Set ? opts.mustWinTaskIds : null,
      onAfterMutate: typeof opts.onAfterMutate === "function" ? opts.onAfterMutate : null
    });
  }

  // Rendering: Calendar View
  function renderMobileMonthCalendarView(days, cursorDt, calFiltered, today) {
    const cursorMonth = cursorDt.getMonth();
    const cursorYear = cursorDt.getFullYear();
    const firstOfMonthISO = toISODate(new Date(cursorYear, cursorMonth, 1));
    const daySet = new Set(days);

    if (!state.calendarSelectedDay || !daySet.has(state.calendarSelectedDay)) {
      state.calendarSelectedDay = (today.slice(0, 7) === firstOfMonthISO.slice(0, 7) && daySet.has(today))
        ? today
        : firstOfMonthISO;
    }

    const scheduledTasks = calFiltered.filter((task) => Boolean(getTaskEnd(task) || task.start_date));
    const deadlineTasks = calFiltered.filter((task) => Boolean(task.deadline));
    const sortedFiltered = sortTasks(calFiltered);

    const getDayBundle = (dayISO) => {
      const extEvents = (state.externalEvents || []).filter(
        (ev) => ev.start_date <= dayISO && ev.end_date >= dayISO
      );
      const dayTasks = sortTasks(
        scheduledTasks.filter((task) => {
          const s = task.start_date || getTaskEnd(task);
          const e = getTaskEnd(task) || task.start_date;
          return dayISO >= s && dayISO <= e;
        })
      );
      const renderedIds = new Set(dayTasks.map((tk) => tk.id));
      const dayDeadlines = sortTasks(
        deadlineTasks.filter((task) => task.deadline === dayISO && !renderedIds.has(task.id))
      );
      const daySteps = [];
      if (state.showCalendarSteps) {
        for (const tk of sortedFiltered) {
          for (const st of (tk.steps || [])) {
            if (st.deadline === dayISO) {
              daySteps.push({ task: tk, step: st });
            }
          }
        }
      }
      return { extEvents, dayTasks, dayDeadlines, daySteps };
    };

    const card = document.createElement("div");
    card.className = "cal-mobile-month-card";

    const weekdaysRow = document.createElement("div");
    weekdaysRow.className = "cal-mobile-weekdays";
    for (const wd of I18n.getWeekdaysShort(state.lang)) {
      const cell = document.createElement("div");
      cell.className = "cal-mobile-weekday";
      cell.textContent = wd;
      weekdaysRow.appendChild(cell);
    }

    const grid = document.createElement("div");
    grid.className = "cal-mobile-month-grid";

    const agendaWrap = document.createElement("div");
    agendaWrap.className = "cal-mobile-agenda";

    const openQuickAddForDay = (dayISO) => {
      state.draft.dueDate = dayISO;
      renderDraftOptions();
      openMobileAddSheet();
    };

    const renderAgenda = (dayISO) => {
      agendaWrap.textContent = "";
      const { extEvents, dayTasks, dayDeadlines, daySteps } = getDayBundle(dayISO);
      const totalCount = extEvents.length + dayTasks.length + dayDeadlines.length + daySteps.length;

      const hdr = document.createElement("div");
      hdr.className = "cal-mobile-agenda-head";

      const titleWrap = document.createElement("div");
      titleWrap.className = "cal-mobile-agenda-title-wrap";
      const titleEl = document.createElement("h3");
      titleEl.className = "cal-mobile-agenda-title";
      titleEl.textContent = I18n.formatCalendarDayTitle(dayISO, state.lang);
      const badge = document.createElement("span");
      badge.className = "cal-mobile-agenda-count";
      badge.textContent = String(totalCount);
      titleWrap.append(titleEl, badge);

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "cal-mobile-agenda-add";
      addBtn.title = t("calAddOnDay");
      addBtn.setAttribute("aria-label", t("calAddOnDay"));
      addBtn.textContent = "+";
      addBtn.addEventListener("click", () => openQuickAddForDay(dayISO));

      hdr.append(titleWrap, addBtn);
      agendaWrap.appendChild(hdr);

      if (totalCount === 0) {
        const empty = document.createElement("div");
        empty.className = "cal-mobile-agenda-empty";
        const msg = document.createElement("p");
        msg.textContent = t("mobileMonthEmptyDay");
        const cta = document.createElement("button");
        cta.type = "button";
        cta.className = "secondary-btn btn-sm";
        cta.textContent = `+ ${t("mobileMonthAddDay")}`;
        cta.addEventListener("click", () => openQuickAddForDay(dayISO));
        empty.append(msg, cta);
        agendaWrap.appendChild(empty);
        return;
      }

      const list = document.createElement("div");
      list.className = "cal-mobile-agenda-list";

      for (const ev of extEvents) {
        const row = document.createElement("div");
        row.className = "cal-mobile-agenda-item is-ext";
        row.style.setProperty("--item-color", getThemeHex(ev.calendar_color));
        const dot = document.createElement("span");
        dot.className = "cal-mobile-agenda-dot";
        const main = document.createElement("div");
        main.className = "cal-mobile-agenda-main";
        const tt = document.createElement("div");
        tt.className = "cal-mobile-agenda-name";
        tt.textContent = ev.title;
        const meta = document.createElement("div");
        meta.className = "cal-mobile-agenda-meta";
        const timePart = !ev.all_day && ev.start_time
          ? `${ev.start_time}${ev.end_time ? `–${ev.end_time}` : ""}`
          : t("calExternalTag");
        meta.textContent = `${ev.calendar_name} · ${timePart}`;
        main.append(tt, meta);
        row.append(dot, main);
        list.appendChild(row);
      }

      const appendTaskRow = (task, isDeadlineOnly = false) => {
        const listColor = getListVisualColor(task.list_id);
        const row = document.createElement("div");
        row.className = "cal-mobile-agenda-item"
          + (task.completed ? " completed" : "")
          + (isDeadlineOnly ? " is-deadline" : "")
          + (state.selectedTaskId === task.id ? " selected" : "");
        row.style.setProperty("--item-color", listColor);
        row.addEventListener("click", () => selectTask(task.id));

        const cb = document.createElement("button");
        cb.type = "button";
        cb.className = "task-checkbox" + (task.completed ? " checked" : "");
        cb.setAttribute("aria-label", task.completed ? t("markIncompleteLabel") : t("markCompleteLabel"));
        cb.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleTaskCompleted(task);
        });

        const main = document.createElement("div");
        main.className = "cal-mobile-agenda-main";
        const tt = document.createElement("div");
        tt.className = "cal-mobile-agenda-name";
        tt.textContent = (isDeadlineOnly ? "⏳ " : "") + (task.important ? "★ " : "") + task.title;

        const metaParts = [];
        if (task.scheduled_time) metaParts.push(`🕒 ${task.scheduled_time}`);
        if (task.duration_minutes) metaParts.push(I18n.formatDuration(task.duration_minutes, state.lang));
        if (isDeadlineOnly || (task.deadline && task.deadline === dayISO)) metaParts.push(`⏳ ${t("deadlineLabel")}`);
        const lst = task.list_id ? getListById(task.list_id) : null;
        if (lst) metaParts.push(lst.name);

        main.appendChild(tt);
        if (metaParts.length) {
          const meta = document.createElement("div");
          meta.className = "cal-mobile-agenda-meta";
          meta.textContent = metaParts.join(" · ");
          main.appendChild(meta);
        }

        row.append(cb, main);
        list.appendChild(row);
      };

      for (const task of dayTasks) appendTaskRow(task, false);
      for (const task of dayDeadlines) appendTaskRow(task, true);

      for (const { task, step } of daySteps) {
        const listColor = getListVisualColor(task.list_id);
        const row = document.createElement("div");
        row.className = "cal-mobile-agenda-item is-step" + (step.completed ? " completed" : "");
        row.style.setProperty("--item-color", listColor);
        row.addEventListener("click", () => selectTask(task.id));

        const cb = document.createElement("button");
        cb.type = "button";
        cb.className = "cal-step-cb" + (step.completed ? " checked" : "");
        cb.textContent = step.completed ? "✓" : "";
        cb.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleStepCompleted(step);
        });

        const main = document.createElement("div");
        main.className = "cal-mobile-agenda-main";
        const tt = document.createElement("div");
        tt.className = "cal-mobile-agenda-name";
        tt.textContent = step.title;
        const meta = document.createElement("div");
        meta.className = "cal-mobile-agenda-meta";
        meta.textContent = `↳ ${task.title}`;
        main.append(tt, meta);
        row.append(cb, main);
        list.appendChild(row);
      }

      agendaWrap.appendChild(list);
    };

    for (const dayISO of days) {
      const dt = parseISODate(dayISO);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-mobile-day-btn";
      btn.dataset.dayIso = dayISO;
      if (dt.getMonth() !== cursorMonth) btn.classList.add("other-month");
      if (dt.getDay() === 0 || dt.getDay() === 6) btn.classList.add("weekend");
      if (dayISO === today) btn.classList.add("is-today");
      if (dayISO === state.calendarSelectedDay) btn.classList.add("is-selected");

      const num = document.createElement("span");
      num.className = "cal-mobile-day-num";
      num.textContent = String(dt.getDate());
      btn.appendChild(num);

      const bundle = getDayBundle(dayISO);
      const dotColors = [];
      for (const tk of bundle.dayTasks) {
        if (dotColors.length >= 3) break;
        dotColors.push(tk.completed ? "var(--text-muted)" : getListVisualColor(tk.list_id));
      }
      for (const ev of bundle.extEvents) {
        if (dotColors.length >= 3) break;
        dotColors.push(getThemeHex(ev.calendar_color));
      }
      if (bundle.dayDeadlines.length && dotColors.length < 3) {
        dotColors.push("var(--danger)");
      }
      if (bundle.daySteps.length && dotColors.length < 3) {
        dotColors.push("var(--accent)");
      }

      const dotsWrap = document.createElement("span");
      dotsWrap.className = "cal-mobile-dots";
      for (const c of dotColors) {
        const dot = document.createElement("span");
        dot.className = "cal-mobile-dot";
        dot.style.background = c;
        dotsWrap.appendChild(dot);
      }
      btn.appendChild(dotsWrap);

      btn.addEventListener("click", () => {
        state.calendarSelectedDay = dayISO;
        grid.querySelectorAll(".cal-mobile-day-btn.is-selected").forEach((el) => el.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        renderAgenda(dayISO);
      });

      grid.appendChild(btn);
    }

    card.append(weekdaysRow, grid);
    els.tasksContainer.append(card, agendaWrap);
    renderAgenda(state.calendarSelectedDay);
  }

  function renderCalendarView(filtered) {
    const today = todayISO();
    if (!state.calendarCursor) state.calendarCursor = today;
    const cursorDt = parseISODate(state.calendarCursor);
    const isTimeGrid = state.calendarMode === "day" || state.calendarMode === "week";

    // In Day/Week Time-Grid, navigation & mode controls live in #main-header (2-layer chrome).
    // In Month view, keep the toolbar inside #tasks-container (with segmented Day|Week|Month and separated Steps toggle).
    if (!isTimeGrid) {
      const toolbar = document.createElement("div");
      toolbar.className = "view-toolbar cal-month-legacy-toolbar";

      const navGroup = document.createElement("div");
      navGroup.className = "toolbar-group";

      const btnPrev = document.createElement("button");
      btnPrev.type = "button";
      btnPrev.className = "toolbar-btn";
      setTrustedSvg(btnPrev, "chevronLeft");
      btnPrev.addEventListener("click", () => {
        const d = new Date(cursorDt.getFullYear(), cursorDt.getMonth() - 1, 1);
        state.calendarCursor = toISODate(d);
        renderHeader();
        renderTasks();
      });

      const btnToday = document.createElement("button");
      btnToday.type = "button";
      btnToday.className = "toolbar-btn";
      btnToday.textContent = t("today");
      btnToday.addEventListener("click", () => {
        state.calendarCursor = todayISO();
        renderHeader();
        renderTasks();
      });

      const btnNext = document.createElement("button");
      btnNext.type = "button";
      btnNext.className = "toolbar-btn";
      setTrustedSvg(btnNext, "chevronRight");
      btnNext.addEventListener("click", () => {
        const d = new Date(cursorDt.getFullYear(), cursorDt.getMonth() + 1, 1);
        state.calendarCursor = toISODate(d);
        renderHeader();
        renderTasks();
      });

      const titleEl = document.createElement("div");
      titleEl.className = "toolbar-title";
      titleEl.textContent = I18n.formatMonthYear(cursorDt.getFullYear(), cursorDt.getMonth(), state.lang);

      navGroup.append(btnPrev, btnToday, btnNext, titleEl);

      const modeGroup = document.createElement("div");
      modeGroup.className = "toolbar-group";

      const hasExtCals = (state.externalCalendars || []).length > 0;
      const btnSync = document.createElement("button");
      btnSync.type = "button";
      btnSync.className = "toolbar-btn cal-sync-btn";
      btnSync.textContent = hasExtCals ? t("calSyncBtn") : t("calNoExtHint");
      btnSync.addEventListener("click", () => {
        if (hasExtCals) {
          syncAllExternalCalendars(btnSync);
        } else {
          renderExternalCalendarsSettings();
          loadExternalCalendars();
          els.settingsModal.classList.remove("hidden");
        }
      });

      const btnSteps = document.createElement("button");
      btnSteps.type = "button";
      btnSteps.className = "toolbar-btn cal-hdr-steps-btn" + (state.showCalendarSteps ? " active" : "");
      btnSteps.title = `${t("calToggleStepsTitle")} (${t("toggleStepsBtn")})`;
      btnSteps.setAttribute("aria-pressed", String(state.showCalendarSteps));
      setTrustedSvg(btnSteps, "stepsToggle");
      btnSteps.addEventListener("click", () => {
        state.showCalendarSteps = !state.showCalendarSteps;
        localStorage.setItem("localTodo.calSteps", String(state.showCalendarSteps));
        renderTasks();
      });

      const seg = document.createElement("div");
      seg.className = "fluent-segmented cal-mode-seg";
      for (const m of [
        { id: "day", label: t("calDay") },
        { id: "week", label: t("calWeek") },
        { id: "month", label: t("calMonth") }
      ]) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "fluent-seg-btn" + (state.calendarMode === m.id ? " active" : "");
        b.textContent = m.label;
        b.addEventListener("click", () => {
          state.calendarMode = m.id;
          localStorage.setItem("localTodo.calMode", m.id);
          renderHeader();
          renderTasks();
        });
        seg.appendChild(b);
      }

      modeGroup.append(btnSync, btnSteps, seg);
      toolbar.append(navGroup, modeGroup);
      els.tasksContainer.appendChild(toolbar);
    }

    // Legend / Quick List Filter Bar (Layer 2) + Hide [List] prefix toggle
    const showListPill = Boolean(state.searchQuery.trim()) || !state.activeView.startsWith("list:");
    const sourceCountMap = new Map();
    for (const task of filtered) {
      const k = task.list_id || "__tasks__";
      sourceCountMap.set(k, (sourceCountMap.get(k) || 0) + 1);
    }
    if (state.calListFilter && !sourceCountMap.has(state.calListFilter)) {
      state.calListFilter = null;
    }
    const legendSources = [];
    if (sourceCountMap.has("__tasks__")) {
      legendSources.push({
        key: "__tasks__",
        label: t("smartTasks"),
        color: getListVisualColor(null),
        count: sourceCountMap.get("__tasks__")
      });
    }
    for (const lst of state.lists) {
      if (sourceCountMap.has(lst.id)) {
        legendSources.push({
          key: lst.id,
          label: lst.name,
          color: getListVisualColor(lst.id),
          count: sourceCountMap.get(lst.id)
        });
      }
    }

    if (legendSources.length >= 2 || isTimeGrid) {
      const legendBar = document.createElement("div");
      legendBar.className = "cal-legend-bar"
        + (isTimeGrid ? " is-compact" : "")
        + ((state.mobileCalFilterOpen || state.calListFilter) ? " mobile-filter-open" : "");

      if (legendSources.length >= 2) {
        const lbl = document.createElement("span");
        lbl.className = "cal-legend-label";
        lbl.textContent = `${t("calLegendLabel")}:`;
        legendBar.appendChild(lbl);

        const allPill = document.createElement("button");
        allPill.type = "button";
        allPill.className = "cal-legend-pill" + (!state.calListFilter ? " active" : "");
        allPill.textContent = `${t("calFilterAll")} (${filtered.length})`;
        allPill.addEventListener("click", () => {
          state.calListFilter = null;
          renderTasks();
        });
        legendBar.appendChild(allPill);

        for (const src of legendSources) {
          const lp = document.createElement("button");
          lp.type = "button";
          lp.className = "cal-legend-pill" + (state.calListFilter === src.key ? " active" : "");
          lp.style.setProperty("--list-color", src.color);
          const dot = document.createElement("span");
          dot.className = "cal-list-dot";
          const nameSpan = document.createElement("span");
          nameSpan.textContent = src.label;
          const cntSpan = document.createElement("span");
          cntSpan.className = "cal-legend-count";
          cntSpan.textContent = String(src.count);
          lp.append(dot, nameSpan, cntSpan);
          lp.addEventListener("click", () => {
            state.calListFilter = state.calListFilter === src.key ? null : src.key;
            renderTasks();
          });
          legendBar.appendChild(lp);
        }
      }

      // Compact Hide [List] prefix toggle at the right end of Layer 2
      const prefixToggle = document.createElement("button");
      prefixToggle.type = "button";
      prefixToggle.className = "cal-prefix-toggle" + (state.calHideListPrefix ? " active" : "");
      prefixToggle.title = t("calHideListPrefixTitle");
      prefixToggle.setAttribute("aria-pressed", String(state.calHideListPrefix));
      const pIcon = document.createElement("span");
      pIcon.setAttribute("aria-hidden", "true");
      setTrustedSvg(pIcon, "tagFilter");
      const pTxt = document.createElement("span");
      pTxt.textContent = t("calHideListPrefix");
      prefixToggle.append(pIcon, pTxt);
      prefixToggle.addEventListener("click", () => {
        state.calHideListPrefix = !state.calHideListPrefix;
        localStorage.setItem("localTodo.calHideListPrefix", String(state.calHideListPrefix));
        renderTasks();
      });
      legendBar.appendChild(prefixToggle);

      els.tasksContainer.appendChild(legendBar);
    }

    const calFiltered = state.calListFilter
      ? filtered.filter((task) => (task.list_id || "__tasks__") === state.calListFilter)
      : filtered;

    const days = [];
    if (state.calendarMode === "day") {
      days.push(state.calendarCursor);
    } else if (state.calendarMode === "week") {
      const monday = getMondayOfWeekISO(state.calendarCursor);
      for (let i = 0; i < 7; i++) days.push(addDaysISO(monday, i));
    } else {
      const firstOfMonth = toISODate(new Date(cursorDt.getFullYear(), cursorDt.getMonth(), 1));
      const startMonday = getMondayOfWeekISO(firstOfMonth);
      for (let i = 0; i < 42; i++) days.push(addDaysISO(startMonday, i));
    }

    // Lazy-load external Google Calendar events for the visible date window
    if (days.length > 0) {
      loadExternalEventsForRange(days[0], days[days.length - 1]);
    }

    const unscheduledForTimeGrid = calFiltered.filter(
      (task) => !getTaskEnd(task) && !task.start_date && !task.deadline && !getEarliestStepDeadline(task) && !task.completed
    );

    if (state.calendarMode === "day" || state.calendarMode === "week") {
      renderTimeGridCalendarView(days, calFiltered, unscheduledForTimeGrid);
      return;
    }

    if (window.innerWidth <= 768) {
      renderMobileMonthCalendarView(days, cursorDt, calFiltered, today);
      return;
    }

    const wrap = document.createElement("div");
    wrap.className = "calendar-grid-wrap";

    const weekdaysRow = document.createElement("div");
    weekdaysRow.className = "calendar-weekdays";
    for (const wd of I18n.getWeekdaysShort(state.lang)) {
      const cell = document.createElement("div");
      cell.className = "calendar-weekday";
      cell.textContent = wd;
      weekdaysRow.appendChild(cell);
    }

    const grid = document.createElement("div");
    grid.className = "calendar-grid" + (state.calendarMode === "week" ? " week-mode" : "");

    const scheduledTasks = calFiltered.filter((task) => Boolean(getTaskEnd(task) || task.start_date));
    const deadlineTasks = calFiltered.filter((task) => Boolean(task.deadline));
    const unscheduledTasks = calFiltered.filter(
      (task) => !getTaskEnd(task) && !task.start_date && !task.deadline && !getEarliestStepDeadline(task) && !task.completed
    );

    function buildListPillEl(task, listColor) {
      const lst = task.list_id ? getListById(task.list_id) : null;
      const pillEl = document.createElement("span");
      pillEl.className = "cal-list-pill";
      pillEl.style.setProperty("--list-color", listColor);
      const dot = document.createElement("span");
      dot.className = "cal-list-dot";
      const txt = document.createElement("span");
      txt.textContent = lst ? lst.name : t("smartTasks");
      pillEl.append(dot, txt);
      return pillEl;
    }

    function buildDockedStepRow(task, step) {
      const stepBreached = !step.completed && (
        step.deadline < today ||
        Boolean(task.deadline && step.deadline > task.deadline)
      );
      const row = document.createElement("div");
      row.className = "cal-step-docked" + (step.completed ? " completed" : stepBreached ? " breached" : "");
      row.title = t("calStepTooltip", step.title, task.title);
      row.draggable = true;
      row.addEventListener("dragstart", (e) => {
        e.stopPropagation();
        e.dataTransfer.setData("text/plain", JSON.stringify({
          kind: "step",
          taskId: task.id,
          stepId: step.id
        }));
      });
      row.addEventListener("click", (e) => {
        e.stopPropagation();
        selectTask(task.id);
      });

      const cb = document.createElement("button");
      cb.type = "button";
      cb.className = "cal-step-cb" + (step.completed ? " checked" : "");
      cb.textContent = step.completed ? "✓" : "";
      cb.title = step.completed ? t("markIncompleteLabel") : t("markCompleteLabel");
      cb.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleStepCompleted(step);
      });

      const titleEl = document.createElement("span");
      titleEl.className = "cal-step-docked-title";
      titleEl.textContent = step.title;

      row.append(cb, titleEl);
      return row;
    }

    for (const dayISO of days) {
      const dt = parseISODate(dayISO);
      const cell = document.createElement("div");
      cell.className = "calendar-cell";
      if (state.calendarMode === "month" && dt.getMonth() !== cursorDt.getMonth()) {
        cell.classList.add("other-month");
      }
      if (dt.getDay() === 0 || dt.getDay() === 6) cell.classList.add("weekend");
      if (dayISO === today) cell.classList.add("is-today");

      cell.addEventListener("dragover", (e) => {
        e.preventDefault();
        cell.classList.add("drag-over");
      });
      cell.addEventListener("dragleave", () => cell.classList.remove("drag-over"));
      cell.addEventListener("drop", async (e) => {
        e.preventDefault();
        cell.classList.remove("drag-over");
        const rawData = e.dataTransfer.getData("text/plain");
        if (!rawData) return;
        let payloadInfo = { id: rawData, kind: "schedule" };
        try {
          const parsed = JSON.parse(rawData);
          if (parsed && (parsed.id || parsed.stepId)) payloadInfo = parsed;
        } catch (_) {}

        if (payloadInfo.kind === "step") {
          const pTask = getTaskById(payloadInfo.taskId);
          const step = pTask && pTask.steps ? pTask.steps.find((s) => s.id === payloadInfo.stepId) : null;
          if (step && step.deadline !== dayISO) {
            await updateStep(step, { deadline: dayISO });
          }
          return;
        }

        const task = getTaskById(payloadInfo.id);
        if (!task) return;

        if (payloadInfo.kind === "deadline") {
          await updateTask(task.id, { deadline: dayISO });
          return;
        }

        const oldEnd = getTaskEnd(task);
        const patch = { end_date: dayISO };
        if (task.start_date && oldEnd) {
          const span = diffDaysISO(task.start_date, oldEnd);
          patch.start_date = addDaysISO(dayISO, -span);
        }
        await updateTask(task.id, patch);
      });

      const head = document.createElement("div");
      head.className = "cal-cell-head";

      const dayNum = document.createElement("span");
      dayNum.className = "cal-day-num";
      dayNum.textContent = String(dt.getDate());

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "cal-add-btn";
      addBtn.textContent = "+";
      addBtn.title = t("calAddOnDay");
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.draft.dueDate = dayISO;
        renderDraftOptions();
        els.addTaskOptions.classList.remove("hidden");
        els.addTaskInput.focus();
      });

      head.append(dayNum, addBtn);
      cell.appendChild(head);

      const eventsWrap = document.createElement("div");
      eventsWrap.className = "cal-events";

      // Pre-group scheduled steps for this day by parent task ID
      const dayStepsByParent = new Map();
      const sortedFiltered = sortTasks(calFiltered);
      const taskByIdInDay = new Map();
      if (state.showCalendarSteps) {
        for (const task of sortedFiltered) {
          const matchingSteps = (task.steps || []).filter((s) => s.deadline === dayISO);
          if (matchingSteps.length > 0) {
            matchingSteps.sort((a, b) => Number(a.completed) - Number(b.completed));
            dayStepsByParent.set(task.id, matchingSteps);
            taskByIdInDay.set(task.id, task);
          }
        }
      }
      const consumedStepParents = new Set();

      const dayTasks = sortTasks(
        scheduledTasks.filter((task) => {
          const s = task.start_date || getTaskEnd(task);
          const e = getTaskEnd(task) || task.start_date;
          return dayISO >= s && dayISO <= e;
        })
      );

      const renderedScheduleTaskIds = new Set();
      const isWeek = state.calendarMode === "week";

      // Read-only External Calendar events in Month view
      const monthExtEvents = (state.externalEvents || []).filter(
        (ev) => ev.start_date <= dayISO && ev.end_date >= dayISO
      );
      for (const ev of monthExtEvents.slice(0, 3)) {
        const ep = document.createElement("div");
        ep.className = "cal-ext-pill";
        ep.style.setProperty("--ext-color", getThemeHex(ev.calendar_color));
        if (!ev.all_day && ev.start_time) {
          const tm = document.createElement("span");
          tm.className = "cal-ext-time";
          tm.textContent = ev.start_time;
          ep.appendChild(tm);
        }
        const tt = document.createElement("span");
        tt.className = "cal-ext-title";
        tt.textContent = ev.title;
        ep.appendChild(tt);
        ep.title = `${ev.calendar_name}: ${ev.title}${ev.start_time ? ` (${ev.start_time}–${ev.end_time || ""})` : ""}`;
        eventsWrap.appendChild(ep);
      }

      function appendParentCardWithDockedSteps(cardEl, task, listColor) {
        cardEl.style.setProperty("--list-color", listColor);
        const childSteps = dayStepsByParent.get(task.id);
        if (childSteps && childSteps.length > 0) {
          consumedStepParents.add(task.id);
          const cluster = document.createElement("div");
          cluster.className = "cal-cluster";
          cluster.dataset.parentTaskId = task.id;
          cluster.style.setProperty("--list-color", listColor);

          const stepsBox = document.createElement("div");
          stepsBox.className = "cal-cluster-steps";
          for (const step of childSteps) {
            stepsBox.appendChild(buildDockedStepRow(task, step));
          }
          cluster.append(cardEl, stepsBox);
          eventsWrap.appendChild(cluster);
        } else {
          cardEl.dataset.parentTaskId = task.id;
          eventsWrap.appendChild(cardEl);
        }
      }

      for (const task of dayTasks) {
        renderedScheduleTaskIds.add(task.id);
        const endDate = getTaskEnd(task);
        const hasSameDayDeadline = Boolean(task.deadline && task.deadline === dayISO);
        const dlBreached = hasSameDayDeadline && isTaskDeadlineBreached(task, today);
        const listColor = getListVisualColor(task.list_id);

        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = isWeek ? "cal-week-card" : "cal-pill";
        if (task.completed) pill.classList.add("completed");
        else if (endDate && endDate < today) pill.classList.add("overdue");
        else if (getTaskStatus(task) === "in_progress") pill.classList.add("in-progress");
        if (hasSameDayDeadline) pill.classList.add("has-deadline");
        if (dlBreached) pill.classList.add("deadline-breached");
        if (state.selectedTaskId === task.id) pill.classList.add("selected");

        const durTag = task.duration_minutes ? I18n.formatDuration(task.duration_minutes, state.lang) : "";
        if (isWeek) {
          const titleSpan = document.createElement("span");
          titleSpan.className = "cal-week-card-title";
          titleSpan.textContent = (task.important ? "★ " : "") + task.title;
          pill.appendChild(titleSpan);

          const metaDiv = document.createElement("span");
          metaDiv.className = "cal-week-card-meta";
          let hasMeta = false;
          if (showListPill) {
            metaDiv.appendChild(buildListPillEl(task, listColor));
            hasMeta = true;
          }
          if (hasSameDayDeadline) {
            const s = document.createElement("span");
            s.textContent = `⏳ ${t("deadlineLabel")}`;
            metaDiv.appendChild(s);
            hasMeta = true;
          }
          if (durTag) {
            const s = document.createElement("span");
            s.textContent = `⏱ ${durTag}`;
            metaDiv.appendChild(s);
            hasMeta = true;
          }
          if (task.steps && task.steps.length > 0) {
            const doneS = task.steps.filter((st) => st.completed).length;
            const s = document.createElement("span");
            s.textContent = `☑ ${doneS}/${task.steps.length}`;
            metaDiv.appendChild(s);
            hasMeta = true;
          }
          if (hasMeta) pill.appendChild(metaDiv);
          pill.title = hasSameDayDeadline ? `${task.title} · ⏳ ${t("deadlineLabel")}` : task.title;
        } else {
          const baseText = (task.important ? "★ " : "") + task.title + (durTag ? ` (${durTag})` : "");
          const txtSpan = document.createElement("span");
          txtSpan.className = "cal-pill-text";
          txtSpan.textContent = baseText;
          pill.appendChild(txtSpan);
          if (hasSameDayDeadline) {
            const flagSpan = document.createElement("span");
            flagSpan.className = "cal-inline-flag";
            flagSpan.textContent = "⏳";
            pill.appendChild(flagSpan);
            pill.title = `${baseText} · ⏳ ${t("deadlineLabel")}`;
          } else {
            pill.title = baseText;
          }
        }
        pill.draggable = true;
        pill.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", JSON.stringify({ id: task.id, kind: "schedule" }));
        });
        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          selectTask(task.id);
        });
        appendParentCardWithDockedSteps(pill, task, listColor);
      }

      // Separate Deadline pills (only when NOT already merged into same-day schedule card)
      const dayDeadlines = sortTasks(
        deadlineTasks.filter((task) => task.deadline === dayISO && !renderedScheduleTaskIds.has(task.id))
      );
      for (const task of dayDeadlines) {
        const listColor = getListVisualColor(task.list_id);
        const dlPill = document.createElement("button");
        dlPill.type = "button";
        dlPill.className = isWeek ? "cal-week-card deadline-card" : "cal-pill deadline-pill";
        if (task.completed) dlPill.classList.add("completed");
        if (state.selectedTaskId === task.id) dlPill.classList.add("selected");
        if (isWeek) {
          const titleSpan = document.createElement("span");
          titleSpan.className = "cal-week-card-title";
          titleSpan.textContent = `⏳ ${task.title}`;
          const metaDiv = document.createElement("span");
          metaDiv.className = "cal-week-card-meta";
          if (showListPill) metaDiv.appendChild(buildListPillEl(task, listColor));
          const dlTxt = document.createElement("span");
          dlTxt.textContent = t("deadlineLabel");
          metaDiv.appendChild(dlTxt);
          dlPill.append(titleSpan, metaDiv);
          dlPill.title = `${t("deadlineLabel")}: ${task.title}`;
        } else {
          dlPill.textContent = `⏳ ${t("nlpChipDeadline")}: ${task.title}`;
          dlPill.title = dlPill.textContent;
        }
        dlPill.draggable = true;
        dlPill.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", JSON.stringify({ id: task.id, kind: "deadline" }));
        });
        dlPill.addEventListener("click", (e) => {
          e.stopPropagation();
          selectTask(task.id);
        });
        appendParentCardWithDockedSteps(dlPill, task, listColor);
      }

      // Orphan Scheduled Steps (Parent not present on this day) -> Grouped by Parent!
      if (state.showCalendarSteps) {
        for (const [parentId, steps] of dayStepsByParent.entries()) {
          if (consumedStepParents.has(parentId)) continue;
          const parentTask = taskByIdInDay.get(parentId);
          if (!parentTask) continue;
          const listColor = getListVisualColor(parentTask.list_id);

          const groupEl = document.createElement("div");
          groupEl.className = "cal-orphan-group";
          groupEl.dataset.parentTaskId = parentTask.id;
          groupEl.style.setProperty("--list-color", listColor);

          const oHeader = document.createElement("div");
          oHeader.className = "cal-orphan-header";
          oHeader.title = parentTask.title;
          oHeader.addEventListener("click", (e) => {
            e.stopPropagation();
            selectTask(parentTask.id);
          });
          const pTitle = document.createElement("span");
          pTitle.className = "cal-orphan-parent-title";
          pTitle.textContent = `↳ ${parentTask.title}`;
          oHeader.appendChild(pTitle);
          if (showListPill && isWeek) {
            oHeader.appendChild(buildListPillEl(parentTask, listColor));
          }

          const stepsBox = document.createElement("div");
          stepsBox.className = "cal-cluster-steps";
          for (const step of steps) {
            stepsBox.appendChild(buildDockedStepRow(parentTask, step));
          }

          groupEl.append(oHeader, stepsBox);
          eventsWrap.appendChild(groupEl);
        }
      }

      cell.appendChild(eventsWrap);
      grid.appendChild(cell);
    }

    // Cross-day hover highlight linking parent & all its steps/cards
    let activeRelHighlightId = null;
    const clearRelHighlight = () => {
      if (!activeRelHighlightId) return;
      grid.querySelectorAll(".cal-rel-highlight").forEach((el) => el.classList.remove("cal-rel-highlight"));
      activeRelHighlightId = null;
    };
    grid.addEventListener("mouseover", (e) => {
      const target = e.target.closest("[data-parent-task-id]");
      const pid = target ? target.dataset.parentTaskId : null;
      if (pid === activeRelHighlightId) return;
      clearRelHighlight();
      if (pid) {
        activeRelHighlightId = pid;
        grid.querySelectorAll(`[data-parent-task-id="${pid}"]`).forEach((el) => {
          el.classList.add("cal-rel-highlight");
        });
      }
    });
    grid.addEventListener("mouseleave", clearRelHighlight);

    wrap.append(weekdaysRow, grid);
    els.tasksContainer.appendChild(wrap);

    if (unscheduledTasks.length > 0) {
      const tray = document.createElement("div");
      tray.className = "cal-unscheduled-tray";

      const hdr = document.createElement("button");
      hdr.type = "button";
      hdr.className = "section-header-btn" + (state.unscheduledCollapsed ? " collapsed" : "");
      hdr.style.marginTop = "0";
      hdr.textContent = `${state.unscheduledCollapsed ? "▶" : "▼"} ${t("calUnscheduled")} (${unscheduledTasks.length})`;
      hdr.addEventListener("click", () => {
        state.unscheduledCollapsed = !state.unscheduledCollapsed;
        renderTasks();
      });
      tray.appendChild(hdr);

      if (!state.unscheduledCollapsed) {
        const chips = document.createElement("div");
        chips.className = "cal-unscheduled-chips";
        for (const task of unscheduledTasks) {
          const chip = document.createElement("div");
          chip.className = "cal-unscheduled-chip";
          chip.draggable = true;
          chip.textContent = task.title;
          chip.addEventListener("dragstart", (e) => {
            e.dataTransfer.setData("text/plain", JSON.stringify({ id: task.id, kind: "schedule" }));
          });
          chip.addEventListener("click", () => selectTask(task.id));
          chips.appendChild(chip);
        }
        tray.appendChild(chips);
      }
      els.tasksContainer.appendChild(tray);
    }
  }

  // Rendering: Timeline (Gantt) View
  function renderTimelineView(filtered) {
    const today = todayISO();
    const rangeCfg = {
      "2w": { days: 14, colW: 48 },
      "1m": { days: 30, colW: 36 },
      "3m": { days: 90, colW: 18 }
    };
    const cfg = rangeCfg[state.timelineRange] || rangeCfg["1m"];
    const startISO = state.timelineStart;
    const endISO = addDaysISO(startISO, cfg.days - 1);

    const toolbar = document.createElement("div");
    toolbar.className = "view-toolbar";

    const navGroup = document.createElement("div");
    navGroup.className = "toolbar-group";

    const stepDays = Math.max(7, Math.floor(cfg.days / 2));
    const btnPrev = document.createElement("button");
    btnPrev.type = "button";
    btnPrev.className = "toolbar-btn";
    setTrustedSvg(btnPrev, "chevronLeft");
    btnPrev.addEventListener("click", () => {
      state.timelineStart = addDaysISO(state.timelineStart, -stepDays);
      renderTasks();
    });

    const btnToday = document.createElement("button");
    btnToday.type = "button";
    btnToday.className = "toolbar-btn";
    btnToday.textContent = t("today");
    btnToday.addEventListener("click", () => {
      state.timelineStart = addDaysISO(todayISO(), -3);
      renderTasks();
    });

    const btnNext = document.createElement("button");
    btnNext.type = "button";
    btnNext.className = "toolbar-btn";
    setTrustedSvg(btnNext, "chevronRight");
    btnNext.addEventListener("click", () => {
      state.timelineStart = addDaysISO(state.timelineStart, stepDays);
      renderTasks();
    });

    const rangeLabel = document.createElement("div");
    rangeLabel.className = "toolbar-title";
    rangeLabel.textContent = `${I18n.formatDueDate(startISO, state.lang)} – ${I18n.formatDueDate(endISO, state.lang)}`;

    navGroup.append(btnPrev, btnToday, btnNext, rangeLabel);

    const zoomGroup = document.createElement("div");
    zoomGroup.className = "toolbar-group";

    const hint = document.createElement("span");
    hint.className = "toolbar-hint";
    hint.textContent = t("tlDragHint");

    const btnTlSteps = document.createElement("button");
    btnTlSteps.type = "button";
    btnTlSteps.className = "toolbar-btn" + (state.showTimelineSteps ? " active" : "");
    btnTlSteps.textContent = t("toggleStepsBtn");
    btnTlSteps.addEventListener("click", () => {
      state.showTimelineSteps = !state.showTimelineSteps;
      localStorage.setItem("localTodo.tlSteps", String(state.showTimelineSteps));
      renderTasks();
    });

    zoomGroup.append(hint, btnTlSteps);

    for (const [key, lblKey] of [["2w", "tlTwoWeeks"], ["1m", "tlOneMonth"], ["3m", "tlThreeMonths"]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toolbar-btn" + (state.timelineRange === key ? " active" : "");
      btn.textContent = t(lblKey);
      btn.addEventListener("click", () => {
        state.timelineRange = key;
        localStorage.setItem("localTodo.tlRange", key);
        renderTasks();
      });
      zoomGroup.appendChild(btn);
    }

    toolbar.append(navGroup, zoomGroup);
    els.tasksContainer.appendChild(toolbar);

    const scheduled = sortTasks(
      filtered.filter((task) => Boolean(task.start_date || getTaskEnd(task) || task.deadline || getEarliestStepDeadline(task)))
    );
    const unscheduled = sortTasks(
      filtered.filter((task) => !task.start_date && !getTaskEnd(task) && !task.deadline && !getEarliestStepDeadline(task) && !task.completed)
    );

    const daysArr = [];
    for (let i = 0; i < cfg.days; i++) daysArr.push(addDaysISO(startISO, i));

    const totalTrackWidth = cfg.days * cfg.colW;
    const todayIdx = diffDaysISO(startISO, today);

    const card = document.createElement("div");
    card.className = "timeline-card";

    const scroll = document.createElement("div");
    scroll.className = "timeline-scroll";

    const inner = document.createElement("div");
    inner.className = "timeline-inner";
    inner.style.width = `${230 + totalTrackWidth}px`;

    const headerRow = document.createElement("div");
    headerRow.className = "timeline-header-row";

    const leftHead = document.createElement("div");
    leftHead.className = "timeline-left-col";
    leftHead.textContent = `${t("tlTaskCol")} (${scheduled.length})`;

    const daysHead = document.createElement("div");
    daysHead.className = "timeline-days-header";
    for (const dISO of daysArr) {
      const dt = parseISODate(dISO);
      const cell = document.createElement("div");
      cell.className = "timeline-day-head";
      cell.style.width = `${cfg.colW}px`;
      if (dt.getDay() === 0 || dt.getDay() === 6) cell.classList.add("weekend");
      if (dISO === today) cell.classList.add("is-today");
      cell.textContent = cfg.colW >= 34
        ? `${dt.getDate()}/${dt.getMonth() + 1}`
        : (dt.getDate() === 1 ? `1/${dt.getMonth() + 1}` : String(dt.getDate()));
      daysHead.appendChild(cell);
    }
    headerRow.append(leftHead, daysHead);
    inner.appendChild(headerRow);

    if (scheduled.length === 0) {
      const empty = document.createElement("div");
      empty.className = "board-empty-hint";
      empty.style.padding = "28px";
      empty.textContent = t("tlEmptyScheduled");
      inner.appendChild(empty);
    } else {
      for (const task of scheduled) {
        const hasSteps = Boolean(task.steps && task.steps.length > 0);
        const expanded = isTimelineTaskExpanded(task);

        const row = document.createElement("div");
        row.className = "timeline-row" + (task.completed ? " completed" : "");

        const label = document.createElement("div");
        label.className = "timeline-row-label";

        if (hasSteps && state.showTimelineSteps) {
          const expBtn = document.createElement("button");
          expBtn.type = "button";
          expBtn.className = "tl-expand-btn" + (expanded ? "" : " collapsed");
          setTrustedSvg(expBtn, "chevronDown");
          expBtn.title = t("tlExpandSteps");
          expBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (expanded) {
              state.collapsedTimelineTasks.add(task.id);
              state.expandedTimelineTasks.delete(task.id);
            } else {
              state.collapsedTimelineTasks.delete(task.id);
              state.expandedTimelineTasks.add(task.id);
            }
            renderTasks();
          });
          label.appendChild(expBtn);
        }

        const cb = document.createElement("button");
        cb.type = "button";
        cb.className = "task-checkbox" + (task.completed ? " checked" : "");
        cb.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleTaskCompleted(task, cb);
        });
        const labelTxt = document.createElement("span");
        labelTxt.className = "timeline-row-label-text";
        labelTxt.textContent = task.title;
        label.append(cb, labelTxt);

        if (hasSteps) {
          const doneCount = task.steps.filter((s) => s.completed).length;
          const badge = document.createElement("span");
          badge.className = "tl-steps-badge";
          badge.textContent = `${doneCount}/${task.steps.length}`;
          label.appendChild(badge);
        }

        label.addEventListener("click", () => selectTask(task.id));

        const track = document.createElement("div");
        track.className = "timeline-track";
        track.style.width = `${totalTrackWidth}px`;

        for (const dISO of daysArr) {
          const dt = parseISODate(dISO);
          const gc = document.createElement("div");
          gc.className = "timeline-grid-cell";
          gc.style.width = `${cfg.colW}px`;
          if (dt.getDay() === 0 || dt.getDay() === 6) gc.classList.add("weekend");
          track.appendChild(gc);
        }

        if (todayIdx >= 0 && todayIdx < cfg.days) {
          const line = document.createElement("div");
          line.className = "timeline-today-line";
          line.style.left = `${todayIdx * cfg.colW + Math.floor(cfg.colW / 2)}px`;
          track.appendChild(line);
        }

        const endDate = getTaskEnd(task);
        const hasSchedule = Boolean(task.start_date || endDate);
        const tStart = task.start_date || endDate;
        const tEnd = endDate || task.start_date;

        // Rollup span rail connecting steps & parent task dates
        const allDates = [];
        if (tStart) allDates.push(tStart);
        if (tEnd) allDates.push(tEnd);
        if (task.deadline) allDates.push(task.deadline);
        for (const s of task.steps || []) {
          if (s.deadline) allDates.push(s.deadline);
        }
        if (allDates.length > 1) {
          allDates.sort();
          const minD = allDates[0];
          const maxD = allDates[allDates.length - 1];
          const minOff = diffDaysISO(startISO, minD);
          const maxOff = diffDaysISO(startISO, maxD);
          const cMin = Math.max(0, minOff);
          const cMax = Math.min(cfg.days - 1, maxOff);
          if (cMax > cMin && (!hasSchedule || minD < tStart || maxD > tEnd)) {
            const rollup = document.createElement("div");
            rollup.className = "timeline-rollup-span";
            const rLeft = cMin * cfg.colW + Math.floor(cfg.colW / 2);
            const rRight = cMax * cfg.colW + Math.floor(cfg.colW / 2);
            rollup.style.left = `${rLeft}px`;
            rollup.style.width = `${Math.max(8, rRight - rLeft)}px`;
            track.appendChild(rollup);
          }
        }

        let barLeftPx = null;
        let barRightPx = null;
        let outLabelEl = null;
        const deadlineInsideBar = Boolean(task.deadline && hasSchedule && task.deadline >= tStart && task.deadline <= tEnd);

        if (hasSchedule) {
          const startOffset = diffDaysISO(startISO, tStart);
          const endOffset = diffDaysISO(startISO, tEnd);
          const clampedStart = Math.max(0, startOffset);
          const clampedEnd = Math.min(cfg.days - 1, endOffset);

          if (clampedEnd >= clampedStart) {
            const bar = document.createElement("div");
            bar.className = "timeline-bar";
            if (task.completed) bar.classList.add("completed");
            else if ((endDate && endDate < today) || (deadlineInsideBar && isTaskDeadlineBreached(task, today))) {
              bar.classList.add("overdue");
            } else if (getTaskStatus(task) === "in_progress") {
              bar.classList.add("in-progress");
            }
            if (deadlineInsideBar) bar.classList.add("has-inline-flag");
            if (state.selectedTaskId === task.id) bar.classList.add("selected");

            const initLeft = clampedStart * cfg.colW + 2;
            const initWidth = Math.max(cfg.colW - 4, (clampedEnd - clampedStart + 1) * cfg.colW - 4);
            bar.style.left = `${initLeft}px`;
            bar.style.width = `${initWidth}px`;
            barLeftPx = initLeft;
            barRightPx = initLeft + initWidth;

            const durTag = task.duration_minutes ? I18n.formatDuration(task.duration_minutes, state.lang) : "";
            const stepsTag = hasSteps
              ? `${task.steps.filter((s) => s.completed).length}/${task.steps.length}`
              : "";
            const rangeSpanTag = (tStart && tEnd && tStart !== tEnd)
              ? I18n.formatDateRange(tStart, tEnd, state.lang)
              : "";
            const barInsideText = durTag || rangeSpanTag || stepsTag;
            bar.title = `${task.title}${durTag ? " · " + durTag : ""}${deadlineInsideBar ? " · ⏳ " + I18n.formatDueDate(task.deadline, state.lang) : ""}`;

            const leftHandle = document.createElement("div");
            leftHandle.className = "timeline-resize-handle left";
            const rightHandle = document.createElement("div");
            rightHandle.className = "timeline-resize-handle right";

            bar.appendChild(leftHandle);
            if (initWidth >= 72) {
              if (barInsideText) {
                const barTxt = document.createElement("span");
                barTxt.className = "timeline-bar-text";
                barTxt.textContent = barInsideText;
                bar.appendChild(barTxt);
              }
              if (deadlineInsideBar) {
                const flagEl = document.createElement("span");
                flagEl.className = "timeline-bar-flag";
                flagEl.textContent = "⏳";
                bar.appendChild(flagEl);
              }
            } else {
              if (deadlineInsideBar) {
                const flagEl = document.createElement("span");
                flagEl.className = "timeline-bar-flag";
                flagEl.textContent = "⏳";
                bar.appendChild(flagEl);
              }
              if (durTag) {
                outLabelEl = document.createElement("span");
                outLabelEl.className = "timeline-bar-label-outside";
                outLabelEl.textContent = durTag;
                outLabelEl.style.left = `${initLeft + initWidth + 8}px`;
                track.appendChild(outLabelEl);
              }
            }
            bar.appendChild(rightHandle);

            let dragMode = null;
            let startX = 0;
            let moved = false;

            const onPointerDown = (mode) => (e) => {
              e.stopPropagation();
              dragMode = mode;
              startX = e.clientX;
              moved = false;
              bar.setPointerCapture(e.pointerId);
            };

            bar.addEventListener("pointerdown", onPointerDown("move"));
            leftHandle.addEventListener("pointerdown", onPointerDown("left"));
            rightHandle.addEventListener("pointerdown", onPointerDown("right"));

            bar.addEventListener("pointermove", (e) => {
              if (!dragMode) return;
              const dx = e.clientX - startX;
              if (Math.abs(dx) > 4) moved = true;
              const deltaDays = Math.round(dx / cfg.colW);
              if (dragMode === "move") {
                bar.style.left = `${initLeft + deltaDays * cfg.colW}px`;
              } else if (dragMode === "right") {
                const newW = Math.max(cfg.colW - 4, initWidth + deltaDays * cfg.colW);
                bar.style.width = `${newW}px`;
              } else if (dragMode === "left") {
                const maxShift = clampedEnd - clampedStart;
                const safeDelta = Math.min(maxShift, deltaDays);
                bar.style.left = `${initLeft + safeDelta * cfg.colW}px`;
                bar.style.width = `${Math.max(cfg.colW - 4, initWidth - safeDelta * cfg.colW)}px`;
              }
            });

            bar.addEventListener("pointerup", async (e) => {
              if (!dragMode) return;
              const mode = dragMode;
              dragMode = null;
              if (bar.hasPointerCapture(e.pointerId)) bar.releasePointerCapture(e.pointerId);

              const deltaDays = Math.round((e.clientX - startX) / cfg.colW);
              if (!moved || deltaDays === 0) {
                selectTask(task.id);
                return;
              }
              if (mode === "move") {
                await updateTask(task.id, {
                  start_date: addDaysISO(tStart, deltaDays),
                  end_date: addDaysISO(tEnd, deltaDays)
                });
              } else if (mode === "right") {
                const candidate = addDaysISO(tEnd, deltaDays);
                const newEnd = candidate >= tStart ? candidate : tStart;
                const spanDays = diffDaysISO(tStart, newEnd) + 1;
                await updateTask(task.id, {
                  start_date: tStart,
                  end_date: newEnd,
                  duration_minutes: spanDays * 1440
                });
              } else if (mode === "left") {
                const candidate = addDaysISO(tStart, deltaDays);
                const newStart = candidate <= tEnd ? candidate : tEnd;
                const spanDays = diffDaysISO(newStart, tEnd) + 1;
                await updateTask(task.id, {
                  start_date: newStart,
                  end_date: tEnd,
                  duration_minutes: spanDays * 1440
                });
              }
            });

            track.appendChild(bar);
          }
        }

        // External Deadline Flag Marker + Connector on Timeline (only when outside the bar)
        if (task.deadline && !deadlineInsideBar) {
          const dlIdx = diffDaysISO(startISO, task.deadline);
          if (dlIdx >= 0 && dlIdx < cfg.days) {
            const dlX = dlIdx * cfg.colW + Math.floor(cfg.colW / 2);
            const breached = isTaskDeadlineBreached(task, today);

            if (barRightPx !== null && barLeftPx !== null) {
              const fromX = dlX >= barRightPx ? barRightPx : dlX;
              const toX = dlX >= barRightPx ? dlX : barLeftPx;
              if (toX > fromX + 4) {
                const conn = document.createElement("div");
                conn.className = "timeline-deadline-connector" + (breached ? " breached" : "");
                conn.style.left = `${fromX}px`;
                conn.style.width = `${toX - fromX}px`;
                track.appendChild(conn);
              }
            }

            const marker = document.createElement("button");
            marker.type = "button";
            marker.className = "timeline-deadline-marker" + (breached ? " breached" : "");
            marker.style.left = `${dlX}px`;
            marker.textContent = "⏳";
            marker.title = `${t("deadlineLabel")}: ${I18n.formatDueDate(task.deadline, state.lang)}`;
            marker.addEventListener("click", (e) => {
              e.stopPropagation();
              selectTask(task.id);
            });
            track.appendChild(marker);

            // Push outside bar label past deadline marker so flag never overlaps text
            if (outLabelEl && barRightPx !== null && dlX >= barRightPx) {
              outLabelEl.style.left = `${dlX + 18}px`;
            }
          }
        }

        row.append(label, track);
        inner.appendChild(row);

        // Indented Child Step Sub-Rows
        if (expanded) {
          for (const step of task.steps) {
            const stepRow = document.createElement("div");
            stepRow.className = "timeline-row timeline-step-row" + (step.completed ? " completed" : "");

            const sLabel = document.createElement("div");
            sLabel.className = "timeline-row-label timeline-step-label";
            const sCb = document.createElement("button");
            sCb.type = "button";
            sCb.className = "step-checkbox" + (step.completed ? " checked" : "");
            sCb.textContent = step.completed ? "✓" : "";
            sCb.addEventListener("click", (e) => {
              e.stopPropagation();
              toggleStepCompleted(step);
            });
            const sTxt = document.createElement("span");
            sTxt.className = "timeline-row-label-text";
            sTxt.textContent = step.title;
            sLabel.append(sCb, sTxt);
            sLabel.addEventListener("click", () => selectTask(task.id));

            const sTrack = document.createElement("div");
            sTrack.className = "timeline-track";
            sTrack.style.width = `${totalTrackWidth}px`;
            for (const dISO of daysArr) {
              const dt = parseISODate(dISO);
              const gc = document.createElement("div");
              gc.className = "timeline-grid-cell";
              gc.style.width = `${cfg.colW}px`;
              if (dt.getDay() === 0 || dt.getDay() === 6) gc.classList.add("weekend");
              sTrack.appendChild(gc);
            }
            if (todayIdx >= 0 && todayIdx < cfg.days) {
              const line = document.createElement("div");
              line.className = "timeline-today-line";
              line.style.left = `${todayIdx * cfg.colW + Math.floor(cfg.colW / 2)}px`;
              sTrack.appendChild(line);
            }

            if (step.deadline) {
              const sIdx = diffDaysISO(startISO, step.deadline);
              if (sIdx >= 0 && sIdx < cfg.days) {
                const sX = sIdx * cfg.colW + Math.floor(cfg.colW / 2);
                const sBreached = !step.completed && (
                  step.deadline < today ||
                  Boolean(task.deadline && step.deadline > task.deadline)
                );

                const sPill = document.createElement("div");
                const isCompactDot = cfg.colW < 40;
                sPill.className = "timeline-step-pill" + (isCompactDot ? " compact-dot" : "") + (step.completed ? " completed" : sBreached ? " breached" : "");
                sPill.style.left = `${sX}px`;
                sPill.title = `${step.title} · ${I18n.formatDueDate(step.deadline, state.lang)}`;

                const diamond = document.createElement("span");
                diamond.className = "timeline-step-diamond";
                sPill.appendChild(diamond);
                if (!isCompactDot) {
                  const sDateTxt = document.createElement("span");
                  sDateTxt.textContent = I18n.formatDueDate(step.deadline, state.lang);
                  sPill.appendChild(sDateTxt);
                } else {
                  const outsideDate = document.createElement("span");
                  outsideDate.className = "timeline-bar-label-outside";
                  outsideDate.style.left = `${sX + 14}px`;
                  outsideDate.style.fontSize = "11px";
                  outsideDate.style.fontWeight = "500";
                  outsideDate.style.opacity = "0.78";
                  outsideDate.textContent = I18n.formatDueDate(step.deadline, state.lang);
                  sTrack.appendChild(outsideDate);
                }

                let draggingStep = false;
                let stepStartX = 0;
                let stepMoved = false;

                sPill.addEventListener("pointerdown", (e) => {
                  e.stopPropagation();
                  draggingStep = true;
                  stepStartX = e.clientX;
                  stepMoved = false;
                  sPill.setPointerCapture(e.pointerId);
                });
                sPill.addEventListener("pointermove", (e) => {
                  if (!draggingStep) return;
                  const dx = e.clientX - stepStartX;
                  if (Math.abs(dx) > 4) stepMoved = true;
                  const deltaDays = Math.round(dx / cfg.colW);
                  sPill.style.left = `${sX + deltaDays * cfg.colW}px`;
                });
                sPill.addEventListener("pointerup", async (e) => {
                  if (!draggingStep) return;
                  draggingStep = false;
                  if (sPill.hasPointerCapture(e.pointerId)) sPill.releasePointerCapture(e.pointerId);
                  const deltaDays = Math.round((e.clientX - stepStartX) / cfg.colW);
                  if (!stepMoved || deltaDays === 0) {
                    selectTask(task.id);
                    return;
                  }
                  await updateStep(step, { deadline: addDaysISO(step.deadline, deltaDays) });
                });

                sTrack.appendChild(sPill);
              }
            }

            stepRow.append(sLabel, sTrack);
            inner.appendChild(stepRow);
          }
        }
      }
    }

    scroll.appendChild(inner);
    card.appendChild(scroll);
    els.tasksContainer.appendChild(card);

    if (unscheduled.length > 0) {
      const tray = document.createElement("div");
      tray.className = "cal-unscheduled-tray";

      const hdr = document.createElement("button");
      hdr.type = "button";
      hdr.className = "section-header-btn" + (state.unscheduledCollapsed ? " collapsed" : "");
      hdr.style.marginTop = "0";
      hdr.textContent = `${state.unscheduledCollapsed ? "▶" : "▼"} ${t("tlUnscheduled")} (${unscheduled.length})`;
      hdr.addEventListener("click", () => {
        state.unscheduledCollapsed = !state.unscheduledCollapsed;
        renderTasks();
      });
      tray.appendChild(hdr);

      if (!state.unscheduledCollapsed) {
        const list = document.createElement("div");
        list.className = "timeline-unscheduled-list";
        for (const task of unscheduled) {
          const r = document.createElement("div");
          r.className = "timeline-unscheduled-row";
          const title = document.createElement("span");
          title.textContent = task.title;
          title.style.cursor = "pointer";
          title.addEventListener("click", () => selectTask(task.id));

          const schedBtn = document.createElement("button");
          schedBtn.type = "button";
          schedBtn.className = "mini-pill";
          schedBtn.textContent = t("tlScheduleToday");
          schedBtn.addEventListener("click", () => {
            updateTask(task.id, { start_date: today, end_date: today });
          });

          r.append(title, schedBtn);
          list.appendChild(r);
        }
        tray.appendChild(list);
      }
      els.tasksContainer.appendChild(tray);
    }
  }

  // Weekly Report View & Data Helpers
  function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopyText(text));
    }
    return fallbackCopyText(text);
  }

  function fallbackCopyText(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand("copy");
    } catch (_) {}
    ta.remove();
    return Promise.resolve();
  }

  function taskMatchesReportScope(task, scope) {
    if (!scope || scope === "all") return true;
    if (scope === "tasks") return task.list_id === null;
    if (scope.startsWith("folder:")) {
      const folderId = scope.slice(7);
      const childIds = new Set(state.lists.filter((l) => l.folder_id === folderId).map((l) => l.id));
      return childIds.has(task.list_id);
    }
    if (scope.startsWith("list:")) {
      return task.list_id === scope.slice(5);
    }
    return true;
  }

  function getTaskScopeLabel(task) {
    if (!task.list_id) return `🏠 ${t("smartTasks")}`;
    const lst = getListById(task.list_id);
    if (!lst) return `🏠 ${t("smartTasks")}`;
    const folder = lst.folder_id ? state.folders.find((f) => f.id === lst.folder_id) : null;
    return folder ? `${folder.name} / ${lst.icon || "☰"} ${lst.name}` : `${lst.icon || "☰"} ${lst.name}`;
  }

  function getScopeDisplayName(scope) {
    if (!scope || scope === "all") return t("wrAllScopes");
    if (scope === "tasks") return `🏠 ${t("smartTasks")}`;
    if (scope.startsWith("folder:")) {
      const f = state.folders.find((x) => x.id === scope.slice(7));
      return f ? `📁 ${f.name}` : t("wrAllScopes");
    }
    if (scope.startsWith("list:")) {
      const lst = getListById(scope.slice(5));
      return lst ? `${lst.icon || "☰"} ${lst.name}` : t("wrAllScopes");
    }
    return t("wrAllScopes");
  }

  function getWeeklyReportData() {
    const today = todayISO();
    const weekStart = state.reportWeekStart || getMondayOfWeekISO(today);
    const weekEnd = addDaysISO(weekStart, 6);
    const prevWeekStart = addDaysISO(weekStart, -7);
    const prevWeekEnd = addDaysISO(weekStart, -1);

    const scopedTasks = state.tasks.filter((task) => taskMatchesReportScope(task, state.reportFilter));
    const completedInWeek = [];
    let prevCompletedCount = 0;

    for (const task of scopedTasks) {
      if (!task.completed || !task.completed_at) continue;
      const dt = new Date(task.completed_at);
      if (Number.isNaN(dt.getTime())) continue;
      const doneISO = toISODate(dt);
      if (doneISO >= weekStart && doneISO <= weekEnd) {
        completedInWeek.push({ task, doneISO });
      } else if (doneISO >= prevWeekStart && doneISO <= prevWeekEnd) {
        prevCompletedCount++;
      }
    }

    completedInWeek.sort((a, b) => (b.task.completed_at || "").localeCompare(a.task.completed_at || ""));

    let totalMinutes = 0;
    let deadlineTotal = 0;
    let deadlineOnTime = 0;
    let highOrImportant = 0;
    const dailyCounts = Array.from({ length: 7 }, (_, i) => ({
      dateISO: addDaysISO(weekStart, i),
      count: 0
    }));
    const breakdownMap = new Map();

    for (const entry of completedInWeek) {
      const { task, doneISO } = entry;
      if (task.duration_minutes) totalMinutes += Number(task.duration_minutes) || 0;
      if (task.deadline) {
        deadlineTotal++;
        if (doneISO <= task.deadline) deadlineOnTime++;
      }
      if (task.important || task.priority === "high") highOrImportant++;

      const dayIdx = diffDaysISO(weekStart, doneISO);
      if (dayIdx >= 0 && dayIdx < 7) dailyCounts[dayIdx].count++;

      const scopeKey = task.list_id || "__tasks__";
      if (!breakdownMap.has(scopeKey)) {
        const lst = task.list_id ? getListById(task.list_id) : null;
        breakdownMap.set(scopeKey, {
          key: scopeKey,
          label: getTaskScopeLabel(task),
          count: 0,
          minutes: 0,
          color: lst ? (LIST_THEMES.find((c) => c.id === lst.theme)?.color || null) : null
        });
      }
      const b = breakdownMap.get(scopeKey);
      b.count++;
      if (task.duration_minutes) b.minutes += Number(task.duration_minutes) || 0;
    }

    const breakdown = Array.from(breakdownMap.values()).sort((a, b) => b.count - a.count || b.minutes - a.minutes);
    const nextWeekLimit = addDaysISO(today, 7);
    const upcoming = scopedTasks
      .filter((task) => !task.completed && task.deadline && task.deadline <= nextWeekLimit)
      .sort((a, b) => a.deadline.localeCompare(b.deadline));

    return {
      today,
      weekStart,
      weekEnd,
      completedInWeek,
      deltaCount: completedInWeek.length - prevCompletedCount,
      totalMinutes,
      deadlineTotal,
      deadlineOnTime,
      highOrImportant,
      dailyCounts,
      breakdown,
      upcoming
    };
  }

  function buildWeeklyMarkdown(data) {
    const startFmt = I18n.formatDueDate(data.weekStart, state.lang);
    const endFmt = I18n.formatDueDate(data.weekEnd, state.lang);
    const scopeName = getScopeDisplayName(state.reportFilter);
    const lines = [
      `# ${t("smartWeeklyReport")}: ${startFmt} - ${endFmt}`,
      `> ${scopeName} | ${t("wrKpiCompleted")}: **${data.completedInWeek.length}** | ${t("wrKpiDuration")}: **${data.totalMinutes > 0 ? I18n.formatDuration(data.totalMinutes, state.lang) : t("wrNoDuration")}**`,
      ""
    ];

    if (data.completedInWeek.length === 0) {
      lines.push(`_${t("wrEmptyWeekTitle")}_`);
    } else {
      const grouped = new Map();
      for (const { task, doneISO } of data.completedInWeek) {
        const key = state.reportGroupBy === "day" ? I18n.formatDueDate(doneISO, state.lang) : getTaskScopeLabel(task);
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push({ task, doneISO });
      }
      for (const [grpLabel, entries] of grouped.entries()) {
        lines.push(`## ${grpLabel} (${entries.length})`);
        for (const { task, doneISO } of entries) {
          const extras = [];
          if (task.duration_minutes) extras.push(I18n.formatDuration(task.duration_minutes, state.lang));
          if (task.priority && task.priority !== "none") extras.push(`Priority: ${task.priority}`);
          if (task.deadline) extras.push(doneISO <= task.deadline ? t("wrOnTimeBadge") : t("wrLateBadge"));
          const suffix = extras.length ? ` (${extras.join(" · ")})` : "";
          lines.push(`- [x] ${task.title}${suffix}`);
        }
        lines.push("");
      }
    }

    if (data.upcoming.length > 0) {
      lines.push(`## ${t("wrUpcomingTitle")}`);
      for (const task of data.upcoming) {
        lines.push(`- [ ] ${task.title} — ⏳ ${I18n.formatDueDate(task.deadline, state.lang)}`);
      }
    }
    return lines.join("\n");
  }

  function openWeeklyScopePopover(anchorEl) {
    const groups = [
      {
        label: "",
        options: [
          { value: "all", label: t("wrAllScopes"), icon: "📊" },
          { value: "tasks", label: t("smartTasks"), icon: "🏠" }
        ]
      }
    ];
    if (state.folders.length > 0) {
      groups.push({
        label: t("folderSection"),
        options: state.folders.map((f) => ({ value: `folder:${f.id}`, label: f.name, icon: "📁" }))
      });
    }
    if (state.lists.length > 0) {
      groups.push({
        label: t("listLabel"),
        options: state.lists.map((l) => ({
          value: `list:${l.id}`,
          label: l.name,
          icon: l.icon || "☰",
          color: LIST_THEMES.find((c) => c.id === l.theme)?.color || null
        }))
      });
    }
    openFluentSelectPopover(anchorEl, {
      value: state.reportFilter,
      groups,
      onSelect: (val) => {
        state.reportFilter = val || "all";
        renderTasks();
      }
    });
  }

  function renderWeeklyReportView() {
    const data = getWeeklyReportData();
    const wrap = document.createElement("div");
    wrap.className = "wr-wrapper";

    // Toolbar
    const toolbar = document.createElement("div");
    toolbar.className = "wr-toolbar";

    const nav = document.createElement("div");
    nav.className = "wr-week-nav";

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "toolbar-btn";
    prevBtn.textContent = `‹ ${t("wrPrevWeek")}`;
    prevBtn.addEventListener("click", () => {
      state.reportWeekStart = addDaysISO(data.weekStart, -7);
      renderTasks();
    });

    const weekLbl = document.createElement("span");
    weekLbl.className = "wr-week-label";
    weekLbl.textContent = `${I18n.formatDueDate(data.weekStart, state.lang)} – ${I18n.formatDueDate(data.weekEnd, state.lang)}`;

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "toolbar-btn";
    nextBtn.textContent = `${t("wrNextWeek")} ›`;
    nextBtn.addEventListener("click", () => {
      state.reportWeekStart = addDaysISO(data.weekStart, 7);
      renderTasks();
    });

    const thisWeekBtn = document.createElement("button");
    thisWeekBtn.type = "button";
    thisWeekBtn.className = "toolbar-btn" + (data.weekStart === getMondayOfWeekISO(data.today) ? " active" : "");
    thisWeekBtn.textContent = t("wrThisWeek");
    thisWeekBtn.addEventListener("click", () => {
      state.reportWeekStart = getMondayOfWeekISO(data.today);
      renderTasks();
    });

    nav.append(prevBtn, weekLbl, nextBtn, thisWeekBtn);

    const actions = document.createElement("div");
    actions.className = "wr-actions";

    const scopeBtn = document.createElement("button");
    scopeBtn.type = "button";
    scopeBtn.className = "fluent-select-btn wr-scope-btn";
    scopeBtn.id = "wr-scope-btn";
    const scopeTxt = document.createElement("span");
    scopeTxt.className = "fluent-select-value";
    scopeTxt.textContent = getScopeDisplayName(state.reportFilter);
    const scopeChev = document.createElement("span");
    scopeChev.className = "fluent-select-chevron";
    setTrustedSvg(scopeChev, "chevronDown");
    scopeBtn.append(scopeTxt, scopeChev);
    scopeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openWeeklyScopePopover(scopeBtn);
    });

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "primary-btn";
    copyBtn.id = "wr-copy-md-btn";
    copyBtn.textContent = `📋 ${t("wrCopyMarkdown")}`;
    copyBtn.addEventListener("click", async () => {
      await copyTextToClipboard(buildWeeklyMarkdown(data));
      showToast(t("wrCopiedToast"));
    });

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "secondary-btn";
    dlBtn.textContent = `⬇ ${t("wrDownloadMd")}`;
    dlBtn.addEventListener("click", () => {
      const md = buildWeeklyMarkdown(data);
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `weekly-report-${data.weekStart}.md`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    const aiBtn = document.createElement("button");
    aiBtn.type = "button";
    aiBtn.className = "ai-bar-btn";
    aiBtn.id = "wr-ai-summary-btn";
    setIconLabel(aiBtn, "sparkles", t("wrAiBtn"));
    aiBtn.addEventListener("click", async () => {
      if (!state.aiConfig || !state.aiConfig.configured) {
        showToast(t("aiNoKeyToast"), true);
        renderAiConfig();
        loadAiConfig();
        els.settingsModal.classList.remove("hidden");
        return;
      }
      aiBtn.disabled = true;
      setIconLabel(aiBtn, "sparkles", t("wrAiLoading"));
      try {
        const res = await apiRequest("/api/ai/weekly-summary", {
          method: "POST",
          body: JSON.stringify({
            week_start: data.weekStart,
            week_end: data.weekEnd,
            lang: state.lang,
            stats: {
              completed_count: data.completedInWeek.length,
              delta_vs_last_week: data.deltaCount,
              total_minutes: data.totalMinutes,
              deadline_on_time: data.deadlineOnTime,
              deadline_total: data.deadlineTotal,
              high_priority_or_important: data.highOrImportant
            },
            completed_titles: data.completedInWeek.map((x) => x.task.title),
            upcoming_titles: data.upcoming.map((x) => `${x.title} (${x.deadline})`),
            goal_highlights: computeWeeklyGoalHighlights(data.weekStart, data.weekEnd).map((gh) => ({
              goal: gh.goal.title,
              tasks_done: gh.tasksDone,
              habit_checkins: gh.habitDone,
              habit_target: gh.habitTarget
            }))
          })
        });
        state.weeklyAiSummary = {
          key: `${data.weekStart}|${state.reportFilter}`,
          text: res.summary || ""
        };
        renderTasks();
      } catch (err) {
        showToast(err.message, true);
        aiBtn.disabled = false;
        setIconLabel(aiBtn, "sparkles", t("wrAiBtn"));
      }
    });

    actions.append(scopeBtn, aiBtn, copyBtn, dlBtn);
    toolbar.append(nav, actions);
    wrap.appendChild(toolbar);

    const summaryKey = `${data.weekStart}|${state.reportFilter}`;
    if (state.weeklyAiSummary && state.weeklyAiSummary.key === summaryKey && state.weeklyAiSummary.text) {
      const aiCard = document.createElement("div");
      aiCard.className = "wr-card wr-ai-card";
      aiCard.id = "wr-ai-summary-card";
      const aiHdr = document.createElement("div");
      aiHdr.className = "wr-card-header";
      const aiTitle = document.createElement("div");
      aiTitle.className = "wr-card-title";
      setIconLabel(aiTitle, "sparkles", t("wrAiTitle"));
      const aiCopy = document.createElement("button");
      aiCopy.type = "button";
      aiCopy.className = "secondary-btn ts-copy-btn";
      aiCopy.textContent = t("wrAiCopyBtn");
      aiCopy.addEventListener("click", async () => {
        await copyTextToClipboard(state.weeklyAiSummary.text);
        showToast(t("wrCopiedToast"));
      });
      aiHdr.append(aiTitle, aiCopy);
      const aiBody = document.createElement("div");
      aiBody.className = "wr-ai-body";
      aiBody.innerHTML = renderSafeMarkdown(state.weeklyAiSummary.text).html;
      aiCard.append(aiHdr, aiBody);
      wrap.appendChild(aiCard);
    }

    // 4 KPI Cards
    const kpiGrid = document.createElement("div");
    kpiGrid.className = "wr-kpi-grid";

    const onTimePct = data.deadlineTotal > 0 ? `${Math.round((data.deadlineOnTime / data.deadlineTotal) * 100)}%` : "—";
    const kpis = [
      {
        title: t("wrKpiCompleted"),
        val: String(data.completedInWeek.length),
        sub: t("wrVsLastWeek", data.deltaCount),
        subCls: data.deltaCount > 0 ? "positive" : data.deltaCount < 0 ? "negative" : ""
      },
      {
        title: t("wrKpiDuration"),
        val: data.totalMinutes > 0 ? I18n.formatDuration(data.totalMinutes, state.lang) : t("wrNoDuration"),
        sub: "",
        subCls: ""
      },
      {
        title: t("wrKpiOnTime"),
        val: onTimePct,
        sub: data.deadlineTotal > 0 ? `${data.deadlineOnTime}/${data.deadlineTotal}` : "",
        subCls: ""
      },
      {
        title: t("wrKpiPriority"),
        val: String(data.highOrImportant),
        sub: "",
        subCls: ""
      }
    ];

    for (const k of kpis) {
      const card = document.createElement("div");
      card.className = "wr-kpi-card";
      const kTitle = document.createElement("div");
      kTitle.className = "wr-kpi-title";
      kTitle.textContent = k.title;
      const kVal = document.createElement("div");
      kVal.className = "wr-kpi-val";
      kVal.textContent = k.val;
      card.append(kTitle, kVal);
      if (k.sub) {
        const kSub = document.createElement("div");
        kSub.className = `wr-kpi-sub ${k.subCls}`.trim();
        kSub.textContent = k.sub;
        card.appendChild(kSub);
      }
      kpiGrid.appendChild(card);
    }
    wrap.appendChild(kpiGrid);

    // Charts Row (7-day Pace + List Breakdown)
    const chartsGrid = document.createElement("div");
    chartsGrid.className = "wr-charts-grid";

    const paceCard = document.createElement("div");
    paceCard.className = "wr-card";
    const paceHeader = document.createElement("div");
    paceHeader.className = "wr-card-header";
    const paceTitle = document.createElement("div");
    paceTitle.className = "wr-card-title";
    paceTitle.textContent = t("wrDailyPaceTitle");
    paceHeader.appendChild(paceTitle);

    const chart = document.createElement("div");
    chart.className = "wr-bar-chart";
    const maxDayCount = Math.max(1, ...data.dailyCounts.map((d) => d.count));
    const wdLabels = I18n.getWeekdaysShort(state.lang);
    data.dailyCounts.forEach((d, idx) => {
      const col = document.createElement("div");
      col.className = "wr-bar-col" + (d.dateISO === data.today ? " is-today" : "");
      const cnt = document.createElement("span");
      cnt.className = "wr-bar-count";
      cnt.textContent = d.count > 0 ? String(d.count) : "";
      const track = document.createElement("div");
      track.className = "wr-bar-track";
      const fill = document.createElement("div");
      fill.className = "wr-bar-fill";
      fill.style.height = d.count > 0 ? `${Math.max(14, Math.round((d.count / maxDayCount) * 100))}%` : "0%";
      track.appendChild(fill);
      const dayLbl = document.createElement("span");
      dayLbl.className = "wr-bar-day";
      dayLbl.textContent = wdLabels[idx] || "";
      col.append(cnt, track, dayLbl);
      chart.appendChild(col);
    });
    paceCard.append(paceHeader, chart);

    const breakdownCard = document.createElement("div");
    breakdownCard.className = "wr-card";
    const bdHeader = document.createElement("div");
    bdHeader.className = "wr-card-header";
    const bdTitle = document.createElement("div");
    bdTitle.className = "wr-card-title";
    bdTitle.textContent = t("wrBreakdownTitle");
    bdHeader.appendChild(bdTitle);
    breakdownCard.appendChild(bdHeader);

    const bdList = document.createElement("div");
    bdList.className = "wr-breakdown-list";
    if (data.breakdown.length === 0) {
      const empty = document.createElement("div");
      empty.className = "muted-small";
      empty.textContent = t("wrEmptyWeekTitle");
      bdList.appendChild(empty);
    } else {
      const totalDone = Math.max(1, data.completedInWeek.length);
      for (const b of data.breakdown) {
        const item = document.createElement("div");
        item.className = "wr-breakdown-item";
        const meta = document.createElement("div");
        meta.className = "wr-breakdown-meta";
        const lbl = document.createElement("span");
        lbl.textContent = b.label;
        const val = document.createElement("span");
        val.textContent = b.minutes > 0 ? `${b.count} · ${I18n.formatDuration(b.minutes, state.lang)}` : String(b.count);
        meta.append(lbl, val);

        const track = document.createElement("div");
        track.className = "wr-breakdown-track";
        const fill = document.createElement("div");
        fill.className = "wr-breakdown-fill";
        fill.style.width = `${Math.round((b.count / totalDone) * 100)}%`;
        if (b.color) fill.style.background = b.color;
        track.appendChild(fill);

        item.append(meta, track);
        bdList.appendChild(item);
      }
    }
    breakdownCard.appendChild(bdList);
    chartsGrid.append(paceCard, breakdownCard);
    wrap.appendChild(chartsGrid);

    // Goal & Lifestyle Weekly Contributions Card
    const goalHighlights = computeWeeklyGoalHighlights(data.weekStart, data.weekEnd);
    if (goalHighlights.length > 0) {
      const goalCard = document.createElement("div");
      goalCard.className = "wr-card wr-goals-card";
      const gHdr = document.createElement("div");
      gHdr.className = "wr-card-header";
      const gTitle = document.createElement("div");
      gTitle.className = "wr-card-title";
      gTitle.textContent = t("wrGoalsSectionTitle");
      gHdr.appendChild(gTitle);
      goalCard.appendChild(gHdr);

      const gList = document.createElement("div");
      gList.className = "wr-goals-list";
      for (const gh of goalHighlights) {
        const row = document.createElement("div");
        row.className = "wr-goal-row";
        const gColor = (LIST_THEMES.find((c) => c.id === gh.goal.color) || {}).color || "var(--accent)";
        const left = document.createElement("div");
        left.className = "wr-goal-left";
        const nameEl = document.createElement("button");
        nameEl.type = "button";
        nameEl.className = "wr-goal-name";
        nameEl.textContent = `${gh.goal.icon || "🎯"} ${gh.goal.title}`;
        nameEl.addEventListener("click", () => {
          state.goalYear = gh.goal.year;
          state.goalHorizon = "week";
          state.goalWeekStart = data.weekStart;
          selectView("goals");
        });
        left.appendChild(nameEl);

        const statsWrap = document.createElement("div");
        statsWrap.className = "wr-goal-stats";
        if (gh.tasksDone > 0) {
          const s1 = document.createElement("span");
          s1.className = "meta-chip";
          s1.textContent = `✓ ${t("wrGoalsTasksDone", gh.tasksDone)}`;
          statsWrap.appendChild(s1);
        }
        if (gh.habitTarget > 0) {
          const s2 = document.createElement("span");
          s2.className = "meta-chip goal-habit-chip";
          s2.textContent = `🌱 ${t("wrGoalsHabitsDone", gh.habitDone, gh.habitTarget)}`;
          statsWrap.appendChild(s2);
        }
        left.appendChild(statsWrap);

        const pct = gh.habitTarget > 0 ? Math.min(100, Math.round((gh.habitDone / gh.habitTarget) * 100)) : (gh.tasksDone > 0 ? 100 : 0);
        const barTrack = document.createElement("div");
        barTrack.className = "wr-breakdown-track";
        const barFill = document.createElement("div");
        barFill.className = "wr-breakdown-fill";
        barFill.style.width = `${pct}%`;
        barFill.style.background = gColor;
        barTrack.appendChild(barFill);

        row.append(left, barTrack);
        gList.appendChild(row);
      }
      goalCard.appendChild(gList);
      wrap.appendChild(goalCard);
    }

    // Completed Tasks List Card
    const listCard = document.createElement("div");
    listCard.className = "wr-card";
    const listHdr = document.createElement("div");
    listHdr.className = "wr-card-header";
    const listTitle = document.createElement("div");
    listTitle.className = "wr-card-title";
    listTitle.textContent = `${t("wrCompletedListTitle")} (${data.completedInWeek.length})`;

    const grpCtrl = document.createElement("div");
    grpCtrl.className = "view-toolbar-group";
    const btnByList = document.createElement("button");
    btnByList.type = "button";
    btnByList.className = "toolbar-btn" + (state.reportGroupBy === "list" ? " active" : "");
    btnByList.textContent = t("wrGroupByList");
    btnByList.addEventListener("click", () => {
      state.reportGroupBy = "list";
      renderTasks();
    });
    const btnByDay = document.createElement("button");
    btnByDay.type = "button";
    btnByDay.className = "toolbar-btn" + (state.reportGroupBy === "day" ? " active" : "");
    btnByDay.textContent = t("wrGroupByDay");
    btnByDay.addEventListener("click", () => {
      state.reportGroupBy = "day";
      renderTasks();
    });
    grpCtrl.append(btnByList, btnByDay);
    listHdr.append(listTitle, grpCtrl);
    listCard.appendChild(listHdr);

    if (data.completedInWeek.length === 0) {
      const emptyBox = document.createElement("div");
      emptyBox.className = "muted-small";
      emptyBox.textContent = t("wrEmptyWeekDesc");
      listCard.appendChild(emptyBox);
    } else {
      const grouped = new Map();
      for (const entry of data.completedInWeek) {
        const key = state.reportGroupBy === "day"
          ? I18n.formatDueDate(entry.doneISO, state.lang)
          : getTaskScopeLabel(entry.task);
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(entry);
      }
      for (const [grpName, entries] of grouped.entries()) {
        const block = document.createElement("div");
        block.className = "wr-group-block";
        const gt = document.createElement("div");
        gt.className = "wr-group-title";
        gt.textContent = `${grpName} (${entries.length})`;
        block.appendChild(gt);

        for (const { task, doneISO } of entries) {
          const item = document.createElement("div");
          item.className = "wr-task-item";
          item.addEventListener("click", () => selectTask(task.id));

          const left = document.createElement("div");
          left.className = "wr-task-left";
          const chk = document.createElement("span");
          chk.className = "wr-task-check";
          chk.textContent = "✓";
          const ttl = document.createElement("span");
          ttl.className = "wr-task-title";
          ttl.textContent = task.title;
          left.append(chk, ttl);

          const badges = document.createElement("div");
          badges.className = "wr-task-badges";
          if (state.reportGroupBy === "day") {
            const c = document.createElement("span");
            c.className = "meta-chip";
            c.textContent = getTaskScopeLabel(task);
            badges.appendChild(c);
          } else {
            const c = document.createElement("span");
            c.className = "meta-chip";
            c.textContent = I18n.formatDueDate(doneISO, state.lang);
            badges.appendChild(c);
          }
          if (task.duration_minutes) {
            const c = document.createElement("span");
            c.className = "meta-chip duration";
            c.textContent = `⏱ ${I18n.formatDuration(task.duration_minutes, state.lang)}`;
            badges.appendChild(c);
          }
          if (task.deadline) {
            const onTime = doneISO <= task.deadline;
            const c = document.createElement("span");
            c.className = onTime ? "wr-badge-ontime" : "wr-badge-late";
            c.textContent = onTime ? t("wrOnTimeBadge") : t("wrLateBadge");
            badges.appendChild(c);
          }

          item.append(left, badges);
          block.appendChild(item);
        }
        listCard.appendChild(block);
      }
    }
    wrap.appendChild(listCard);

    // Overdue & Upcoming Next 7 Days
    const upCard = document.createElement("div");
    upCard.className = "wr-card";
    const upHdr = document.createElement("div");
    upHdr.className = "wr-card-header";
    const upTitle = document.createElement("div");
    upTitle.className = "wr-card-title";
    upTitle.textContent = `${t("wrUpcomingTitle")} (${data.upcoming.length})`;
    upHdr.appendChild(upTitle);
    upCard.appendChild(upHdr);

    if (data.upcoming.length === 0) {
      const emptyUp = document.createElement("div");
      emptyUp.className = "muted-small";
      emptyUp.textContent = t("wrUpcomingEmpty");
      upCard.appendChild(emptyUp);
    } else {
      const upList = document.createElement("div");
      upList.className = "wr-group-block";
      for (const task of data.upcoming) {
        const item = document.createElement("div");
        item.className = "wr-task-item";
        item.addEventListener("click", () => selectTask(task.id));
        const left = document.createElement("div");
        left.className = "wr-task-left";
        const ttl = document.createElement("span");
        ttl.className = "wr-task-title";
        ttl.textContent = task.title;
        left.appendChild(ttl);

        const badges = document.createElement("div");
        badges.className = "wr-task-badges";
        const sc = document.createElement("span");
        sc.className = "meta-chip";
        sc.textContent = getTaskScopeLabel(task);
        const dl = document.createElement("span");
        dl.className = "meta-chip " + (task.deadline < data.today ? "deadline-danger" : "deadline");
        dl.textContent = `⏳ ${I18n.formatDueDate(task.deadline, state.lang)}`;
        badges.append(sc, dl);

        item.append(left, badges);
        upList.appendChild(item);
      }
      upCard.appendChild(upList);
    }
    wrap.appendChild(upCard);

    els.tasksContainer.appendChild(wrap);
  }

  // =========================================================================
  // GOALS & LIFESTYLE 4-HORIZON SYSTEM (Year / Quarter / Month / Week)
  // =========================================================================

  function upsertGoalInState(goal) {
    if (!goal || !goal.id) return;
    const idx = state.goals.findIndex((g) => g.id === goal.id);
    if (idx === -1) state.goals.push(goal);
    else state.goals[idx] = goal;
  }

  function upsertSubGoalInState(sg) {
    if (!sg || !sg.id) return;
    const goal = state.goals.find((g) => g.id === sg.goal_id);
    if (!goal) return;
    if (!Array.isArray(goal.sub_goals)) goal.sub_goals = [];
    const idx = goal.sub_goals.findIndex((x) => x.id === sg.id);
    if (idx === -1) goal.sub_goals.push(sg);
    else goal.sub_goals[idx] = sg;
  }

  function removeSubGoalCheckinLocally(sgId, isoDate) {
    for (const g of state.goals) {
      const sg = (g.sub_goals || []).find((x) => x.id === sgId);
      if (sg && Array.isArray(sg.checkins)) {
        sg.checkins = sg.checkins.filter((d) => d !== isoDate);
        break;
      }
    }
  }

  const DEFAULT_AREA_I18N_KEY = {
    career: "goalAreaCareer",
    health: "goalAreaHealth",
    finance: "goalAreaFinance",
    learning: "goalAreaLearning",
    personal: "goalAreaPersonal",
    creative: "goalAreaCreative"
  };

  function getLifeAreaById(areaId) {
    if (!areaId) return null;
    return (state.lifeAreas || []).find((a) => a.id === areaId) || null;
  }

  function getGoalAreaLabel(area) {
    if (!area) return t("goalAreaUncategorized");
    const found = getLifeAreaById(area);
    if (found) {
      // Translate default seeded Vietnamese names cleanly when viewing in English (if user didn't rename them)
      const defaultViNames = {
        career: "Sự nghiệp", health: "Sức khỏe", finance: "Tài chính",
        learning: "Học tập", personal: "Cá nhân", creative: "Sáng tạo"
      };
      if (DEFAULT_AREA_I18N_KEY[found.id] && found.name === defaultViNames[found.id]) {
        return t(DEFAULT_AREA_I18N_KEY[found.id]);
      }
      return found.name;
    }
    if (DEFAULT_AREA_I18N_KEY[area]) return t(DEFAULT_AREA_I18N_KEY[area]);
    return t("goalAreaUncategorized");
  }

  function getGoalAreaIcon(area) {
    if (!area) return "○";
    const found = getLifeAreaById(area);
    if (found) return found.icon || "🎯";
    const map = { career: "💼", health: "🏃", finance: "💰", learning: "📚", personal: "🌱", creative: "🎨" };
    return map[area] || "🎯";
  }

  function getGoalAreaColor(area) {
    const found = getLifeAreaById(area);
    const themeId = found ? found.color : "blue";
    return (LIST_THEMES.find((c) => c.id === themeId) || {}).color || "#2564cf";
  }

  function populateGoalAreaSelect(selectedAreaId) {
    if (!els.goalInputArea) return;
    els.goalInputArea.textContent = "";
    const uncat = document.createElement("option");
    uncat.value = "";
    uncat.textContent = `○ ${t("goalAreaUncategorized")}`;
    els.goalInputArea.appendChild(uncat);
    for (const a of (state.lifeAreas || [])) {
      const opt = document.createElement("option");
      opt.value = a.id;
      opt.textContent = `${a.icon || "🎯"} ${getGoalAreaLabel(a.id)}`;
      opt.dataset.color = getGoalAreaColor(a.id);
      els.goalInputArea.appendChild(opt);
    }
    const validIds = new Set(["", ...(state.lifeAreas || []).map((a) => a.id)]);
    els.goalInputArea.value = validIds.has(selectedAreaId || "") ? (selectedAreaId || "") : "";
    syncEnhancedSelect(els.goalInputArea);
  }

  function getSubGoalLinkedTasks(sgId) {
    return state.tasks.filter((task) => task.sub_goal_id === sgId);
  }

  function computeProjectSubGoalProgress(sg) {
    const linked = getSubGoalLinkedTasks(sg.id);
    const doneCount = linked.filter((x) => x.completed).length;
    const totalCount = linked.length;
    let pct = 0;
    if (sg.completed) {
      pct = 100;
    } else if (sg.metric_target && sg.metric_target > 0) {
      pct = Math.min(100, Math.round(((sg.metric_current || 0) / sg.metric_target) * 100));
    } else if (totalCount > 0) {
      pct = Math.round((doneCount / totalCount) * 100);
    }
    return { pct, linkedTasks: linked, doneCount, totalCount };
  }

  function countCheckinsInRange(checkins, startISO, endISO) {
    if (!Array.isArray(checkins) || checkins.length === 0) return 0;
    let n = 0;
    for (const d of checkins) {
      if (d >= startISO && d <= endISO) n++;
    }
    return n;
  }

  function computeLifestyleStreak(sg, today) {
    const set = new Set(sg.checkins || []);
    if (set.size === 0) return { count: 0, unit: "week" };
    if (sg.cadence_period === "week" && (sg.cadence_target || 1) < 7) {
      const target = sg.cadence_target || 3;
      let wkStart = getMondayOfWeekISO(today);
      let streak = 0;
      for (let i = 0; i < 60; i++) {
        const wkEnd = addDaysISO(wkStart, 6);
        const cnt = countCheckinsInRange(sg.checkins, wkStart, wkEnd);
        if (cnt >= target) {
          streak++;
        } else if (i > 0) {
          break;
        }
        wkStart = addDaysISO(wkStart, -7);
      }
      return { count: streak, unit: "week" };
    }
    // Daily consecutive streak
    let cursor = set.has(today) ? today : addDaysISO(today, -1);
    let streak = 0;
    while (set.has(cursor) && streak < 400) {
      streak++;
      cursor = addDaysISO(cursor, -1);
    }
    return { count: streak, unit: "day" };
  }

  function computeLifestyleHorizonStats(sg, horizon, ctx) {
    const checkins = sg.checkins || [];
    const targetPerPeriod = sg.cadence_target || 3;
    const isPerMonth = sg.cadence_period === "month";
    const year = ctx.year;
    let startISO, endISO, targetCount;

    if (horizon === "week") {
      startISO = ctx.weekStart;
      endISO = addDaysISO(ctx.weekStart, 6);
      targetCount = isPerMonth ? Math.max(1, Math.round(targetPerPeriod / 4.3)) : targetPerPeriod;
    } else if (horizon === "month") {
      const daysInMo = new Date(year, ctx.month, 0).getDate();
      startISO = `${year}-${String(ctx.month).padStart(2, "0")}-01`;
      endISO = `${year}-${String(ctx.month).padStart(2, "0")}-${String(daysInMo).padStart(2, "0")}`;
      targetCount = isPerMonth ? targetPerPeriod : Math.round(targetPerPeriod * (daysInMo / 7));
    } else if (horizon === "quarter") {
      const startMo = (ctx.quarter - 1) * 3 + 1;
      const endMo = startMo + 2;
      const endDays = new Date(year, endMo, 0).getDate();
      startISO = `${year}-${String(startMo).padStart(2, "0")}-01`;
      endISO = `${year}-${String(endMo).padStart(2, "0")}-${String(endDays).padStart(2, "0")}`;
      targetCount = isPerMonth ? targetPerPeriod * 3 : targetPerPeriod * 13;
    } else {
      startISO = `${year}-01-01`;
      endISO = `${year}-12-31`;
      targetCount = isPerMonth ? targetPerPeriod * 12 : targetPerPeriod * 52;
    }

    const done = countCheckinsInRange(checkins, startISO, endISO);
    const pct = targetCount > 0 ? Math.min(100, Math.round((done / targetCount) * 100)) : 0;
    const streak = computeLifestyleStreak(sg, ctx.today);
    return { done, target: targetCount, pct, streak, startISO, endISO };
  }

  function computeWeeklyGoalHighlights(weekStart, weekEnd) {
    const out = [];
    for (const g of (state.goals || [])) {
      if (g.status === "archived" || g.status === "deferred") continue;
      const goalTasksDone = state.tasks.filter((task) => {
        if (task.goal_id !== g.id || !task.completed || !task.completed_at) return false;
        const dt = new Date(task.completed_at);
        if (Number.isNaN(dt.getTime())) return false;
        const dISO = toISODate(dt);
        return dISO >= weekStart && dISO <= weekEnd;
      }).length;

      let habitDone = 0;
      let habitTarget = 0;
      for (const sg of (g.sub_goals || [])) {
        if (sg.kind === "lifestyle") {
          habitDone += countCheckinsInRange(sg.checkins, weekStart, weekEnd);
          const wt = sg.cadence_period === "month"
            ? Math.max(1, Math.round((sg.cadence_target || 4) / 4.3))
            : (sg.cadence_target || 3);
          habitTarget += wt;
        }
      }
      if (goalTasksDone > 0 || habitDone > 0 || habitTarget > 0) {
        out.push({ goal: g, tasksDone: goalTasksDone, habitDone, habitTarget });
      }
    }
    return out;
  }

  function subGoalMatchesHorizon(sg, horizon, ctx) {
    if (sg.kind === "lifestyle") return true;
    if (horizon === "year") return true;
    if (horizon === "quarter") {
      if (sg.horizon_type === "year") return true;
      if (sg.horizon_type === "quarter") return sg.horizon_quarter === ctx.quarter;
      if (sg.horizon_type === "month" && sg.horizon_month) {
        return Math.ceil(sg.horizon_month / 3) === ctx.quarter;
      }
      return true;
    }
    if (horizon === "month") {
      if (sg.horizon_type === "month") return sg.horizon_month === ctx.month;
      if (sg.horizon_type === "quarter") return sg.horizon_quarter === Math.ceil(ctx.month / 3);
      return true;
    }
    // week: show projects relevant to this week's quarter/month or having tasks in this week
    const wkEnd = addDaysISO(ctx.weekStart, 6);
    const linked = getSubGoalLinkedTasks(sg.id);
    const hasTaskInWeek = linked.some((tk) => {
      const d = getTaskEnd(tk) || tk.start_date || tk.deadline;
      return d && d >= ctx.weekStart && d <= wkEnd;
    });
    if (hasTaskInWeek) return true;
    const wkMonth = Number(ctx.weekStart.slice(5, 7));
    const wkQuarter = Math.ceil(wkMonth / 3);
    if (sg.horizon_type === "month") return sg.horizon_month === wkMonth;
    if (sg.horizon_type === "quarter") return sg.horizon_quarter === wkQuarter;
    return true;
  }

  function computeGoalPacing(goal, avgPct, today) {
    if (goal.status === "completed" || avgPct >= 100) {
      return { text: t("goalPacingDone"), cls: "done" };
    }
    const yr = goal.year;
    const curYr = Number(today.slice(0, 4));
    if (yr > curYr) {
      return avgPct > 0 ? { text: t("goalPacingAhead"), cls: "ahead" } : null;
    }
    if (yr < curYr) {
      return { text: t("goalPacingBehind"), cls: "behind" };
    }
    const startOfYear = new Date(yr, 0, 1);
    const endOfYear = new Date(yr, 11, 31);
    const nowDt = parseISODate(today);
    const elapsedPct = Math.max(5, Math.min(100, Math.round(((nowDt - startOfYear) / (endOfYear - startOfYear)) * 100)));
    if (avgPct >= elapsedPct + 10) return { text: t("goalPacingAhead"), cls: "ahead" };
    if (avgPct + 15 < elapsedPct) return { text: t("goalPacingBehind"), cls: "behind" };
    return { text: t("goalPacingOnTrack"), cls: "ontrack" };
  }

  const VISION_AREA_GRADIENTS = {
    blue: [
      "linear-gradient(125deg, #162e52 0%, #2454a1 52%, #111f38 100%)",
      "linear-gradient(155deg, #102a47 0%, #1d4d8f 48%, #1e335c 100%)",
      "linear-gradient(210deg, #1b3660 0%, #2c5da8 46%, #0f1c33 100%)",
      "linear-gradient(138deg, #19294d 0%, #325599 54%, #12213b 100%)"
    ],
    teal: [
      "linear-gradient(125deg, #0d454c 0%, #15757a 52%, #092830 100%)",
      "linear-gradient(155deg, #0b3c46 0%, #1a6b73 48%, #10323a 100%)",
      "linear-gradient(210deg, #124c50 0%, #1f7f82 46%, #0a252d 100%)",
      "linear-gradient(138deg, #0e3d42 0%, #186e68 54%, #09262b 100%)"
    ],
    green: [
      "linear-gradient(125deg, #154027 0%, #246f44 52%, #0e2819 100%)",
      "linear-gradient(155deg, #123828 0%, #1f6443 48%, #102d1e 100%)",
      "linear-gradient(210deg, #1c4a2e 0%, #2d7a4c 46%, #0e2618 100%)",
      "linear-gradient(138deg, #1a3f22 0%, #316e3b 54%, #102716 100%)"
    ],
    purple: [
      "linear-gradient(125deg, #2f1b4f 0%, #5a3a8e 52%, #1b1030 100%)",
      "linear-gradient(155deg, #271a4a 0%, #4d3585 48%, #201438 100%)",
      "linear-gradient(210deg, #3a2159 0%, #68429e 46%, #1a0f2e 100%)",
      "linear-gradient(138deg, #331c47 0%, #63387d 54%, #1d102b 100%)"
    ],
    pink: [
      "linear-gradient(125deg, #561a38 0%, #942d5c 52%, #2f0e20 100%)",
      "linear-gradient(155deg, #4b1936 0%, #822b58 48%, #301124 100%)",
      "linear-gradient(210deg, #61203f 0%, #a13667 46%, #2c0d1e 100%)",
      "linear-gradient(138deg, #541c31 0%, #8c3250 54%, #2e0f1c 100%)"
    ],
    red: [
      "linear-gradient(125deg, #581b20 0%, #993037 52%, #310f12 100%)",
      "linear-gradient(155deg, #4d191f 0%, #872c34 48%, #331216 100%)",
      "linear-gradient(210deg, #632126 0%, #a63a40 46%, #2d0e11 100%)",
      "linear-gradient(138deg, #561d1c 0%, #94392f 54%, #301110 100%)"
    ],
    orange: [
      "linear-gradient(125deg, #572a11 0%, #a2511e 52%, #321608 100%)",
      "linear-gradient(155deg, #4d2612 0%, #8f471d 48%, #33190b 100%)",
      "linear-gradient(210deg, #633215 0%, #b05c25 46%, #2e1508 100%)",
      "linear-gradient(138deg, #542d14 0%, #965722 54%, #2f1809 100%)"
    ],
    slate: [
      "linear-gradient(125deg, #222d3a 0%, #3f5166 52%, #151d26 100%)",
      "linear-gradient(155deg, #1d2836 0%, #36495e 48%, #17202b 100%)",
      "linear-gradient(210deg, #283444 0%, #485c73 46%, #141b24 100%)",
      "linear-gradient(138deg, #242c38 0%, #444f61 54%, #161b24 100%)"
    ]
  };

  function hashStringSimple(str) {
    let h = 0;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function getVisionAreaGradient(goal, areaOrderIdx = 0) {
    const areaObj = (state.lifeAreas || []).find((a) => a.id === goal.area);
    const colorKey = (areaObj && areaObj.color) || goal.color || "blue";
    const variants = VISION_AREA_GRADIENTS[colorKey] || VISION_AREA_GRADIENTS.blue;
    const baseOffset = hashStringSimple(goal.area || colorKey) % variants.length;
    const idx = (baseOffset + areaOrderIdx) % variants.length;
    return variants[idx];
  }

  async function flushNorthStarSave() {
    if (state.northStarSaveTimer) {
      clearTimeout(state.northStarSaveTimer);
      state.northStarSaveTimer = null;
    }
    const pending = state.pendingNorthStarSave;
    if (!pending) return null;
    state.pendingNorthStarSave = null;
    try {
      const saved = await apiRequest(`/api/year-visions/${pending.year}`, {
        method: "PUT",
        body: JSON.stringify({ north_star: pending.north_star, subtitle: pending.subtitle })
      });
      state.yearVisions[String(pending.year)] = saved;
      const statusEl = document.querySelector(`.north-star-block[data-vision-year="${pending.year}"] .north-star-save-pill`);
      if (statusEl) {
        statusEl.textContent = t("visionSaved");
        statusEl.classList.remove("is-saving");
      }
      const eyebrowEl = document.querySelector(`.north-star-block[data-vision-year="${pending.year}"] .north-star-eyebrow`);
      if (eyebrowEl) {
        eyebrowEl.textContent = saved.exists
          ? t("visionNorthStarSyncedEyebrow", pending.year)
          : t("visionNorthStarEyebrow", pending.year);
      }
      window.dispatchEvent(new CustomEvent("localtodo:vision-changed", { detail: saved }));
      return saved;
    } catch (err) {
      const statusEl = document.querySelector(`.north-star-block[data-vision-year="${pending.year}"] .north-star-save-pill`);
      if (statusEl) {
        statusEl.textContent = "";
        statusEl.classList.remove("is-saving");
      }
      showToast(err.message, true);
      return null;
    }
  }

  window.addEventListener("beforeunload", () => {
    const pending = state.pendingNorthStarSave;
    if (pending && navigator.sendBeacon) {
      const blob = new Blob(
        [JSON.stringify({ north_star: pending.north_star, subtitle: pending.subtitle })],
        { type: "application/json" }
      );
      navigator.sendBeacon(`/api/year-visions/${pending.year}`, blob);
      state.pendingNorthStarSave = null;
    }
  });

  function goalCoverUrl(relPath) {
    if (!relPath) return "";
    if (/^(https?:|data:|blob:|\/)/i.test(relPath)) return relPath;
    const apiPath = `/api/goals/assets/${relPath.split("/").map(encodeURIComponent).join("/")}`;
    return window.PersonalOSStatic && typeof window.PersonalOSStatic.resolveAssetUrl === "function"
      ? window.PersonalOSStatic.resolveAssetUrl(apiPath)
      : apiPath;
  }

  function buildVisionRingSvg(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));
    const r = 16;
    const c = 2 * Math.PI * r;
    const dashOffset = c * (1 - clamped / 100);
    const wrap = document.createElement("div");
    wrap.className = "vision-progress-ring";
    wrap.setAttribute("aria-label", `${clamped}%`);
    wrap.innerHTML = `
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
        <circle class="vpr-track" cx="20" cy="20" r="${r}" />
        <circle class="vpr-fill" cx="20" cy="20" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" />
      </svg>
      <span class="vpr-text">${clamped}%</span>
    `;
    return wrap;
  }

  const COVER_AREA_SUGGESTIONS = {
    health:   ["morning run", "sunrise trail", "healthy lifestyle", "calm yoga"],
    career:   ["minimalist desk", "notebook coffee", "mentoring", "warm workspace"],
    finance:  ["minimal architecture", "mountain horizon", "calm studio", "modern skyline"],
    learning: ["books library", "reading lamp", "journal pen", "quiet study"],
    personal: ["serene nature", "zen tea", "quiet morning", "forest light"],
    family:   ["cozy dinner", "golden hour", "warm home", "sunset walk"],
    creative: ["creative studio", "minimal art", "warm sunlight", "serene landscape"]
  };

  function getCoverSuggestionsForArea(areaId) {
    const key = String(areaId || "").toLowerCase();
    if (COVER_AREA_SUGGESTIONS[key]) return COVER_AREA_SUGGESTIONS[key];
    const areaObj = (state.lifeAreas || []).find((a) => a.id === areaId);
    const nm = String((areaObj && areaObj.name) || "").toLowerCase();
    if (/family|gia đình|nhà/.test(nm)) return COVER_AREA_SUGGESTIONS.family;
    if (/health|sức khỏe|thể/.test(nm)) return COVER_AREA_SUGGESTIONS.health;
    if (/career|sự nghiệp|work|công việc/.test(nm)) return COVER_AREA_SUGGESTIONS.career;
    if (/financ|tài chính|money/.test(nm)) return COVER_AREA_SUGGESTIONS.finance;
    if (/learn|học|study/.test(nm)) return COVER_AREA_SUGGESTIONS.learning;
    if (/personal|cá nhân|mind|tâm/.test(nm)) return COVER_AREA_SUGGESTIONS.personal;
    return COVER_AREA_SUGGESTIONS.creative;
  }

  function renderGoalCoverColorPreview() {
    if (!els.goalCoverColorPreview) return;
    const mockGoal = {
      id: state.editingGoalId || "preview",
      area: els.goalInputArea ? els.goalInputArea.value : "",
      color: state.goalModalColor || "blue"
    };
    els.goalCoverColorPreview.style.background = getVisionAreaGradient(mockGoal, 0);
    if (els.goalCoverColorHint) els.goalCoverColorHint.textContent = t("coverColorPreviewHint");
  }

  function renderGoalCoverProviderBadge() {
    if (!els.goalCoverProviderBadge) return;
    if (state.coverSearchFallback) {
      els.goalCoverProviderBadge.textContent = t("coverProviderFallback");
    } else if (state.hasUnsplashKey || state.coverSearchProvider === "unsplash") {
      els.goalCoverProviderBadge.textContent = t("coverProviderUnsplash");
    } else {
      els.goalCoverProviderBadge.textContent = t("coverProviderOpenverse");
    }
    if (els.btnCoverOpenUnsplashSettings) {
      els.btnCoverOpenUnsplashSettings.textContent = t("coverAddUnsplashLink");
      els.btnCoverOpenUnsplashSettings.classList.toggle("hidden", Boolean(state.hasUnsplashKey));
    }
  }

  function renderGoalCoverChips() {
    if (!els.goalCoverChips) return;
    els.goalCoverChips.textContent = "";
    const areaId = els.goalInputArea ? els.goalInputArea.value : "";
    const suggestions = [...getCoverSuggestionsForArea(areaId)];

    // If the user typed an English/ASCII goal title, offer a quick chip for it
    const rawTitle = (els.goalInputTitle && els.goalInputTitle.value || "").trim();
    if (rawTitle.length >= 3 && /^[A-Za-z0-9 &\-:,.'!]+$/.test(rawTitle)) {
      const cleanedTitle = rawTitle.replace(/\b20\d\d\b/g, "").replace(/\s+/g, " ").trim();
      if (cleanedTitle.length >= 3 && !suggestions.includes(cleanedTitle.toLowerCase())) {
        suggestions.unshift(cleanedTitle);
      }
    }

    for (const kw of suggestions.slice(0, 5)) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "goal-cover-chip" + (state.coverSearchQuery.toLowerCase() === kw.toLowerCase() ? " active" : "");
      chip.textContent = kw;
      chip.addEventListener("click", () => {
        if (els.goalCoverSearchInput) els.goalCoverSearchInput.value = kw;
        runCoverSearch(kw, false);
      });
      els.goalCoverChips.appendChild(chip);
    }
  }

  function renderGoalCoverSearchResults() {
    renderGoalCoverProviderBadge();
    if (!els.goalCoverResultsGrid || !els.goalCoverSearchStatus) return;

    if (state.coverSearchError) {
      els.goalCoverSearchStatus.classList.remove("hidden");
      els.goalCoverSearchStatus.textContent = "";
      const errSpan = document.createElement("span");
      errSpan.textContent = t("coverSearchOfflineHint");
      const swBtn = document.createElement("button");
      swBtn.type = "button";
      swBtn.className = "secondary-btn goal-small-btn";
      swBtn.textContent = t("coverSwitchUploadBtn");
      swBtn.addEventListener("click", () => setGoalCoverTab("upload"));
      els.goalCoverSearchStatus.append(errSpan, swBtn);
    } else if (state.coverSearchLoading && state.coverSearchItems.length === 0) {
      els.goalCoverSearchStatus.classList.remove("hidden");
      els.goalCoverSearchStatus.textContent = t("coverSearchLoading");
    } else if (!state.coverSearchLoading && state.coverSearchQuery && state.coverSearchItems.length === 0) {
      els.goalCoverSearchStatus.classList.remove("hidden");
      els.goalCoverSearchStatus.textContent = t("coverSearchEmpty");
    } else {
      els.goalCoverSearchStatus.classList.add("hidden");
      els.goalCoverSearchStatus.textContent = "";
    }

    els.goalCoverResultsGrid.textContent = "";
    for (const item of state.coverSearchItems) {
      const isSelected = Boolean(state.coverSelectedRemoteId && state.coverSelectedRemoteId === item.id && state.goalModalCoverImage);
      const isDownloading = state.coverDownloadingId === item.id;

      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "goal-cover-result-tile" + (isSelected ? " is-selected" : "") + (isDownloading ? " is-downloading" : "");
      tile.title = item.alt || item.author || "";

      const img = document.createElement("img");
      img.src = item.thumb_url;
      img.alt = item.alt || "";
      img.loading = "lazy";
      tile.appendChild(img);

      if (item.author) {
        const attr = document.createElement("span");
        attr.className = "goal-cover-result-author";
        attr.textContent = item.author;
        tile.appendChild(attr);
      }

      if (isDownloading) {
        const spin = document.createElement("span");
        spin.className = "goal-cover-tile-spinner";
        spin.setAttribute("aria-label", t("coverDownloadingToast"));
        tile.appendChild(spin);
      }

      tile.addEventListener("click", () => selectRemoteCoverItem(item));
      els.goalCoverResultsGrid.appendChild(tile);
    }

    if (els.goalCoverLoadMoreWrap && els.btnGoalCoverLoadMore) {
      const showMore = state.coverSearchHasMore && state.coverSearchItems.length > 0 && !state.coverSearchError;
      els.goalCoverLoadMoreWrap.classList.toggle("hidden", !showMore);
      els.btnGoalCoverLoadMore.disabled = state.coverSearchLoading;
      els.btnGoalCoverLoadMore.textContent = state.coverSearchLoading ? t("coverSearchLoading") : t("coverSearchLoadMore");
    }
  }

  async function runCoverSearch(rawQuery, append = false) {
    const q = String(rawQuery || "").trim();
    if (!q) return;
    const nextPage = append ? (state.coverSearchPage + 1) : 1;
    state.coverSearchQuery = q;
    state.coverSearchLoading = true;
    state.coverSearchError = "";
    if (!append) {
      state.coverSearchItems = [];
      state.coverSearchHasMore = false;
    }
    renderGoalCoverChips();
    renderGoalCoverSearchResults();

    try {
      const res = await apiRequest(`/api/goals/cover-search?q=${encodeURIComponent(q)}&page=${nextPage}`);
      state.coverSearchPage = nextPage;
      state.coverSearchProvider = res.provider || "openverse";
      state.coverSearchFallback = Boolean(res.fallback);
      state.coverSearchHasMore = Boolean(res.has_more);
      const newItems = Array.isArray(res.items) ? res.items : [];
      state.coverSearchItems = append ? [...state.coverSearchItems, ...newItems] : newItems;
    } catch (err) {
      state.coverSearchError = err.message || "Search failed";
    } finally {
      state.coverSearchLoading = false;
      renderGoalCoverSearchResults();
    }
  }

  async function selectRemoteCoverItem(item) {
    if (!item || state.coverDownloadingId) return;
    state.coverDownloadingId = item.id;
    renderGoalCoverSearchResults();
    try {
      const yr = Number(els.goalInputYear?.value) || state.goalYear || new Date().getFullYear();
      const res = await apiRequest("/api/goals/assets/from-url", {
        method: "POST",
        body: JSON.stringify({
          url: item.full_url,
          fallback_url: item.fallback_url || "",
          year: yr,
          download_location: item.download_location || ""
        })
      });
      state.goalModalCoverImage = res.rel_path;
      state.coverSelectedRemoteId = item.id;
      renderGoalCoverPreview();
      showToast(t("coverDownloadedToast"));
    } catch (err) {
      showToast(err.message, true);
    } finally {
      state.coverDownloadingId = null;
      renderGoalCoverSearchResults();
    }
  }

  function setGoalCoverTab(tab) {
    state.coverTab = tab;
    if (els.btnCoverTabSearch) els.btnCoverTabSearch.classList.toggle("active", tab === "search");
    if (els.btnCoverTabUpload) els.btnCoverTabUpload.classList.toggle("active", tab === "upload");
    if (els.btnCoverTabColor) els.btnCoverTabColor.classList.toggle("active", tab === "color");

    if (els.goalCoverPaneSearch) els.goalCoverPaneSearch.classList.toggle("hidden", tab !== "search");
    if (els.goalCoverPaneUpload) els.goalCoverPaneUpload.classList.toggle("hidden", tab !== "upload");
    if (els.goalCoverPaneColor) els.goalCoverPaneColor.classList.toggle("hidden", tab !== "color");

    if (tab === "color") {
      state.goalModalCoverImage = null;
      state.coverSelectedRemoteId = null;
      renderGoalCoverColorPreview();
    } else if (tab === "search") {
      renderGoalCoverChips();
      renderGoalCoverSearchResults();
    }
    renderGoalCoverPreview();
  }

  function renderGoalCoverPreview() {
    if (!els.goalCoverPreviewWrap) return;
    const cov = state.goalModalCoverImage;
    const showPreview = Boolean(cov && state.coverTab !== "color");
    if (showPreview) {
      els.goalCoverPreviewImg.src = goalCoverUrl(cov);
      els.goalCoverPreviewWrap.classList.remove("hidden");
    } else {
      els.goalCoverPreviewImg.removeAttribute("src");
      els.goalCoverPreviewWrap.classList.add("hidden");
    }
  }

  async function uploadGoalCoverFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type || "")) {
      showToast(state.lang === "vi" ? "Chỉ hỗ trợ ảnh PNG, JPG, WEBP hoặc GIF." : "Only PNG, JPG, WEBP, or GIF images are supported.", true);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast(state.lang === "vi" ? "Ảnh vượt quá giới hạn 10MB." : "Image exceeds 10MB limit.", true);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (els.goalCoverPasteHint) els.goalCoverPasteHint.textContent = t("visionCoverUploading");
        const yr = Number(els.goalInputYear?.value) || state.goalYear || new Date().getFullYear();
        const res = await apiRequest("/api/goals/assets", {
          method: "POST",
          body: JSON.stringify({
            year: yr,
            goal_id: state.editingGoalId || "vision",
            data_url: reader.result
          })
        });
        state.goalModalCoverImage = res.rel_path;
        renderGoalCoverPreview();
      } catch (err) {
        showToast(err.message, true);
      } finally {
        if (els.goalCoverPasteHint) els.goalCoverPasteHint.textContent = t("visionCoverPasteHint");
      }
    };
    reader.readAsDataURL(file);
  }

  function notifyGoalsChanged() {
    window.dispatchEvent(new CustomEvent("localtodo:goals-changed"));
  }

  function sortMilestonesChronologically(list) {
    const rank = (sg) => {
      if (sg.horizon_type === "quarter" && sg.horizon_quarter) {
        return ((Number(sg.horizon_quarter) - 1) * 3 + 1) * 10;
      }
      if (sg.horizon_type === "month" && sg.horizon_month) {
        return Number(sg.horizon_month) * 10 + 1;
      }
      return 130;
    };
    return [...(list || [])].sort((a, b) => {
      const dr = rank(a) - rank(b);
      if (dr !== 0) return dr;
      const dp = (Number(a.position) || 0) - (Number(b.position) || 0);
      if (dp !== 0) return dp;
      return String(a.created_at || "").localeCompare(String(b.created_at || ""));
    });
  }

  async function updateSubGoalLevel(sg, rawLevel) {
    const nextLevel = String(rawLevel || "").trim().slice(0, 80);
    const prevLevel = String(sg.current_level || "").trim();
    if (nextLevel === prevLevel) return sg;
    try {
      const updated = await apiRequest(`/api/sub-goals/${sg.id}`, {
        method: "PATCH",
        body: JSON.stringify({ current_level: nextLevel })
      });
      upsertSubGoalInState(updated);
      await loadBootstrap();
      notifyGoalsChanged();
      showToast(t("subgoalLevelUpdatedToast", nextLevel));
      return updated;
    } catch (err) {
      showToast(err.message, true);
      return null;
    }
  }

  function buildCurrentLevelPill(sg) {
    if (!sg || sg.kind !== "lifestyle") return null;
    const curLevel = String(sg.current_level || "").trim();
    if (!curLevel) return null;

    const slot = document.createElement("span");
    slot.className = "subgoal-level-slot";

    const renderPill = () => {
      slot.textContent = "";
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "subgoal-level-pill";
      pill.title = t("subgoalLevelEditTip");
      pill.setAttribute("aria-label", `${sg.title}: ${curLevel} — ${t("subgoalLevelEditTip")}`);
      const arrow = document.createElement("span");
      arrow.className = "subgoal-level-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↑";
      const txt = document.createElement("span");
      txt.className = "subgoal-level-text";
      txt.textContent = curLevel;
      pill.append(arrow, txt);
      pill.addEventListener("click", (e) => {
        e.stopPropagation();
        openInlineEditor();
      });
      slot.appendChild(pill);
      return pill;
    };

    const openInlineEditor = () => {
      slot.textContent = "";
      const wrap = document.createElement("span");
      wrap.className = "subgoal-level-inline-wrap";
      wrap.addEventListener("click", (e) => e.stopPropagation());

      const arrow = document.createElement("span");
      arrow.className = "subgoal-level-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↑";

      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "subgoal-level-inline-input";
      inp.maxLength = 80;
      inp.value = curLevel;
      inp.placeholder = t("subgoalCurrentLevelPlaceholder");
      inp.setAttribute("aria-label", t("subgoalLblCurrentLevel"));

      let committed = false;
      const commit = async () => {
        if (committed) return;
        committed = true;
        const val = inp.value.trim().slice(0, 80);
        if (val === curLevel) {
          renderPill();
          return;
        }
        inp.disabled = true;
        const res = await updateSubGoalLevel(sg, val);
        if (!res) {
          renderPill();
        }
      };

      const cancel = () => {
        if (committed) return;
        committed = true;
        const pill = renderPill();
        pill.focus();
      };

      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        }
      });
      inp.addEventListener("blur", () => {
        commit();
      });

      wrap.append(arrow, inp);
      slot.appendChild(wrap);
      inp.focus();
      inp.select();
    };

    renderPill();
    return slot;
  }

  function formatSubGoalHorizonBadge(sg) {
    if (sg.kind === "lifestyle") {
      const unit = sg.cadence_period === "month" ? t("subgoalCadencePerMonth") : t("subgoalCadencePerWeek");
      return `${sg.cadence_target || 3} ${unit}`;
    }
    if (sg.horizon_type === "quarter" && sg.horizon_quarter) return `Q${sg.horizon_quarter}`;
    if (sg.horizon_type === "month" && sg.horizon_month) {
      return state.lang === "vi" ? `Th${sg.horizon_month}` : ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][sg.horizon_month - 1];
    }
    return t("subgoalHorizonYearOpt");
  }

  async function toggleSubGoalCheckin(sg, isoDate) {
    try {
      const res = await apiRequest(`/api/sub-goals/${sg.id}/checkin`, {
        method: "POST",
        body: JSON.stringify({ date: isoDate })
      });
      if (res && res.sub_goal) {
        upsertSubGoalInState(res.sub_goal);
        if (res.checked) playStepCompleteSound();
        renderAll();
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function updateSubGoal(sgId, patch) {
    try {
      const updated = await apiRequest(`/api/sub-goals/${sgId}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      upsertSubGoalInState(updated);
      renderAll();
      return updated;
    } catch (err) {
      showToast(err.message, true);
      return null;
    }
  }

  async function createTaskForSubGoal(goal, sg, rawTitle, horizon, ctx) {
    const title = rawTitle.trim();
    if (!title) return;
    let endDate = null;
    if (horizon === "week") {
      endDate = ctx.today >= ctx.weekStart && ctx.today <= addDaysISO(ctx.weekStart, 6) ? ctx.today : ctx.weekStart;
    } else if (horizon === "month") {
      endDate = `${ctx.year}-${String(ctx.month).padStart(2, "0")}-15`;
    } else if (sg.target_date) {
      endDate = sg.target_date;
    }
    const overrides = {
      goal_id: goal.id,
      sub_goal_id: sg.id,
      end_date: endDate,
      start_date: endDate
    };
    if (sg.kind === "lifestyle") {
      overrides.recurrence = { type: "daily", interval: 1, basis: "schedule", text: "everyday" };
      if (!overrides.end_date) {
        overrides.end_date = todayISO();
        overrides.start_date = todayISO();
      }
    }
    await createTaskWithSmartDefaults(title, overrides);
  }

  function renderGoalModalPickers() {
    if (els.goalIconPicker) {
      els.goalIconPicker.textContent = "";
      for (const ic of GOAL_ICONS) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "goal-icon-opt" + (state.goalModalIcon === ic ? " active" : "");
        b.textContent = ic;
        b.addEventListener("click", () => {
          state.goalModalIcon = ic;
          renderGoalModalPickers();
        });
        els.goalIconPicker.appendChild(b);
      }
    }
    if (els.goalColorPicker) {
      els.goalColorPicker.textContent = "";
      for (const th of LIST_THEMES) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "color-swatch" + (state.goalModalColor === th.id ? " active" : "");
        b.style.background = th.color;
        b.title = th.id;
        b.addEventListener("click", () => {
          state.goalModalColor = th.id;
          renderGoalModalPickers();
        });
        els.goalColorPicker.appendChild(b);
      }
    }
  }

  function syncGoalStatusSegUI() {
    const cur = state.goalModalStatus || "active";
    document.querySelectorAll("#goal-status-seg [data-goal-status]").forEach((btn) => {
      const active = btn.dataset.goalStatus === cur;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  }

  async function patchGoalQuick(goalId, patch, toastMsg = "") {
    try {
      const updated = await apiRequest(`/api/goals/${encodeURIComponent(goalId)}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      upsertGoalInState(updated);
      renderAll();
      if (state.visionDetailGoalId === goalId) {
        renderVisionDetailModal();
      }
      notifyGoalsChanged();
      if (toastMsg) showToast(toastMsg);
      return updated;
    } catch (err) {
      showToast(err.message, true);
      return null;
    }
  }

  async function saveCoachingPrompts(patchScopes) {
    const res = await apiRequest("/api/settings", {
      method: "PATCH",
      body: JSON.stringify({ coaching_prompts: patchScopes })
    });
    state.coachingPrompts = (res && res.coaching_prompts) || {};
    window.dispatchEvent(new CustomEvent("localtodo:coaching-prompts-changed", { detail: state.coachingPrompts }));
    return state.coachingPrompts;
  }

  function yearVisionLookbackHasText(lb) {
    if (!lb || typeof lb !== "object") return false;
    for (const k of ["moments", "gratitude", "lessons", "wins", "redo"]) {
      if (String(lb[k] || "").trim()) return true;
    }
    if (lb.custom_answers && typeof lb.custom_answers === "object") {
      if (Object.values(lb.custom_answers).some((v) => String(v || "").trim())) return true;
    }
    return false;
  }

  function openGoalModal(goal = null, opts = {}) {
    state.editingGoalId = goal ? goal.id : null;
    state.goalModalIcon = goal ? (goal.icon || "🎯") : "🎯";
    state.goalModalColor = goal ? (goal.color || "blue") : "blue";
    state.goalModalStatus = goal ? (goal.status && goal.status !== "archived" ? goal.status : "active") : (opts.defaultStatus || "active");
    state.goalModalCoverImage = goal ? (goal.cover_image || null) : null;
    state.goalModalOnSaved = typeof opts.onSaved === "function" ? opts.onSaved : null;

    els.goalModalTitle.textContent = goal ? t("goalEditTitle") : t("goalCreateTitle");
    $("goal-lbl-title").textContent = t("goalLblTitle");
    $("goal-lbl-why").textContent = t("goalLblWhy");
    $("goal-lbl-year").textContent = t("goalLblYear");
    $("goal-lbl-area").textContent = t("goalLblArea");
    $("goal-lbl-icon").textContent = t("goalLblIcon");
    if ($("goal-lbl-status")) $("goal-lbl-status").textContent = t("goalStatusLabel");
    if ($("seg-goal-status-active")) setIconLabel($("seg-goal-status-active"), "target", t("goalStatusActive"));
    if ($("seg-goal-status-completed")) $("seg-goal-status-completed").textContent = t("goalStatusCompleted");
    if ($("seg-goal-status-deferred")) setIconLabel($("seg-goal-status-deferred"), "sprout", t("goalStatusDeferred"));
    syncGoalStatusSegUI();
    if ($("goal-lbl-cover")) $("goal-lbl-cover").textContent = t("visionCoverLabel");
    if (els.goalCoverPickText) els.goalCoverPickText.textContent = t("visionCoverPickBtn");
    if (els.goalCoverPasteHint) els.goalCoverPasteHint.textContent = t("visionCoverPasteHint");
    if (els.btnRemoveGoalCover) els.btnRemoveGoalCover.title = t("visionCoverRemoveBtn");
    if (els.btnCoverTabSearch) els.btnCoverTabSearch.textContent = t("coverTabSearch");
    if (els.btnCoverTabUpload) els.btnCoverTabUpload.textContent = t("coverTabUpload");
    if (els.btnCoverTabColor) els.btnCoverTabColor.textContent = t("coverTabColor");
    if (els.goalCoverSearchInput) {
      els.goalCoverSearchInput.placeholder = t("coverSearchPlaceholder");
      els.goalCoverSearchInput.value = "";
    }
    if (els.btnGoalCoverSearch) els.btnGoalCoverSearch.textContent = t("coverSearchBtn");
    state.coverSearchQuery = "";
    state.coverSearchPage = 1;
    state.coverSearchItems = [];
    state.coverSearchHasMore = false;
    state.coverSearchFallback = false;
    state.coverSearchError = "";
    state.coverDownloadingId = null;
    state.coverSelectedRemoteId = null;
    els.goalInputTitle.placeholder = t("goalTitlePlaceholder");
    els.goalInputWhy.placeholder = t("goalWhyPlaceholder");
    els.btnSaveGoalModal.textContent = t("goalSaveBtn");
    els.btnCancelGoalModal.textContent = t("goalCancelBtn");
    els.btnDeleteGoalModal.textContent = t("goalDeleteBtn");

    const defaultArea = goal
      ? (goal.area || "")
      : (opts.defaultArea || (state.goalAreaFilter !== "all" ? state.goalAreaFilter : ((state.lifeAreas[0] && state.lifeAreas[0].id) || "")));
    populateGoalAreaSelect(defaultArea);

    els.goalInputTitle.value = goal ? goal.title : "";
    els.goalInputWhy.value = goal ? (goal.why || "") : "";
    els.goalInputYear.value = String(goal ? goal.year : (opts.defaultYear || state.goalYear));
    if (els.goalCoverFileInput) els.goalCoverFileInput.value = "";
    els.btnDeleteGoalModal.classList.toggle("hidden", !goal);
    renderGoalModalPickers();
    setGoalCoverTab("search");
    els.goalModal.classList.remove("hidden");
    setTimeout(() => els.goalInputTitle.focus(), 30);
  }

  function syncSubGoalModalKindUI() {
    const isLifestyle = state.subGoalModalKind === "lifestyle";
    els.segSgProject.classList.toggle("active", !isLifestyle);
    els.segSgLifestyle.classList.toggle("active", isLifestyle);
    els.subgoalProjectFields.classList.toggle("hidden", isLifestyle);
    els.subgoalLifestyleFields.classList.toggle("hidden", !isLifestyle);
    els.subgoalAutoTaskWrap.classList.toggle("hidden", Boolean(state.editingSubGoalId));
    const hVal = els.subgoalInputHorizon.value;
    els.subgoalQuarterWrap.classList.toggle("hidden", hVal !== "quarter");
    els.subgoalMonthWrap.classList.toggle("hidden", hVal !== "month");
  }

  function openSubGoalModal(goalId, sg = null, defaultKind = "project", opts = {}) {
    state.subGoalParentId = goalId;
    state.editingSubGoalId = sg ? sg.id : null;
    state.subGoalModalKind = sg ? sg.kind : defaultKind;
    state.subGoalModalOnSaved = typeof opts.onSaved === "function" ? opts.onSaved : null;

    els.subgoalModalTitle.textContent = sg ? t("subgoalEditTitle") : t("subgoalCreateTitle");
    $("subgoal-lbl-kind").textContent = t("subgoalLblKind");
    $("subgoal-lbl-title").textContent = t("subgoalLblTitle");
    setIconLabel(els.segSgProject, "target", t("goalProjectKind"));
    setIconLabel(els.segSgLifestyle, "sprout", t("goalLifestyleKind"));
    els.subgoalInputTitle.placeholder = t("subgoalTitlePlaceholder");
    $("subgoal-lbl-horizon").textContent = t("subgoalLblHorizon");
    $("subgoal-lbl-quarter").textContent = t("subgoalLblQuarter");
    $("subgoal-lbl-month").textContent = t("subgoalLblMonth");
    $("subgoal-lbl-metric-target").textContent = t("subgoalLblMetricTarget");
    $("subgoal-lbl-metric-unit").textContent = t("subgoalLblMetricUnit");
    $("subgoal-lbl-cadence-target").textContent = t("subgoalLblCadenceTarget");
    $("subgoal-lbl-cadence-period").textContent = t("subgoalLblCadencePeriod");
    if ($("subgoal-lbl-current-level")) $("subgoal-lbl-current-level").textContent = t("subgoalLblCurrentLevel");
    if (els.subgoalInputCurrentLevel) els.subgoalInputCurrentLevel.placeholder = t("subgoalCurrentLevelPlaceholder");
    els.subgoalAutoTaskLabel.textContent = t("subgoalAutoTaskLabel");
    els.btnCancelSubgoalModal.textContent = t("goalCancelBtn");
    els.btnSaveSubgoalModal.textContent = t("goalSaveBtn");
    els.btnDeleteSubgoalModal.textContent = t("clearBtn");

    els.subgoalInputHorizon.options[0].textContent = t("subgoalHorizonYearOpt");
    els.subgoalInputHorizon.options[1].textContent = t("subgoalHorizonQuarterOpt");
    els.subgoalInputHorizon.options[2].textContent = t("subgoalHorizonMonthOpt");
    const qLabels = state.lang === "vi"
      ? ["Q1 (Th1–Th3)", "Q2 (Th4–Th6)", "Q3 (Th7–Th9)", "Q4 (Th10–Th12)"]
      : ["Q1 (Jan–Mar)", "Q2 (Apr–Jun)", "Q3 (Jul–Sep)", "Q4 (Oct–Dec)"];
    Array.from(els.subgoalInputQuarter.options).forEach((opt, i) => { opt.textContent = qLabels[i] || `Q${i + 1}`; });
    const mLabels = state.lang === "vi"
      ? ["Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6","Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"]
      : ["January","February","March","April","May","June","July","August","September","October","November","December"];
    Array.from(els.subgoalInputMonth.options).forEach((opt, i) => { opt.textContent = mLabels[i] || String(i + 1); });
    els.subgoalInputMetricTarget.placeholder = state.lang === "vi" ? "vd: 24" : "e.g. 24";
    els.subgoalInputMetricUnit.placeholder = state.lang === "vi" ? "vd: cuốn, km, bài" : "e.g. books, km, sessions";
    els.subgoalInputCadencePeriod.options[0].textContent = t("subgoalCadencePerWeek");
    els.subgoalInputCadencePeriod.options[1].textContent = t("subgoalCadencePerMonth");
    els.btnSaveSubgoalModal.textContent = t("doneBtn");

    const parentGoal = (state.goals || []).find((g) => g.id === goalId);
    const currentYear = new Date().getFullYear();
    let defaultQuarter = state.goalQuarter;
    let defaultMonth = state.goalMonth;
    let defaultHorizon = state.goalHorizon === "month" ? "month" : "quarter";
    if (!sg) {
      if (opts.horizonType) {
        defaultHorizon = opts.horizonType;
        if (opts.horizonQuarter) defaultQuarter = Number(opts.horizonQuarter);
        if (opts.horizonMonth) defaultMonth = Number(opts.horizonMonth);
      } else if (state.goalHorizon === "quarter") {
        defaultQuarter = state.goalQuarter;
        defaultMonth = (state.goalQuarter - 1) * 3 + 1;
      } else if (state.goalHorizon === "month") {
        defaultMonth = state.goalMonth;
        defaultQuarter = Math.ceil(state.goalMonth / 3);
      } else if (parentGoal && parentGoal.year > currentYear) {
        defaultQuarter = 1;
        defaultMonth = 1;
      }
    }

    els.subgoalInputTitle.value = sg ? sg.title : "";
    els.subgoalInputHorizon.value = sg ? (sg.horizon_type || "quarter") : defaultHorizon;
    els.subgoalInputQuarter.value = String(sg && sg.horizon_quarter ? sg.horizon_quarter : defaultQuarter);
    els.subgoalInputMonth.value = String(sg && sg.horizon_month ? sg.horizon_month : defaultMonth);
    els.subgoalInputMetricTarget.value = sg && sg.metric_target != null ? String(sg.metric_target) : "";
    els.subgoalInputMetricUnit.value = sg ? (sg.metric_unit || "") : "";
    els.subgoalInputCadenceTarget.value = String(sg && sg.cadence_target ? sg.cadence_target : 4);
    els.subgoalInputCadencePeriod.value = sg && sg.cadence_period ? sg.cadence_period : "week";
    if (els.subgoalInputCurrentLevel) els.subgoalInputCurrentLevel.value = sg ? (sg.current_level || "") : "";
    els.subgoalAutoTaskCheck.checked = false;
    els.btnDeleteSubgoalModal.classList.toggle("hidden", !sg);

    syncSubGoalModalKindUI();
    syncEnhancedSelect(els.subgoalInputHorizon);
    syncEnhancedSelect(els.subgoalInputQuarter);
    syncEnhancedSelect(els.subgoalInputMonth);
    syncEnhancedSelect(els.subgoalInputCadencePeriod);
    els.subgoalModal.classList.remove("hidden");
    setTimeout(() => els.subgoalInputTitle.focus(), 30);
  }

  // =========================================================================
  // LIFE AREAS MANAGER MODAL (Add / Edit / Delete custom life areas)
  // =========================================================================

  function renderLifeAreaAddPickers() {
    if (els.lifeAreaIconPicker) {
      els.lifeAreaIconPicker.textContent = "";
      for (const ic of GOAL_ICONS) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "goal-icon-opt" + (state.lifeAreaNewIcon === ic ? " active" : "");
        b.textContent = ic;
        b.addEventListener("click", () => {
          state.lifeAreaNewIcon = ic;
          renderLifeAreaAddPickers();
        });
        els.lifeAreaIconPicker.appendChild(b);
      }
    }
    if (els.lifeAreaColorPicker) {
      els.lifeAreaColorPicker.textContent = "";
      for (const th of LIST_THEMES) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "color-swatch" + (state.lifeAreaNewColor === th.id ? " active" : "");
        b.style.background = th.color;
        b.title = th.id;
        b.addEventListener("click", () => {
          state.lifeAreaNewColor = th.id;
          renderLifeAreaAddPickers();
        });
        els.lifeAreaColorPicker.appendChild(b);
      }
    }
  }

  function renderLifeAreasModalList() {
    if (!els.lifeAreasList) return;
    els.lifeAreasList.textContent = "";
    for (const area of (state.lifeAreas || [])) {
      const isEditing = state.editingLifeAreaId === area.id;
      const row = document.createElement("div");
      row.className = "life-area-row" + (isEditing ? " is-editing" : "");
      const colorHex = (LIST_THEMES.find((c) => c.id === area.color) || {}).color || "#2564cf";

      if (isEditing) {
        let editIcon = area.icon || "🎯";
        let editColor = area.color || "blue";
        const top = document.createElement("div");
        top.className = "life-area-input-row";
        const nameInp = document.createElement("input");
        nameInp.type = "text";
        nameInp.className = "goal-text-input";
        nameInp.value = area.name;
        nameInp.maxLength = 60;
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "primary-btn goal-small-btn";
        saveBtn.textContent = t("doneBtn");
        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "secondary-btn goal-small-btn";
        cancelBtn.textContent = t("goalCancelBtn");
        cancelBtn.addEventListener("click", () => {
          state.editingLifeAreaId = null;
          renderLifeAreasModalList();
        });
        saveBtn.addEventListener("click", async () => {
          const nextName = nameInp.value.trim();
          if (!nextName) return;
          try {
            const updated = await apiRequest(`/api/life-areas/${encodeURIComponent(area.id)}`, {
              method: "PATCH",
              body: JSON.stringify({ name: nextName, icon: editIcon, color: editColor })
            });
            const idx = state.lifeAreas.findIndex((x) => x.id === area.id);
            if (idx !== -1) state.lifeAreas[idx] = updated;
            state.editingLifeAreaId = null;
            renderLifeAreasModalList();
            renderAll();
            notifyLifeAreasChanged();
            showToast(t("lifeAreaSavedToast"));
          } catch (err) {
            showToast(err.message, true);
          }
        });
        top.append(nameInp, saveBtn, cancelBtn);

        const icRow = document.createElement("div");
        icRow.className = "goal-picker-row";
        const colRow = document.createElement("div");
        colRow.className = "goal-picker-row";
        const renderInlinePickers = () => {
          icRow.textContent = "";
          for (const ic of GOAL_ICONS) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "goal-icon-opt" + (editIcon === ic ? " active" : "");
            b.textContent = ic;
            b.addEventListener("click", () => { editIcon = ic; renderInlinePickers(); });
            icRow.appendChild(b);
          }
          colRow.textContent = "";
          for (const th of LIST_THEMES) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "color-swatch" + (editColor === th.id ? " active" : "");
            b.style.background = th.color;
            b.addEventListener("click", () => { editColor = th.id; renderInlinePickers(); });
            colRow.appendChild(b);
          }
        };
        renderInlinePickers();
        row.append(top, icRow, colRow);
      } else {
        const dot = document.createElement("span");
        dot.className = "fsp-color-dot";
        dot.style.background = colorHex;
        const ic = document.createElement("span");
        ic.className = "life-area-row-icon";
        ic.textContent = area.icon || "🎯";
        const nameSpan = document.createElement("span");
        nameSpan.className = "life-area-row-name";
        nameSpan.textContent = getGoalAreaLabel(area.id);
        const count = (state.goals || []).filter((g) => g.area === area.id).length;
        const cntSpan = document.createElement("span");
        cntSpan.className = "muted-small";
        cntSpan.textContent = count > 0 ? `${count} 🎯` : "";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "icon-btn";
        setTrustedSvg(editBtn, "edit");
        editBtn.addEventListener("click", () => {
          state.editingLifeAreaId = area.id;
          renderLifeAreasModalList();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "icon-btn danger-icon-btn";
        setTrustedSvg(delBtn, "trash");
        delBtn.addEventListener("click", async () => {
          if (!window.confirm(t("lifeAreaDeleteConfirm", getGoalAreaLabel(area.id)))) return;
          try {
            await apiRequest(`/api/life-areas/${encodeURIComponent(area.id)}`, { method: "DELETE" });
            state.lifeAreas = state.lifeAreas.filter((x) => x.id !== area.id);
            state.goals.forEach((g) => { if (g.area === area.id) g.area = ""; });
            if (state.goalAreaFilter === area.id) state.goalAreaFilter = "all";
            renderLifeAreasModalList();
            renderAll();
            notifyLifeAreasChanged();
            showToast(t("lifeAreaDeletedToast"));
          } catch (err) {
            showToast(err.message, true);
          }
        });

        row.append(dot, ic, nameSpan, cntSpan, editBtn, delBtn);
      }
      els.lifeAreasList.appendChild(row);
    }
  }

  function notifyLifeAreasChanged() {
    window.dispatchEvent(new CustomEvent("localtodo:life-areas-changed", { detail: state.lifeAreas }));
  }

  function openLifeAreasModal() {
    state.editingLifeAreaId = null;
    els.lifeAreasModalTitle.textContent = t("lifeAreaModalTitle");
    els.lifeAreaLblNew.textContent = t("lifeAreaNewLabel");
    els.lifeAreaNameInput.placeholder = t("lifeAreaNewPlaceholder");
    els.btnAddLifeArea.textContent = t("lifeAreaAddBtn");
    els.lifeAreaNameInput.value = "";
    renderLifeAreasModalList();
    renderLifeAreaAddPickers();
    els.lifeAreasModal.classList.remove("hidden");
  }

  async function openGoalAiRoadmapModal(goal) {
    if (!state.aiConfig || !state.aiConfig.configured) {
      showToast(t("aiNoKeyToast"), true);
      renderAiConfig();
      loadAiConfig();
      els.settingsModal.classList.remove("hidden");
      return;
    }
    state.goalAiTargetId = goal.id;
    state.goalAiSuggestions = [];
    els.goalAiModalTitle.textContent = `✨ ${t("goalAiRoadmapTitle")} — ${goal.title}`;
    els.goalAiStatus.textContent = t("goalAiRoadmapLoading");
    els.goalAiResults.textContent = "";
    els.goalAiFooter.classList.add("hidden");
    els.goalAiModal.classList.remove("hidden");

    try {
      const res = await apiRequest("/api/ai/goal-roadmap", {
        method: "POST",
        body: JSON.stringify({ goal_id: goal.id, lang: state.lang })
      });
      const items = (res && res.sub_goals) || [];
      state.goalAiSuggestions = items.map((item) => ({ ...item, _checked: true }));
      renderGoalAiResults();
    } catch (err) {
      els.goalAiStatus.textContent = err.message;
      showToast(err.message, true);
    }
  }

  function renderGoalAiResults() {
    els.goalAiResults.textContent = "";
    const items = state.goalAiSuggestions || [];
    if (items.length === 0) {
      els.goalAiStatus.textContent = t("aiParseEmpty");
      els.goalAiFooter.classList.add("hidden");
      return;
    }
    els.goalAiStatus.textContent = "";
    items.forEach((item, idx) => {
      const card = document.createElement("label");
      card.className = "ai-parsed-card";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = item._checked;
      cb.addEventListener("change", () => {
        item._checked = cb.checked;
        const n = state.goalAiSuggestions.filter((x) => x._checked).length;
        els.btnGoalAiApply.textContent = t("goalAiRoadmapApply", n);
        els.btnGoalAiApply.disabled = n === 0;
      });
      const body = document.createElement("div");
      body.className = "ai-parsed-body";
      const ttl = document.createElement("div");
      ttl.className = "ai-parsed-title";
      ttl.textContent = item.title;
      const meta = document.createElement("div");
      meta.className = "ai-parsed-meta";
      const kindChip = document.createElement("span");
      kindChip.className = "meta-chip " + (item.kind === "lifestyle" ? "goal-habit-chip" : "goal-project-chip");
      kindChip.textContent = item.kind === "lifestyle" ? `🌱 ${t("goalLifestyleKind")}` : `🎯 ${t("goalProjectKind")}`;
      meta.appendChild(kindChip);
      const hChip = document.createElement("span");
      hChip.className = "meta-chip";
      hChip.textContent = formatSubGoalHorizonBadge(item);
      meta.appendChild(hChip);
      if (item.metric_target) {
        const mChip = document.createElement("span");
        mChip.className = "meta-chip";
        mChip.textContent = `📊 ${item.metric_target} ${item.metric_unit || ""}`.trim();
        meta.appendChild(mChip);
      }
      body.append(ttl, meta);
      card.append(cb, body);
      els.goalAiResults.appendChild(card);
    });
    const selCount = items.filter((x) => x._checked).length;
    els.btnGoalAiApply.textContent = t("goalAiRoadmapApply", selCount);
    els.btnGoalAiApply.disabled = selCount === 0;
    els.goalAiFooter.classList.remove("hidden");
  }

  function saveCollapsedGoals() {
    try {
      localStorage.setItem("localTodo.collapsedGoals", JSON.stringify([...state.collapsedGoals]));
    } catch (_) {}
  }

  function renderGoalsHeaderControls() {
    $("goals-header-controls")?.remove();
    const actionsEl = document.querySelector("#main-header .header-actions");
    if (!actionsEl) return;

    const today = todayISO();
    if (!state.goalWeekStart) state.goalWeekStart = getMondayOfWeekISO(today);
    const horizon = state.goalHorizon || "year";
    const ctxYear = horizon === "week" ? Number(state.goalWeekStart.slice(0, 4)) : state.goalYear;
    const allYearGoals = (state.goals || []).filter((g) => {
      if (g.status === "archived" || g.status === "deferred") return false;
      return horizon === "week" ? (g.year === ctxYear || g.year === state.goalYear) : g.year === ctxYear;
    });
    const yearGoals = allYearGoals.filter((g) => state.goalAreaFilter === "all" || g.area === state.goalAreaFilter);

    const host = document.createElement("div");
    host.id = "goals-header-controls";
    host.className = "goals-header-controls";

    const horizonSeg = document.createElement("div");
    horizonSeg.className = "fluent-segmented goals-horizon-seg";
    for (const h of [
      { id: "year", label: t("goalHorizonYear") },
      { id: "quarter", label: t("goalHorizonQuarter") },
      { id: "month", label: t("goalHorizonMonth") },
      { id: "week", label: t("goalHorizonWeek") }
    ]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fluent-seg-btn" + (horizon === h.id ? " active" : "");
      btn.dataset.goalHorizon = h.id;
      btn.textContent = h.label;
      btn.addEventListener("click", async () => {
        await flushNorthStarSave();
        state.goalHorizon = h.id;
        localStorage.setItem("localTodo.goalHorizon", h.id);
        renderHeader();
        renderTasks();
      });
      horizonSeg.appendChild(btn);
    }

    const periodNav = document.createElement("div");
    periodNav.className = "goals-period-nav";
    const makeNavBtn = (iconKey, onClick) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "icon-btn";
      setTrustedSvg(b, iconKey);
      b.addEventListener("click", async () => {
        await flushNorthStarSave();
        onClick();
        renderHeader();
        renderTasks();
      });
      return b;
    };

    const periodLabel = document.createElement("span");
    periodLabel.className = "goals-period-label";

    if (horizon === "year") {
      periodLabel.textContent = `${t("goalHorizonYear")} ${state.goalYear}`;
      periodNav.append(
        makeNavBtn("chevronLeft", () => { state.goalYear -= 1; }),
        periodLabel,
        makeNavBtn("chevronRight", () => { state.goalYear += 1; })
      );
    } else if (horizon === "quarter") {
      periodLabel.textContent = t("goalQuarterLabel", state.goalQuarter, state.goalYear);
      const qStrip = document.createElement("div");
      qStrip.className = "goals-quarter-pills";
      for (let q = 1; q <= 4; q++) {
        const qb = document.createElement("button");
        qb.type = "button";
        qb.className = "toolbar-btn" + (state.goalQuarter === q ? " active" : "");
        qb.textContent = `Q${q}`;
        qb.addEventListener("click", () => { state.goalQuarter = q; renderHeader(); renderTasks(); });
        qStrip.appendChild(qb);
      }
      periodNav.append(
        makeNavBtn("chevronLeft", () => {
          if (state.goalQuarter === 1) { state.goalQuarter = 4; state.goalYear -= 1; }
          else state.goalQuarter -= 1;
        }),
        periodLabel,
        makeNavBtn("chevronRight", () => {
          if (state.goalQuarter === 4) { state.goalQuarter = 1; state.goalYear += 1; }
          else state.goalQuarter += 1;
        }),
        qStrip
      );
    } else if (horizon === "month") {
      periodLabel.textContent = t("goalMonthLabel", state.goalMonth, state.goalYear);
      periodNav.append(
        makeNavBtn("chevronLeft", () => {
          if (state.goalMonth === 1) { state.goalMonth = 12; state.goalYear -= 1; }
          else state.goalMonth -= 1;
        }),
        periodLabel,
        makeNavBtn("chevronRight", () => {
          if (state.goalMonth === 12) { state.goalMonth = 1; state.goalYear += 1; }
          else state.goalMonth += 1;
        })
      );
    } else {
      const wkEnd = addDaysISO(state.goalWeekStart, 6);
      const formatCompactDayMo = (iso) => {
        const mo = Number(iso.slice(5, 7));
        const dy = Number(iso.slice(8, 10));
        if (state.lang === "vi") return `${String(dy).padStart(2, "0")}/${String(mo).padStart(2, "0")}`;
        const enMos = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return `${enMos[mo - 1] || mo} ${dy}`;
      };
      periodLabel.textContent = window.innerWidth <= 768
        ? `${formatCompactDayMo(state.goalWeekStart)} – ${formatCompactDayMo(wkEnd)}`
        : `${I18n.formatDueDate(state.goalWeekStart, state.lang)} – ${I18n.formatDueDate(wkEnd, state.lang)}`;
      const todayBtn = document.createElement("button");
      todayBtn.type = "button";
      todayBtn.className = "toolbar-btn goals-week-today-btn";
      todayBtn.textContent = t("today");
      todayBtn.addEventListener("click", () => {
        state.goalWeekStart = getMondayOfWeekISO(todayISO());
        renderHeader();
        renderTasks();
      });
      periodNav.append(
        makeNavBtn("chevronLeft", () => { state.goalWeekStart = addDaysISO(state.goalWeekStart, -7); }),
        periodLabel,
        makeNavBtn("chevronRight", () => { state.goalWeekStart = addDaysISO(state.goalWeekStart, 7); }),
        todayBtn
      );
    }

    const hostLeft = document.createElement("div");
    hostLeft.className = "goals-hdr-left";
    hostLeft.append(periodNav);

    const hostRight = document.createElement("div");
    hostRight.className = "goals-hdr-right";

    // Desktop Horizon Dropdown ([Year ▾] — Google Calendar style)
    const horizonItems = [
      { id: "year", label: t("goalHorizonYear") },
      { id: "quarter", label: t("goalHorizonQuarter") },
      { id: "month", label: t("goalHorizonMonth") },
      { id: "week", label: t("goalHorizonWeek") }
    ];
    const activeHorizonItem = horizonItems.find((h) => h.id === horizon) || horizonItems[0];
    const hDropWrap = document.createElement("div");
    hDropWrap.className = "dropdown-wrap goals-horizon-dropdown-wrap";
    const hDropBtn = document.createElement("button");
    hDropBtn.type = "button";
    hDropBtn.id = "btn-goals-horizon-dropdown";
    hDropBtn.className = "toolbar-btn cal-mode-dropdown-btn goals-horizon-dropdown-btn";
    hDropBtn.title = t("goalsHorizonTitle");
    hDropBtn.setAttribute("aria-haspopup", "menu");
    hDropBtn.setAttribute("aria-expanded", "false");
    const hTxt = document.createElement("span");
    hTxt.textContent = activeHorizonItem.label;
    const hChev = document.createElement("span");
    hChev.className = "cal-mode-chev";
    hChev.setAttribute("aria-hidden", "true");
    setTrustedSvg(hChev, "chevronDown");
    hDropBtn.append(hTxt, hChev);

    const hMenu = document.createElement("div");
    hMenu.id = "goals-horizon-menu";
    hMenu.className = "popover-menu cal-mode-menu hidden";
    hMenu.setAttribute("role", "menu");
    for (const h of horizonItems) {
      const it = document.createElement("button");
      it.type = "button";
      it.className = "popover-item cal-mode-menu-item" + (horizon === h.id ? " active" : "");
      it.setAttribute("role", "menuitem");
      const sp = document.createElement("span");
      sp.textContent = h.label;
      it.appendChild(sp);
      if (horizon === h.id) {
        const chk = document.createElement("span");
        chk.className = "cal-menu-check";
        chk.textContent = "✓";
        it.appendChild(chk);
      }
      it.addEventListener("click", async (e) => {
        e.stopPropagation();
        await flushNorthStarSave();
        state.goalHorizon = h.id;
        localStorage.setItem("localTodo.goalHorizon", h.id);
        closeAllPopovers();
        renderHeader();
        renderTasks();
      });
      hMenu.appendChild(it);
    }
    hDropBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = hMenu.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) {
        hMenu.classList.remove("hidden");
        hDropBtn.setAttribute("aria-expanded", "true");
      }
    });
    hMenu.addEventListener("click", (e) => e.stopPropagation());
    hDropWrap.append(hDropBtn, hMenu);
    hostRight.appendChild(hDropWrap);

    if (horizon !== "year" && yearGoals.length > 1) {
      const allCollapsed = yearGoals.every((g) => state.collapsedGoals.has(g.id));
      const toggleAllBtn = document.createElement("button");
      toggleAllBtn.type = "button";
      toggleAllBtn.className = "toolbar-btn goals-collapse-all-btn";
      toggleAllBtn.textContent = allCollapsed ? t("goalExpandAll") : t("goalCollapseAll");
      toggleAllBtn.addEventListener("click", () => {
        if (allCollapsed) {
          for (const g of yearGoals) state.collapsedGoals.delete(g.id);
        } else {
          for (const g of yearGoals) state.collapsedGoals.add(g.id);
        }
        saveCollapsedGoals();
        renderHeader();
        renderTasks();
      });
      hostRight.appendChild(toggleAllBtn);
    }

    if (horizon === "year") {
      const studioBtn = document.createElement("button");
      studioBtn.type = "button";
      studioBtn.id = "btn-life-canvas-studio";
      studioBtn.className = "life-canvas-studio-trigger-btn";
      setIconLabel(studioBtn, "sparkles", t("lcStudioBtn"));
      studioBtn.addEventListener("click", async () => {
        await flushNorthStarSave();
        if (window.LifeCanvas && typeof window.LifeCanvas.openStudio === "function") {
          window.LifeCanvas.openStudio(state.goalYear);
        }
      });
      hostRight.appendChild(studioBtn);
    }

    const newGoalBtn = document.createElement("button");
    newGoalBtn.type = "button";
    newGoalBtn.id = "btn-new-goal";
    newGoalBtn.className = "primary-btn goals-new-btn";
    newGoalBtn.textContent = `+ ${horizon === "year" ? t("visionNewBtn") : t("goalNewBtn")}`;
    newGoalBtn.addEventListener("click", () => openGoalModal(null));
    hostRight.appendChild(newGoalBtn);

    horizonSeg.classList.add("goals-mobile-only-seg");
    host.append(horizonSeg, hostLeft, hostRight);

    const mainHeader = $("main-header");
    if (mainHeader && actionsEl && actionsEl.parentNode === mainHeader) {
      mainHeader.insertBefore(host, actionsEl);
    } else if (actionsEl) {
      actionsEl.appendChild(host);
    }
  }

  function renderGoalsView() {
    const today = todayISO();
    if (!state.goalWeekStart) state.goalWeekStart = getMondayOfWeekISO(today);
    const horizon = state.goalHorizon || "year";
    const ctx = {
      today,
      year: state.goalYear,
      quarter: state.goalQuarter,
      month: state.goalMonth,
      weekStart: state.goalWeekStart
    };
    if (horizon === "week") {
      ctx.year = Number(state.goalWeekStart.slice(0, 4));
      ctx.month = Number(state.goalWeekStart.slice(5, 7));
      ctx.quarter = Math.ceil(ctx.month / 3);
    }

    const wrap = document.createElement("div");
    wrap.className = "goals-view";

    const yrVisionKey = String(ctx.year);
    const curYearVision = (state.yearVisions && state.yearVisions[yrVisionKey]) || {
      year: ctx.year,
      north_star: "",
      subtitle: "",
      focus_areas: [],
      area_resources: {},
      lookback: {},
      exists: false
    };
    const focusAreasList = Array.isArray(curYearVision.focus_areas) ? curYearVision.focus_areas : [];
    const focusAreasOrder = new Map(focusAreasList.map((aid, idx) => [aid, idx]));
    const areaResourcesMap = (curYearVision.area_resources && typeof curYearVision.area_resources === "object")
      ? curYearVision.area_resources
      : {};

    // Separate deferred goals so they never bloat the active Vision Board or Q/M/W execution counters
    const deferredYearGoals = (state.goals || []).filter((g) => g.status === "deferred" && g.year === ctx.year);
    const allYearGoals = (state.goals || []).filter((g) => {
      if (g.status === "archived" || g.status === "deferred") return false;
      return horizon === "week" ? (g.year === ctx.year || g.year === state.goalYear) : g.year === ctx.year;
    });
    const yearGoals = allYearGoals
      .filter((g) => state.goalAreaFilter === "all" || g.area === state.goalAreaFilter)
      .sort((a, b) => {
        if (horizon === "year" && focusAreasOrder.size > 0) {
          const af = focusAreasOrder.has(a.area) ? focusAreasOrder.get(a.area) : 999;
          const bf = focusAreasOrder.has(b.area) ? focusAreasOrder.get(b.area) : 999;
          if (af !== bf) return af - bf;
        }
        return (Number(a.position) || 0) - (Number(b.position) || 0);
      });

    // 1. Slim 1-Row Life Areas Filter Strip (Focus Areas prioritized right after "All" with ★ & warm accent)
    const areaCounts = new Map();
    for (const g of allYearGoals) {
      const key = g.area || "";
      areaCounts.set(key, (areaCounts.get(key) || 0) + 1);
    }

    const sortedLifeAreas = [...(state.lifeAreas || [])].sort((a, b) => {
      const af = focusAreasOrder.has(a.id) ? focusAreasOrder.get(a.id) : 999;
      const bf = focusAreasOrder.has(b.id) ? focusAreasOrder.get(b.id) : 999;
      if (af !== bf) return af - bf;
      return (Number(a.position) || 0) - (Number(b.position) || 0);
    });

    const areaStrip = document.createElement("div");
    areaStrip.className = "goals-area-strip";
    const areaItems = [
      { id: "all", label: t("goalAllAreas"), count: allYearGoals.length, isFocus: false },
      ...sortedLifeAreas.map((a) => ({
        id: a.id,
        label: `${a.icon || "🎯"} ${getGoalAreaLabel(a.id)}`,
        count: areaCounts.get(a.id) || 0,
        isFocus: focusAreasOrder.has(a.id)
      }))
    ];
    if (allYearGoals.some((g) => !g.area)) {
      areaItems.push({ id: "", label: `○ ${t("goalAreaUncategorized")}`, count: areaCounts.get("") || 0, isFocus: false });
    }
    for (const a of areaItems) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className =
        "cal-legend-pill goals-area-filter-pill" +
        (state.goalAreaFilter === a.id ? " active" : "") +
        (a.isFocus ? " is-focus-area" : "");
      if (a.isFocus) {
        pill.title = t("lcFocusBadgeTitle");
        const star = document.createElement("span");
        star.className = "focus-area-star";
        star.setAttribute("aria-hidden", "true");
        star.textContent = "★";
        pill.appendChild(star);
      }
      const lblSpan = document.createElement("span");
      lblSpan.textContent = a.label;
      pill.appendChild(lblSpan);
      if (a.count > 0 || a.id === "all") {
        const cntSpan = document.createElement("span");
        cntSpan.className = "goals-area-count";
        cntSpan.textContent = String(a.count);
        pill.appendChild(cntSpan);
      }
      pill.addEventListener("click", () => {
        state.goalAreaFilter = a.id;
        renderTasks();
      });
      areaStrip.appendChild(pill);
    }
    const manageAreasBtn = document.createElement("button");
    manageAreasBtn.type = "button";
    manageAreasBtn.id = "btn-manage-life-areas";
    manageAreasBtn.className = "cal-legend-pill manage-areas-pill";
    setIconLabel(manageAreasBtn, "sliders", t("lifeAreaManageBtn"));
    manageAreasBtn.addEventListener("click", openLifeAreasModal);
    areaStrip.appendChild(manageAreasBtn);
    wrap.appendChild(areaStrip);

    // 3. Compact 1-Line Inline Summary Strip
    let projPctSum = 0, projCount = 0, lifePctSum = 0, lifeCount = 0, totalCheckins = 0;
    const goalMetaMap = new Map();

    for (const g of yearGoals) {
      const allSgs = g.sub_goals || [];
      const visibleProjSgs = allSgs.filter((sg) => sg.kind === "project" && subGoalMatchesHorizon(sg, horizon, ctx));
      const lifeSgs = allSgs.filter((sg) => sg.kind === "lifestyle");
      const pctValues = [];

      for (const sg of visibleProjSgs) {
        const pct = computeProjectSubGoalProgress(sg).pct;
        projPctSum += pct;
        projCount++;
        pctValues.push(pct);
      }
      for (const sg of lifeSgs) {
        const st = computeLifestyleHorizonStats(sg, horizon, ctx);
        lifePctSum += st.pct;
        lifeCount++;
        totalCheckins += st.done;
        pctValues.push(st.pct);
      }
      const goalPct = pctValues.length > 0 ? Math.round(pctValues.reduce((a, b) => a + b, 0) / pctValues.length) : 0;
      goalMetaMap.set(g.id, { visibleProjSgs, lifeSgs, goalPct });
    }

    const avgProjPct = projCount > 0 ? Math.round(projPctSum / projCount) : null;
    const avgLifePct = lifeCount > 0 ? Math.round(lifePctSum / lifeCount) : null;

    // 2.5 Invite Banner + Editorial North Star Block + Focus Resources Strip (Year Vision Board mode ONLY)
    if (horizon === "year") {
      const yrKey = String(state.goalYear);
      const curVision = curYearVision;
      const hasVisionContent = Boolean((curVision.north_star || "").trim() || (curVision.subtitle || "").trim());
      const hasFocusOrLookback = focusAreasList.length > 0 || yearVisionLookbackHasText(curVision.lookback);
      if (!state.dismissedCanvasInviteYears) state.dismissedCanvasInviteYears = new Set();

      if (!hasFocusOrLookback && !state.dismissedCanvasInviteYears.has(state.goalYear)) {
        const invite = document.createElement("div");
        invite.className = "life-canvas-invite-banner";
        const invTxt = document.createElement("span");
        invTxt.className = "life-canvas-invite-text";
        invTxt.textContent = `${t("lcInviteBannerText", state.goalYear)} →`;
        const invActions = document.createElement("div");
        invActions.className = "life-canvas-invite-actions";
        const invBtn = document.createElement("button");
        invBtn.type = "button";
        invBtn.className = "life-canvas-invite-cta";
        setIconLabel(invBtn, "sparkles", t("lcInviteBannerCta"));
        invBtn.addEventListener("click", async () => {
          await flushNorthStarSave();
          window.LifeCanvas?.openStudio?.(state.goalYear);
        });
        const invDismiss = document.createElement("button");
        invDismiss.type = "button";
        invDismiss.className = "icon-btn life-canvas-invite-close";
        invDismiss.title = t("lcInviteDismissTitle");
        invDismiss.setAttribute("aria-label", t("lcInviteDismissTitle"));
        invDismiss.textContent = "✕";
        invDismiss.addEventListener("click", () => {
          state.dismissedCanvasInviteYears.add(state.goalYear);
          invite.remove();
        });
        invActions.append(invBtn, invDismiss);
        invite.append(invTxt, invActions);
        wrap.appendChild(invite);
      }

      const nsBlock = document.createElement("section");
      nsBlock.className = "north-star-block";
      nsBlock.dataset.visionYear = yrKey;

      const nsTop = document.createElement("div");
      nsTop.className = "north-star-top";
      const nsEyebrow = document.createElement("span");
      nsEyebrow.className = "north-star-eyebrow";
      nsEyebrow.textContent = hasVisionContent
        ? t("visionNorthStarSyncedEyebrow", state.goalYear)
        : t("visionNorthStarEyebrow", state.goalYear);
      const nsSaveStatus = document.createElement("span");
      nsSaveStatus.className = "north-star-save-pill";
      nsSaveStatus.textContent = "";
      nsTop.append(nsEyebrow, nsSaveStatus);

      const nsTitleInp = document.createElement("input");
      nsTitleInp.type = "text";
      nsTitleInp.id = "vision-north-star-input";
      nsTitleInp.className = "north-star-title-input";
      nsTitleInp.maxLength = 300;
      nsTitleInp.value = curVision.north_star || "";
      nsTitleInp.placeholder = t("visionNorthStarPlaceholder");
      nsTitleInp.setAttribute("aria-label", t("visionNorthStarEyebrow", state.goalYear));

      const nsSubInp = document.createElement("textarea");
      nsSubInp.rows = 1;
      nsSubInp.id = "vision-north-star-subtitle";
      nsSubInp.className = "north-star-subtitle-input";
      nsSubInp.maxLength = 500;
      nsSubInp.value = curVision.subtitle || "";
      nsSubInp.placeholder = t("visionSubtitlePlaceholder");
      nsSubInp.setAttribute("aria-label", t("visionSubtitlePlaceholder"));
      const syncNsSubHeight = () => {
        nsSubInp.style.height = "auto";
        nsSubInp.style.height = `${Math.max(24, nsSubInp.scrollHeight)}px`;
      };
      nsSubInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          nsSubInp.blur();
        }
      });

      const scheduleNorthStarSave = () => {
        const targetYear = state.goalYear;
        const nsVal = nsTitleInp.value;
        const subVal = nsSubInp.value;
        const prevYv = state.yearVisions[String(targetYear)] || {};
        // Optimistic immediate local state update preserving focus_areas, area_resources & lookback
        state.yearVisions[String(targetYear)] = {
          ...prevYv,
          year: targetYear,
          north_star: nsVal,
          subtitle: subVal,
          exists: Boolean(
            nsVal.trim() ||
            subVal.trim() ||
            (Array.isArray(prevYv.focus_areas) && prevYv.focus_areas.length > 0) ||
            yearVisionLookbackHasText(prevYv.lookback)
          )
        };
        state.pendingNorthStarSave = { year: targetYear, north_star: nsVal, subtitle: subVal };
        nsSaveStatus.textContent = t("visionSaving");
        nsSaveStatus.classList.add("is-saving");
        if (state.northStarSaveTimer) clearTimeout(state.northStarSaveTimer);
        state.northStarSaveTimer = setTimeout(() => {
          flushNorthStarSave();
        }, 600);
      };

      nsTitleInp.addEventListener("input", scheduleNorthStarSave);
      nsSubInp.addEventListener("input", () => {
        syncNsSubHeight();
        scheduleNorthStarSave();
      });
      nsTitleInp.addEventListener("blur", () => flushNorthStarSave());
      nsSubInp.addEventListener("blur", () => flushNorthStarSave());

      nsBlock.append(nsTop, nsTitleInp, nsSubInp);
      wrap.appendChild(nsBlock);
      requestAnimationFrame(syncNsSubHeight);

      if (focusAreasList.length > 0) {
        const resStrip = document.createElement("section");
        resStrip.className = "focus-resources-strip";

        const pillsWrap = document.createElement("div");
        pillsWrap.className = "focus-resources-pills";

        for (const aid of focusAreasList) {
          const areaObj = getLifeAreaById(aid);
          const areaName = getGoalAreaLabel(aid);
          const areaIcon = areaObj ? (areaObj.icon || "🎯") : getGoalAreaIcon(aid);
          const resText = String(areaResourcesMap[aid] || "").trim();
          const isFiltered = state.goalAreaFilter === aid;

          const cardPill = document.createElement("div");
          cardPill.className = "focus-resource-pill" + (isFiltered ? " is-active-filter" : "");
          cardPill.style.setProperty("--focus-area-color", getGoalAreaColor(aid));

          const mainBtn = document.createElement("button");
          mainBtn.type = "button";
          mainBtn.className = "focus-resource-pill-main";
          mainBtn.addEventListener("click", () => {
            state.goalAreaFilter = state.goalAreaFilter === aid ? "all" : aid;
            renderTasks();
          });

          const headLine = document.createElement("span");
          headLine.className = "focus-resource-pill-title";
          headLine.textContent = `★ ${areaIcon} ${areaName}`;

          const subLine = document.createElement("span");
          subLine.className = "focus-resource-pill-sub" + (!resText ? " is-placeholder" : "");
          subLine.textContent = resText || t("lcResourceEmptyHint");

          mainBtn.append(headLine, subLine);

          const editResBtn = document.createElement("button");
          editResBtn.type = "button";
          editResBtn.className = "focus-resource-edit-btn";
          editResBtn.title = t("lcResourceEditTitle");
          editResBtn.setAttribute("aria-label", `${t("lcResourceEditTitle")}: ${areaName}`);
          editResBtn.textContent = "✎";
          editResBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (window.LifeCanvas && typeof window.LifeCanvas.openQuickResourceEditor === "function") {
              window.LifeCanvas.openQuickResourceEditor(e.currentTarget, state.goalYear, aid);
            } else {
              window.LifeCanvas?.openStudio?.(state.goalYear, { step: 2, focusAreaId: aid });
            }
          });

          cardPill.append(mainBtn, editResBtn);
          pillsWrap.appendChild(cardPill);
        }

        const capBadge = document.createElement("div");
        const activeGoalTotal = allYearGoals.length;
        capBadge.className = "recommended-goals-indicator" + (activeGoalTotal > 6 ? " is-amber" : "");
        capBadge.title = t("lcRecommendedGoalsTip");
        capBadge.textContent = t("lcRecommendedGoals", activeGoalTotal);

        resStrip.append(pillsWrap, capBadge);
        wrap.appendChild(resStrip);
      }
    }

    if (horizon !== "year" && yearGoals.length > 0) {
      const summaryParts = [t("goalSummaryInlineActive", yearGoals.length)];
      if (avgProjPct != null) summaryParts.push(t("goalSummaryInlineProj", avgProjPct));
      if (avgLifePct != null) summaryParts.push(t("goalSummaryInlineLife", avgLifePct));
      if (lifeCount > 0 || totalCheckins > 0) summaryParts.push(t("goalSummaryInlineCheckins", totalCheckins));

      const summaryBar = document.createElement("div");
      summaryBar.className = "goals-summary-strip";
      summaryParts.forEach((txt, idx) => {
        if (idx > 0) {
          const sep = document.createElement("span");
          sep.className = "goals-summary-sep";
          sep.setAttribute("aria-hidden", "true");
          sep.textContent = "·";
          summaryBar.appendChild(sep);
        }
        const item = document.createElement("span");
        item.className = "goals-summary-item";
        item.textContent = txt;
        summaryBar.appendChild(item);
      });
      wrap.appendChild(summaryBar);
    }

    const buildDeferredGoalsShelf = () => {
      if (horizon !== "year" || deferredYearGoals.length === 0) return null;
      const shelf = document.createElement("details");
      shelf.className = "deferred-goals-shelf";
      if (state.deferredShelfOpen !== false) shelf.open = true;
      shelf.addEventListener("toggle", () => {
        state.deferredShelfOpen = shelf.open;
      });

      const summary = document.createElement("summary");
      summary.className = "deferred-goals-summary";
      const sumLeft = document.createElement("span");
      sumLeft.className = "deferred-goals-summary-title";
      sumLeft.textContent = t("lcDeferredShelfTitle", deferredYearGoals.length);
      const sumSub = document.createElement("span");
      sumSub.className = "deferred-goals-summary-sub";
      sumSub.textContent = t("lcDeferredShelfSub");
      summary.append(sumLeft, sumSub);
      shelf.appendChild(summary);

      const listEl = document.createElement("div");
      listEl.className = "deferred-goals-list";
      const nextYr = ctx.year + 1;

      for (const dg of deferredYearGoals) {
        const row = document.createElement("div");
        row.className = "deferred-goal-row";
        row.dataset.deferredGoalId = dg.id;

        const thumb = document.createElement("div");
        thumb.className = "deferred-goal-thumb";
        if (dg.cover_image) {
          const img = document.createElement("img");
          img.src = goalCoverUrl(dg.cover_image);
          img.alt = "";
          img.loading = "lazy";
          thumb.appendChild(img);
        } else {
          thumb.style.background = getVisionAreaGradient(dg, 0);
          thumb.textContent = dg.icon || getGoalAreaIcon(dg.area) || "🌱";
        }

        const info = document.createElement("div");
        info.className = "deferred-goal-info";
        const titleRow = document.createElement("div");
        titleRow.className = "deferred-goal-title-row";
        const ttl = document.createElement("strong");
        ttl.className = "deferred-goal-title";
        ttl.textContent = dg.title;
        const areaTag = document.createElement("span");
        areaTag.className = "deferred-goal-area-pill";
        areaTag.textContent = `${getGoalAreaIcon(dg.area)} ${getGoalAreaLabel(dg.area)}`;
        titleRow.append(ttl, areaTag);
        info.appendChild(titleRow);
        if ((dg.why || "").trim()) {
          const whyP = document.createElement("p");
          whyP.className = "deferred-goal-why";
          whyP.textContent = dg.why.trim();
          info.appendChild(whyP);
        }

        const actions = document.createElement("div");
        actions.className = "deferred-goal-actions";

        const btnActivate = document.createElement("button");
        btnActivate.type = "button";
        btnActivate.className = "secondary-btn goal-small-btn";
        btnActivate.textContent = t("lcActivateThisYearBtn");
        btnActivate.addEventListener("click", () => {
          patchGoalQuick(dg.id, { status: "active" }, t("lcGoalActivatedToast"));
        });

        const btnNextYr = document.createElement("button");
        btnNextYr.type = "button";
        btnNextYr.className = "secondary-btn goal-small-btn";
        btnNextYr.textContent = t("lcMoveToNextYearBtn", nextYr);
        btnNextYr.addEventListener("click", () => {
          patchGoalQuick(dg.id, { year: nextYr, status: "active" }, t("lcGoalMovedNextYearToast", nextYr));
        });

        const btnEdit = document.createElement("button");
        btnEdit.type = "button";
        btnEdit.className = "secondary-btn goal-small-btn";
        btnEdit.textContent = t("lcEditShortBtn");
        btnEdit.addEventListener("click", () => openGoalModal(dg));

        actions.append(btnActivate, btnNextYr, btnEdit);
        row.append(thumb, info, actions);
        listEl.appendChild(row);
      }

      shelf.appendChild(listEl);
      return shelf;
    };

    // 4. Empty State or Vision Board / Execution Cards
    if (yearGoals.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state goals-empty";
      const ico = document.createElement("div");
      ico.className = "empty-icon";
      ico.textContent = horizon === "year" ? "🧭" : "🎯";
      const h3 = document.createElement("h3");
      h3.textContent = horizon === "year" ? t("visionEmptyTitle", ctx.year) : t("goalEmptyTitle", ctx.year);
      const p = document.createElement("p");
      p.textContent = horizon === "year" ? t("visionEmptyDesc") : t("goalEmptyDesc");
      const cta = document.createElement("button");
      cta.type = "button";
      cta.className = "primary-btn";
      cta.style.marginTop = "12px";
      cta.textContent = `+ ${horizon === "year" ? t("visionNewBtn") : t("goalNewBtn")}`;
      cta.addEventListener("click", () => openGoalModal(null));
      empty.append(ico, h3, p, cta);
      wrap.appendChild(empty);
      const shelfEl = buildDeferredGoalsShelf();
      if (shelfEl) wrap.appendChild(shelfEl);
      els.tasksContainer.appendChild(wrap);
      return;
    }

    // 4A. YEAR MODE → Responsive 3-Col / 2-Col / 1-Col Vision Board Grid
    if (horizon === "year") {
      const grid = document.createElement("div");
      grid.className = "vision-board-grid";
      const areaOrderCounts = new Map();

      for (const goal of yearGoals) {
        const gColor = (LIST_THEMES.find((c) => c.id === goal.color) || {}).color || "#2564cf";
        const { visibleProjSgs, lifeSgs, goalPct } = goalMetaMap.get(goal.id);
        const areaKey = goal.area || "";
        const areaOrderIdx = areaOrderCounts.get(areaKey) || 0;
        areaOrderCounts.set(areaKey, areaOrderIdx + 1);

        const hasWhy = Boolean((goal.why || "").trim());
        const hasProgress = goalPct > 0;

        const card = document.createElement("article");
        card.className =
          "vision-card" +
          (goal.cover_image ? " has-cover" : " no-cover") +
          (focusAreasOrder.has(areaKey) ? " is-focus-goal" : "");
        card.dataset.goalId = goal.id;
        card.style.setProperty("--goal-color", gColor);

        const hero = document.createElement("div");
        hero.className = "vision-card-hero" + (!goal.cover_image && !hasWhy ? " is-compact-hero" : "");
        if (goal.cover_image) {
          const img = document.createElement("img");
          img.className = "vision-card-cover-img";
          img.src = goalCoverUrl(goal.cover_image);
          img.alt = "";
          img.loading = "lazy";
          hero.appendChild(img);
        } else {
          hero.style.background = getVisionAreaGradient(goal, areaOrderIdx);
          // Only show subtle watermark if the user chose a custom icon (avoid repetitive default 🎯)
          if (goal.icon && goal.icon !== "🎯") {
            const wm = document.createElement("span");
            wm.className = "vision-card-watermark";
            wm.setAttribute("aria-hidden", "true");
            wm.textContent = goal.icon;
            hero.appendChild(wm);
          }
        }

        const scrim = document.createElement("div");
        scrim.className = "vision-card-scrim";
        hero.appendChild(scrim);

        // Hero top bar: Life Area glass pill (left) + Hover Edit button & Progress Ring only when hasProgress (right)
        const heroTop = document.createElement("div");
        heroTop.className = "vision-card-top";

        const areaPill = document.createElement("span");
        areaPill.className = "vision-area-pill" + (focusAreasOrder.has(areaKey) ? " is-focus-pill" : "");
        areaPill.textContent = `${focusAreasOrder.has(areaKey) ? "★ " : ""}${getGoalAreaIcon(goal.area)} ${getGoalAreaLabel(goal.area)}`;

        const heroTopRight = document.createElement("div");
        heroTopRight.className = "vision-card-top-right";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "vision-edit-btn";
        editBtn.title = t("goalEditTitle");
        editBtn.setAttribute("aria-label", t("goalEditTitle"));
        setTrustedSvg(editBtn, "edit");
        editBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openGoalModal(goal);
        });

        heroTopRight.appendChild(editBtn);
        if (hasProgress) {
          heroTopRight.appendChild(buildVisionRingSvg(goalPct));
        }
        heroTop.append(areaPill, heroTopRight);

        // Hero bottom: Goal Title + italic Why
        const heroBottom = document.createElement("div");
        heroBottom.className = "vision-card-headline";
        const h3 = document.createElement("h3");
        h3.className = "vision-card-title";
        const titleBtn = document.createElement("button");
        titleBtn.type = "button";
        titleBtn.className = "vision-card-title-btn";
        titleBtn.textContent = goal.title;
        titleBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openVisionDetailModal(goal.id);
        });
        h3.appendChild(titleBtn);
        heroBottom.appendChild(h3);
        if (goal.why) {
          const whyP = document.createElement("p");
          whyP.className = "vision-card-why";
          whyP.textContent = goal.why;
          heroBottom.appendChild(whyP);
        }

        hero.append(heroTop, heroBottom);
        card.appendChild(hero);

        // Minimalist Card Footer: 2–3 milestone/habit chips (left) + notes count & Reflect button (right)
        const footer = document.createElement("div");
        footer.className = "vision-card-footer";

        const chipsWrap = document.createElement("div");
        chipsWrap.className = "vision-card-chips";
        const allSummarySgs = [...sortMilestonesChronologically(visibleProjSgs), ...lifeSgs];
        if (allSummarySgs.length === 0) {
          const addHint = document.createElement("button");
          addHint.type = "button";
          addHint.className = "vision-chip is-cta";
          addHint.textContent = t("visionAddMilestoneHint");
          addHint.addEventListener("click", (e) => {
            e.stopPropagation();
            openSubGoalModal(goal.id, null, "project");
          });
          chipsWrap.appendChild(addHint);
        } else {
          for (const sg of allSummarySgs.slice(0, 3)) {
            const chip = document.createElement("span");
            chip.className = "vision-chip" + (sg.kind === "lifestyle" ? " is-habit" : "") + (sg.completed ? " is-done" : "");
            if (sg.kind === "lifestyle") {
              if ((sg.current_level || "").trim()) {
                chip.textContent = `🌱 ${sg.title} · ↑ ${sg.current_level.trim()}`;
              } else {
                const unit = sg.cadence_period === "month" ? (state.lang === "vi" ? "/th" : "/mo") : (state.lang === "vi" ? "/tuần" : "/wk");
                chip.textContent = `🌱 ${sg.title} · ${sg.cadence_target || 3}x${unit}`;
              }
            } else {
              const badge = formatSubGoalHorizonBadge(sg);
              const tLow = String(sg.title || "").trim().toLowerCase();
              const bLow = String(badge || "").trim().toLowerCase();
              chip.textContent = (bLow && (tLow.startsWith(`${bLow}:`) || tLow.startsWith(`${bLow} `)))
                ? sg.title
                : `${badge}: ${sg.title}`;
            }
            chipsWrap.appendChild(chip);
          }
          if (allSummarySgs.length > 3) {
            const moreChip = document.createElement("span");
            moreChip.className = "vision-chip is-more";
            moreChip.textContent = `+${allSummarySgs.length - 3}`;
            chipsWrap.appendChild(moreChip);
          }
        }

        const metaWrap = document.createElement("div");
        metaWrap.className = "vision-card-actions";
        const notesCount = Number(goal.linked_notes_count || 0);
        if (notesCount > 0) {
          const cntBtn = document.createElement("button");
          cntBtn.type = "button";
          cntBtn.className = "vision-notes-count-pill";
          setIconLabel(cntBtn, "journal", t("visionNotesCount", notesCount));
          cntBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            openVisionDetailModal(goal.id, { scrollToNotes: true });
          });
          metaWrap.appendChild(cntBtn);
        }

        const reflectBtn = document.createElement("button");
        reflectBtn.type = "button";
        reflectBtn.className = "vision-reflect-btn";
        setIconLabel(reflectBtn, "journal", t("visionReflectBtn"));
        reflectBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (window.DiaryShared && typeof window.DiaryShared.reflectOnGoal === "function") {
            window.DiaryShared.reflectOnGoal(goal);
          } else {
            showToast(state.lang === "vi" ? "Sổ phản tư chưa sẵn sàng." : "Reflection journal is not ready.", true);
          }
        });
        metaWrap.appendChild(reflectBtn);

        footer.append(chipsWrap, metaWrap);
        card.appendChild(footer);

        card.addEventListener("click", () => openVisionDetailModal(goal.id));

        grid.appendChild(card);
      }

      wrap.appendChild(grid);
      const shelfEl = buildDeferredGoalsShelf();
      if (shelfEl) wrap.appendChild(shelfEl);
      els.tasksContainer.appendChild(wrap);
      return;
    }

    const renderTaskRow = (tk, showRecurrenceIcon = false) => {
      const tRow = document.createElement("div");
      tRow.className = "subgoal-task-row" + (tk.completed ? " completed" : "");
      const tChk = document.createElement("button");
      tChk.type = "button";
      tChk.className = "task-checkbox mini-check" + (tk.completed ? " checked" : "");
      tChk.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleTaskCompleted(tk, tChk);
      });
      const tTitle = document.createElement("button");
      tTitle.type = "button";
      tTitle.className = "subgoal-task-title";
      tTitle.textContent = showRecurrenceIcon && tk.recurrence ? `🔁 ${tk.title}` : tk.title;
      tTitle.addEventListener("click", () => selectTask(tk.id));
      tRow.append(tChk, tTitle);
      const d = getTaskEnd(tk) || tk.deadline;
      if (d && !showRecurrenceIcon) {
        const dBadge = document.createElement("span");
        dBadge.className = "subgoal-task-date";
        dBadge.textContent = I18n.formatDueDate(d, state.lang);
        tRow.appendChild(dBadge);
      }
      return tRow;
    };

    const cardsWrap = document.createElement("div");
    cardsWrap.className = "goals-cards-list";

    for (const goal of yearGoals) {
      const gColor = (LIST_THEMES.find((c) => c.id === goal.color) || {}).color || "#2564cf";
      const { visibleProjSgs, lifeSgs, goalPct } = goalMetaMap.get(goal.id);
      const hasProj = visibleProjSgs.length > 0;
      const hasLife = lifeSgs.length > 0;
      const pacing = computeGoalPacing(goal, goalPct, today);
      const isCollapsed = state.collapsedGoals.has(goal.id);

      const card = document.createElement("article");
      card.className = "goal-card" + (isCollapsed ? " is-collapsed" : "");
      card.dataset.goalId = goal.id;
      card.style.setProperty("--goal-color", gColor);

      // Card Header
      const hdr = document.createElement("header");
      hdr.className = "goal-card-header";
      const hdrLeft = document.createElement("div");
      hdrLeft.className = "goal-card-title-wrap";
      const iconBox = document.createElement("span");
      iconBox.className = "goal-card-icon";
      iconBox.textContent = goal.icon || "🎯";
      const titleCol = document.createElement("div");
      titleCol.className = "goal-card-title-col";
      const titleRow = document.createElement("div");
      titleRow.className = "goal-card-title-row";
      const h3 = document.createElement("h3");
      h3.className = "goal-card-title";
      h3.textContent = goal.title;
      const areaPill = document.createElement("span");
      areaPill.className = "goal-area-pill";
      areaPill.textContent = `${getGoalAreaIcon(goal.area)} ${getGoalAreaLabel(goal.area)}`;
      titleRow.append(h3, areaPill);
      if (pacing) {
        const pacePill = document.createElement("span");
        pacePill.className = `goal-pacing-pill ${pacing.cls}`;
        pacePill.textContent = pacing.text;
        titleRow.appendChild(pacePill);
      }
      titleCol.appendChild(titleRow);
      if (goal.why) {
        const whyEl = document.createElement("p");
        whyEl.className = "goal-card-why";
        whyEl.textContent = goal.why;
        titleCol.appendChild(whyEl);
      }
      hdrLeft.append(iconBox, titleCol);

      const hdrActions = document.createElement("div");
      hdrActions.className = "goal-card-actions";

      const pctPill = document.createElement("span");
      pctPill.className = "goal-pct-badge";
      pctPill.textContent = `${goalPct}%`;

      const aiBtn = document.createElement("button");
      aiBtn.type = "button";
      aiBtn.className = "ai-spark-btn goal-ai-btn";
      setIconLabel(aiBtn, "sparkles", t("goalAiRoadmapBtn"));
      aiBtn.addEventListener("click", () => openGoalAiRoadmapModal(goal));

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "icon-btn";
      editBtn.title = t("goalEditTitle");
      editBtn.setAttribute("aria-label", t("goalEditTitle"));
      setTrustedSvg(editBtn, "edit");
      editBtn.addEventListener("click", () => openGoalModal(goal));

      const collapseBtn = document.createElement("button");
      collapseBtn.type = "button";
      collapseBtn.className = "icon-btn goal-collapse-btn" + (isCollapsed ? " is-collapsed" : "");
      collapseBtn.title = t("goalToggleCollapse");
      collapseBtn.setAttribute("aria-label", t("goalToggleCollapse"));
      collapseBtn.setAttribute("aria-expanded", String(!isCollapsed));
      setTrustedSvg(collapseBtn, "chevronDown");
      collapseBtn.addEventListener("click", () => {
        if (state.collapsedGoals.has(goal.id)) state.collapsedGoals.delete(goal.id);
        else state.collapsedGoals.add(goal.id);
        saveCollapsedGoals();
        renderTasks();
      });

      hdrActions.append(pctPill, aiBtn);
      if (hasProj || hasLife) {
        const addSgBtn = document.createElement("button");
        addSgBtn.type = "button";
        addSgBtn.className = "secondary-btn goal-small-btn";
        addSgBtn.textContent = t("goalAddSubGoalBtn");
        addSgBtn.addEventListener("click", () => openSubGoalModal(goal.id, null, "project"));
        hdrActions.appendChild(addSgBtn);
      }
      hdrActions.append(editBtn, collapseBtn);
      hdr.append(hdrLeft, hdrActions);
      card.appendChild(hdr);

      // Native Accessible Overall Progress Bar
      const progBar = document.createElement("progress");
      progBar.className = "goal-progress-bar";
      progBar.max = 100;
      progBar.value = goalPct;
      progBar.setAttribute("aria-label", `${goal.title}: ${goalPct}%`);
      card.appendChild(progBar);

      if (isCollapsed) {
        const collapsedMeta = document.createElement("div");
        collapsedMeta.className = "goal-collapsed-summary";
        collapsedMeta.textContent = `🎯 ${visibleProjSgs.length} ${t("goalProjectKind")}  ·  🌱 ${lifeSgs.length} ${t("goalLifestyleKind")}`;
        card.appendChild(collapsedMeta);
        cardsWrap.appendChild(card);
        continue;
      }

      if (!hasProj && !hasLife) {
        const starter = document.createElement("div");
        starter.className = "goal-card-starter";
        const sText = document.createElement("span");
        sText.className = "goal-starter-text";
        sText.textContent = t("goalStarterPrompt");
        const sBtns = document.createElement("div");
        sBtns.className = "goal-starter-btns";

        const bProj = document.createElement("button");
        bProj.type = "button";
        bProj.className = "secondary-btn goal-small-btn";
        bProj.textContent = t("goalAddProjectBtn");
        bProj.addEventListener("click", () => openSubGoalModal(goal.id, null, "project"));

        const bLife = document.createElement("button");
        bLife.type = "button";
        bLife.className = "secondary-btn goal-small-btn";
        bLife.textContent = t("goalAddLifestyleBtn");
        bLife.addEventListener("click", () => openSubGoalModal(goal.id, null, "lifestyle"));

        sBtns.append(bProj, bLife);
        starter.append(sText, sBtns);
        card.appendChild(starter);
        cardsWrap.appendChild(card);
        continue;
      }

      // Unified Vertical Stack in Quarter & Month views (Milestones compass on top -> Habits directly below)
      const useVerticalCompass = (horizon === "quarter" || horizon === "month") && hasProj && hasLife;
      const body = document.createElement("div");
      body.className = "goal-card-body " + (useVerticalCompass ? "is-vertical-stack" : (hasProj && hasLife ? "is-dual" : "is-single"));

      // --- Section A: Project / Milestone Sub-goals ---
      if (hasProj) {
        const sortedProjSgs = sortMilestonesChronologically(visibleProjSgs);
        const projSec = document.createElement("div");
        projSec.className = "goal-sub-section" + (useVerticalCompass ? " goal-compass-band" : "");
        const projHdr = document.createElement("div");
        projHdr.className = "goal-sub-section-header";
        const projTitle = document.createElement("span");
        setIconLabel(projTitle, "target", `${t("goalMilestonesSectionTitle")} (${sortedProjSgs.length})`);
        const projAddQuick = document.createElement("button");
        projAddQuick.type = "button";
        projAddQuick.className = "goal-tier-add-btn";
        projAddQuick.textContent = t("goalAddMilestoneShort");
        projAddQuick.title = t("subgoalCreateTitle");
        projAddQuick.addEventListener("click", () => openSubGoalModal(goal.id, null, "project"));
        projHdr.append(projTitle, projAddQuick);
        projSec.appendChild(projHdr);

        for (const sg of sortedProjSgs) {
          const pInfo = computeProjectSubGoalProgress(sg);
          const sgEl = document.createElement("div");
          sgEl.className = "subgoal-item project-subgoal" + (sg.completed ? " is-done" : "");

          const topRow = document.createElement("div");
          topRow.className = "subgoal-top-row";

          const chk = document.createElement("button");
          chk.type = "button";
          chk.className = "task-checkbox subgoal-check" + (sg.completed ? " checked" : "");
          chk.addEventListener("click", () => {
            if (!sg.completed) playStepCompleteSound();
            updateSubGoal(sg.id, { completed: !sg.completed });
          });

          const sgName = document.createElement("span");
          sgName.className = "subgoal-title";
          sgName.textContent = sg.title;

          const hBadgeTxt = formatSubGoalHorizonBadge(sg);
          const sgTitleLow = String(sg.title || "").trim().toLowerCase();
          const hBadgeLow = String(hBadgeTxt || "").trim().toLowerCase();
          const dupHorizonBadge = Boolean(
            hBadgeLow && (sgTitleLow.startsWith(`${hBadgeLow}:`) || sgTitleLow.startsWith(`${hBadgeLow} `) || sgTitleLow.startsWith(`${hBadgeLow}-`))
          );

          const pctSpan = document.createElement("span");
          pctSpan.className = "subgoal-pct";
          pctSpan.textContent = `${pInfo.pct}%`;
          const isHundredPctMetric = Boolean(
            sg.metric_target && Number(sg.metric_target) === 100 && String(sg.metric_unit || "").trim() === "%"
          );

          const sgEdit = document.createElement("button");
          sgEdit.type = "button";
          sgEdit.className = "icon-btn subgoal-edit-btn";
          setTrustedSvg(sgEdit, "edit");
          sgEdit.addEventListener("click", () => openSubGoalModal(goal.id, sg));

          topRow.append(chk, sgName);
          if (hBadgeTxt && !dupHorizonBadge) {
            const hBadge = document.createElement("span");
            hBadge.className = "subgoal-horizon-badge";
            hBadge.textContent = hBadgeTxt;
            topRow.appendChild(hBadge);
          }
          if (!isHundredPctMetric) topRow.appendChild(pctSpan);
          topRow.appendChild(sgEdit);
          sgEl.appendChild(topRow);

          // Metric stepper if metric_target is set
          if (sg.metric_target && sg.metric_target > 0) {
            const metricRow = document.createElement("div");
            metricRow.className = "subgoal-metric-row";
            const minusBtn = document.createElement("button");
            minusBtn.type = "button";
            minusBtn.className = "metric-step-btn";
            minusBtn.textContent = "−";
            minusBtn.addEventListener("click", () => {
              const next = Math.max(0, (sg.metric_current || 0) - 1);
              updateSubGoal(sg.id, { metric_current: next, completed: next >= sg.metric_target });
            });
            const mVal = document.createElement("span");
            mVal.className = "subgoal-metric-val";
            const uStr = String(sg.metric_unit || "").trim();
            mVal.textContent = uStr === "%"
              ? (Number(sg.metric_target) === 100 ? `${sg.metric_current || 0}%` : `${sg.metric_current || 0}/${sg.metric_target}%`)
              : `${sg.metric_current || 0} / ${sg.metric_target}${uStr ? ` ${uStr}` : ""}`.trim();
            const plusBtn = document.createElement("button");
            plusBtn.type = "button";
            plusBtn.className = "metric-step-btn";
            plusBtn.textContent = "+";
            plusBtn.addEventListener("click", () => {
              const next = (sg.metric_current || 0) + 1;
              playStepCompleteSound();
              updateSubGoal(sg.id, { metric_current: next, completed: next >= sg.metric_target });
            });
            metricRow.append(minusBtn, mVal, plusBtn);
            sgEl.appendChild(metricRow);
          }

          // Native mini progress bar
          const miniProg = document.createElement("progress");
          miniProg.className = "subgoal-progress-bar";
          miniProg.max = 100;
          miniProg.value = pInfo.pct;
          miniProg.setAttribute("aria-label", `${sg.title}: ${pInfo.pct}%`);
          sgEl.appendChild(miniProg);

          // Linked tasks list (first 4 inline, rest inside <details> disclosure)
          if (pInfo.linkedTasks.length > 0) {
            const tList = document.createElement("div");
            tList.className = "subgoal-tasks-list";
            const visibleTasks = pInfo.linkedTasks.slice(0, 4);
            const overflowTasks = pInfo.linkedTasks.slice(4);
            for (const tk of visibleTasks) tList.appendChild(renderTaskRow(tk, false));
            if (overflowTasks.length > 0) {
              const det = document.createElement("details");
              det.className = "subgoal-more-tasks";
              const sum = document.createElement("summary");
              sum.textContent = t("goalMoreTasks", overflowTasks.length);
              det.appendChild(sum);
              const extraWrap = document.createElement("div");
              extraWrap.className = "subgoal-tasks-list";
              for (const tk of overflowTasks) extraWrap.appendChild(renderTaskRow(tk, false));
              det.appendChild(extraWrap);
              tList.appendChild(det);
            }
            sgEl.appendChild(tList);
          }

          // Quick inline "+ Add task" input
          const addForm = document.createElement("form");
          addForm.className = "subgoal-quick-add";
          const addInp = document.createElement("input");
          addInp.type = "text";
          addInp.className = "subgoal-quick-input";
          addInp.placeholder = t("subgoalAddTaskPlaceholder");
          addForm.appendChild(addInp);
          addForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const val = addInp.value.trim();
            if (!val) return;
            addInp.value = "";
            await createTaskForSubGoal(goal, sg, val, horizon, ctx);
          });
          sgEl.appendChild(addForm);

          projSec.appendChild(sgEl);
        }
        body.appendChild(projSec);
      }

      // --- Section B: Lifestyle / Habit Sub-goals ---
      if (hasLife) {
        const lifeSec = document.createElement("div");
        lifeSec.className = "goal-sub-section" + (useVerticalCompass ? " goal-habits-band" : "");
        const lifeHdr = document.createElement("div");
        lifeHdr.className = "goal-sub-section-header";
        const lifeTitle = document.createElement("span");
        setIconLabel(lifeTitle, "sprout", `${t("goalHabitsSectionTitle")} (${lifeSgs.length})`);
        const lifeAddQuick = document.createElement("button");
        lifeAddQuick.type = "button";
        lifeAddQuick.className = "goal-tier-add-btn";
        lifeAddQuick.textContent = t("goalAddHabitShort");
        lifeAddQuick.title = t("subgoalCreateTitle");
        lifeAddQuick.addEventListener("click", () => openSubGoalModal(goal.id, null, "lifestyle"));
        lifeHdr.append(lifeTitle, lifeAddQuick);
        lifeSec.appendChild(lifeHdr);

        const wdShort = I18n.getWeekdaysShort(state.lang);
        for (const sg of lifeSgs) {
          const st = computeLifestyleHorizonStats(sg, horizon, ctx);
          const ciSet = new Set(sg.checkins || []);
          const sgEl = document.createElement("div");
          sgEl.className = "subgoal-item lifestyle-subgoal";

          const topRow = document.createElement("div");
          topRow.className = "subgoal-top-row";

          const sgName = document.createElement("span");
          sgName.className = "subgoal-title";
          sgName.textContent = sg.title;

          const levelPill = buildCurrentLevelPill(sg);

          const cadBadge = document.createElement("span");
          cadBadge.className = "subgoal-horizon-badge lifestyle";
          cadBadge.textContent = formatSubGoalHorizonBadge(sg);

          topRow.appendChild(sgName);
          if (levelPill) topRow.appendChild(levelPill);
          topRow.appendChild(cadBadge);

          if (st.streak.count > 0) {
            const strBadge = document.createElement("span");
            strBadge.className = "subgoal-streak-badge";
            strBadge.textContent = st.streak.unit === "week"
              ? t("goalStreakWeeks", st.streak.count)
              : t("goalStreakDays", st.streak.count);
            topRow.appendChild(strBadge);
          }

          const sgEdit = document.createElement("button");
          sgEdit.type = "button";
          sgEdit.className = "icon-btn subgoal-edit-btn";
          setTrustedSvg(sgEdit, "edit");
          sgEdit.addEventListener("click", () => openSubGoalModal(goal.id, sg));
          topRow.appendChild(sgEdit);
          sgEl.appendChild(topRow);

          // Horizon-specific Interactive Habit Visualization
          if (horizon === "week") {
            const weekStrip = document.createElement("div");
            weekStrip.className = "habit-week-strip";
            for (let i = 0; i < 7; i++) {
              const dISO = addDaysISO(ctx.weekStart, i);
              const isChecked = ciSet.has(dISO);
              const isTodayCell = dISO === today;
              const dBtn = document.createElement("button");
              dBtn.type = "button";
              dBtn.className = "habit-day-btn" + (isChecked ? " checked" : "") + (isTodayCell ? " is-today" : "");
              dBtn.title = I18n.formatDueDate(dISO, state.lang);
              const lbl = document.createElement("span");
              lbl.className = "habit-day-lbl";
              lbl.textContent = wdShort[i] || "";
              const num = document.createElement("span");
              num.className = "habit-day-num";
              num.textContent = isChecked ? "✓" : String(Number(dISO.slice(8, 10)));
              dBtn.append(lbl, num);
              dBtn.addEventListener("click", () => toggleSubGoalCheckin(sg, dISO));
              weekStrip.appendChild(dBtn);
            }
            const sumEl = document.createElement("div");
            sumEl.className = "habit-horizon-summary";
            sumEl.textContent = `${t("goalWeekCheckinSummary", st.done, st.target)} · ${st.pct}%`;
            sgEl.append(weekStrip, sumEl);
          } else if (horizon === "month") {
            const daysInMo = new Date(ctx.year, ctx.month, 0).getDate();
            const moGrid = document.createElement("div");
            moGrid.className = "habit-month-grid";
            for (let d = 1; d <= daysInMo; d++) {
              const dISO = `${ctx.year}-${String(ctx.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              const isChecked = ciSet.has(dISO);
              const cell = document.createElement("button");
              cell.type = "button";
              cell.className = "habit-month-dot" + (isChecked ? " checked" : "") + (dISO === today ? " is-today" : "");
              cell.title = `${d}/${ctx.month}/${ctx.year}`;
              cell.textContent = String(d);
              cell.addEventListener("click", () => toggleSubGoalCheckin(sg, dISO));
              moGrid.appendChild(cell);
            }
            const sumEl = document.createElement("div");
            sumEl.className = "habit-horizon-summary";
            sumEl.textContent = `${t("goalMonthCheckinSummary", st.done, st.target)} · ${st.pct}%`;
            sgEl.append(moGrid, sumEl);
          } else if (horizon === "quarter") {
            const startMo = (ctx.quarter - 1) * 3 + 1;
            const qGrid = document.createElement("div");
            qGrid.className = "habit-quarter-grid";
            for (let m = startMo; m < startMo + 3; m++) {
              const mStat = computeLifestyleHorizonStats(sg, "month", { ...ctx, month: m });
              const mBox = document.createElement("button");
              mBox.type = "button";
              mBox.className = "habit-quarter-box";
              mBox.addEventListener("click", () => {
                state.goalMonth = m;
                state.goalHorizon = "month";
                localStorage.setItem("localTodo.goalHorizon", "month");
                renderTasks();
              });
              const mLbl = document.createElement("span");
              mLbl.className = "habit-q-lbl";
              mLbl.textContent = state.lang === "vi" ? `Tháng ${m}` : ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m - 1];
              const mVal = document.createElement("span");
              mVal.className = "habit-q-val";
              mVal.textContent = `${mStat.done}/${mStat.target} (${mStat.pct}%)`;
              const mProg = document.createElement("progress");
              mProg.className = "subgoal-progress-bar";
              mProg.max = 100;
              mProg.value = mStat.pct;
              mBox.append(mLbl, mVal, mProg);
              qGrid.appendChild(mBox);
            }
            sgEl.appendChild(qGrid);
          } else {
            // Year view: 12-month compact heatmap + Quick Check-in Today button
            const yrRow = document.createElement("div");
            yrRow.className = "habit-year-row";
            const hm = document.createElement("div");
            hm.className = "habit-year-heatmap";
            const shortMonthsEn = ["J","F","M","A","M","J","J","A","S","O","N","D"];
            for (let m = 1; m <= 12; m++) {
              const mStat = computeLifestyleHorizonStats(sg, "month", { ...ctx, month: m });
              const level = mStat.pct >= 80 ? 4 : mStat.pct >= 50 ? 3 : mStat.pct >= 25 ? 2 : mStat.done > 0 ? 1 : 0;
              const cell = document.createElement("button");
              cell.type = "button";
              cell.className = `habit-yr-cell lvl-${level}`;
              cell.title = `${t("goalMonthLabel", m, ctx.year)}: ${mStat.done}/${mStat.target} (${mStat.pct}%)`;
              cell.textContent = state.lang === "vi" ? `T${m}` : shortMonthsEn[m - 1];
              cell.addEventListener("click", () => {
                state.goalMonth = m;
                state.goalHorizon = "month";
                localStorage.setItem("localTodo.goalHorizon", "month");
                renderTasks();
              });
              hm.appendChild(cell);
            }
            const todayChecked = ciSet.has(today);
            const checkinBtn = document.createElement("button");
            checkinBtn.type = "button";
            checkinBtn.className = "habit-today-btn" + (todayChecked ? " checked" : "");
            checkinBtn.textContent = todayChecked ? `✓ ${t("today")}` : `+ ${t("today")}`;
            checkinBtn.addEventListener("click", () => toggleSubGoalCheckin(sg, today));
            yrRow.append(hm, checkinBtn);
            sgEl.appendChild(yrRow);
          }

          // Show linked recurring tasks if any
          const linkedTasks = getSubGoalLinkedTasks(sg.id).slice(0, 3);
          if (linkedTasks.length > 0) {
            const ltWrap = document.createElement("div");
            ltWrap.className = "subgoal-tasks-list";
            for (const tk of linkedTasks) ltWrap.appendChild(renderTaskRow(tk, true));
            sgEl.appendChild(ltWrap);
          }

          lifeSec.appendChild(sgEl);
        }
        body.appendChild(lifeSec);
      }

      card.appendChild(body);

      // Subtle footer shortcut when only one section is populated
      if (hasProj !== hasLife) {
        const footer = document.createElement("footer");
        footer.className = "goal-card-footer";
        const quickBtn = document.createElement("button");
        quickBtn.type = "button";
        quickBtn.className = "goal-footer-quick-btn";
        quickBtn.textContent = hasProj ? t("goalAddLifestyleBtn") : t("goalAddProjectBtn");
        quickBtn.addEventListener("click", () => openSubGoalModal(goal.id, null, hasProj ? "lifestyle" : "project"));
        footer.appendChild(quickBtn);
        card.appendChild(footer);
      }

      cardsWrap.appendChild(card);
    }

    wrap.appendChild(cardsWrap);
    els.tasksContainer.appendChild(wrap);
  }

  // =========================================================================
  // VISION GOAL DETAIL DRAWER / MODAL (Inspiration -> Execution + Linked Notes)
  // =========================================================================

  function closeVisionDetailModal() {
    state.visionDetailGoalId = null;
    state.visionDetailNotesOpen = false;
    if (els.visionDetailModal) els.visionDetailModal.classList.add("hidden");
  }

  async function openVisionDetailModal(goalId, opts = {}) {
    state.visionDetailGoalId = goalId;
    state.visionDetailNotesOpen = Boolean(opts.scrollToNotes);
    renderVisionDetailModal();
    if (els.visionDetailModal) els.visionDetailModal.classList.remove("hidden");
    try {
      const res = await apiRequest(`/api/goals/${encodeURIComponent(goalId)}/notes`);
      state.visionDetailNotes[goalId] = res.notes || [];
      if (state.visionDetailGoalId === goalId) {
        renderVisionDetailModal();
        if (opts.scrollToNotes) {
          const notesEl = els.visionDetailContent?.querySelector(".vision-detail-notes-details");
          notesEl?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    } catch (_) {
      // Non-fatal
    }
  }

  function renderVisionDetailModal() {
    if (!state.visionDetailGoalId || !els.visionDetailContent) return;
    const goal = (state.goals || []).find((g) => g.id === state.visionDetailGoalId);
    if (!goal) {
      closeVisionDetailModal();
      return;
    }

    const today = todayISO();
    const ctx = {
      today,
      year: goal.year,
      quarter: state.goalQuarter,
      month: state.goalMonth,
      weekStart: state.goalWeekStart || getMondayOfWeekISO(today)
    };
    const gColor = (LIST_THEMES.find((c) => c.id === goal.color) || {}).color || "#2564cf";
    const allSgs = goal.sub_goals || [];
    const projSgs = sortMilestonesChronologically(allSgs.filter((sg) => sg.kind === "project"));
    const lifeSgs = allSgs.filter((sg) => sg.kind === "lifestyle");
    const pctVals = [
      ...projSgs.map((sg) => computeProjectSubGoalProgress(sg).pct),
      ...lifeSgs.map((sg) => computeLifestyleHorizonStats(sg, "year", ctx).pct)
    ];
    const goalPct = pctVals.length ? Math.round(pctVals.reduce((a, b) => a + b, 0) / pctVals.length) : 0;

    const root = els.visionDetailContent;
    root.textContent = "";
    root.style.setProperty("--goal-color", gColor);

    // 1. Visual Hero Banner
    const hero = document.createElement("div");
    hero.className = "vision-detail-hero" + (goal.cover_image ? " has-cover" : "");
    hero.style.setProperty("--goal-color", gColor);
    if (goal.cover_image) {
      const img = document.createElement("img");
      img.className = "vision-card-cover-img";
      img.src = goalCoverUrl(goal.cover_image);
      img.alt = "";
      hero.appendChild(img);
    } else {
      hero.style.background = getVisionAreaGradient(goal);
      const wm = document.createElement("span");
      wm.className = "vision-card-watermark";
      wm.setAttribute("aria-hidden", "true");
      wm.textContent = goal.icon || "🎯";
      hero.appendChild(wm);
    }
    const scrim = document.createElement("div");
    scrim.className = "vision-card-scrim";
    hero.appendChild(scrim);

    const heroTop = document.createElement("div");
    heroTop.className = "vision-detail-hero-top";
    const areaPill = document.createElement("span");
    areaPill.className = "vision-area-pill";
    areaPill.textContent = `${getGoalAreaIcon(goal.area)} ${getGoalAreaLabel(goal.area)} · ${goal.year}`;
    const topRight = document.createElement("div");
    topRight.className = "vision-card-top-right";
    if (goalPct > 0) {
      topRight.appendChild(buildVisionRingSvg(goalPct));
    }
    heroTop.append(areaPill, topRight);

    // Pin close button directly onto .vision-detail-card outside scroll area so it stays visible while scrolling
    const modalCard = root.parentElement;
    if (modalCard) {
      modalCard.querySelectorAll(":scope > .vision-detail-close-btn").forEach((el) => el.remove());
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "vision-detail-close-btn";
      closeBtn.setAttribute("aria-label", "Close");
      closeBtn.textContent = "✕";
      closeBtn.addEventListener("click", closeVisionDetailModal);
      modalCard.appendChild(closeBtn);
    }

    const heroHead = document.createElement("div");
    heroHead.className = "vision-card-headline";
    const h2 = document.createElement("h2");
    h2.id = "vision-detail-title";
    h2.className = "vision-detail-title";
    h2.textContent = goal.title;
    heroHead.appendChild(h2);
    if (goal.why) {
      const whyP = document.createElement("p");
      whyP.className = "vision-detail-why";
      whyP.textContent = goal.why;
      heroHead.appendChild(whyP);
    }
    hero.append(heroTop, heroHead);
    root.appendChild(hero);

    // 2. Action Toolbar (clean, no duplicate sub-goal add buttons)
    const actionsBar = document.createElement("div");
    actionsBar.className = "vision-detail-actions-bar";

    const reflectBtn = document.createElement("button");
    reflectBtn.type = "button";
    reflectBtn.className = "primary-btn goal-small-btn";
    setIconLabel(reflectBtn, "journal", t("visionReflectBtn"));
    reflectBtn.addEventListener("click", () => {
      closeVisionDetailModal();
      window.DiaryShared?.reflectOnGoal?.(goal);
    });

    const aiBtn = document.createElement("button");
    aiBtn.type = "button";
    aiBtn.className = "ai-spark-btn goal-ai-btn";
    setIconLabel(aiBtn, "sparkles", t("goalAiRoadmapBtn"));
    aiBtn.addEventListener("click", () => openGoalAiRoadmapModal(goal));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "secondary-btn goal-small-btn";
    editBtn.textContent = t("goalEditTitle");
    editBtn.addEventListener("click", () => openGoalModal(goal));

    const deferToggleBtn = document.createElement("button");
    deferToggleBtn.type = "button";
    deferToggleBtn.className = "secondary-btn goal-small-btn vision-defer-toggle-btn";
    const isDeferred = goal.status === "deferred";
    deferToggleBtn.textContent = isDeferred ? t("lcReactivateQuickBtn") : t("lcDeferQuickBtn");
    deferToggleBtn.addEventListener("click", async () => {
      const nextSt = isDeferred ? "active" : "deferred";
      const msg = isDeferred ? t("lcGoalActivatedToast") : t("lcGoalDeferredToast");
      const updated = await patchGoalQuick(goal.id, { status: nextSt }, msg);
      if (updated && nextSt === "deferred") {
        closeVisionDetailModal();
      }
    });

    actionsBar.append(reflectBtn, aiBtn, deferToggleBtn, editBtn);
    root.appendChild(actionsBar);

    // 3. Body Container: Unified 1-Plane Vertical Layout (Milestones top -> Habits below -> Linked Notes)
    const bodyWrap = document.createElement("div");
    bodyWrap.className = "vision-detail-body";

    const renderDetailTaskRow = (tk, showRecurrenceIcon = false) => {
      const tRow = document.createElement("div");
      tRow.className = "subgoal-task-row" + (tk.completed ? " completed" : "");
      const tChk = document.createElement("button");
      tChk.type = "button";
      tChk.className = "task-checkbox mini-check" + (tk.completed ? " checked" : "");
      tChk.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleTaskCompleted(tk, tChk);
      });
      const tTitle = document.createElement("button");
      tTitle.type = "button";
      tTitle.className = "subgoal-task-title";
      tTitle.textContent = showRecurrenceIcon && tk.recurrence ? `🔁 ${tk.title}` : tk.title;
      tTitle.addEventListener("click", () => {
        closeVisionDetailModal();
        selectTask(tk.id);
      });
      tRow.append(tChk, tTitle);
      const d = getTaskEnd(tk) || tk.deadline;
      if (d && !showRecurrenceIcon) {
        const dBadge = document.createElement("span");
        dBadge.className = "subgoal-task-date";
        dBadge.textContent = I18n.formatDueDate(d, state.lang);
        tRow.appendChild(dBadge);
      }
      return tRow;
    };

    if (projSgs.length === 0 && lifeSgs.length === 0) {
      const starter = document.createElement("div");
      starter.className = "goal-card-starter";
      const sText = document.createElement("span");
      sText.className = "goal-starter-text";
      sText.textContent = t("goalStarterPrompt");
      const sBtns = document.createElement("div");
      sBtns.className = "goal-starter-btns";
      const bProj = document.createElement("button");
      bProj.type = "button";
      bProj.className = "secondary-btn goal-small-btn";
      bProj.textContent = t("goalAddProjectBtn");
      bProj.addEventListener("click", () => openSubGoalModal(goal.id, null, "project"));
      const bLife = document.createElement("button");
      bLife.type = "button";
      bLife.className = "secondary-btn goal-small-btn";
      bLife.textContent = t("goalAddLifestyleBtn");
      bLife.addEventListener("click", () => openSubGoalModal(goal.id, null, "lifestyle"));
      sBtns.append(bProj, bLife);
      starter.append(sText, sBtns);
      bodyWrap.appendChild(starter);
    } else {
      const plane = document.createElement("div");
      plane.className = "vision-detail-plane";

      // Tier 1 (Top): Milestones (chronological Q1 -> Q2 -> Q3 -> Q4 / Month / Year)
      const projTier = document.createElement("section");
      projTier.className = "vision-detail-tier vision-detail-milestones";
      const projHdr = document.createElement("div");
      projHdr.className = "vision-detail-tier-header";
      const projTitle = document.createElement("h3");
      projTitle.className = "vision-detail-tier-title";
      setIconLabel(projTitle, "target", `${t("goalMilestonesSectionTitle")}${projSgs.length ? ` (${projSgs.length})` : ""}`);
      const projAdd = document.createElement("button");
      projAdd.type = "button";
      projAdd.className = "goal-tier-add-btn";
      projAdd.textContent = t("goalAddMilestoneShort");
      projAdd.addEventListener("click", () => openSubGoalModal(goal.id, null, "project"));
      projHdr.append(projTitle, projAdd);
      projTier.appendChild(projHdr);

      if (projSgs.length === 0) {
        const emptyMs = document.createElement("p");
        emptyMs.className = "vision-detail-tier-empty";
        emptyMs.textContent = t("goalMilestonesEmptyInline");
        projTier.appendChild(emptyMs);
      } else {
        const msList = document.createElement("div");
        msList.className = "vision-detail-tier-list";
        for (const sg of projSgs) {
          const pInfo = computeProjectSubGoalProgress(sg);
          const sgEl = document.createElement("div");
          sgEl.className = "subgoal-item project-subgoal" + (sg.completed ? " is-done" : "");
          const topRow = document.createElement("div");
          topRow.className = "subgoal-top-row";
          const chk = document.createElement("button");
          chk.type = "button";
          chk.className = "task-checkbox subgoal-check" + (sg.completed ? " checked" : "");
          chk.addEventListener("click", () => {
            if (!sg.completed) playStepCompleteSound();
            updateSubGoal(sg.id, { completed: !sg.completed });
          });
          const sgName = document.createElement("span");
          sgName.className = "subgoal-title";
          sgName.textContent = sg.title;
          const hBadgeTxt = formatSubGoalHorizonBadge(sg);
          const sgTitleLow = String(sg.title || "").trim().toLowerCase();
          const hBadgeLow = String(hBadgeTxt || "").trim().toLowerCase();
          const dupHorizonBadge = Boolean(
            hBadgeLow && (sgTitleLow.startsWith(`${hBadgeLow}:`) || sgTitleLow.startsWith(`${hBadgeLow} `) || sgTitleLow.startsWith(`${hBadgeLow}-`))
          );
          const pctSpan = document.createElement("span");
          pctSpan.className = "subgoal-pct";
          pctSpan.textContent = `${pInfo.pct}%`;
          const isHundredPctMetric = Boolean(
            sg.metric_target && Number(sg.metric_target) === 100 && String(sg.metric_unit || "").trim() === "%"
          );
          const sgEdit = document.createElement("button");
          sgEdit.type = "button";
          sgEdit.className = "icon-btn subgoal-edit-btn";
          setTrustedSvg(sgEdit, "edit");
          sgEdit.addEventListener("click", () => openSubGoalModal(goal.id, sg));
          topRow.append(chk, sgName);
          if (hBadgeTxt && !dupHorizonBadge) {
            const hBadge = document.createElement("span");
            hBadge.className = "subgoal-horizon-badge";
            hBadge.textContent = hBadgeTxt;
            topRow.appendChild(hBadge);
          }
          if (!isHundredPctMetric) topRow.appendChild(pctSpan);
          topRow.appendChild(sgEdit);
          sgEl.appendChild(topRow);

          if (sg.metric_target && sg.metric_target > 0) {
            const metricRow = document.createElement("div");
            metricRow.className = "subgoal-metric-row";
            const minusBtn = document.createElement("button");
            minusBtn.type = "button";
            minusBtn.className = "metric-step-btn";
            minusBtn.textContent = "−";
            minusBtn.addEventListener("click", () => {
              const next = Math.max(0, (sg.metric_current || 0) - 1);
              updateSubGoal(sg.id, { metric_current: next, completed: next >= sg.metric_target });
            });
            const mVal = document.createElement("span");
            mVal.className = "subgoal-metric-val";
            const uStr = String(sg.metric_unit || "").trim();
            mVal.textContent = uStr === "%"
              ? (Number(sg.metric_target) === 100 ? `${sg.metric_current || 0}%` : `${sg.metric_current || 0}/${sg.metric_target}%`)
              : `${sg.metric_current || 0} / ${sg.metric_target}${uStr ? ` ${uStr}` : ""}`.trim();
            const plusBtn = document.createElement("button");
            plusBtn.type = "button";
            plusBtn.className = "metric-step-btn";
            plusBtn.textContent = "+";
            plusBtn.addEventListener("click", () => {
              const next = (sg.metric_current || 0) + 1;
              playStepCompleteSound();
              updateSubGoal(sg.id, { metric_current: next, completed: next >= sg.metric_target });
            });
            metricRow.append(minusBtn, mVal, plusBtn);
            sgEl.appendChild(metricRow);
          }

          const miniProg = document.createElement("progress");
          miniProg.className = "subgoal-progress-bar";
          miniProg.max = 100;
          miniProg.value = pInfo.pct;
          sgEl.appendChild(miniProg);

          if (pInfo.linkedTasks.length > 0) {
            const tList = document.createElement("div");
            tList.className = "subgoal-tasks-list";
            for (const tk of pInfo.linkedTasks.slice(0, 6)) tList.appendChild(renderDetailTaskRow(tk, false));
            sgEl.appendChild(tList);
          }

          const addForm = document.createElement("form");
          addForm.className = "subgoal-quick-add";
          const addInp = document.createElement("input");
          addInp.type = "text";
          addInp.className = "subgoal-quick-input";
          addInp.placeholder = t("subgoalAddTaskPlaceholder");
          addForm.appendChild(addInp);
          addForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const val = addInp.value.trim();
            if (!val) return;
            addInp.value = "";
            await createTaskForSubGoal(goal, sg, val, "year", ctx);
          });
          sgEl.appendChild(addForm);
          msList.appendChild(sgEl);
        }
        projTier.appendChild(msList);
      }
      plane.appendChild(projTier);

      // Tier 2 (Bottom): Daily Habits directly below Milestones
      const lifeTier = document.createElement("section");
      lifeTier.className = "vision-detail-tier vision-detail-habits";
      const lifeHdr = document.createElement("div");
      lifeHdr.className = "vision-detail-tier-header";
      const lifeTitle = document.createElement("h3");
      lifeTitle.className = "vision-detail-tier-title";
      setIconLabel(lifeTitle, "sprout", `${t("goalHabitsSectionTitle")}${lifeSgs.length ? ` (${lifeSgs.length})` : ""}`);
      const lifeAdd = document.createElement("button");
      lifeAdd.type = "button";
      lifeAdd.className = "goal-tier-add-btn";
      lifeAdd.textContent = t("goalAddHabitShort");
      lifeAdd.addEventListener("click", () => openSubGoalModal(goal.id, null, "lifestyle"));
      lifeHdr.append(lifeTitle, lifeAdd);
      lifeTier.appendChild(lifeHdr);

      if (lifeSgs.length === 0) {
        const emptyHab = document.createElement("p");
        emptyHab.className = "vision-detail-tier-empty";
        emptyHab.textContent = t("goalHabitsEmptyInline");
        lifeTier.appendChild(emptyHab);
      } else {
        const habList = document.createElement("div");
        habList.className = "vision-detail-tier-list";
        const shortMonthsEn = ["J","F","M","A","M","J","J","A","S","O","N","D"];
        for (const sg of lifeSgs) {
          const st = computeLifestyleHorizonStats(sg, "year", ctx);
          const ciSet = new Set(sg.checkins || []);
          const sgEl = document.createElement("div");
          sgEl.className = "subgoal-item lifestyle-subgoal";
          const topRow = document.createElement("div");
          topRow.className = "subgoal-top-row";
          const sgName = document.createElement("span");
          sgName.className = "subgoal-title";
          sgName.textContent = sg.title;
          const levelPill = buildCurrentLevelPill(sg);
          const cadBadge = document.createElement("span");
          cadBadge.className = "subgoal-horizon-badge lifestyle";
          cadBadge.textContent = formatSubGoalHorizonBadge(sg);
          topRow.appendChild(sgName);
          if (levelPill) topRow.appendChild(levelPill);
          topRow.appendChild(cadBadge);
          if (st.streak.count > 0) {
            const strBadge = document.createElement("span");
            strBadge.className = "subgoal-streak-badge";
            strBadge.textContent = st.streak.unit === "week"
              ? t("goalStreakWeeks", st.streak.count)
              : t("goalStreakDays", st.streak.count);
            topRow.appendChild(strBadge);
          }
          const sgEdit = document.createElement("button");
          sgEdit.type = "button";
          sgEdit.className = "icon-btn subgoal-edit-btn";
          setTrustedSvg(sgEdit, "edit");
          sgEdit.addEventListener("click", () => openSubGoalModal(goal.id, sg));
          topRow.appendChild(sgEdit);
          sgEl.appendChild(topRow);

          const yrRow = document.createElement("div");
          yrRow.className = "habit-year-row";
          const hm = document.createElement("div");
          hm.className = "habit-year-heatmap";
          for (let m = 1; m <= 12; m++) {
            const mStat = computeLifestyleHorizonStats(sg, "month", { ...ctx, month: m });
            const level = mStat.pct >= 80 ? 4 : mStat.pct >= 50 ? 3 : mStat.pct >= 25 ? 2 : mStat.done > 0 ? 1 : 0;
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = `habit-yr-cell lvl-${level}`;
            cell.title = `${t("goalMonthLabel", m, ctx.year)}: ${mStat.done}/${mStat.target} (${mStat.pct}%)`;
            cell.textContent = state.lang === "vi" ? `T${m}` : shortMonthsEn[m - 1];
            cell.addEventListener("click", () => {
              state.goalYear = goal.year;
              state.goalMonth = m;
              state.goalHorizon = "month";
              localStorage.setItem("localTodo.goalHorizon", "month");
              closeVisionDetailModal();
              renderTasks();
            });
            hm.appendChild(cell);
          }
          const todayChecked = ciSet.has(today);
          const checkinBtn = document.createElement("button");
          checkinBtn.type = "button";
          checkinBtn.className = "habit-today-btn" + (todayChecked ? " checked" : "");
          checkinBtn.textContent = todayChecked ? `✓ ${t("today")}` : `+ ${t("today")}`;
          checkinBtn.addEventListener("click", () => toggleSubGoalCheckin(sg, today));
          yrRow.append(hm, checkinBtn);
          sgEl.appendChild(yrRow);

          const linkedTasks = getSubGoalLinkedTasks(sg.id).slice(0, 3);
          if (linkedTasks.length > 0) {
            const ltWrap = document.createElement("div");
            ltWrap.className = "subgoal-tasks-list";
            for (const tk of linkedTasks) ltWrap.appendChild(renderDetailTaskRow(tk, true));
            sgEl.appendChild(ltWrap);
          }
          habList.appendChild(sgEl);
        }
        lifeTier.appendChild(habList);
      }
      plane.appendChild(lifeTier);

      bodyWrap.appendChild(plane);
    }

    // 4. Linked Journal Reflections (compact collapsible disclosure at the bottom)
    const linkedNotes = state.visionDetailNotes[goal.id] || [];
    const totalNotesCount = Math.max(linkedNotes.length, Number(goal.linked_notes_count || 0));
    const notesDetails = document.createElement("details");
    notesDetails.className = "vision-detail-notes-details";
    if (state.visionDetailNotesOpen) notesDetails.open = true;
    notesDetails.addEventListener("toggle", () => {
      state.visionDetailNotesOpen = notesDetails.open;
    });

    const notesSummary = document.createElement("summary");
    notesSummary.className = "vision-detail-notes-summary";
    const sumTitle = document.createElement("span");
    sumTitle.className = "vision-detail-notes-summary-title";
    sumTitle.textContent = t("visionDetailNotesTitle");
    const sumRight = document.createElement("span");
    sumRight.className = "vision-detail-notes-summary-meta";
    sumRight.textContent = totalNotesCount > 0 ? String(totalNotesCount) : "";
    notesSummary.append(sumTitle, sumRight);
    notesDetails.appendChild(notesSummary);

    const notesBody = document.createElement("div");
    notesBody.className = "vision-detail-notes-body";

    const notesActionRow = document.createElement("div");
    notesActionRow.className = "vision-detail-notes-action-row";
    const writeNoteBtn = document.createElement("button");
    writeNoteBtn.type = "button";
    writeNoteBtn.className = "secondary-btn goal-small-btn";
    writeNoteBtn.textContent = t("visionDetailWriteNote");
    writeNoteBtn.addEventListener("click", () => {
      closeVisionDetailModal();
      window.DiaryShared?.reflectOnGoal?.(goal);
    });
    notesActionRow.appendChild(writeNoteBtn);

    if (linkedNotes.length === 0) {
      const emptyP = document.createElement("p");
      emptyP.className = "muted-small vision-detail-notes-empty";
      emptyP.textContent = t("visionDetailNotesEmpty");
      notesBody.append(emptyP, notesActionRow);
    } else {
      const nList = document.createElement("div");
      nList.className = "vision-detail-notes-list";
      for (const n of linkedNotes) {
        const nCard = document.createElement("button");
        nCard.type = "button";
        nCard.className = "vision-linked-note-card";
        const top = document.createElement("div");
        top.className = "vision-linked-note-top";
        const dtPill = document.createElement("span");
        dtPill.className = "vision-linked-note-date";
        dtPill.textContent = n.date;
        const nt = document.createElement("strong");
        nt.textContent = n.title || (state.lang === "vi" ? "Ghi chép phản tư" : "Reflection note");
        top.append(dtPill, nt);
        nCard.appendChild(top);
        const bodyPreview = (n.content_md || "").replace(/\s+/g, " ").trim();
        if (bodyPreview) {
          const bp = document.createElement("p");
          bp.className = "vision-linked-note-excerpt";
          bp.textContent = bodyPreview.length > 160 ? `${bodyPreview.slice(0, 160)}…` : bodyPreview;
          nCard.appendChild(bp);
        }
        if ((n.lesson_text || "").trim()) {
          const lp = document.createElement("p");
          lp.className = "vision-linked-note-lesson";
          lp.textContent = `⭐ ${n.lesson_text.trim()}`;
          nCard.appendChild(lp);
        }
        nCard.addEventListener("click", () => {
          closeVisionDetailModal();
          window.DiaryShared?.openDateFromWork?.(n.date);
        });
        nList.appendChild(nCard);
      }
      notesBody.append(nList, notesActionRow);
    }

    notesDetails.appendChild(notesBody);
    bodyWrap.appendChild(notesDetails);
    root.appendChild(bodyWrap);
  }

  function renderTasks() {
    els.tasksContainer.textContent = "";
    if (state.activeView === "weekly-report" && !state.searchQuery.trim()) {
      renderWeeklyReportView();
      return;
    }
    if (state.activeView === "goals" && !state.searchQuery.trim()) {
      renderGoalsView();
      return;
    }

    const baseTasks = filterTasksForView(state.activeView, state.searchQuery);
    const filtered = applyTaskFilters(baseTasks);
    const activeBar = renderActiveControlsBar();
    if (activeBar) els.tasksContainer.appendChild(activeBar);
    const mode = getViewMode();
    if (mode === "board") renderBoardView(filtered);
    else if (mode === "calendar") renderCalendarView(filtered);
    else if (mode === "timeline") renderTimelineView(filtered);
    else renderListView(filtered, baseTasks.length);
  }

  function renderSuggestions() {
    if (!state.suggestionsOpen || state.activeView !== "my-day" || state.searchQuery.trim()) {
      els.suggestionsDrawer.classList.add("hidden");
      syncMobileFab();
      return;
    }

    els.suggestionsDrawer.classList.remove("hidden");
    syncMobileFab();
    const today = todayISO();
    if (els.suggestionsSub) {
      els.suggestionsSub.textContent = t("suggestionsSubCurated");
    }

    const prevLegacyBlock = els.suggestionsDrawer.querySelector("#weekly-focus-sug-block");
    if (prevLegacyBlock) prevLegacyBlock.remove();

    const sug = getSuggestionsData(today);
    els.suggestionsList.textContent = "";

    const buildSuggestionItem = (task, groupKey) => {
      const item = document.createElement("div");
      item.className = "suggestion-item";

      const info = document.createElement("div");
      info.className = "suggestion-info";

      const title = document.createElement("div");
      title.className = "suggestion-title";
      title.textContent = task.title;

      const sub = document.createElement("div");
      sub.className = "suggestion-sub";
      const lst = task.list_id ? getListById(task.list_id) : null;
      const listLabel = lst ? `${lst.icon || "☰"} ${lst.name}` : `🏠 ${t("smartTasks")}`;
      const subParts = [];

      if (groupKey === "recent_my_day" && task.my_day_date && window.MyDay) {
        const diff = window.MyDay.diffDaysISO(task.my_day_date, today);
        subParts.push(diff === 1 ? t("suggestionsRecentYesterday") : t("suggestionsRecentDaysAgo", diff));
        subParts.push(listLabel);
      } else {
        subParts.push(listLabel);
        const refDate = task.deadline || getTaskEnd(task) || task.start_date;
        if (refDate) subParts.push(I18n.formatDueDate(refDate, state.lang));
      }
      if (task.duration_minutes) {
        subParts.push(`⏱ ${I18n.formatDuration(task.duration_minutes, state.lang)}`);
      }
      sub.textContent = subParts.join(" · ");
      info.append(title, sub);

      const actions = document.createElement("div");
      actions.className = "suggestion-actions";

      const dismissBtn = document.createElement("button");
      dismissBtn.type = "button";
      dismissBtn.className = "suggestion-dismiss-btn";
      setTrustedSvg(dismissBtn, "close");
      dismissBtn.title = t("suggestionsDismissTitle");
      dismissBtn.setAttribute("aria-label", t("suggestionsDismissTitle"));
      dismissBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        addSuggestionDismissed(task.id, today);
        renderAll();
      });

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "suggestion-add-btn";
      setTrustedSvg(addBtn, "plus");
      addBtn.title = t("addToMyDayTitle");
      addBtn.setAttribute("aria-label", t("addToMyDayTitle"));
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        removeMyDayHidden(task.id, today);
        removeSuggestionDismissed(task.id, today);
        updateTask(task.id, { my_day_date: today });
      });

      actions.append(addBtn, dismissBtn);
      item.append(info, actions);
      return item;
    };

    const groupMeta = {
      recent_my_day: { iconKey: "undo", label: t("suggestionsGroupRecent") },
      weekly_focus: { iconKey: "pin", label: t("suggestionsGroupWeekly") },
      upcoming: { iconKey: "clock", label: t("suggestionsGroupUpcoming") },
      important: { iconKey: "star", label: t("suggestionsGroupImportant") }
    };

    if (sug.curatedCount === 0) {
      const p = document.createElement("p");
      p.className = "muted-small suggestion-empty-state";
      p.textContent = t("suggestionsEmptyCurated");
      els.suggestionsList.appendChild(p);
    } else {
      for (const group of sug.groups) {
        const meta = groupMeta[group.key] || { iconKey: null, label: group.key };
        const section = document.createElement("div");
        section.className = "suggestion-group";

        const header = document.createElement("div");
        header.className = "suggestion-group-header";

        const hText = document.createElement("span");
        hText.className = "suggestion-group-title";
        setIconLabel(hText, meta.iconKey, meta.label);
        const hCount = document.createElement("span");
        hCount.className = "suggestion-group-count";
        hCount.textContent = String(group.items.length);

        header.append(hText, hCount);
        section.appendChild(header);

        for (const task of group.items) {
          section.appendChild(buildSuggestionItem(task, group.key));
        }
        els.suggestionsList.appendChild(section);
      }
    }

    if (sug.backlog.length > 0) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "suggestion-backlog-toggle";
      toggle.textContent = `${state.suggestionsBacklogOpen ? "▾" : "▸"} ${t("suggestionsBacklogToggle", sug.backlog.length)}`;
      toggle.addEventListener("click", () => {
        state.suggestionsBacklogOpen = !state.suggestionsBacklogOpen;
        renderSuggestions();
      });
      els.suggestionsList.appendChild(toggle);

      if (state.suggestionsBacklogOpen) {
        const backlogWrap = document.createElement("div");
        backlogWrap.className = "suggestion-group suggestion-backlog-list";
        for (const task of sug.backlog) {
          backlogWrap.appendChild(buildSuggestionItem(task, "backlog"));
        }
        els.suggestionsList.appendChild(backlogWrap);
      }
    }

    if (sug.dismissedCount > 0) {
      const restoreBtn = document.createElement("button");
      restoreBtn.type = "button";
      restoreBtn.className = "suggestion-restore-btn";
      restoreBtn.textContent = t("suggestionsRestoreHidden", sug.dismissedCount);
      restoreBtn.addEventListener("click", () => {
        clearMyDayHidden(today);
        clearSuggestionsDismissed(today);
        renderAll();
        showToast(t("myDayRestoredToast"));
      });
      els.suggestionsList.appendChild(restoreBtn);
    }
  }

  // Safe Markdown Renderer & Toolbar Actions
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInlineMarkdown(rawText) {
    const codeTokens = [];
    let s = String(rawText).replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code>${escapeHtml(code)}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    const linkTokens = [];
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      const idx = linkTokens.length;
      linkTokens.push(
        `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
      );
      return `\u0000LINK${idx}\u0000`;
    });

    s = escapeHtml(s);
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");

    s = s.replace(/\u0000LINK(\d+)\u0000/g, (_, i) => linkTokens[Number(i)] || "");
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeTokens[Number(i)] || "");
    return s;
  }

  function renderSafeMarkdown(rawText) {
    if (!rawText || !rawText.trim()) {
      return { html: escapeHtml(t("notePreviewEmpty")), isEmpty: true };
    }
    const lines = rawText.replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let listType = null; // "ul" | "ol" | "check"

    const closeList = () => {
      if (listType) {
        out.push(listType === "ol" ? "</ol>" : "</ul>");
        listType = null;
      }
    };

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      if (!line.trim()) {
        closeList();
        continue;
      }

      const checkMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
      if (checkMatch) {
        if (listType !== "check") {
          closeList();
          out.push('<ul class="md-check-list">');
          listType = "check";
        }
        const checked = checkMatch[1].toLowerCase() === "x";
        const body = formatInlineMarkdown(checkMatch[2] || "");
        out.push(
          `<li class="md-check-item${checked ? " checked" : ""}">` +
          `<input type="checkbox" class="md-checkbox" data-md-line-idx="${idx}"${checked ? " checked" : ""} />` +
          `<span>${body}</span></li>`
        );
        continue;
      }

      const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
      if (bulletMatch) {
        if (listType !== "ul") {
          closeList();
          out.push("<ul>");
          listType = "ul";
        }
        out.push(`<li>${formatInlineMarkdown(bulletMatch[1])}</li>`);
        continue;
      }

      const olMatch = line.match(/^\s*\d+\.\s+(.*)$/);
      if (olMatch) {
        if (listType !== "ol") {
          closeList();
          out.push("<ol>");
          listType = "ol";
        }
        out.push(`<li>${formatInlineMarkdown(olMatch[1])}</li>`);
        continue;
      }

      closeList();

      const h3Match = line.match(/^###\s+(.*)$/);
      if (h3Match) {
        out.push(`<h4>${formatInlineMarkdown(h3Match[1])}</h4>`);
        continue;
      }
      const h12Match = line.match(/^#{1,2}\s+(.*)$/);
      if (h12Match) {
        out.push(`<h3>${formatInlineMarkdown(h12Match[1])}</h3>`);
        continue;
      }

      out.push(`<p>${formatInlineMarkdown(line)}</p>`);
    }

    closeList();
    return { html: out.join(""), isEmpty: false };
  }

  function renderNoteArea(task) {
    if (!els.detailNoteInput || !els.detailNotePreview) return;
    const raw = task ? (task.note || "") : "";
    if (document.activeElement !== els.detailNoteInput) {
      els.detailNoteInput.value = raw;
    }

    const previewActive = Boolean(state.notePreviewMode);
    const hasNoteContent = raw.trim().length > 0;
    if (els.btnNotePreview) {
      els.btnNotePreview.textContent = previewActive ? t("noteModeEdit") : t("noteModePreview");
      els.btnNotePreview.classList.toggle("active", previewActive);
      els.btnNotePreview.classList.toggle("note-preview-empty-hidden", !hasNoteContent && !previewActive);
    }

    els.detailNoteInput.classList.toggle("hidden", previewActive);
    els.detailNotePreview.classList.toggle("hidden", !previewActive);

    if (previewActive) {
      const rendered = renderSafeMarkdown(els.detailNoteInput.value);
      els.detailNotePreview.innerHTML = rendered.html;
      els.detailNotePreview.classList.toggle("is-empty", rendered.isEmpty);
    }
  }

  function applyMarkdownAction(kind) {
    const input = els.detailNoteInput;
    if (!input) return;

    if (state.notePreviewMode) {
      state.notePreviewMode = false;
      const task = getTaskById(state.selectedTaskId);
      renderNoteArea(task);
    }

    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    const val = input.value;
    const selected = val.slice(start, end);
    let replace = "";
    let selStartOffset = 0;
    let selEndOffset = 0;

    if (kind === "bold") {
      const inner = selected || "text";
      replace = `**${inner}**`;
      selStartOffset = 2;
      selEndOffset = 2 + inner.length;
    } else if (kind === "italic") {
      const inner = selected || "text";
      replace = `*${inner}*`;
      selStartOffset = 1;
      selEndOffset = 1 + inner.length;
    } else if (kind === "code") {
      const inner = selected || "code";
      replace = `\`${inner}\``;
      selStartOffset = 1;
      selEndOffset = 1 + inner.length;
    } else if (kind === "link") {
      const label = selected || "link";
      replace = `[${label}](https://)`;
      selStartOffset = label.length + 3;
      selEndOffset = replace.length - 1;
    } else if (kind === "bullet" || kind === "check") {
      const prefix = kind === "check" ? "- [ ] " : "- ";
      const lineStart = val.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const needNewline = start > lineStart && selected.length === 0 ? "\n" : "";
      replace = `${needNewline}${prefix}${selected}`;
      selStartOffset = replace.length;
      selEndOffset = replace.length;
    }

    input.focus();
    input.setRangeText(replace, start, end, "preserve");
    input.setSelectionRange(start + selStartOffset, start + selEndOffset);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  // Reusable Modern Fluent Date / Time Picker
  function closeFluentDatePicker() {
    if (els.fluentDatePopover) {
      els.fluentDatePopover.classList.add("hidden");
      els.fluentDatePopover.textContent = "";
    }
    state.datePicker = null;
  }

  function positionFluentDatePopover(anchorEl) {
    const pop = els.fluentDatePopover;
    if (!pop || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const popW = pop.offsetWidth || 274;
    const popH = pop.offsetHeight || 310;

    let left = rect.left;
    if (left + popW > window.innerWidth - 10) {
      left = rect.right - popW;
    }
    left = Math.max(8, Math.min(left, window.innerWidth - popW - 8));

    let top = rect.bottom + 6;
    if (top + popH > window.innerHeight - 10 && rect.top - popH - 6 >= 8) {
      top = rect.top - popH - 6;
    }
    top = Math.max(8, Math.min(top, window.innerHeight - popH - 8));

    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function openFluentDatePicker(anchorEl, opts = {}) {
    if (!els.fluentDatePopover || !anchorEl) return;
    const sameAnchorOpen =
      state.datePicker &&
      state.datePicker.anchorEl === anchorEl &&
      !els.fluentDatePopover.classList.contains("hidden");
    closeAllPopovers();
    if (sameAnchorOpen) return;

    const today = todayISO();
    const rawVal = opts.value ? String(opts.value) : "";
    const includeTime = Boolean(opts.includeTime);

    let initDate = "";
    let initTime = "09:00";
    if (rawVal) {
      const parts = rawVal.split("T");
      if (/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) initDate = parts[0];
      if (parts[1] && /^\d{2}:\d{2}/.test(parts[1])) initTime = parts[1].slice(0, 5);
    }
    if (includeTime && !rawVal) {
      const nextHr = new Date(Date.now() + 3600000);
      initTime = `${String(nextHr.getHours()).padStart(2, "0")}:00`;
    }

    const baseDateObj = parseISODate(initDate || today);
    state.datePicker = {
      anchorEl,
      includeTime,
      selectedDate: initDate || (includeTime ? today : ""),
      selectedTime: initTime,
      viewYear: baseDateObj.getFullYear(),
      viewMonth: baseDateObj.getMonth(),
      onSelect: opts.onSelect
    };

    renderFluentDatePicker();
    els.fluentDatePopover.classList.remove("hidden");
    positionFluentDatePopover(anchorEl);
  }

  function renderFluentDatePicker() {
    const dp = state.datePicker;
    const pop = els.fluentDatePopover;
    if (!dp || !pop) return;

    pop.textContent = "";
    const today = todayISO();
    const tomorrow = addDaysISO(today, 1);
    const nextWeek = addDaysISO(today, 7);

    // Quick row
    const quickRow = document.createElement("div");
    quickRow.className = "fdp-quick-row" + (dp.includeTime ? " cols-4" : "");
    const quickChoices = [
      { label: t("today"), date: today },
      { label: t("tomorrow"), date: tomorrow },
      { label: t("nextWeek"), date: nextWeek }
    ];
    for (const q of quickChoices) {
      const qb = document.createElement("button");
      qb.type = "button";
      qb.className = "fdp-quick-btn" + (dp.selectedDate === q.date ? " active" : "");
      qb.textContent = q.label;
      qb.addEventListener("click", (e) => {
        e.stopPropagation();
        if (dp.includeTime) {
          dp.selectedDate = q.date;
          const dObj = parseISODate(q.date);
          dp.viewYear = dObj.getFullYear();
          dp.viewMonth = dObj.getMonth();
          renderFluentDatePicker();
        } else {
          const cb = dp.onSelect;
          closeFluentDatePicker();
          if (cb) cb(q.date);
        }
      });
      quickRow.appendChild(qb);
    }

    if (dp.includeTime) {
      const plus1hBtn = document.createElement("button");
      plus1hBtn.type = "button";
      plus1hBtn.className = "fdp-quick-btn";
      plus1hBtn.textContent = t("inOneHour");
      plus1hBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const future = new Date(Date.now() + 3600000);
        const val = `${toISODate(future)}T${String(future.getHours()).padStart(2, "0")}:${String(future.getMinutes()).padStart(2, "0")}`;
        const cb = dp.onSelect;
        closeFluentDatePicker();
        if (cb) cb(val);
      });
      quickRow.appendChild(plus1hBtn);
    }
    pop.appendChild(quickRow);

    // Month header
    const header = document.createElement("div");
    header.className = "fdp-header";
    const mTitle = document.createElement("div");
    mTitle.className = "fdp-month-title";
    mTitle.textContent = I18n.formatMonthYear(dp.viewYear, dp.viewMonth, state.lang);

    const navBtns = document.createElement("div");
    navBtns.className = "fdp-nav-btns";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "fdp-nav-btn";
    setTrustedSvg(prevBtn, "chevronLeft");
    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dp.viewMonth -= 1;
      if (dp.viewMonth < 0) {
        dp.viewMonth = 11;
        dp.viewYear -= 1;
      }
      renderFluentDatePicker();
    });

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "fdp-nav-btn";
    setTrustedSvg(nextBtn, "chevronRight");
    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dp.viewMonth += 1;
      if (dp.viewMonth > 11) {
        dp.viewMonth = 0;
        dp.viewYear += 1;
      }
      renderFluentDatePicker();
    });

    navBtns.append(prevBtn, nextBtn);
    header.append(mTitle, navBtns);
    pop.appendChild(header);

    // Weekdays (Mon-Sun)
    const weekdaysRow = document.createElement("div");
    weekdaysRow.className = "fdp-weekdays";
    for (const wd of I18n.getWeekdaysShort(state.lang)) {
      const cell = document.createElement("div");
      cell.className = "fdp-weekday";
      cell.textContent = wd;
      weekdaysRow.appendChild(cell);
    }
    pop.appendChild(weekdaysRow);

    // 42-day grid (Monday first)
    const grid = document.createElement("div");
    grid.className = "fdp-grid";
    const firstOfMonth = new Date(dp.viewYear, dp.viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(dp.viewYear, dp.viewMonth, 1 - startOffset);

    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const cellISO = toISODate(cellDate);
      const cellBtn = document.createElement("button");
      cellBtn.type = "button";
      cellBtn.className = "fdp-day";
      if (cellDate.getMonth() !== dp.viewMonth) cellBtn.classList.add("other-month");
      if (cellISO === today) cellBtn.classList.add("is-today");
      if (dp.selectedDate === cellISO) cellBtn.classList.add("selected");
      cellBtn.textContent = String(cellDate.getDate());

      cellBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (dp.includeTime) {
          dp.selectedDate = cellISO;
          dp.viewYear = cellDate.getFullYear();
          dp.viewMonth = cellDate.getMonth();
          renderFluentDatePicker();
        } else {
          const cb = dp.onSelect;
          closeFluentDatePicker();
          if (cb) cb(cellISO);
        }
      });
      grid.appendChild(cellBtn);
    }
    pop.appendChild(grid);

    // Optional time row (for Reminders)
    if (dp.includeTime) {
      const timeRow = document.createElement("div");
      timeRow.className = "fdp-time-row";

      const tInputRow = document.createElement("div");
      tInputRow.className = "fdp-time-input-row";
      const tLbl = document.createElement("span");
      tLbl.className = "fdp-time-label";
      tLbl.textContent = t("reminderTimeLabel");

      const tInput = document.createElement("input");
      tInput.type = "time";
      tInput.className = "fdp-time-input";
      tInput.value = dp.selectedTime || "09:00";
      tInput.addEventListener("click", (e) => e.stopPropagation());
      tInput.addEventListener("change", () => {
        if (tInput.value) dp.selectedTime = tInput.value.slice(0, 5);
        timeRow.querySelectorAll(".fdp-time-chip").forEach((ch) => {
          ch.classList.toggle("active", ch.dataset.time === dp.selectedTime);
        });
      });

      tInputRow.append(tLbl, tInput);

      const presetsRow = document.createElement("div");
      presetsRow.className = "fdp-time-presets";
      for (const preset of ["09:00", "14:00", "18:00", "20:00"]) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "fdp-time-chip" + (dp.selectedTime === preset ? " active" : "");
        chip.dataset.time = preset;
        chip.textContent = preset;
        chip.addEventListener("click", (e) => {
          e.stopPropagation();
          dp.selectedTime = preset;
          tInput.value = preset;
          presetsRow.querySelectorAll(".fdp-time-chip").forEach((ch) => {
            ch.classList.toggle("active", ch.dataset.time === preset);
          });
        });
        presetsRow.appendChild(chip);
      }

      timeRow.append(tInputRow, presetsRow);
      pop.appendChild(timeRow);
    }

    // Footer
    const footer = document.createElement("div");
    footer.className = "fdp-footer";

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "fdp-clear-btn";
    clearBtn.textContent = t("clearBtn");
    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const cb = dp.onSelect;
      closeFluentDatePicker();
      if (cb) cb(null);
    });
    footer.appendChild(clearBtn);

    if (dp.includeTime) {
      const applyBtn = document.createElement("button");
      applyBtn.type = "button";
      applyBtn.className = "fdp-apply-btn";
      applyBtn.textContent = t("doneBtn");
      applyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const datePart = dp.selectedDate || today;
        const timePart = (dp.selectedTime || "09:00").slice(0, 5);
        const cb = dp.onSelect;
        closeFluentDatePicker();
        if (cb) cb(`${datePart}T${timePart}`);
      });
      footer.appendChild(applyBtn);
    }

    pop.appendChild(footer);
  }

  // Reusable Modern Fluent Select Dropdown Popover
  function closeFluentSelectPopover() {
    if (state.selectPopover && state.selectPopover.anchorEl) {
      state.selectPopover.anchorEl.setAttribute("aria-expanded", "false");
    }
    if (els.fluentSelectPopover) {
      els.fluentSelectPopover.classList.add("hidden");
      els.fluentSelectPopover.textContent = "";
    }
    state.selectPopover = null;
  }

  function positionFluentSelectPopover(anchorEl) {
    const pop = els.fluentSelectPopover;
    if (!pop || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const popW = Math.max(pop.offsetWidth || 210, rect.width);
    const popH = pop.offsetHeight || 220;
    pop.style.minWidth = `${Math.max(200, Math.round(rect.width))}px`;

    let left = rect.left;
    if (left + popW > window.innerWidth - 10) {
      left = rect.right - popW;
    }
    left = Math.max(8, Math.min(left, window.innerWidth - popW - 8));

    let top = rect.bottom + 6;
    if (top + popH > window.innerHeight - 10 && rect.top - popH - 6 >= 8) {
      top = rect.top - popH - 6;
    }
    top = Math.max(8, Math.min(top, window.innerHeight - popH - 8));

    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function openFluentSelectPopover(anchorEl, opts = {}) {
    const pop = els.fluentSelectPopover;
    if (!pop || !anchorEl) return;
    const sameOpen =
      state.selectPopover &&
      state.selectPopover.anchorEl === anchorEl &&
      !pop.classList.contains("hidden");
    if (opts.keepParentPopover) {
      closeFluentDatePicker();
      closeFluentSelectPopover();
      closeFluentRecurrencePopover();
    } else {
      closeAllPopovers();
    }
    if (sameOpen) return;

    state.selectPopover = { anchorEl };
    anchorEl.setAttribute("aria-expanded", "true");
    pop.textContent = "";

    const groups = opts.groups || [];
    groups.forEach((grp, gIdx) => {
      if (gIdx > 0) {
        const div = document.createElement("div");
        div.className = "fsp-divider";
        pop.appendChild(div);
      }
      if (grp.label) {
        const hdr = document.createElement("div");
        hdr.className = "fsp-group-label";
        hdr.textContent = grp.icon ? `${grp.icon} ${grp.label}` : grp.label;
        pop.appendChild(hdr);
      }
      for (const opt of grp.options || []) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "fsp-option" + (opts.value === opt.value ? " active" : "");
        btn.dataset.selectVal = String(opt.value);
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", String(opts.value === opt.value));

        if (opt.color) {
          const dot = document.createElement("span");
          dot.className = "fsp-color-dot";
          dot.style.background = opt.color;
          btn.appendChild(dot);
        }
        if (opt.icon) {
          const ic = document.createElement("span");
          ic.className = "fsp-opt-icon";
          ic.textContent = opt.icon;
          btn.appendChild(ic);
        }
        const lbl = document.createElement("span");
        lbl.className = "fsp-opt-label";
        lbl.textContent = opt.label;
        const chk = document.createElement("span");
        chk.className = "fsp-check";
        chk.textContent = "✓";
        btn.append(lbl, chk);

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const cb = opts.onSelect;
          closeFluentSelectPopover();
          if (cb) cb(opt.value);
        });
        pop.appendChild(btn);
      }
    });

    if (opts.footerAction && typeof opts.footerAction.onClick === "function") {
      const div = document.createElement("div");
      div.className = "fsp-footer-divider";
      const fBtn = document.createElement("button");
      fBtn.type = "button";
      fBtn.className = "fsp-option fsp-footer-action";
      fBtn.textContent = opts.footerAction.label;
      fBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeFluentSelectPopover();
        opts.footerAction.onClick();
      });
      pop.append(div, fBtn);
    }

    pop.classList.remove("hidden");
    positionFluentSelectPopover(anchorEl);
  }

  // Universal Material 3 / Fluent 2 Custom Dropdown Enhancer (replaces OS-native <select>)
  const ENHANCED_SELECTS = [];

  function syncEnhancedSelect(sel) {
    if (!sel || !sel._customSelectBtn) return;
    const btn = sel._customSelectBtn;
    const valSpan = btn.querySelector(".fluent-select-value");
    const opt = sel.options[sel.selectedIndex] || sel.options[0];
    if (valSpan) {
      valSpan.textContent = opt ? opt.textContent : "";
    }
    btn.disabled = Boolean(sel.disabled);
    btn.classList.toggle("hidden", sel.classList.contains("hidden"));
  }

  function syncAllEnhancedSelects() {
    for (const sel of ENHANCED_SELECTS) {
      syncEnhancedSelect(sel);
    }
  }

  function enhanceNativeSelect(sel, opts = {}) {
    if (!sel || sel._customSelectBtn) return;
    sel.classList.add("sr-hidden-select");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fluent-select-btn enhanced-select-btn" + (opts.fullWidth ? " full-width" : "") + (opts.compact ? " compact" : "");
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    if (sel.id) btn.dataset.forSelect = sel.id;

    const valSpan = document.createElement("span");
    valSpan.className = "fluent-select-value";
    const chev = document.createElement("span");
    chev.className = "fluent-select-chevron";
    chev.setAttribute("aria-hidden", "true");
    setTrustedSvg(chev, "chevronDown");
    btn.append(valSpan, chev);

    sel.parentNode.insertBefore(btn, sel.nextSibling);
    sel._customSelectBtn = btn;
    ENHANCED_SELECTS.push(sel);

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (sel.disabled) return;
      const options = Array.from(sel.options).map((o) => ({
        value: o.value,
        label: o.textContent,
        icon: o.dataset.icon || "",
        color: o.dataset.color || null
      }));
      openFluentSelectPopover(btn, {
        value: sel.value,
        keepParentPopover: Boolean(opts.keepParentPopover),
        groups: [{ label: "", options }],
        onSelect: (val) => {
          if (sel.value !== val) {
            sel.value = val;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          }
          syncEnhancedSelect(sel);
        }
      });
    });

    sel.addEventListener("change", () => syncEnhancedSelect(sel));
    syncEnhancedSelect(sel);
  }

  function renderDetailPanel() {
    const task = state.selectedTaskId ? getTaskById(state.selectedTaskId) : null;
    if (!task) {
      els.detailPanel.classList.add("hidden");
      syncMobileFab();
      return;
    }

    els.detailPanel.classList.remove("hidden");
    syncMobileFab();
    els.detailCompleteBtn.className = "task-checkbox" + (task.completed ? " checked" : "");
    if (document.activeElement !== els.detailTitleInput) {
      els.detailTitleInput.value = task.title;
    }
    if (window.innerWidth > 768 && els.detailTitleInput) {
      els.detailTitleInput.style.height = "auto";
      els.detailTitleInput.style.height = `${els.detailTitleInput.scrollHeight}px`;
    }
    els.detailStarBtn.className = "star-btn" + (task.important ? " starred" : "");
    els.detailStarBtn.textContent = task.important ? "★" : "☆";

    const st = getTaskStatus(task);
    if (els.detailStatusGroup) {
      els.detailStatusGroup.querySelectorAll(".status-seg-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.status === st);
      });
    }
    if (els.detailDoingBtn) {
      els.detailDoingBtn.classList.toggle("active", st === "in_progress");
      els.detailDoingBtn.classList.toggle("doing", st === "in_progress");
    }

    const prio = task.priority || "none";
    if (els.detailPriorityGroup) {
      els.detailPriorityGroup.querySelectorAll(".prio-seg-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.prio === prio);
      });
    }
    if (els.detailPriorityBtn && els.detailPriorityDisplay) {
      const pShort = { high: "P1", medium: "P2", low: "P3", none: "P4" };
      els.detailPriorityDisplay.textContent = pShort[prio] || "P4";
      els.detailPriorityBtn.classList.remove("prio-high", "prio-medium", "prio-low", "prio-none");
      els.detailPriorityBtn.classList.add(`prio-${prio}`);
    }

    // Steps (with collapsible toggle, progress bar, and cleaner inline deadlines)
    const stepToday = todayISO();
    const stepsArr = task.steps || [];
    const totalSteps = stepsArr.length;
    const doneSteps = stepsArr.filter((s) => s.completed).length;
    const stepsCollapsed = totalSteps > 0 && state.collapsedDetailStepsTasks.has(task.id);

    if (els.detailStepsCount) {
      els.detailStepsCount.classList.toggle("hidden", totalSteps === 0);
      els.detailStepsCount.textContent = `${doneSteps}/${totalSteps}`;
    }
    if (els.detailStepsToggle) {
      els.detailStepsToggle.classList.toggle("has-steps", totalSteps > 0);
      els.detailStepsToggle.classList.toggle("collapsed", stepsCollapsed);
      els.detailStepsToggle.setAttribute("aria-expanded", String(!stepsCollapsed));
    }
    if (els.detailStepsProgress && els.detailStepsProgressFill) {
      els.detailStepsProgress.classList.toggle("hidden", totalSteps === 0);
      const pct = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0;
      els.detailStepsProgressFill.style.width = `${pct}%`;
    }

    const fmtStepDateShort = (iso) => {
      if (!iso) return "";
      const full = I18n.formatDueDate(iso, state.lang);
      return state.lang === "en" ? full.replace(/,\s*\d{4}$/, "") : full.replace(/\/\d{4}$/, "");
    };

    els.detailStepsList.classList.toggle("hidden", stepsCollapsed);
    els.detailStepsList.textContent = "";
    for (const step of stepsArr) {
      const li = document.createElement("li");
      li.className = "step-row" + (step.completed ? " completed" : "");

      const cb = document.createElement("button");
      cb.type = "button";
      cb.className = "step-checkbox" + (step.completed ? " checked" : "") + (state.justCompletedStepId === step.id ? " anim-complete-pop" : "");
      cb.textContent = step.completed ? "✓" : "";
      cb.addEventListener("click", () => toggleStepCompleted(step));

      const span = document.createElement("span");
      span.className = "step-title";
      span.textContent = step.title;

      li.append(cb, span);

      if (step.deadline) {
        const stepExceeded = !step.completed && (
          step.deadline < stepToday ||
          (task.deadline && step.deadline > task.deadline)
        );
        const dlPill = document.createElement("span");
        dlPill.className = "step-deadline-pill" + (stepExceeded ? " danger" : "");
        const fullDl = I18n.formatDueDate(step.deadline, state.lang);
        dlPill.title = (task.deadline && step.deadline > task.deadline && !step.completed)
          ? `${fullDl} — ${t("stepExceedsTaskDeadline")}`
          : fullDl;

        const dlTxt = document.createElement("button");
        dlTxt.type = "button";
        dlTxt.className = "step-deadline-btn";
        dlTxt.textContent = fmtStepDateShort(step.deadline);
        dlTxt.addEventListener("click", (e) => {
          e.stopPropagation();
          openFluentDatePicker(dlPill, {
            value: step.deadline || "",
            includeTime: false,
            onSelect: (iso) => updateStep(step, { deadline: iso || null })
          });
        });

        const dlClear = document.createElement("button");
        dlClear.type = "button";
        dlClear.className = "step-deadline-clear";
        dlClear.textContent = "×";
        dlClear.title = t("clearStepDeadlineTitle");
        dlClear.addEventListener("click", (e) => {
          e.stopPropagation();
          updateStep(step, { deadline: null });
        });
        dlPill.append(dlTxt, dlClear);
        li.appendChild(dlPill);
      } else {
        const dateTrig = document.createElement("button");
        dateTrig.type = "button";
        dateTrig.className = "step-date-trigger";
        dateTrig.title = t("stepDeadlineTitle");
        setTrustedSvg(dateTrig, "hourglass");
        dateTrig.addEventListener("click", (e) => {
          e.stopPropagation();
          openFluentDatePicker(dateTrig, {
            value: "",
            includeTime: false,
            onSelect: (iso) => updateStep(step, { deadline: iso || null })
          });
        });
        li.appendChild(dateTrig);
      }

      const del = document.createElement("button");
      del.type = "button";
      del.className = "step-delete-btn";
      setTrustedSvg(del, "close");
      del.title = t("deleteStepTitle");
      del.addEventListener("click", () => deleteStep(task.id, step.id));

      li.appendChild(del);
      els.detailStepsList.appendChild(li);
    }

    // My Day & MIT
    const todayForDetail = todayISO();
    const detailMembership = window.MyDay
      ? window.MyDay.getMyDayMembership(task, todayForDetail, getMyDayHiddenSet(todayForDetail))
      : { bucket: task.my_day_date === todayForDetail ? "today" : null };
    const inMyDay = detailMembership.bucket === "today" || detailMembership.bucket === "mit";
    els.detailMyDayBtn.classList.toggle("active", inMyDay);
    els.detailMyDayBtn.title = inMyDay ? t("inMyDayLabel") : t("addMyDayLabel");
    els.detailMyDayLabel.textContent = t("detailMyDayShort");
    els.detailMyDayRemove.classList.toggle("hidden", !inMyDay);

    if (els.detailMitBtn) {
      const isMitToday = task.mit_date === todayForDetail;
      els.detailMitBtn.classList.toggle("active", isMitToday);
      els.detailMitBtn.title = isMitToday ? t("mitSwitchSlotTitle") : t("mitSetBtn");
      if (els.detailMitLabel) {
        els.detailMitLabel.textContent = isMitToday ? `MIT #${task.mit_rank || 1}` : t("mitSetBtn");
      }
      if (els.detailMitRemove) {
        els.detailMitRemove.classList.toggle("hidden", !isMitToday);
      }
    }

    // Compact When summary + collapsible drawer
    const endDate = getTaskEnd(task);
    const hasWhenData = Boolean(task.start_date || endDate || task.scheduled_time || task.duration_minutes);
    if (els.detailWhenDisplay) {
      const parts = [];
      if (task.start_date || endDate) {
        parts.push(I18n.formatDateRange(task.start_date, endDate, state.lang));
      }
      if (task.scheduled_time) {
        const [hh, mm] = String(task.scheduled_time).split(":").map(Number);
        if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
          if (state.lang === "en") {
            const mer = hh >= 12 ? "PM" : "AM";
            const h12 = hh % 12 || 12;
            parts.push(`${h12}:${String(mm).padStart(2, "0")} ${mer}`);
          } else {
            parts.push(`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
          }
        }
      }
      if (task.duration_minutes) {
        parts.push(I18n.formatDuration(task.duration_minutes, state.lang));
      }
      els.detailWhenDisplay.textContent = parts.length ? parts.join(" · ") : t("detailWhenPlaceholder");
      els.detailWhenDisplay.classList.toggle("is-set", parts.length > 0);
    }
    if (els.detailWhenClear) {
      els.detailWhenClear.classList.toggle("hidden", !hasWhenData);
    }
    const whenExpanded = Boolean(state.detailWhenExpanded);
    if (els.detailWhenDrawer) {
      els.detailWhenDrawer.classList.toggle("hidden", !whenExpanded);
    }
    if (els.detailWhenBtn) {
      els.detailWhenBtn.setAttribute("aria-expanded", String(whenExpanded));
      els.detailWhenBtn.classList.toggle("expanded", whenExpanded);
    }

    // Start date
    els.detailStartClear.classList.toggle("hidden", !task.start_date);
    els.detailStartDisplay.textContent = task.start_date
      ? I18n.formatDueDate(task.start_date, state.lang)
      : t("noStartDate");
    els.detailStartDisplay.classList.toggle("is-set", Boolean(task.start_date));

    // End date
    els.detailEndClear.classList.toggle("hidden", !endDate);
    els.detailEndDisplay.textContent = endDate
      ? I18n.formatDueDate(endDate, state.lang)
      : t("notScheduled");
    els.detailEndDisplay.classList.toggle("is-set", Boolean(endDate));

    if (els.detailTimeInput && els.detailTimeClear) {
      if (document.activeElement !== els.detailTimeInput) {
        els.detailTimeInput.value = task.scheduled_time || "";
      }
      els.detailTimeClear.classList.toggle("hidden", !task.scheduled_time);
    }

    // Duration
    const durParts = minutesToParts(task.duration_minutes);
    if (document.activeElement !== els.detailDurationNum) {
      els.detailDurationNum.value = durParts.num;
    }
    els.detailDurationUnit.value = durParts.unit;
    syncEnhancedSelect(els.detailDurationUnit);
    els.detailDurationClear.classList.toggle("hidden", !task.duration_minutes);

    // Deadline
    els.detailDeadlineClear.classList.toggle("hidden", !task.deadline);
    els.detailDeadlineDisplay.textContent = task.deadline
      ? I18n.formatDueDate(task.deadline, state.lang)
      : t("noDeadline");
    els.detailDeadlineDisplay.classList.toggle("is-set", Boolean(task.deadline));

    // Reminder (Todoist-style multiple relative & absolute reminders)
    const taskReminders = getTaskReminders(task);
    if (els.detailReminderDisplay && els.detailReminderClear) {
      els.detailReminderClear.classList.toggle("hidden", taskReminders.length === 0);
      els.detailReminderDisplay.textContent = taskReminders.length >= 10
        ? t("reminderMaxReached")
        : `+ ${t("reminderAddAnother")}`;
      els.detailReminderDisplay.classList.toggle("is-set", false);
    }
    if (els.detailReminderBtn) {
      els.detailReminderBtn.disabled = taskReminders.length >= 10;
    }
    if (els.detailReminderList) {
      els.detailReminderList.textContent = "";
      taskReminders.forEach((rem, idx) => {
        const info = formatReminderChip(task, rem);
        const row = document.createElement("div");
        row.className = "rem-chip-row";

        const mainBtn = document.createElement("button");
        mainBtn.type = "button";
        mainBtn.className = "rem-chip-main";
        const lbl = document.createElement("span");
        lbl.className = "rem-chip-label";
        lbl.textContent = info.label;
        mainBtn.appendChild(lbl);
        if (info.meta) {
          const meta = document.createElement("span");
          meta.className = "rem-chip-meta" + (info.needsTime ? " needs-time" : "");
          meta.textContent = info.meta;
          mainBtn.appendChild(meta);
        }
        mainBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openFluentReminderPopover(mainBtn, task, { editIndex: idx });
        });

        const rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "rem-chip-remove";
        rmBtn.setAttribute("aria-label", t("clearBtn"));
        rmBtn.textContent = "×";
        rmBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const next = taskReminders.filter((_, i) => i !== idx);
          saveTaskReminders(task, next);
        });

        row.append(mainBtn, rmBtn);
        els.detailReminderList.appendChild(row);
      });
    }

    // Recurrence
    if (els.detailRecurrenceDisplay && els.detailRecurrenceClear) {
      els.detailRecurrenceClear.classList.toggle("hidden", !task.recurrence);
      els.detailRecurrenceDisplay.textContent = task.recurrence
        ? NLP.formatRecurrence(task.recurrence, state.lang)
        : t("noRecurrence");
      els.detailRecurrenceDisplay.classList.toggle("is-set", Boolean(task.recurrence));
    }
    if (els.detailCompleteForeverWrap) {
      els.detailCompleteForeverWrap.classList.toggle("hidden", !(task.recurrence && !task.completed));
    }

    // Goal link (inline compact pill)
    if (els.detailGoalDisplay && els.detailGoalClear) {
      const linkedGoal = task.goal_id ? (state.goals || []).find((g) => g.id === task.goal_id) : null;
      const linkedSg = linkedGoal && task.sub_goal_id
        ? (linkedGoal.sub_goals || []).find((sg) => sg.id === task.sub_goal_id)
        : null;
      els.detailGoalClear.classList.toggle("hidden", !linkedGoal);
      if (linkedGoal) {
        els.detailGoalDisplay.textContent = linkedSg
          ? `${linkedGoal.icon || "🎯"} ${linkedSg.title}`
          : `${linkedGoal.icon || "🎯"} ${linkedGoal.title}`;
      } else {
        els.detailGoalDisplay.textContent = t("detailGoalAdd");
      }
      els.detailGoalDisplay.classList.toggle("is-set", Boolean(linkedGoal));
    }

    // Progressive-disclosure visibility for optional rows + "+ Add" chips
    const hasDeadline = Boolean(task.deadline);
    const hasReminder = taskReminders.length > 0;
    const hasRecurrence = Boolean(task.recurrence);
    if (els.detailDeadlineCard) els.detailDeadlineCard.classList.toggle("hidden", !hasDeadline);
    if (els.detailReminderItem) els.detailReminderItem.classList.toggle("hidden", !hasReminder);
    if (els.detailRecurrenceItem) els.detailRecurrenceItem.classList.toggle("hidden", !hasRecurrence);
    if (els.detailAddDeadlineBtn) els.detailAddDeadlineBtn.classList.toggle("hidden", hasDeadline);
    if (els.detailAddReminderBtn) els.detailAddReminderBtn.classList.toggle("hidden", hasReminder);
    if (els.detailAddRepeatBtn) els.detailAddRepeatBtn.classList.toggle("hidden", hasRecurrence);
    if (els.detailAddPropsRow) {
      els.detailAddPropsRow.classList.toggle("hidden", hasDeadline && hasReminder && hasRecurrence);
    }

    // Progressive-disclosure quick strips
    for (const propKey of ["start", "end", "duration", "deadline"]) {
      const strip = $(`prop-quick-${propKey}`);
      const toggle = document.querySelector(`[data-toggle-quick="${propKey}"]`);
      const isOpen = state.openDetailQuickProp === propKey;
      if (strip) strip.classList.toggle("hidden", !isOpen);
      if (toggle) toggle.classList.toggle("open", isOpen);
    }

    // Deadline status indicator & warning
    const today = todayISO();
    let dlStatusText = "";
    let dlStatusCls = "";
    if (task.deadline && !task.completed) {
      if (endDate && endDate > task.deadline) {
        dlStatusText = t("deadlineExceedsWarning");
        dlStatusCls = "danger";
      } else if (task.deadline < today) {
        dlStatusText = t("deadlineOverdueDays", diffDaysISO(task.deadline, today));
        dlStatusCls = "danger";
      } else if (task.deadline === today) {
        dlStatusText = t("deadlineToday");
        dlStatusCls = "warn";
      } else {
        dlStatusText = t("deadlineDaysLeft", diffDaysISO(today, task.deadline));
        dlStatusCls = "ok";
      }
    }
    els.detailDeadlineStatus.textContent = dlStatusText;
    els.detailDeadlineStatus.className = "deadline-status-badge" + (dlStatusCls ? ` ${dlStatusCls}` : " hidden");
    els.detailDeadlineCard.classList.toggle("has-warning", dlStatusCls === "danger");

    // List display button (Fluent Select)
    if (els.detailListDisplay) {
      const currentLst = task.list_id ? getListById(task.list_id) : null;
      els.detailListDisplay.textContent = currentLst
        ? `${currentLst.icon || "☰"} ${currentLst.name}`
        : `🏠 ${t("defaultTasksOption")}`;
    }

    renderNoteArea(task);

    els.detailCreatedAt.textContent = I18n.formatCreated(task.created_at, state.lang);
  }

  function renderAll() {
    applyStaticI18n();
    applyThemeAndAccent();
    renderSidebar();
    renderHeader();
    renderDraftOptions();
    renderNlpPreview();
    renderTasks();
    renderSuggestions();
    renderDetailPanel();
    if (state.visionDetailGoalId) renderVisionDetailModal();
    syncMobileBottomNav();
    syncMobileFab();
    if (document.body.classList.contains("reflection-mode")) {
      window.dispatchEvent(new CustomEvent("localtodo:tasks-updated"));
      window.DiaryReviews?.onTasksMutated?.();
    }
    window.dispatchEvent(new CustomEvent("localtodo:state-rendered"));
  }

  function openMobileAddSheet() {
    if (!els.addTaskSection) return;
    closeMobileSidebar();
    closeAllPopovers();
    document.body.classList.add("mobile-add-open");
    els.addTaskSection.classList.remove("hidden");
    els.addTaskSection.classList.add("mobile-sheet-open");
    const bd = $("mobile-add-backdrop");
    if (bd) bd.classList.remove("hidden");
    if (els.addTaskOptions) els.addTaskOptions.classList.remove("hidden");
    if (els.addTaskInput) els.addTaskInput.placeholder = t("mobileAddPlaceholder");
    const mSubmit = $("btn-mobile-sheet-submit");
    if (mSubmit) mSubmit.disabled = !(els.addTaskInput && els.addTaskInput.value.trim());
    syncMobileFab();
    setTimeout(() => {
      if (els.addTaskInput) els.addTaskInput.focus();
    }, 60);
  }

  function closeMobileAddSheet() {
    document.body.classList.remove("mobile-add-open");
    if (!els.addTaskSection) return;
    const wasOpen = els.addTaskSection.classList.contains("mobile-sheet-open");
    els.addTaskSection.classList.remove("mobile-sheet-open");
    const bd = $("mobile-add-backdrop");
    if (bd) bd.classList.add("hidden");
    if (wasOpen) {
      const customList = getActiveCustomList();
      const isSpecial = state.activeView === "weekly-report" || state.activeView === "goals";
      const isArchivedCustom = Boolean(customList && customList.archived);
      const shouldHide = isSpecial || getViewMode() === "board" || isArchivedCustom || isCalendarTimeGridActive() || Boolean(state.searchQuery.trim());
      els.addTaskSection.classList.toggle("hidden", shouldHide);
    }
    syncMobileFab();
  }

  function openMobileMoreMenu() {
    const btn = $("btn-mobile-more");
    const menu = $("mobile-more-menu");
    if (!btn || !menu) return;
    const wasOpen = !menu.classList.contains("hidden");
    closeAllPopovers();
    if (wasOpen) return;

    menu.textContent = "";
    const addItem = (label, onClick, opts = {}) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "popover-item" + (opts.active ? " active" : "");
      item.setAttribute("role", "menuitem");
      if (opts.dot) {
        const dot = document.createElement("span");
        dot.style.cssText = "width:7px;height:7px;border-radius:50%;background:var(--accent);flex-shrink:0;";
        item.appendChild(dot);
      }
      const span = document.createElement("span");
      span.style.flex = "1";
      span.textContent = label;
      item.appendChild(span);
      if (opts.check) {
        const chk = document.createElement("span");
        chk.textContent = "✓";
        chk.style.color = "var(--accent-text)";
        item.appendChild(chk);
      }
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        menu.classList.add("hidden");
        btn.setAttribute("aria-expanded", "false");
        onClick(e);
      });
      menu.appendChild(item);
    };
    const addDivider = () => {
      const d = document.createElement("div");
      d.className = "popover-divider";
      menu.appendChild(d);
    };

    const compassLabel = window.innerWidth <= 768
      ? String(t("lcCompassBtnTitle") || "").replace(/\s*\([^)]*\)\s*$/, "")
      : t("lcCompassBtnTitle");
    addItem(`🧭 ${compassLabel}`, () => {
      const cBtn = $("btn-life-compass");
      if (window.LifeCanvas && typeof window.LifeCanvas.toggleCompassPopover === "function") {
        window.LifeCanvas.toggleCompassPopover(window.innerWidth <= 768 ? btn : (cBtn || btn));
      }
    });
    if (state.activeView === "goals" && (state.goalHorizon || "year") === "year") {
      addItem(`✨ ${t("lcStudioBtn")}`, () => {
        window.LifeCanvas?.openStudio?.(state.goalYear);
      });
    }
    addDivider();

    const isCalTG = isCalendarTimeGridActive();
    const isAnyCalView = isCalTG || (
      !state.searchQuery.trim() &&
      state.activeView !== "weekly-report" &&
      state.activeView !== "goals" &&
      getViewMode() === "calendar"
    );
    if (isAnyCalView) {
      addItem(`✨ ${t("aiParseBtnLabel")}`, () => openAiParseModalFlow());
      const hasExtCals = (state.externalCalendars || []).length > 0;
      addItem(
        hasExtCals ? t("calSyncBtn") : t("calNoExtHint"),
        () => {
          if (hasExtCals) syncAllExternalCalendars(btn);
          else {
            renderExternalCalendarsSettings();
            loadExternalCalendars();
            syncMobileSettingsAccordions("settings-sec-calendars-wrap");
            els.settingsModal.classList.remove("hidden");
          }
        }
      );
      addItem(t("toggleStepsBtn"), () => {
        state.showCalendarSteps = !state.showCalendarSteps;
        localStorage.setItem("localTodo.calSteps", String(state.showCalendarSteps));
        renderHeader();
        renderTasks();
      }, { check: state.showCalendarSteps });
      addItem(t("mobileCalFilterToggle"), () => {
        state.mobileCalFilterOpen = !state.mobileCalFilterOpen;
        if (!state.mobileCalFilterOpen && state.calListFilter) state.calListFilter = null;
        renderTasks();
      }, { check: Boolean(state.mobileCalFilterOpen || state.calListFilter) });
      addDivider();
    }

    if (state.activeView === "goals" && state.goalHorizon !== "year") {
      const colBtn = document.querySelector(".goals-collapse-all-btn");
      if (colBtn) {
        addItem(colBtn.textContent.trim() || t("goalCollapseAll"), () => colBtn.click());
        addDivider();
      }
    }

    if (els.btnViewMode && !els.btnViewMode.classList.contains("hidden")) {
      addItem(t("viewModeTitle"), () => {
        els.viewModeMenu.classList.remove("hidden");
        els.btnViewMode.setAttribute("aria-expanded", "true");
      });
    }
    if (els.btnSort && !els.btnSort.classList.contains("hidden")) {
      addItem(t("sortBtnTitle"), () => {
        els.sortMenu.classList.remove("hidden");
        els.btnSort.setAttribute("aria-expanded", "true");
      }, { dot: hasActiveViewControls() });
    }
    if (els.btnBgPicker && !els.btnBgPicker.classList.contains("hidden")) {
      addItem(t("mobileBgOption"), () => {
        els.bgPickerMenu.classList.remove("hidden");
        els.btnBgPicker.setAttribute("aria-expanded", "true");
      });
    }
    if (els.btnListOptions && !els.btnListOptions.classList.contains("hidden")) {
      addItem(els.btnListOptions.title || t("mobileMoreTitle"), () => {
        els.listOptionsMenu.classList.remove("hidden");
        els.btnListOptions.setAttribute("aria-expanded", "true");
      });
    }

    menu.classList.remove("hidden");
    btn.setAttribute("aria-expanded", "true");
  }

  function syncMobileFab() {
    const fab = $("mobile-fab");
    if (!fab) return;
    const fabIcon = $("mobile-fab-icon");
    const isReflect = document.body.classList.contains("reflection-mode");
    const sidebarOpen = Boolean(els.sidebar && els.sidebar.classList.contains("open"));
    const detailOpen = Boolean(els.detailPanel && !els.detailPanel.classList.contains("hidden"));
    const sugOpen = Boolean(els.suggestionsDrawer && !els.suggestionsDrawer.classList.contains("hidden"));
    const diaryDrawer = $("diary-review-drawer");
    const diaryDrawerOpen = Boolean(diaryDrawer && !diaryDrawer.classList.contains("hidden"));
    const addSheetOpen = Boolean(els.addTaskSection && els.addTaskSection.classList.contains("mobile-sheet-open"));
    const customList = getActiveCustomList();
    const isArchivedCustom = Boolean(customList && customList.archived);

    let mode = "task";
    let hidden = sidebarOpen || detailOpen || sugOpen || diaryDrawerOpen || addSheetOpen;

    if (!hidden) {
      if (isReflect) {
        const dState = window.DiaryShared && typeof window.DiaryShared.getState === "function" ? window.DiaryShared.getState() : null;
        if (dState && dState.reflectView === "daily") {
          mode = "note";
        } else {
          hidden = true;
        }
      } else if (
        state.searchQuery.trim() ||
        isArchivedCustom ||
        state.activeView === "weekly-report" ||
        (getViewMode() === "calendar" && state.calendarMode === "month")
      ) {
        hidden = true;
      } else if (state.activeView === "goals") {
        mode = "goal";
      } else {
        mode = "task";
      }
    }

    fab.classList.toggle("is-hidden", hidden);
    fab.dataset.fabMode = mode;
    const label = mode === "note" ? t("fabNewNote") : mode === "goal" ? t("fabNewGoal") : t("fabAddTask");
    fab.setAttribute("aria-label", label);
    fab.title = label;

    if (fabIcon) {
      if (mode === "note") {
        fabIcon.innerHTML = `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13.8 3.2l3 3L7.2 15.8 3.5 16.5l.7-3.7L13.8 3.2z"/><path d="M11.6 5.4l3 3"/></svg>`;
      } else {
        fabIcon.innerHTML = `<svg class="ui-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M10 4v12M4 10h12"/></svg>`;
      }
    }
  }

  function syncMobileBottomNav() {
    const nav = $("mobile-bottom-nav");
    if (!nav) return;
    const sidebarOpen = Boolean(els.sidebar && els.sidebar.classList.contains("open"));
    const isReflect = document.body.classList.contains("reflection-mode");
    let activeKey = "menu";
    if (sidebarOpen) {
      activeKey = "menu";
    } else if (isReflect) {
      activeKey = "reflect";
    } else if (state.activeView === "my-day" || state.activeView === "planned" || state.activeView === "tasks") {
      activeKey = state.activeView;
    }
    nav.querySelectorAll("[data-mobile-nav]").forEach((btn) => {
      const key = btn.dataset.mobileNav;
      const isActive = key === activeKey;
      btn.classList.toggle("active", isActive);
      if (isActive && key !== "menu") {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
      if (key === "menu") {
        btn.setAttribute("aria-expanded", String(sidebarOpen));
      }
    });
  }

  // View Switching & Popovers
  function selectView(view) {
    flushNorthStarSave();
    closeMobileAddSheet();
    state.activeView = view;
    state.calListFilter = null;
    state.searchQuery = "";
    els.searchInput.value = "";
    els.btnClearSearch.classList.add("hidden");
    state.suggestionsOpen = false;
    closeMobileSidebar();
    closeAllPopovers();
    renderAll();
    triggerViewTransition();
  }

  function openMobileSidebar() {
    closeMobileAddSheet();
    els.sidebar.classList.add("open");
    els.sidebarBackdrop.classList.remove("hidden");
    syncMobileBottomNav();
    syncMobileFab();
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove("open");
    els.sidebarBackdrop.classList.add("hidden");
    syncMobileBottomNav();
    syncMobileFab();
  }

  function closeFluentRecurrencePopover() {
    if (els.fluentRecurrencePopover) {
      els.fluentRecurrencePopover.classList.add("hidden");
      els.fluentRecurrencePopover.textContent = "";
    }
  }

  function openFluentRecurrencePopover(anchorEl, task) {
    if (!els.fluentRecurrencePopover || !anchorEl || !task) return;
    closeAllPopovers();

    const pop = els.fluentRecurrencePopover;
    pop.textContent = "";

    const title = document.createElement("div");
    title.className = "rec-pop-title";
    title.textContent = t("recurrenceQuickTitle");
    pop.appendChild(title);

    const presets = [
      { label: t("recurrencePresetDaily"), hint: "everyday", rule: { type: "daily", interval: 1, basis: "schedule" } },
      { label: t("recurrencePresetWeekdays"), hint: "weekdays", rule: { type: "weekdays", interval: 1, basis: "schedule" } },
      { label: t("recurrencePresetWeekly"), hint: "weekly", rule: { type: "weekly", interval: 1, basis: "schedule" } },
      { label: t("recurrencePresetMonthly"), hint: "monthly", rule: { type: "monthly", interval: 1, basis: "schedule" } },
      { label: t("recurrencePresetYearly"), hint: "yearly", rule: { type: "yearly", interval: 1, basis: "schedule" } }
    ];

    const applyRule = async (rule, computedStart = null, hasExplicitStart = false) => {
      const patch = { recurrence: rule };
      const currentEnd = getTaskEnd(task);
      const first = computedStart || NLP.computeFirstOccurrence(rule, todayISO());
      const clearMultiDaySpan = () => {
        if (task.duration_minutes && task.duration_minutes >= 1440 && task.start_date && currentEnd && currentEnd > task.start_date) {
          patch.duration_minutes = null;
        }
      };
      if (hasExplicitStart && computedStart) {
        patch.start_date = computedStart;
        patch.end_date = computedStart;
        clearMultiDaySpan();
      } else if (!currentEnd || (rule && rule.until && currentEnd >= rule.until && first && first <= rule.until)) {
        patch.start_date = first;
        patch.end_date = first;
        clearMultiDaySpan();
      }
      closeFluentRecurrencePopover();
      await updateTask(task.id, patch);
    };

    const listWrap = document.createElement("div");
    listWrap.className = "rec-preset-list";
    for (const p of presets) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isCur = Boolean(
        task.recurrence &&
        task.recurrence.type === p.rule.type &&
        (task.recurrence.interval || 1) === 1 &&
        (task.recurrence.basis || "schedule") === "schedule" &&
        !task.recurrence.weekdays &&
        !task.recurrence.start &&
        !task.recurrence.until
      );
      btn.className = "rec-preset-btn" + (isCur ? " active" : "");

      const lSpan = document.createElement("span");
      lSpan.textContent = p.label;
      const hSpan = document.createElement("span");
      hSpan.className = "rec-preset-hint";
      hSpan.textContent = p.hint;
      btn.append(lSpan, hSpan);
      btn.addEventListener("click", () => applyRule(p.rule));
      listWrap.appendChild(btn);
    }
    pop.appendChild(listWrap);

    const div = document.createElement("div");
    div.className = "rec-custom-divider";
    pop.appendChild(div);

    const cTitle = document.createElement("div");
    cTitle.className = "rec-pop-title";
    cTitle.textContent = t("recurrenceCustomLabel");
    pop.appendChild(cTitle);

    const row = document.createElement("div");
    row.className = "rec-custom-row";
    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "rec-custom-input";
    inp.placeholder = t("recurrenceCustomPlaceholder");
    inp.value = (task.recurrence && task.recurrence.text) ? task.recurrence.text : "";

    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = "rec-custom-apply";
    applyBtn.textContent = t("recurrenceApplyBtn");
    applyBtn.disabled = true;

    row.append(inp, applyBtn);
    pop.appendChild(row);

    const preview = document.createElement("div");
    preview.className = "rec-custom-preview";
    pop.appendChild(preview);

    let lastParsed = null;
    const validateCustom = () => {
      const raw = inp.value.trim();
      if (!raw) {
        lastParsed = null;
        applyBtn.disabled = true;
        preview.textContent = "";
        preview.className = "rec-custom-preview";
        return;
      }
      const res = NLP.parseRecurrenceText(raw, todayISO());
      if (res && res.rule) {
        lastParsed = { ...res, rule: { ...res.rule, text: raw } };
        applyBtn.disabled = false;
        preview.textContent = `✓ ${NLP.formatRecurrence(res.rule, state.lang)} (${I18n.formatDueDate(res.startDate, state.lang)})`;
        preview.className = "rec-custom-preview valid";
      } else {
        lastParsed = null;
        applyBtn.disabled = true;
        preview.textContent = t("recurrenceInvalidMsg");
        preview.className = "rec-custom-preview invalid";
      }
    };

    inp.addEventListener("input", validateCustom);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && lastParsed) {
        e.preventDefault();
        applyRule(lastParsed.rule, lastParsed.startDate, Boolean(lastParsed.hasExplicitStart));
      } else if (e.key === "Escape") {
        closeFluentRecurrencePopover();
      }
    });
    applyBtn.addEventListener("click", () => {
      if (lastParsed) applyRule(lastParsed.rule, lastParsed.startDate, Boolean(lastParsed.hasExplicitStart));
    });

    pop.classList.remove("hidden");
    const rect = anchorEl.getBoundingClientRect();
    const popW = pop.offsetWidth || 288;
    const popH = pop.offsetHeight || 290;
    let left = Math.min(rect.right - popW, window.innerWidth - popW - 12);
    if (left < 12) left = 12;
    let top = rect.bottom + 6;
    if (top + popH > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popH - 6);
    }
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;

    validateCustom();
    setTimeout(() => inp.focus(), 20);
  }

  // Todoist-style Reminder Popover (Relative "Before task" + Absolute "Date & time")
  function closeFluentReminderPopover() {
    if (els.fluentReminderPopover) {
      els.fluentReminderPopover.classList.add("hidden");
      els.fluentReminderPopover.textContent = "";
    }
    state.reminderPopover = null;
  }

  function positionFluentReminderPopover(anchorEl) {
    const pop = els.fluentReminderPopover;
    if (!pop || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const popW = pop.offsetWidth || 300;
    const popH = pop.offsetHeight || 340;
    let left = Math.min(rect.right - popW, window.innerWidth - popW - 10);
    if (left < 10) left = 10;
    let top = rect.bottom + 6;
    if (top + popH > window.innerHeight - 10 && rect.top - popH - 6 >= 10) {
      top = rect.top - popH - 6;
    }
    top = Math.max(10, Math.min(top, window.innerHeight - popH - 10));
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  async function saveTaskReminders(task, nextList) {
    const cleaned = sortAndDedupeReminders(nextList);
    const primary = computePrimaryRemindAt(task, cleaned);
    await updateTask(task.id, {
      reminders: cleaned.length ? cleaned : null,
      remind_at: primary
    });
  }

  function openFluentReminderPopover(anchorEl, task, opts = {}) {
    if (!els.fluentReminderPopover || !anchorEl || !task) return;
    const sameOpen =
      state.reminderPopover &&
      state.reminderPopover.anchorEl === anchorEl &&
      !els.fluentReminderPopover.classList.contains("hidden");
    closeAllPopovers();
    if (sameOpen) return;

    const existingList = getTaskReminders(task);
    const editIndex = Number.isInteger(opts.editIndex) ? opts.editIndex : null;
    const editing = editIndex !== null ? existingList[editIndex] : null;
    const hasAnchorTime = Boolean(getTaskAnchorDate(task) && task.scheduled_time);
    const defaultTab = editing
      ? (editing.type === "relative" ? "before" : "datetime")
      : (hasAnchorTime ? "before" : "datetime");

    const today = todayISO();
    let initDate = getTaskAnchorDate(task) || today;
    let initTime = task.scheduled_time || "";
    if (editing && editing.type === "absolute" && editing.at) {
      const parts = String(editing.at).split("T");
      if (/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) initDate = parts[0];
      if (parts[1]) initTime = parts[1].slice(0, 5);
    }
    if (!initTime) {
      const nextHr = new Date(Date.now() + 3600000);
      initTime = `${String(nextHr.getHours()).padStart(2, "0")}:00`;
    }
    const baseDt = parseISODate(initDate || today);

    state.reminderPopover = {
      anchorEl,
      taskId: task.id,
      editIndex,
      tab: defaultTab,
      selectedDate: initDate,
      selectedTime: initTime,
      viewYear: baseDt.getFullYear(),
      viewMonth: baseDt.getMonth(),
      customNum: editing && editing.type === "relative" ? Math.max(1, editing.offset_minutes) : 15,
      customUnit: "m"
    };

    renderFluentReminderPopover();
    els.fluentReminderPopover.classList.remove("hidden");
    positionFluentReminderPopover(anchorEl);
  }

  function renderFluentReminderPopover() {
    const rp = state.reminderPopover;
    const pop = els.fluentReminderPopover;
    if (!rp || !pop) return;
    const task = getTaskById(rp.taskId);
    if (!task) {
      closeFluentReminderPopover();
      return;
    }

    const existingList = getTaskReminders(task);
    const editing = rp.editIndex !== null ? existingList[rp.editIndex] : null;
    const hasAnchorTime = Boolean(getTaskAnchorDate(task) && task.scheduled_time);
    const today = todayISO();

    const commitReminder = (newRem) => {
      const next = existingList.slice();
      if (rp.editIndex !== null && rp.editIndex >= 0 && rp.editIndex < next.length) {
        next[rp.editIndex] = { ...newRem, id: next[rp.editIndex].id || generateReminderId() };
      } else {
        next.push({ ...newRem, id: generateReminderId() });
      }
      closeFluentReminderPopover();
      saveTaskReminders(task, next);
    };

    pop.textContent = "";

    // Tabs (Before task / Date & time)
    const tabs = document.createElement("div");
    tabs.className = "rem-pop-tabs";
    for (const [key, label] of [["before", t("reminderTabBefore")], ["datetime", t("reminderTabDateTime")]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rem-pop-tab" + (rp.tab === key ? " active" : "");
      btn.textContent = label;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        rp.tab = key;
        renderFluentReminderPopover();
        positionFluentReminderPopover(rp.anchorEl);
      });
      tabs.appendChild(btn);
    }
    pop.appendChild(tabs);

    if (rp.tab === "before") {
      if (!hasAnchorTime) {
        const hint = document.createElement("div");
        hint.className = "rem-pop-hint-card";
        const hintText = document.createElement("div");
        hintText.textContent = t("reminderNeedsTimeHint");
        const setTimeBtn = document.createElement("button");
        setTimeBtn.type = "button";
        setTimeBtn.className = "rem-pop-hint-btn";
        setTimeBtn.textContent = t("reminderSetTimeBtn");
        setTimeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          closeFluentReminderPopover();
          state.detailWhenExpanded = true;
          renderDetailPanel();
          setTimeout(() => {
            if (els.detailTimeInput) {
              els.detailTimeInput.scrollIntoView({ behavior: "smooth", block: "center" });
              els.detailTimeInput.focus();
            }
          }, 80);
        });
        hint.append(hintText, setTimeBtn);
        pop.appendChild(hint);
        return;
      }

      const presetList = document.createElement("div");
      presetList.className = "rem-preset-list";
      for (const offset of REMINDER_PRESET_OFFSETS) {
        const isActive = editing
          ? (editing.type === "relative" && Number(editing.offset_minutes) === offset)
          : existingList.some((r) => r.type === "relative" && Number(r.offset_minutes) === offset);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rem-preset-btn" + (isActive ? " active" : "");
        const lSpan = document.createElement("span");
        lSpan.textContent = formatReminderOffset(offset);
        const tSpan = document.createElement("span");
        tSpan.className = "rem-preset-time";
        const previewISO = resolveSingleReminderAt(task, { type: "relative", offset_minutes: offset });
        tSpan.textContent = previewISO ? formatReminderDisplay(previewISO) : "";
        btn.append(lSpan, tSpan);
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          commitReminder({ type: "relative", offset_minutes: offset });
        });
        presetList.appendChild(btn);
      }
      pop.appendChild(presetList);

      // Custom offset row (number + unit pills + Add)
      const customBlock = document.createElement("div");
      customBlock.className = "rem-custom-block";
      const cLabel = document.createElement("div");
      cLabel.className = "rec-pop-title";
      cLabel.style.marginBottom = "0";
      cLabel.textContent = t("reminderCustomLabel");

      const cRow = document.createElement("div");
      cRow.className = "rem-custom-row";
      const numInp = document.createElement("input");
      numInp.type = "number";
      numInp.min = "1";
      numInp.max = "43200";
      numInp.className = "rem-custom-num";
      numInp.value = String(rp.customNum || 15);
      numInp.addEventListener("click", (e) => e.stopPropagation());
      numInp.addEventListener("input", () => {
        rp.customNum = Math.max(1, parseInt(numInp.value, 10) || 1);
      });

      const unitPills = document.createElement("div");
      unitPills.className = "rem-unit-pills";
      const units = [
        ["m", state.lang === "en" ? "m" : "p"],
        ["h", state.lang === "en" ? "h" : "g"],
        ["d", "d"]
      ];
      for (const [uk, uLabel] of units) {
        const up = document.createElement("button");
        up.type = "button";
        up.className = "rem-unit-pill" + (rp.customUnit === uk ? " active" : "");
        up.textContent = uLabel;
        up.addEventListener("click", (e) => {
          e.stopPropagation();
          rp.customUnit = uk;
          unitPills.querySelectorAll(".rem-unit-pill").forEach((el) => el.classList.remove("active"));
          up.classList.add("active");
        });
        unitPills.appendChild(up);
      }

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "rec-custom-apply";
      addBtn.textContent = editing ? t("doneBtn") : t("reminderCustomApply");
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const rawN = Math.max(1, parseInt(numInp.value, 10) || 1);
        const mult = rp.customUnit === "d" ? 1440 : rp.customUnit === "h" ? 60 : 1;
        const offset = Math.min(43200, rawN * mult);
        commitReminder({ type: "relative", offset_minutes: offset });
      });

      cRow.append(numInp, unitPills, addBtn);
      customBlock.append(cLabel, cRow);
      pop.appendChild(customBlock);
      return;
    }

    // Tab 2: Absolute Date & Time picker
    const quickRow = document.createElement("div");
    quickRow.className = "fdp-quick-row cols-4";
    for (const q of [
      { label: t("today"), date: today },
      { label: t("tomorrow"), date: addDaysISO(today, 1) },
      { label: t("nextWeek"), date: addDaysISO(today, 7) }
    ]) {
      const qb = document.createElement("button");
      qb.type = "button";
      qb.className = "fdp-quick-btn" + (rp.selectedDate === q.date ? " active" : "");
      qb.textContent = q.label;
      qb.addEventListener("click", (e) => {
        e.stopPropagation();
        rp.selectedDate = q.date;
        const dObj = parseISODate(q.date);
        rp.viewYear = dObj.getFullYear();
        rp.viewMonth = dObj.getMonth();
        renderFluentReminderPopover();
      });
      quickRow.appendChild(qb);
    }
    const plus1hBtn = document.createElement("button");
    plus1hBtn.type = "button";
    plus1hBtn.className = "fdp-quick-btn";
    plus1hBtn.textContent = t("inOneHour");
    plus1hBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const future = new Date(Date.now() + 3600000);
      commitReminder({ type: "absolute", at: formatLocalDateTimeISO(future) });
    });
    quickRow.appendChild(plus1hBtn);
    pop.appendChild(quickRow);

    const header = document.createElement("div");
    header.className = "fdp-header";
    const mTitle = document.createElement("div");
    mTitle.className = "fdp-month-title";
    mTitle.textContent = I18n.formatMonthYear(rp.viewYear, rp.viewMonth, state.lang);
    const navBtns = document.createElement("div");
    navBtns.className = "fdp-nav-btns";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "fdp-nav-btn";
    setTrustedSvg(prevBtn, "chevronLeft");
    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      rp.viewMonth -= 1;
      if (rp.viewMonth < 0) { rp.viewMonth = 11; rp.viewYear -= 1; }
      renderFluentReminderPopover();
    });
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "fdp-nav-btn";
    setTrustedSvg(nextBtn, "chevronRight");
    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      rp.viewMonth += 1;
      if (rp.viewMonth > 11) { rp.viewMonth = 0; rp.viewYear += 1; }
      renderFluentReminderPopover();
    });
    navBtns.append(prevBtn, nextBtn);
    header.append(mTitle, navBtns);
    pop.appendChild(header);

    const weekdaysRow = document.createElement("div");
    weekdaysRow.className = "fdp-weekdays";
    for (const wd of I18n.getWeekdaysShort(state.lang)) {
      const cell = document.createElement("div");
      cell.className = "fdp-weekday";
      cell.textContent = wd;
      weekdaysRow.appendChild(cell);
    }
    pop.appendChild(weekdaysRow);

    const grid = document.createElement("div");
    grid.className = "fdp-grid";
    const firstOfMonth = new Date(rp.viewYear, rp.viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(rp.viewYear, rp.viewMonth, 1 - startOffset);
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const cellISO = toISODate(cellDate);
      const cellBtn = document.createElement("button");
      cellBtn.type = "button";
      cellBtn.className = "fdp-day";
      if (cellDate.getMonth() !== rp.viewMonth) cellBtn.classList.add("other-month");
      if (cellISO === today) cellBtn.classList.add("is-today");
      if (rp.selectedDate === cellISO) cellBtn.classList.add("selected");
      cellBtn.textContent = String(cellDate.getDate());
      cellBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        rp.selectedDate = cellISO;
        rp.viewYear = cellDate.getFullYear();
        rp.viewMonth = cellDate.getMonth();
        renderFluentReminderPopover();
      });
      grid.appendChild(cellBtn);
    }
    pop.appendChild(grid);

    const timeRow = document.createElement("div");
    timeRow.className = "fdp-time-row";
    const tInputRow = document.createElement("div");
    tInputRow.className = "fdp-time-input-row";
    const tLbl = document.createElement("span");
    tLbl.className = "fdp-time-label";
    tLbl.textContent = t("reminderTimeLabel");
    const tInput = document.createElement("input");
    tInput.type = "time";
    tInput.className = "fdp-time-input";
    tInput.value = rp.selectedTime || "09:00";
    tInput.addEventListener("click", (e) => e.stopPropagation());
    tInput.addEventListener("change", () => {
      if (tInput.value) rp.selectedTime = tInput.value.slice(0, 5);
      timeRow.querySelectorAll(".fdp-time-chip").forEach((ch) => {
        ch.classList.toggle("active", ch.dataset.time === rp.selectedTime);
      });
    });
    tInputRow.append(tLbl, tInput);

    const presetsRow = document.createElement("div");
    presetsRow.className = "fdp-time-presets";
    for (const preset of ["09:00", "14:00", "18:00", "20:00"]) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "fdp-time-chip" + (rp.selectedTime === preset ? " active" : "");
      chip.dataset.time = preset;
      chip.textContent = preset;
      chip.addEventListener("click", (e) => {
        e.stopPropagation();
        rp.selectedTime = preset;
        tInput.value = preset;
        presetsRow.querySelectorAll(".fdp-time-chip").forEach((ch) => {
          ch.classList.toggle("active", ch.dataset.time === preset);
        });
      });
      presetsRow.appendChild(chip);
    }
    timeRow.append(tInputRow, presetsRow);
    pop.appendChild(timeRow);

    const footer = document.createElement("div");
    footer.className = "fdp-footer";
    if (editing) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "fdp-clear-btn";
      clearBtn.textContent = t("clearBtn");
      clearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const next = existingList.filter((_, i) => i !== rp.editIndex);
        closeFluentReminderPopover();
        saveTaskReminders(task, next);
      });
      footer.appendChild(clearBtn);
    } else {
      const spacer = document.createElement("span");
      footer.appendChild(spacer);
    }
    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = "fdp-apply-btn";
    applyBtn.textContent = editing ? t("doneBtn") : t("reminderCustomApply");
    applyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const datePart = rp.selectedDate || today;
      const timePart = (rp.selectedTime || "09:00").slice(0, 5);
      commitReminder({ type: "absolute", at: `${datePart}T${timePart}` });
    });
    footer.appendChild(applyBtn);
    pop.appendChild(footer);
  }

  function closeAllPopovers() {
    const isVisible = (el) => Boolean(el && !el.classList.contains("hidden"));
    const trackedEls = [
      els.viewModeMenu,
      els.sortMenu,
      els.bgPickerMenu,
      els.listOptionsMenu,
      $("cal-mode-menu"),
      $("cal-more-menu"),
      $("goals-horizon-menu"),
      $("mobile-more-menu"),
      els.contextMenu,
      els.sidebarListPopover,
      $("fluent-select-popover"),
      $("fluent-date-popover"),
      $("fluent-recurrence-popover"),
      $("fluent-reminder-popover"),
      $("nlp-hash-autocomplete"),
      $("life-compass-popover")
    ];
    let closedAny = trackedEls.some(isVisible);
    if (document.querySelector(".diary-portal-popover:not(.hidden), .triage-action-popover:not(.hidden), .mit-picker-popover:not(.hidden), .mit-slot-switch-popover:not(.hidden), .mit-replace-popover:not(.hidden), .cal-quick-add-popover:not(.hidden), .tg-quick-create-popover:not(.hidden)")) {
      closedAny = true;
    }

    els.viewModeMenu.classList.add("hidden");
    els.sortMenu.classList.add("hidden");
    els.bgPickerMenu.classList.add("hidden");
    els.listOptionsMenu.classList.add("hidden");
    const calModeMenu = $("cal-mode-menu");
    const calModeBtn = $("btn-cal-mode-dropdown");
    if (calModeMenu) calModeMenu.classList.add("hidden");
    if (calModeBtn) calModeBtn.setAttribute("aria-expanded", "false");
    const calMoreMenu = $("cal-more-menu");
    const calMoreBtn = $("btn-cal-more");
    if (calMoreMenu) calMoreMenu.classList.add("hidden");
    if (calMoreBtn) calMoreBtn.setAttribute("aria-expanded", "false");
    const goalsHMenu = $("goals-horizon-menu");
    const goalsHBtn = $("btn-goals-horizon-dropdown");
    if (goalsHMenu) goalsHMenu.classList.add("hidden");
    if (goalsHBtn) goalsHBtn.setAttribute("aria-expanded", "false");
    const mMoreMenu = $("mobile-more-menu");
    const mMoreBtn = $("btn-mobile-more");
    if (mMoreMenu) mMoreMenu.classList.add("hidden");
    if (mMoreBtn) mMoreBtn.setAttribute("aria-expanded", "false");
    els.contextMenu.classList.add("hidden");
    els.sidebarListPopover.classList.add("hidden");
    state.sidebarPopoverListId = null;
    closeFluentDatePicker();
    closeFluentSelectPopover();
    closeFluentRecurrencePopover();
    closeFluentReminderPopover();
    closeHashAutocomplete();
    closeCalendarQuickAddPopover();
    closeMitPopover();
    if (window.LifeCanvas && typeof window.LifeCanvas.closeCompassPopover === "function") {
      window.LifeCanvas.closeCompassPopover();
    }
    return closedAny;
  }

  function selectTask(taskId) {
    const nextId = state.selectedTaskId === taskId ? null : taskId;
    const changed = nextId !== state.selectedTaskId;
    state.selectedTaskId = nextId;
    if (changed) {
      state.openDetailQuickProp = null;
      state.detailWhenExpanded = false;
      state.notePreviewMode = false;
      state.pendingStepDeadline = null;
      if (els.addStepDeadlineBtn) {
        els.addStepDeadlineBtn.classList.remove("has-date");
        els.addStepDeadlineBtn.title = t("stepDeadlineTitle");
      }
      if (els.aiStepsPreview) {
        els.aiStepsPreview.classList.add("hidden");
        els.aiStepsPreview.textContent = "";
      }
    }
    if (nextId !== null && state.suggestionsOpen) {
      state.suggestionsOpen = false;
      renderHeader();
      renderSuggestions();
    }
    renderTasks();
    renderDetailPanel();
    if (changed && els.detailBody) {
      els.detailBody.scrollTop = 0;
    }
    window.dispatchEvent(new CustomEvent("localtodo:task-selected", { detail: { taskId: state.selectedTaskId } }));
  }

  // Mutations
  async function loadBootstrap() {
    try {
      const data = await apiRequest("/api/bootstrap");
      state.folders = data.folders || [];
      state.lists = data.lists || [];
      state.tasks = data.tasks || [];
      state.goals = data.goals || [];
      const fetchedVisions = data.year_visions || {};
      if (state.pendingNorthStarSave) {
        const p = state.pendingNorthStarSave;
        fetchedVisions[String(p.year)] = {
          ...(fetchedVisions[String(p.year)] || {}),
          year: p.year,
          north_star: p.north_star,
          subtitle: p.subtitle,
          exists: Boolean((p.north_star || "").trim() || (p.subtitle || "").trim())
        };
      }
      state.yearVisions = fetchedVisions;
      state.coachingPrompts = (data.coaching_prompts && typeof data.coaching_prompts === "object") ? data.coaching_prompts : {};
      state.wheelReviews = data.wheel_reviews || [];
      state.lifeAreas = data.life_areas || [];
      state.externalCalendars = data.external_calendars || [];
      state.viewPrefs = data.view_prefs || {};
      state.viewSettings = data.view_settings || state.viewSettings || {};
      state.hasUnsplashKey = Boolean(data.has_unsplash_key);
      state.diaryMeta = data.diary_meta || null;
      try {
        localStorage.setItem("localTodo.viewSettings", JSON.stringify(state.viewSettings));
      } catch (_) {}
      renderAll();
      window.dispatchEvent(new CustomEvent("localtodo:bootstrap", { detail: data }));
      loadAiConfig();
      setTimeout(checkDueReminders, 1200);
    } catch (err) {
      showToast(t("loadErrorToast", err.message), true);
    }
  }

  async function createFolder(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const created = await apiRequest("/api/folders", {
        method: "POST",
        body: JSON.stringify({ name: trimmed })
      });
      state.folders.push(created);
      els.newFolderInput.value = "";
      els.newFolderForm.classList.add("hidden");
      renderSidebar();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function updateFolder(folderId, patch) {
    try {
      const updated = await apiRequest(`/api/folders/${folderId}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      const idx = state.folders.findIndex((f) => f.id === folderId);
      if (idx !== -1) state.folders[idx] = updated;
      renderSidebar();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function deleteFolder(folderId) {
    const folder = state.folders.find((f) => f.id === folderId);
    if (!folder) return;
    if (!window.confirm(t("deleteFolderConfirm", folder.name))) return;
    try {
      await apiRequest(`/api/folders/${folderId}`, { method: "DELETE" });
      state.folders = state.folders.filter((f) => f.id !== folderId);
      state.lists = state.lists.map((l) => (l.folder_id === folderId ? { ...l, folder_id: null } : l));
      renderAll();
      showToast(t("deletedFolderToast", folder.name));
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function createList(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const nextTheme = LIST_THEMES[state.lists.length % LIST_THEMES.length].id;
      const created = await apiRequest("/api/lists", {
        method: "POST",
        body: JSON.stringify({ name: trimmed, icon: "☰", theme: nextTheme })
      });
      state.lists.push(created);
      els.newListInput.value = "";
      selectView(`list:${created.id}`);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function updateList(listId, patch) {
    try {
      const updated = await apiRequest(`/api/lists/${listId}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      const idx = state.lists.findIndex((l) => l.id === listId);
      if (idx !== -1) state.lists[idx] = updated;
      renderAll();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function toggleArchiveList(listId, shouldArchive) {
    const lst = getListById(listId);
    if (!lst) return;
    const prevArchived = Boolean(lst.archived);
    if (prevArchived === Boolean(shouldArchive)) return;
    try {
      const updated = await apiRequest(`/api/lists/${listId}`, {
        method: "PATCH",
        body: JSON.stringify({ archived: Boolean(shouldArchive) })
      });
      const idx = state.lists.findIndex((l) => l.id === listId);
      if (idx !== -1) state.lists[idx] = updated;
      if (shouldArchive && state.activeView === `list:${listId}`) {
        state.activeView = "my-day";
        state.selectedTaskId = null;
      }
      renderAll();
      showToast(
        shouldArchive ? t("archivedListToast", updated.name) : t("unarchivedListToast", updated.name),
        false,
        {
          label: t("undoBtn"),
          durationMs: 6000,
          onAction: () => toggleArchiveList(listId, prevArchived)
        }
      );
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function deleteList(listId) {
    const lst = getListById(listId);
    if (!lst) return;
    if (!window.confirm(t("deleteListConfirm", lst.name))) return;
    try {
      await apiRequest(`/api/lists/${listId}`, { method: "DELETE" });
      state.lists = state.lists.filter((l) => l.id !== listId);
      state.tasks = state.tasks.filter((task) => task.list_id !== listId);
      if (state.viewSettings) delete state.viewSettings[`list:${listId}`];
      if (state.selectedTaskId && !getTaskById(state.selectedTaskId)) {
        state.selectedTaskId = null;
      }
      selectView("my-day");
      showToast(t("deletedListToast", lst.name));
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function createTaskWithSmartDefaults(rawInput, overrides = {}) {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    const today = todayISO();
    const parsed = (state.nlpEnabled && !overrides.skipNlp)
      ? NLP.parse(trimmed, { lists: getActiveLists(), todayISO: today, ignoredSpans: state.nlpIgnoredSpans })
      : {
          cleanTitle: trimmed,
          startDate: null,
          endDate: null,
          deadline: null,
          remindAt: null,
          recurrence: null,
          durationMinutes: null,
          important: false,
          myDay: false,
          status: null,
          priority: null,
          listId: undefined
        };

    const viewListId = document.body.classList.contains("reflection-mode")
      ? null
      : (state.activeView.startsWith("list:") ? state.activeView.slice(5) : null);
    const resolvedListId =
      overrides.list_id !== undefined
        ? overrides.list_id
        : parsed.listId !== undefined
          ? parsed.listId
          : viewListId;

    const resolvedDuration = overrides.duration_minutes !== undefined
      ? overrides.duration_minutes
      : (state.draft.durationMinutes || parsed.durationMinutes || null);

    let resolvedStart = overrides.start_date !== undefined ? overrides.start_date : parsed.startDate;
    let resolvedEnd = overrides.end_date !== undefined
      ? overrides.end_date
      : (state.draft.dueDate || parsed.endDate || (state.activeView === "planned" && !state.draft.deadline && !parsed.deadline ? today : null));

    if (!resolvedStart && resolvedEnd && resolvedDuration && resolvedDuration >= 1440) {
      const days = Math.max(1, Math.round(resolvedDuration / 1440));
      resolvedStart = addDaysISO(resolvedEnd, -(days - 1));
    }

    const resolvedDeadline = overrides.deadline !== undefined
      ? overrides.deadline
      : (state.draft.deadline || parsed.deadline || null);

    const resolvedImportant = overrides.important !== undefined
      ? overrides.important
      : (state.draft.important || parsed.important || state.activeView === "important");

    const isFutureRecurring = Boolean(parsed.recurrence && parsed.startDate && parsed.startDate > today);
    const resolvedMyDay = overrides.my_day_date !== undefined
      ? overrides.my_day_date
      : ((state.draft.myDay || parsed.myDay || (state.activeView === "my-day" && !isFutureRecurring)) ? today : null);

    const resolvedStatus = overrides.status || parsed.status || "todo";
    const resolvedPriority =
      overrides.priority ||
      (state.draft.priority && state.draft.priority !== "none" ? state.draft.priority : null) ||
      parsed.priority ||
      "none";

    const resolvedScheduledTime = overrides.scheduled_time !== undefined
      ? overrides.scheduled_time
      : (parsed.time || null);

    let resolvedReminders = overrides.reminders !== undefined ? overrides.reminders : null;
    let resolvedRemindAt = overrides.remind_at !== undefined ? overrides.remind_at : null;
    if (overrides.reminders === undefined && overrides.remind_at === undefined && resolvedScheduledTime && (resolvedStart || resolvedEnd)) {
      const defPref = state.defaultReminderOffset;
      if (defPref !== "off") {
        const offsetMin = Math.max(0, parseInt(defPref, 10) || 0);
        resolvedReminders = [{ id: generateReminderId(), type: "relative", offset_minutes: offsetMin }];
        resolvedRemindAt = computePrimaryRemindAt(
          { start_date: resolvedStart, end_date: resolvedEnd, deadline: resolvedDeadline, scheduled_time: resolvedScheduledTime },
          resolvedReminders
        );
      }
    } else if (resolvedReminders === null && resolvedRemindAt === null && parsed.remindAt && state.defaultReminderOffset !== "off") {
      resolvedRemindAt = parsed.remindAt;
    }

    const resolvedRecurrence = overrides.recurrence !== undefined
      ? overrides.recurrence
      : (parsed.recurrence || null);

    const payload = {
      title: parsed.cleanTitle || trimmed,
      list_id: resolvedListId,
      goal_id: overrides.goal_id !== undefined ? overrides.goal_id : null,
      sub_goal_id: overrides.sub_goal_id !== undefined ? overrides.sub_goal_id : null,
      important: resolvedImportant,
      my_day_date: resolvedMyDay,
      start_date: resolvedStart,
      end_date: resolvedEnd,
      deadline: resolvedDeadline,
      remind_at: resolvedRemindAt,
      reminders: resolvedReminders,
      scheduled_time: resolvedScheduledTime,
      duration_minutes: resolvedDuration,
      recurrence: resolvedRecurrence,
      status: resolvedStatus,
      priority: resolvedPriority,
      mit_date: overrides.mit_date !== undefined ? overrides.mit_date : null,
      mit_rank: overrides.mit_rank !== undefined ? overrides.mit_rank : null
    };

    try {
      const created = await apiRequest("/api/tasks", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      state.justCreatedTaskId = created.id;
      setTimeout(() => {
        if (state.justCreatedTaskId === created.id) state.justCreatedTaskId = null;
      }, 400);
      syncLocalMitSlotConflict(created);
      state.tasks.unshift(created);
      renderAll();
      return created;
    } catch (err) {
      showToast(err.message, true);
      return null;
    }
  }

  async function createTaskFromInput() {
    const val = els.addTaskInput.value;
    if (!val.trim()) return;
    const created = await createTaskWithSmartDefaults(val);
    if (created) {
      els.addTaskInput.value = "";
      state.nlpIgnoredSpans = [];
      renderNlpHighlightBackdrop("", []);
      closeHashAutocomplete();
      els.btnAddTaskSubmit.classList.add("hidden");
      const mSubmit = $("btn-mobile-sheet-submit");
      if (mSubmit) mSubmit.disabled = true;
      state.draft = { myDay: false, important: false, dueDate: null, deadline: null, durationMinutes: null, priority: "none" };
      closeMobileAddSheet();
      renderAll();
    }
  }

  async function updateTask(taskId, patch) {
    try {
      const updated = await apiRequest(`/api/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      upsertTaskInState(updated);
      renderAll();
      return updated;
    } catch (err) {
      showToast(err.message, true);
      return null;
    }
  }

  async function completeRecurringTask(task) {
    try {
      const res = await apiRequest(`/api/tasks/${task.id}/complete-recurring`, {
        method: "POST",
        body: JSON.stringify({ today: todayISO() })
      });
      if (res && res.task) {
        upsertTaskInState(res.task);
        if (res.sub_goal) upsertSubGoalInState(res.sub_goal);
        renderAll();
      }
      const msg = res.advanced && res.next_date
        ? t("recurringAdvancedToast", I18n.formatDueDate(res.next_date, state.lang))
        : t("recurringEndedToast");
      showToast(msg, false, {
        label: t("undoBtn"),
        durationMs: 6000,
        onClick: async () => {
          try {
            const restored = await apiRequest(`/api/tasks/${task.id}/restore-recurring`, {
              method: "POST",
              body: JSON.stringify(res.previous || {})
            });
            upsertTaskInState(restored);
            if (res.previous && res.previous.auto_checkin_sub_goal_id && res.previous.auto_checkin_date) {
              removeSubGoalCheckinLocally(res.previous.auto_checkin_sub_goal_id, res.previous.auto_checkin_date);
            }
            renderAll();
            showToast(t("recurringRestoredToast"));
          } catch (err) {
            showToast(err.message, true);
          }
        }
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function completeTaskForever(task, checkboxEl = null) {
    if (!task || state.completingTaskIds.has(task.id)) return;
    playCompleteSound();
    if (checkboxEl) {
      state.completingTaskIds.add(task.id);
      checkboxEl.classList.add("checked", "anim-complete-pop");
      const container = checkboxEl.closest(".task-row, .board-card");
      if (container) container.classList.add("anim-completing", "completed");
      await new Promise((resolve) => setTimeout(resolve, 260));
      state.completingTaskIds.delete(task.id);
    }
    try {
      const res = await apiRequest(`/api/tasks/${task.id}/complete-forever`, {
        method: "POST",
        body: JSON.stringify({ today: todayISO() })
      });
      if (res && res.task) {
        upsertTaskInState(res.task);
        if (res.sub_goal) upsertSubGoalInState(res.sub_goal);
        renderAll();
      }
      showToast(t("recurringCompletedForeverToast"), false, {
        label: t("undoBtn"),
        durationMs: 6000,
        onClick: async () => {
          try {
            const restored = await apiRequest(`/api/tasks/${task.id}/restore-recurring`, {
              method: "POST",
              body: JSON.stringify(res.previous || {})
            });
            upsertTaskInState(restored);
            if (res.previous && res.previous.auto_checkin_sub_goal_id && res.previous.auto_checkin_date) {
              removeSubGoalCheckinLocally(res.previous.auto_checkin_sub_goal_id, res.previous.auto_checkin_date);
            }
            renderAll();
            showToast(t("recurringRestoredToast"));
          } catch (err) {
            showToast(err.message, true);
          }
        }
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function toggleTaskCompleted(task, checkboxEl = null) {
    if (state.completingTaskIds.has(task.id)) return;
    const next = !task.completed;
    if (next) {
      playCompleteSound();
      if (checkboxEl) {
        state.completingTaskIds.add(task.id);
        checkboxEl.classList.add("checked", "anim-complete-pop");
        const container = checkboxEl.closest(".task-row, .board-card, .tg-event-block, .mit-slot-card");
        if (container) container.classList.add("anim-completing", "completed");
        await new Promise((resolve) => setTimeout(resolve, 260));
        state.completingTaskIds.delete(task.id);
      }
      if (task.recurrence) {
        await completeRecurringTask(task);
        return;
      }
    }
    await updateTask(task.id, { completed: next });
  }

  async function toggleTaskImportant(task) {
    const nextImportant = !task.important;
    if (nextImportant) {
      state.justStarredTaskId = task.id;
      setTimeout(() => {
        if (state.justStarredTaskId === task.id) state.justStarredTaskId = null;
      }, 360);
    }
    await updateTask(task.id, { important: nextImportant });
  }

  async function deleteTask(taskId) {
    const task = getTaskById(taskId);
    if (!task) return;
    try {
      await apiRequest(`/api/tasks/${taskId}`, { method: "DELETE" });
      state.tasks = state.tasks.filter((taskItem) => taskItem.id !== taskId);
      if (state.selectedTaskId === taskId) state.selectedTaskId = null;
      renderAll();
      showToast(t("deletedTaskToast"));
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function absorbTaskAsStep(sourceTaskId, targetTaskId) {
    if (!sourceTaskId || !targetTaskId || sourceTaskId === targetTaskId) return;
    const srcTask = getTaskById(sourceTaskId);
    const dstTask = getTaskById(targetTaskId);
    if (!srcTask || !dstTask) return;
    try {
      const res = await apiRequest(`/api/tasks/${targetTaskId}/absorb-task`, {
        method: "POST",
        body: JSON.stringify({ source_task_id: sourceTaskId })
      });
      state.tasks = state.tasks.filter((item) => item.id !== sourceTaskId);
      if (res && res.task) upsertTaskInState(res.task);
      if (state.selectedTaskId === sourceTaskId) state.selectedTaskId = targetTaskId;
      playStepCompleteSound();
      renderAll();
      showToast(t("absorbedTaskToast", srcTask.title, dstTask.title));
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function renderNetworkInfo() {
    if (!els.tsStatusBadge || !els.tsUrlRow) return;
    const info = state.networkInfo;
    if (!info) {
      els.tsStatusBadge.textContent = "...";
      els.tsStatusBadge.className = "ts-status-pill offline";
      els.tsUrlRow.classList.add("hidden");
      if (els.tsModeNote) els.tsModeNote.textContent = "";
      return;
    }

    if (info.tailscale_running && info.tailscale_url) {
      els.tsStatusBadge.textContent = `● ${t("tsStatusConnected")}`;
      els.tsStatusBadge.className = "ts-status-pill connected";
      els.tsUrlCode.textContent = info.tailscale_url;
      els.tsUrlRow.classList.remove("hidden");
    } else if (info.tailscale_installed) {
      els.tsStatusBadge.textContent = `○ ${t("tsStatusNotRunning")}`;
      els.tsStatusBadge.className = "ts-status-pill offline";
      els.tsUrlRow.classList.add("hidden");
    } else {
      els.tsStatusBadge.textContent = `○ ${t("tsStatusNotInstalled")}`;
      els.tsStatusBadge.className = "ts-status-pill offline";
      els.tsUrlRow.classList.add("hidden");
    }

    if (els.tsModeNote) {
      els.tsModeNote.textContent = info.tailscale_only ? t("tsModeActive") : t("tsModeLocalOnly");
    }
  }

  async function loadNetworkInfo() {
    try {
      state.networkInfo = await apiRequest("/api/network-info");
      renderNetworkInfo();
    } catch (_) {}
  }

  function renderAiConfig() {
    if (!els.aiStatusBadge) return;
    const cfg = state.aiConfig;
    const cloud = isCloudMode();
    if (els.aiApiKeyInput) els.aiApiKeyInput.classList.toggle("hidden", cloud);
    if (els.btnSaveAiKey) els.btnSaveAiKey.classList.toggle("hidden", cloud);
    if (els.aiHintText) {
      els.aiHintText.textContent = cloud ? t("cloudSecretManagedAiHint") : t("aiHintText");
    }
    if (!cfg) {
      els.aiStatusBadge.textContent = "...";
      els.aiStatusBadge.className = "ts-status-pill offline";
      return;
    }
    if (cfg.configured) {
      const label = cloud
        ? t("cloudSecretManagedBadge")
        : (cfg.source === "env" ? t("aiStatusEnv") : t("aiStatusConfigured"));
      els.aiStatusBadge.textContent = `● ${label}`;
      els.aiStatusBadge.className = "ts-status-pill connected";
      if (els.aiKeyMasked) els.aiKeyMasked.textContent = cfg.key_masked || "";
    } else {
      els.aiStatusBadge.textContent = `○ ${t("aiStatusNotConfigured")}`;
      els.aiStatusBadge.className = "ts-status-pill offline";
      if (els.aiKeyMasked) els.aiKeyMasked.textContent = "";
    }
    if (els.aiModelSelect && cfg.model) {
      els.aiModelSelect.value = cfg.model;
      syncEnhancedSelect(els.aiModelSelect);
    }
    if (els.btnClearAiKey) {
      els.btnClearAiKey.classList.toggle("hidden", cloud || cfg.source !== "settings");
    }
  }

  async function loadAiConfig() {
    try {
      state.aiConfig = await apiRequest("/api/ai/config");
      renderAiConfig();
    } catch (_) {}
  }

  function renderUnsplashConfig() {
    if (!els.unsplashStatusBadge) return;
    const cloud = isCloudMode();
    if (els.unsplashKeyInput) els.unsplashKeyInput.classList.toggle("hidden", cloud);
    if (els.btnSaveUnsplashKey) els.btnSaveUnsplashKey.classList.toggle("hidden", cloud);
    if ($("unsplash-hint-text")) {
      $("unsplash-hint-text").textContent = cloud ? t("cloudSecretManagedUnsplashHint") : t("unsplashHintText");
    }
    if (state.hasUnsplashKey) {
      els.unsplashStatusBadge.textContent = cloud
        ? `● ${t("cloudSecretManagedBadge")}`
        : `● ${t("unsplashStatusConnected")}`;
      els.unsplashStatusBadge.className = "ts-status-pill connected";
    } else {
      els.unsplashStatusBadge.textContent = `○ ${t("unsplashStatusFree")}`;
      els.unsplashStatusBadge.className = "ts-status-pill offline";
    }
    if (els.btnClearUnsplashKey) {
      els.btnClearUnsplashKey.classList.toggle("hidden", cloud || !state.hasUnsplashKey);
    }
    renderGoalCoverProviderBadge();
  }

  function renderAiStepsPreview(taskId, stepsList) {
    const box = els.aiStepsPreview;
    if (!box) return;
    box.textContent = "";
    if (!stepsList || stepsList.length === 0) {
      box.classList.add("hidden");
      return;
    }
    const checkInputs = [];
    for (const st of stepsList) {
      const lbl = document.createElement("label");
      lbl.className = "ai-step-cand";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = true;
      const txt = document.createElement("span");
      txt.textContent = st.title;
      lbl.append(cb, txt);
      if (st.deadline) {
        const dl = document.createElement("span");
        dl.className = "ai-step-cand-dl";
        dl.textContent = `⏳ ${I18n.formatDueDate(st.deadline, state.lang)}`;
        lbl.appendChild(dl);
      }
      checkInputs.push({ cb, step: st });
      box.appendChild(lbl);
    }

    const actions = document.createElement("div");
    actions.className = "ai-steps-preview-actions";
    const dismissBtn = document.createElement("button");
    dismissBtn.type = "button";
    dismissBtn.className = "secondary-btn ts-copy-btn";
    dismissBtn.textContent = t("aiStepsDismiss");
    dismissBtn.addEventListener("click", () => {
      box.classList.add("hidden");
      box.textContent = "";
    });

    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = "primary-btn ts-copy-btn";
    applyBtn.textContent = t("aiStepsApply");
    applyBtn.addEventListener("click", async () => {
      const selected = checkInputs.filter((x) => x.cb.checked).map((x) => x.step);
      if (selected.length === 0) return;
      applyBtn.disabled = true;
      let added = 0;
      for (const st of selected) {
        try {
          const created = await apiRequest(`/api/tasks/${taskId}/steps`, {
            method: "POST",
            body: JSON.stringify({ title: st.title, deadline: st.deadline || null })
          });
          const tgt = getTaskById(taskId);
          if (tgt) tgt.steps = [...(tgt.steps || []), created];
          added++;
        } catch (err) {
          showToast(err.message, true);
        }
      }
      box.classList.add("hidden");
      box.textContent = "";
      if (added > 0) {
        playStepCompleteSound();
        renderAll();
        showToast(t("aiStepsAddedToast", added));
      }
    });
    actions.append(dismissBtn, applyBtn);
    box.appendChild(actions);
    box.classList.remove("hidden");
  }

  function renderAiParsedTasks() {
    const listEl = els.aiParseResults;
    const footerEl = els.aiParseFooter;
    if (!listEl || !footerEl) return;
    listEl.textContent = "";
    const items = state.aiParsedTasks || [];
    if (items.length === 0) {
      listEl.classList.add("hidden");
      footerEl.classList.add("hidden");
      return;
    }

    const updateCreateBtnCount = () => {
      const n = items.filter((x) => x._selected !== false).length;
      if (els.btnAiParseCreate) {
        els.btnAiParseCreate.textContent = t("aiParseCreateBtn", n);
        els.btnAiParseCreate.disabled = n === 0;
      }
    };

    items.forEach((item) => {
      if (item._selected === undefined) item._selected = true;
      const card = document.createElement("label");
      card.className = "ai-parsed-card";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = item._selected;
      cb.addEventListener("change", () => {
        item._selected = cb.checked;
        updateCreateBtnCount();
      });

      const body = document.createElement("div");
      body.className = "ai-parsed-body";
      const titleEl = document.createElement("div");
      titleEl.className = "ai-parsed-title";
      titleEl.textContent = item.title;
      body.appendChild(titleEl);

      const meta = document.createElement("div");
      meta.className = "ai-parsed-meta";
      if (item.priority && item.priority !== "none") {
        const sp = document.createElement("span");
        sp.className = `meta-chip priority-${item.priority}`;
        sp.textContent = item.priority;
        meta.appendChild(sp);
      }
      if (item.list_id) {
        const lst = getListById(item.list_id);
        if (lst) {
          const sp = document.createElement("span");
          sp.className = "meta-chip";
          sp.textContent = `${lst.icon || "☰"} ${lst.name}`;
          meta.appendChild(sp);
        }
      }
      if (item.end_date || item.start_date) {
        const sp = document.createElement("span");
        sp.className = "meta-chip";
        setChipContent(sp, I18n.formatDateRange(item.start_date, item.end_date, state.lang), "calendar");
        meta.appendChild(sp);
      }
      if (item.deadline) {
        const sp = document.createElement("span");
        sp.className = "meta-chip deadline";
        sp.textContent = `⏳ ${I18n.formatDueDate(item.deadline, state.lang)}`;
        meta.appendChild(sp);
      }
      if (item.duration_minutes) {
        const sp = document.createElement("span");
        sp.className = "meta-chip duration";
        sp.textContent = `⏱ ${I18n.formatDuration(item.duration_minutes, state.lang)}`;
        meta.appendChild(sp);
      }
      if (meta.childElementCount > 0) body.appendChild(meta);

      if (item.steps && item.steps.length > 0) {
        const ul = document.createElement("ul");
        ul.className = "ai-parsed-steps";
        for (const st of item.steps) {
          const li = document.createElement("li");
          li.textContent = st;
          ul.appendChild(li);
        }
        body.appendChild(ul);
      }

      card.append(cb, body);
      listEl.appendChild(card);
    });

    listEl.classList.remove("hidden");
    footerEl.classList.remove("hidden");
    updateCreateBtnCount();
  }

  async function addStep(taskId, title, deadline = null) {
    const trimmed = title.trim();
    if (!trimmed) return;
    try {
      const step = await apiRequest(`/api/tasks/${taskId}/steps`, {
        method: "POST",
        body: JSON.stringify({ title: trimmed, deadline: deadline || null })
      });
      const task = getTaskById(taskId);
      if (task) task.steps = [...(task.steps || []), step];
      els.addStepInput.value = "";
      state.pendingStepDeadline = null;
      if (els.addStepDeadlineBtn) {
        els.addStepDeadlineBtn.classList.remove("has-date");
        els.addStepDeadlineBtn.title = t("stepDeadlineTitle");
      }
      renderAll();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function updateStep(step, patch) {
    try {
      const updated = await apiRequest(`/api/steps/${step.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      const task = getTaskById(step.task_id);
      if (task && task.steps) {
        task.steps = task.steps.map((s) => (s.id === updated.id ? updated : s));
      }
      renderAll();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function toggleStepCompleted(step) {
    const next = !step.completed;
    if (next) {
      playStepCompleteSound();
      state.justCompletedStepId = step.id;
      setTimeout(() => {
        if (state.justCompletedStepId === step.id) state.justCompletedStepId = null;
      }, 360);
    }
    await updateStep(step, { completed: next });
  }

  async function deleteStep(taskId, stepId) {
    try {
      await apiRequest(`/api/steps/${stepId}`, { method: "DELETE" });
      const task = getTaskById(taskId);
      if (task && task.steps) {
        task.steps = task.steps.filter((s) => s.id !== stepId);
      }
      renderAll();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // Detail Panel 2-way scheduling calculations
  async function applyStartDateChange(task, newStart) {
    const patch = { start_date: newStart };
    const oldEnd = getTaskEnd(task);
    if (newStart) {
      if (task.duration_minutes && task.duration_minutes >= 1440) {
        const days = Math.max(1, Math.round(task.duration_minutes / 1440));
        patch.end_date = addDaysISO(newStart, days - 1);
      } else if (oldEnd && newStart > oldEnd) {
        patch.end_date = newStart;
      }
    }
    await updateTask(task.id, patch);
  }

  async function applyEndDateChange(task, newEnd) {
    const patch = { end_date: newEnd };
    if (newEnd && task.start_date) {
      if (newEnd < task.start_date) {
        patch.start_date = newEnd;
        patch.duration_minutes = 1440;
      } else {
        const spanDays = diffDaysISO(task.start_date, newEnd) + 1;
        patch.duration_minutes = spanDays * 1440;
      }
    }
    await updateTask(task.id, patch);
  }

  async function applyDurationMinutesChange(task, newMinutes, unitOverride = null) {
    if (!newMinutes || newMinutes < 1) {
      await updateTask(task.id, { duration_minutes: null });
      return;
    }
    const patch = { duration_minutes: newMinutes };
    const unit = unitOverride || (newMinutes >= 1440 && newMinutes % 1440 === 0 ? "d" : "m");
    const endDate = getTaskEnd(task);

    if (unit === "d" || newMinutes >= 1440) {
      const days = Math.max(1, Math.round(newMinutes / 1440));
      if (task.start_date) {
        patch.end_date = addDaysISO(task.start_date, days - 1);
      } else if (endDate) {
        patch.start_date = addDaysISO(endDate, -(days - 1));
      }
    } else if (task.start_date && !endDate) {
      patch.end_date = task.start_date;
    }

    await updateTask(task.id, patch);
  }

  // Helper: SVG icons for Todoist-style compact context menu
  function makeCtxSvg(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");

    const add = (tag, attrs) => {
      const el = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      svg.appendChild(el);
    };

    if (name === "today") {
      add("rect", { x: "3", y: "4", width: "14", height: "13", rx: "2.5" });
      add("path", { d: "M3 8h14M7 2.5v3M13 2.5v3" });
      add("circle", { cx: "10", cy: "12.5", r: "1.6", fill: "currentColor", stroke: "none" });
    } else if (name === "tomorrow") {
      add("circle", { cx: "10", cy: "10", r: "3.2" });
      add("path", { d: "M10 3v1.6M10 15.4V17M3 10h1.6M15.4 10H17M5.1 5.1l1.1 1.1M13.8 13.8l1.1 1.1M14.9 5.1l-1.1 1.1M6.2 13.8l-1.1 1.1" });
    } else if (name === "weekend") {
      add("path", { d: "M4 11V8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" });
      add("path", { d: "M2.5 11a1.5 1.5 0 0 1 3 0v2.5h9V11a1.5 1.5 0 0 1 3 0v3.5H2.5zM4 14.5V16M16 14.5V16" });
    } else if (name === "nextweek") {
      add("rect", { x: "3", y: "4", width: "14", height: "13", rx: "2.5" });
      add("path", { d: "M3 8h14M7 2.5v3M13 2.5v3M8 12.5h4.5m-1.8-2 2 2-2 2" });
    } else if (name === "calendar") {
      add("rect", { x: "3", y: "4", width: "14", height: "13", rx: "2.5" });
      add("path", { d: "M3 8h14M7 2.5v3M13 2.5v3" });
    } else if (name === "flag") {
      add("path", { d: "M5 3v14M5 4h9.5l-2 3.5 2 3.5H5" });
    } else if (name === "flag-filled") {
      add("path", { d: "M5 3v14" });
      add("path", { d: "M5 4h9.5l-2 3.5 2 3.5H5", fill: "currentColor" });
    } else if (name === "deadline") {
      add("path", { d: "M6 3h8M6 17h8M7 3c0 3.2 3 4.8 3 7s-3 3.8-3 7M13 3c0 3.2-3 4.8-3 7s3 3.8 3 7" });
    } else if (name === "move") {
      add("path", { d: "M3.5 6a1.5 1.5 0 0 1 1.5-1.5h4l1.5 2h4.5A1.5 1.5 0 0 1 16.5 8v6.5A1.5 1.5 0 0 1 15 16H5a1.5 1.5 0 0 1-1.5-1.5z" });
    } else if (name === "trash") {
      add("path", { d: "M4 6h12M8 6V4h4v2M6 6l.7 10a1.5 1.5 0 0 0 1.5 1.4h3.6a1.5 1.5 0 0 0 1.5-1.4L14 6" });
    } else if (name === "sun") {
      add("circle", { cx: "10", cy: "10", r: "3.3" });
      add("path", { d: "M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3" });
    } else if (name === "star") {
      add("path", { d: "M10 2.8l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8l5-.7z" });
    } else if (name === "star-filled") {
      add("path", { d: "M10 2.8l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8l5-.7z", fill: "currentColor" });
    } else if (name === "chevron") {
      add("path", { d: "M7.5 5l5 5-5 5" });
    } else if (name === "clear") {
      add("path", { d: "M6 6l8 8M14 6l-8 8" });
    }
    return svg;
  }

  function makeVirtualAnchor(rect) {
    const snap = {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height
    };
    return { getBoundingClientRect: () => snap };
  }

  // Todoist-style Bulk Overdue Reschedule Popover
  function openReschedulePopover(anchorEl, tasks) {
    if (!anchorEl || !tasks || !tasks.length) return;
    closeAllPopovers();
    const today = todayISO();
    const tomorrow = addDaysISO(today, 1);
    const weekend = getThisWeekendISO(today);
    const nextWeek = getNextWeekISO(today);

    const menu = els.contextMenu;
    menu.textContent = "";
    menu.classList.add("ctx-compact", "ctx-reschedule-pop");

    const title = document.createElement("div");
    title.className = "ctx-section-label";
    title.textContent = t("ctxRescheduleTitle");
    menu.appendChild(title);

    const options = [
      { icon: "today", cls: "today", label: t("today"), date: today, sub: formatCompactWeekdayDate(today) },
      { icon: "tomorrow", cls: "tomorrow", label: t("tomorrow"), date: tomorrow, sub: formatCompactWeekdayDate(tomorrow) },
      { icon: "weekend", cls: "weekend", label: t("ctxThisWeekend"), date: weekend, sub: formatCompactWeekdayDate(weekend) },
      { icon: "nextweek", cls: "nextweek", label: t("nextWeek"), date: nextWeek, sub: formatCompactWeekdayDate(nextWeek) }
    ];

    for (const opt of options) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "popover-item ctx-reschedule-item";

      const ic = document.createElement("span");
      ic.className = `ctx-reschedule-icon ${opt.cls}`;
      ic.appendChild(makeCtxSvg(opt.icon));

      const lbl = document.createElement("span");
      lbl.className = "ctx-reschedule-text";
      lbl.textContent = opt.label;

      const sub = document.createElement("span");
      sub.className = "ctx-reschedule-sub";
      sub.textContent = opt.sub;

      btn.append(ic, lbl, sub);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        rescheduleTasksBatch(tasks, opt.date, opt.label);
      });
      menu.appendChild(btn);
    }

    const div = document.createElement("div");
    div.className = "popover-divider";
    menu.appendChild(div);

    const pickBtn = document.createElement("button");
    pickBtn.type = "button";
    pickBtn.className = "popover-item ctx-reschedule-item";
    const pickIc = document.createElement("span");
    pickIc.className = "ctx-reschedule-icon muted";
    pickIc.appendChild(makeCtxSvg("calendar"));
    const pickLbl = document.createElement("span");
    pickLbl.className = "ctx-reschedule-text";
    pickLbl.textContent = t("ctxPickDate");
    pickBtn.append(pickIc, pickLbl);
    pickBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const vAnchor = makeVirtualAnchor(anchorEl.getBoundingClientRect());
      closeAllPopovers();
      openFluentDatePicker(vAnchor, {
        value: tomorrow,
        onSelect: (chosenISO) => {
          if (chosenISO) {
            rescheduleTasksBatch(tasks, chosenISO, I18n.formatDueDate(chosenISO, state.lang));
          }
        }
      });
    });
    menu.appendChild(pickBtn);

    menu.classList.remove("hidden");
    const rect = anchorEl.getBoundingClientRect();
    const mRect = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.right - mRect.width, window.innerWidth - mRect.width - 10));
    let top = rect.bottom + 6;
    if (top + mRect.height > window.innerHeight - 10) {
      top = Math.max(8, rect.top - mRect.height - 6);
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }

  // Context Menu (Compact Todoist-inspired layout with quick strips + submenus)
  function openContextMenu(x, y, task) {
    closeAllPopovers();
    const today = todayISO();
    const tomorrow = addDaysISO(today, 1);
    const weekend = getThisWeekendISO(today);
    const nextWeek = getNextWeekISO(today);
    const ctxMembership = window.MyDay
      ? window.MyDay.getMyDayMembership(task, today, getMyDayHiddenSet(today))
      : { bucket: task.my_day_date === today ? "today" : null };
    const inMyDay = ctxMembership.bucket === "today" || ctxMembership.bucket === "mit";
    const currentEnd = getTaskEnd(task);
    const isOverdue = Boolean(!task.completed && ((currentEnd && currentEnd < today) || (task.start_date && task.start_date < today)));
    const curPrio = task.priority || "none";
    const curStatus = getTaskStatus(task);

    const menu = els.contextMenu;
    menu.textContent = "";
    menu.classList.add("ctx-compact");
    menu.classList.remove("ctx-reschedule-pop");

    const buildSubmenuController = () => {
      let activeSub = null;
      const closeAllSub = () => {
        menu.querySelectorAll(".ctx-has-sub.open").forEach((el) => el.classList.remove("open"));
        activeSub = null;
      };
      const positionSub = (wrap, sub) => {
        const useAccordion = window.innerWidth <= 560;
        sub.classList.toggle("accordion", useAccordion);
        sub.classList.remove("flip-left", "flip-up");
        if (useAccordion) return;
        const wRect = wrap.getBoundingClientRect();
        const sRect = sub.getBoundingClientRect();
        if (wRect.right + sRect.width + 8 > window.innerWidth) {
          sub.classList.add("flip-left");
        }
        if (wRect.top + sRect.height + 10 > window.innerHeight) {
          sub.classList.add("flip-up");
        }
      };
      return {
        open(wrap, sub) {
          if (activeSub && activeSub !== wrap) activeSub.classList.remove("open");
          wrap.classList.add("open");
          activeSub = wrap;
          positionSub(wrap, sub);
        },
        toggle(wrap, sub) {
          if (wrap.classList.contains("open")) {
            wrap.classList.remove("open");
            activeSub = null;
          } else {
            this.open(wrap, sub);
          }
        },
        closeAll: closeAllSub
      };
    };
    const subCtrl = buildSubmenuController();

    // 1. Schedule / Reschedule Quick Strip (Today / Tomorrow / Weekend / Next week / Date picker)
    const schedHead = document.createElement("div");
    schedHead.className = "ctx-strip-header";
    const schedLbl = document.createElement("span");
    schedLbl.className = "ctx-section-label";
    schedLbl.textContent = isOverdue ? t("ctxRescheduleLabel") : t("ctxScheduleLabel");
    schedHead.appendChild(schedLbl);

    const schedHeadActions = document.createElement("div");
    schedHeadActions.className = "ctx-strip-head-actions";
    if (currentEnd || task.start_date) {
      const plus1Btn = document.createElement("button");
      plus1Btn.type = "button";
      plus1Btn.className = "ctx-head-mini-btn";
      plus1Btn.textContent = "+1d";
      plus1Btn.title = t("ctxPostponeOneDay");
      plus1Btn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        const base = currentEnd || task.start_date || today;
        const nextIso = addDaysISO(base < today ? today : base, 1);
        rescheduleTasksBatch(task, nextIso, formatCompactWeekdayDate(nextIso), "plus1");
      });
      schedHeadActions.appendChild(plus1Btn);

      const clearDateBtn = document.createElement("button");
      clearDateBtn.type = "button";
      clearDateBtn.className = "ctx-head-mini-btn danger";
      clearDateBtn.title = t("ctxNoDate");
      clearDateBtn.setAttribute("aria-label", t("ctxNoDate"));
      clearDateBtn.appendChild(makeCtxSvg("clear"));
      clearDateBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        rescheduleTasksBatch(task, null, t("ctxNoDate"));
      });
      schedHeadActions.appendChild(clearDateBtn);
    }
    if (schedHeadActions.childNodes.length) schedHead.appendChild(schedHeadActions);
    menu.appendChild(schedHead);

    const schedRow = document.createElement("div");
    schedRow.className = "ctx-icon-row cols-5";
    const schedChoices = [
      { key: "today", icon: "today", cls: "today", label: t("today"), date: today },
      { key: "tomorrow", icon: "tomorrow", cls: "tomorrow", label: t("tomorrow"), date: tomorrow },
      { key: "weekend", icon: "weekend", cls: "weekend", label: t("ctxThisWeekend"), date: weekend },
      { key: "nextweek", icon: "nextweek", cls: "nextweek", label: t("nextWeek"), date: nextWeek }
    ];
    for (const ch of schedChoices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `ctx-icon-btn ${ch.cls}` + (currentEnd === ch.date ? " active" : "");
      btn.title = `${ch.label} (${formatCompactWeekdayDate(ch.date)})`;
      btn.setAttribute("aria-label", btn.title);
      btn.appendChild(makeCtxSvg(ch.icon));
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        rescheduleTasksBatch(task, ch.date, ch.label);
      });
      schedRow.appendChild(btn);
    }

    const pickDateBtn = document.createElement("button");
    pickDateBtn.type = "button";
    pickDateBtn.className = "ctx-icon-btn muted";
    pickDateBtn.title = t("ctxPickDate");
    pickDateBtn.setAttribute("aria-label", t("ctxPickDate"));
    pickDateBtn.appendChild(makeCtxSvg("calendar"));
    pickDateBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const vAnchor = makeVirtualAnchor(menu.getBoundingClientRect());
      closeAllPopovers();
      openFluentDatePicker(vAnchor, {
        value: currentEnd || task.start_date || today,
        onSelect: (chosenISO) => {
          if (chosenISO) {
            rescheduleTasksBatch(task, chosenISO, I18n.formatDueDate(chosenISO, state.lang));
          }
        }
      });
    });
    schedRow.appendChild(pickDateBtn);
    menu.appendChild(schedRow);

    // 2. Priority Quick Strip (P1–P4 uniform flags, fixes P4 inconsistency!)
    const prioLbl = document.createElement("div");
    prioLbl.className = "ctx-section-label";
    prioLbl.textContent = t("ctxPriorityLabel");
    menu.appendChild(prioLbl);

    const prioRow = document.createElement("div");
    prioRow.className = "ctx-icon-row cols-4";
    const prioChoices = [
      { value: "high", label: "P1", cls: "p1", title: t("ctxPriorityHigh").replace(/^[^\s]+\s+/, ""), filled: true },
      { value: "medium", label: "P2", cls: "p2", title: t("ctxPriorityMedium").replace(/^[^\s]+\s+/, ""), filled: true },
      { value: "low", label: "P3", cls: "p3", title: t("ctxPriorityLow").replace(/^[^\s]+\s+/, ""), filled: true },
      { value: "none", label: "P4", cls: "p4", title: t("ctxPriorityNone").replace(/^[^\s]+\s+/, ""), filled: false }
    ];
    for (const p of prioChoices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `ctx-icon-btn ctx-prio-btn ${p.cls}` + (curPrio === p.value ? " active" : "");
      btn.title = p.title;
      btn.setAttribute("aria-label", p.title);
      btn.appendChild(makeCtxSvg(p.filled ? "flag-filled" : "flag"));
      const txt = document.createElement("span");
      txt.textContent = p.label;
      btn.appendChild(txt);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        updateTask(task.id, { priority: p.value });
      });
      prioRow.appendChild(btn);
    }
    menu.appendChild(prioRow);

    // 3. Quick Toggles Row (My Day + Important)
    const toggleRow = document.createElement("div");
    toggleRow.className = "ctx-toggle-row";

    const myDayBtn = document.createElement("button");
    myDayBtn.type = "button";
    myDayBtn.className = "ctx-chip-btn" + (inMyDay ? " active sun" : "");
    myDayBtn.appendChild(makeCtxSvg("sun"));
    const mdSpan = document.createElement("span");
    mdSpan.textContent = inMyDay ? t("ctxInMyDayShort") : t("ctxMyDayShort");
    myDayBtn.appendChild(mdSpan);
    myDayBtn.title = inMyDay ? t("ctxRemoveMyDay") : t("ctxAddMyDay");
    myDayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers();
      toggleTaskMyDay(task);
    });

    const starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = "ctx-chip-btn" + (task.important ? " active star" : "");
    starBtn.appendChild(makeCtxSvg(task.important ? "star-filled" : "star"));
    const stSpan = document.createElement("span");
    stSpan.textContent = task.important ? t("ctxUnstarShort") : t("ctxImportantShort");
    starBtn.appendChild(stSpan);
    starBtn.title = task.important ? t("ctxUnstar") : t("ctxStar");
    starBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers();
      updateTask(task.id, { important: !task.important });
    });

    const isMitTodayCtx = task.mit_date === today;
    const mitBtn = document.createElement("button");
    mitBtn.type = "button";
    mitBtn.className = "ctx-chip-btn" + (isMitTodayCtx ? " active mit" : "");
    const mitIc = document.createElement("span");
    setTrustedSvg(mitIc, "target");
    const mitSpan = document.createElement("span");
    mitSpan.textContent = isMitTodayCtx ? `MIT #${task.mit_rank || 1}` : t("mitSetBtnShort");
    mitBtn.append(mitIc, mitSpan);
    mitBtn.title = isMitTodayCtx ? t("mitSwitchSlotTitle") : t("mitSetBtn");
    mitBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const vAnchor = makeVirtualAnchor(mitBtn.getBoundingClientRect());
      closeAllPopovers();
      openMitReplaceOrAssign(task, vAnchor, today);
    });

    toggleRow.append(myDayBtn, mitBtn, starBtn);
    menu.appendChild(toggleRow);

    const div1 = document.createElement("div");
    div1.className = "popover-divider";
    menu.appendChild(div1);

    // 4. Compact Status Row (To Do | Doing | Done)
    const statusLbl = document.createElement("div");
    statusLbl.className = "ctx-section-label";
    statusLbl.textContent = t("ctxStatusLabel");
    menu.appendChild(statusLbl);

    const statusRow = document.createElement("div");
    statusRow.className = "ctx-status-row";
    const statusChoices = [
      { key: "todo", label: t("ctxStatusTodoShort"), onClick: () => updateTask(task.id, { status: "todo" }) },
      { key: "in_progress", label: t("ctxStatusInProgressShort"), onClick: () => updateTask(task.id, { status: "in_progress" }) },
      {
        key: "done",
        label: t("ctxStatusDoneShort"),
        onClick: () => {
          if (!task.completed) playCompleteSound();
          if (!task.completed && task.recurrence) {
            completeRecurringTask(task);
            return;
          }
          updateTask(task.id, { status: "done" });
        }
      }
    ];
    for (const s of statusChoices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ctx-status-pill" + (curStatus === s.key ? " active" : "");
      btn.textContent = s.label;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        s.onClick();
      });
      statusRow.appendChild(btn);
    }
    menu.appendChild(statusRow);

    if (task.recurrence && !task.completed) {
      const foreverBtn = document.createElement("button");
      foreverBtn.type = "button";
      foreverBtn.className = "popover-item ctx-row-item";
      foreverBtn.textContent = t("ctxCompleteForever");
      foreverBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllPopovers();
        completeTaskForever(task);
      });
      menu.appendChild(foreverBtn);
    }

    // Helper for submenu rows
    const makeSubmenuRow = (iconName, labelText, valueHint, populateSub) => {
      const wrap = document.createElement("div");
      wrap.className = "ctx-has-sub";

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "popover-item ctx-sub-trigger";

      const ic = document.createElement("span");
      ic.className = "ctx-row-icon";
      ic.appendChild(makeCtxSvg(iconName));

      const lbl = document.createElement("span");
      lbl.className = "ctx-row-label";
      lbl.textContent = labelText;

      const right = document.createElement("span");
      right.className = "ctx-row-right";
      if (valueHint) {
        const hint = document.createElement("span");
        hint.className = "ctx-row-hint";
        hint.textContent = valueHint;
        right.appendChild(hint);
      }
      const chev = document.createElement("span");
      chev.className = "ctx-row-chev";
      chev.appendChild(makeCtxSvg("chevron"));
      right.appendChild(chev);

      trigger.append(ic, lbl, right);

      const sub = document.createElement("div");
      sub.className = "ctx-submenu";
      populateSub(sub);

      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        subCtrl.toggle(wrap, sub);
      });
      wrap.addEventListener("mouseenter", () => {
        if (window.innerWidth > 560) subCtrl.open(wrap, sub);
      });
      wrap.addEventListener("mouseleave", () => {
        if (window.innerWidth > 560) wrap.classList.remove("open");
      });

      wrap.append(trigger, sub);
      return wrap;
    };

    // 5. Submenu: Deadline
    const dlHint = task.deadline ? I18n.formatDueDate(task.deadline, state.lang) : "";
    menu.appendChild(
      makeSubmenuRow("deadline", t("ctxDeadlineLabel"), dlHint, (sub) => {
        const dlOpts = [
          { label: t("today"), sub: formatCompactWeekdayDate(today), date: today },
          { label: t("tomorrow"), sub: formatCompactWeekdayDate(tomorrow), date: tomorrow },
          { label: t("ctxThisWeekend"), sub: formatCompactWeekdayDate(weekend), date: weekend },
          { label: t("nextWeek"), sub: formatCompactWeekdayDate(nextWeek), date: nextWeek }
        ];
        for (const o of dlOpts) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "popover-item ctx-reschedule-item" + (task.deadline === o.date ? " active" : "");
          const l = document.createElement("span");
          l.className = "ctx-reschedule-text";
          l.textContent = o.label;
          const d = document.createElement("span");
          d.className = "ctx-reschedule-sub";
          d.textContent = o.sub;
          b.append(l, d);
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            closeAllPopovers();
            updateTask(task.id, { deadline: o.date });
          });
          sub.appendChild(b);
        }
        const pickDl = document.createElement("button");
        pickDl.type = "button";
        pickDl.className = "popover-item";
        pickDl.textContent = t("ctxPickDate");
        pickDl.addEventListener("click", (e) => {
          e.stopPropagation();
          const vAnchor = makeVirtualAnchor(menu.getBoundingClientRect());
          closeAllPopovers();
          openFluentDatePicker(vAnchor, {
            value: task.deadline || today,
            onSelect: (chosenISO) => {
              if (chosenISO) updateTask(task.id, { deadline: chosenISO });
            }
          });
        });
        sub.appendChild(pickDl);

        if (task.deadline) {
          const clr = document.createElement("button");
          clr.type = "button";
          clr.className = "popover-item danger";
          clr.textContent = t("ctxClearDeadline");
          clr.addEventListener("click", (e) => {
            e.stopPropagation();
            closeAllPopovers();
            updateTask(task.id, { deadline: null });
          });
          sub.appendChild(clr);
        }
      })
    );

    // 6. Submenu: Move to list
    const activeMoveLists = getActiveLists();
    if (activeMoveLists.length > 0 || task.list_id !== null) {
      const curList = task.list_id ? state.lists.find((l) => l.id === task.list_id) : null;
      const moveHint = curList ? curList.name : t("smartTasks");
      menu.appendChild(
        makeSubmenuRow("move", t("ctxMoveToLabel"), moveHint, (sub) => {
          const listWrap = document.createElement("div");
          listWrap.className = "ctx-submenu-scroll";
          let count = 0;
          if (task.list_id !== null) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "popover-item";
            b.textContent = `🏠 ${t("smartTasks")}`;
            b.addEventListener("click", (e) => {
              e.stopPropagation();
              closeAllPopovers();
              updateTask(task.id, { list_id: null });
            });
            listWrap.appendChild(b);
            count++;
          }
          for (const lst of activeMoveLists) {
            if (lst.id === task.list_id) continue;
            const b = document.createElement("button");
            b.type = "button";
            b.className = "popover-item";
            b.textContent = `${lst.icon || "☰"} ${lst.name}`;
            b.addEventListener("click", (e) => {
              e.stopPropagation();
              closeAllPopovers();
              updateTask(task.id, { list_id: lst.id });
            });
            listWrap.appendChild(b);
            count++;
          }
          if (count === 0) {
            const empty = document.createElement("div");
            empty.className = "ctx-empty-hint";
            empty.textContent = t("ctxNoOtherLists");
            listWrap.appendChild(empty);
          }
          sub.appendChild(listWrap);
        })
      );
    }

    const div2 = document.createElement("div");
    div2.className = "popover-divider";
    menu.appendChild(div2);

    // 7. Delete task
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "popover-item danger ctx-delete-item";
    const delIc = document.createElement("span");
    delIc.className = "ctx-row-icon";
    delIc.appendChild(makeCtxSvg("trash"));
    const delLbl = document.createElement("span");
    delLbl.textContent = t("ctxDeleteTask");
    delBtn.append(delIc, delLbl);
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers();
      deleteTask(task.id);
    });
    menu.appendChild(delBtn);

    menu.classList.remove("hidden");
    const rect = menu.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - rect.width - 12);
    const top = Math.min(y, window.innerHeight - rect.height - 12);
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${Math.max(8, top)}px`;
  }

  // Inline List Rename
  function startRenameActiveList() {
    const customList = getActiveCustomList();
    if (!customList) return;
    closeAllPopovers();
    els.viewTitle.classList.add("hidden");
    els.viewTitleInput.classList.remove("hidden");
    els.viewTitleInput.value = customList.name;
    els.viewTitleInput.focus();
    els.viewTitleInput.select();
  }

  async function commitRenameActiveList() {
    const customList = getActiveCustomList();
    if (!customList) return;
    const nextName = els.viewTitleInput.value.trim();
    els.viewTitleInput.classList.add("hidden");
    els.viewTitle.classList.remove("hidden");
    if (nextName && nextName !== customList.name) {
      await updateList(customList.id, { name: nextName });
    }
  }

  // Event Binding
  function bindEvents() {
    els.smartLists.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => selectView(btn.dataset.view));
      btn.addEventListener("dragover", (e) => {
        if (!e.dataTransfer.types.includes("application/x-localtodo-task")) return;
        e.preventDefault();
        btn.classList.add("drag-over-task");
      });
      btn.addEventListener("dragleave", () => btn.classList.remove("drag-over-task"));
      btn.addEventListener("drop", async (e) => {
        btn.classList.remove("drag-over-task");
        if (!e.dataTransfer.types.includes("application/x-localtodo-task")) return;
        e.preventDefault();
        const taskId = e.dataTransfer.getData("application/x-localtodo-task") || e.dataTransfer.getData("text/plain");
        if (taskId) await handleTaskDropOnSidebarTarget("smart", btn.dataset.view, taskId);
      });
    });

    els.btnViewMode.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.viewModeMenu.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) els.viewModeMenu.classList.remove("hidden");
    });

    document.querySelectorAll(".view-mode-opt").forEach((opt) => {
      opt.addEventListener("click", () => {
        setViewSetting(getEffectiveViewKey(), { view_mode: opt.dataset.viewMode });
        closeAllPopovers();
        renderHeader();
        renderTasks();
        triggerViewTransition();
      });
    });

    const setSidebarCollapsed = (collapsed) => {
      state.sidebarCollapsed = Boolean(collapsed);
      localStorage.setItem("localTodo.sidebarCollapsed", String(state.sidebarCollapsed));
      document.body.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
    };

    els.btnOpenSidebar.addEventListener("click", () => {
      if (window.innerWidth <= 860) {
        openMobileSidebar();
      } else {
        setSidebarCollapsed(false);
      }
    });
    if (els.btnCollapseSidebar) {
      els.btnCollapseSidebar.addEventListener("click", () => setSidebarCollapsed(true));
    }
    els.btnCloseSidebar.addEventListener("click", closeMobileSidebar);
    els.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    // Touch swipe-left to dismiss mobile sidebar drawer naturally
    let sbTouchX = 0;
    let sbTouchY = 0;
    els.sidebar.addEventListener("touchstart", (e) => {
      if (!els.sidebar.classList.contains("open") || !e.touches || !e.touches[0]) return;
      sbTouchX = e.touches[0].clientX;
      sbTouchY = e.touches[0].clientY;
    }, { passive: true });
    els.sidebar.addEventListener("touchend", (e) => {
      if (!els.sidebar.classList.contains("open") || !e.changedTouches || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - sbTouchX;
      const dy = e.changedTouches[0].clientY - sbTouchY;
      if (dx < -55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        closeMobileSidebar();
      }
    }, { passive: true });

    // Mobile Bottom Navigation Bar (1-thumb switching)
    const mobileNav = $("mobile-bottom-nav");
    if (mobileNav) {
      mobileNav.querySelectorAll("[data-mobile-nav]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          closeMobileAddSheet();
          const target = btn.dataset.mobileNav;
          if (target === "menu") {
            if (els.sidebar.classList.contains("open")) {
              closeMobileSidebar();
            } else {
              openMobileSidebar();
            }
            return;
          }
          closeMobileSidebar();
          if (target === "reflect") {
            if (window.DiaryShared && typeof window.DiaryShared.openReflectFromMobileNav === "function") {
              await window.DiaryShared.openReflectFromMobileNav();
            }
            return;
          }
          if (document.body.classList.contains("reflection-mode") && window.DiaryShared && typeof window.DiaryShared.setWorkspaceMode === "function") {
            await window.DiaryShared.setWorkspaceMode("work", null, { skipAutoNav: true });
          }
          selectView(target);
        });
      });
    }

    // Mobile Floating Action Button (Context-aware: Add Task / New Note / New Goal)
    const mobileFab = $("mobile-fab");
    if (mobileFab) {
      mobileFab.addEventListener("click", () => {
        const mode = mobileFab.dataset.fabMode || "task";
        if (mode === "note") {
          if (window.DiaryShared && typeof window.DiaryShared.createNoteFromFab === "function") {
            window.DiaryShared.createNoteFromFab();
          }
        } else if (mode === "goal") {
          openGoalModal(null);
        } else {
          openMobileAddSheet();
        }
      });
    }
    const btnMobileMore = $("btn-mobile-more");
    if (btnMobileMore) {
      btnMobileMore.addEventListener("click", (e) => {
        e.stopPropagation();
        openMobileMoreMenu();
      });
    }
    const btnMobileSheetAi = $("btn-mobile-sheet-ai");
    if (btnMobileSheetAi) {
      btnMobileSheetAi.addEventListener("click", (e) => {
        e.stopPropagation();
        closeMobileAddSheet();
        openAiParseModalFlow();
      });
    }
    const mobileAddBackdrop = $("mobile-add-backdrop");
    if (mobileAddBackdrop) mobileAddBackdrop.addEventListener("click", closeMobileAddSheet);
    if (els.addTaskSection) {
      let shTouchX = 0;
      let shTouchY = 0;
      els.addTaskSection.addEventListener("touchstart", (e) => {
        if (!els.addTaskSection.classList.contains("mobile-sheet-open") || !e.touches || !e.touches[0]) return;
        shTouchX = e.touches[0].clientX;
        shTouchY = e.touches[0].clientY;
      }, { passive: true });
      els.addTaskSection.addEventListener("touchend", (e) => {
        if (!els.addTaskSection.classList.contains("mobile-sheet-open") || !e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - shTouchX;
        const dy = e.changedTouches[0].clientY - shTouchY;
        if (dy > 50 && Math.abs(dy) > Math.abs(dx) * 1.3) {
          closeMobileAddSheet();
        }
      }, { passive: true });
    }

    els.searchInput.addEventListener("input", () => {
      els.btnClearSearch.classList.toggle("hidden", !els.searchInput.value);
      if (document.body.classList.contains("reflection-mode")) return;
      state.searchQuery = els.searchInput.value;
      renderAll();
    });
    els.btnClearSearch.addEventListener("click", () => {
      els.searchInput.value = "";
      els.btnClearSearch.classList.add("hidden");
      if (document.body.classList.contains("reflection-mode")) return;
      state.searchQuery = "";
      renderAll();
    });

    els.newListInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        createList(els.newListInput.value);
      }
    });

    // Folders creation & ungrouped drop zone
    els.btnNewFolder.addEventListener("click", () => {
      els.newFolderForm.classList.remove("hidden");
      els.newFolderInput.focus();
    });
    els.btnCancelFolder.addEventListener("click", () => {
      els.newFolderInput.value = "";
      els.newFolderForm.classList.add("hidden");
    });
    els.newFolderForm.addEventListener("submit", (e) => {
      e.preventDefault();
      createFolder(els.newFolderInput.value);
    });
    els.newFolderInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        els.newFolderInput.value = "";
        els.newFolderForm.classList.add("hidden");
      }
    });

    els.ungroupedDropZone.addEventListener("dragover", (e) => {
      if (!e.dataTransfer.types.includes("application/x-localtodo-list")) return;
      e.preventDefault();
      els.ungroupedDropZone.classList.add("drag-over");
    });
    els.ungroupedDropZone.addEventListener("dragleave", (e) => {
      if (!els.ungroupedDropZone.contains(e.relatedTarget)) {
        els.ungroupedDropZone.classList.remove("drag-over");
      }
    });
    els.ungroupedDropZone.addEventListener("drop", async (e) => {
      const listId = e.dataTransfer.getData("application/x-localtodo-list");
      els.ungroupedDropZone.classList.remove("drag-over");
      if (!listId) return;
      e.preventDefault();
      await updateList(listId, { folder_id: null });
    });

    els.listFolderSelect.addEventListener("change", async () => {
      const customList = getActiveCustomList();
      if (!customList) return;
      const val = els.listFolderSelect.value || null;
      await updateList(customList.id, { folder_id: val });
    });

    // Settings Modal
    els.btnSettings.addEventListener("click", () => {
      document.body.classList.toggle("sidebar-collapsed", Boolean(state.sidebarCollapsed));
      renderSettingsControls();
      renderCloudAccountSettings();
      renderAiConfig();
      loadAiConfig();
      renderExternalCalendarsSettings();
      loadExternalCalendars();
      renderUnsplashConfig();
      if (!isCloudMode()) {
        renderNetworkInfo();
        loadNetworkInfo();
        loadUpdateStatus();
        checkDiaryMigrateAvailability();
      }
      syncMobileSettingsAccordions(null);
      els.settingsModal.classList.remove("hidden");
    });
    if (els.btnCloudLogout) {
      els.btnCloudLogout.addEventListener("click", async () => {
        if (!window.confirm(t("cloudLogoutConfirm"))) return;
        els.settingsModal.classList.add("hidden");
        if (window.PersonalOSAuth) {
          await window.PersonalOSAuth.signOut({ revoke: false });
        }
        showToast(t("cloudLogoutToast"));
      });
    }
    if (els.btnSaveUnsplashKey) {
      els.btnSaveUnsplashKey.addEventListener("click", async () => {
        const rawKey = els.unsplashKeyInput ? els.unsplashKeyInput.value.trim() : "";
        if (!rawKey) return;
        try {
          const res = await apiRequest("/api/settings", {
            method: "PATCH",
            body: JSON.stringify({ unsplash_access_key: rawKey })
          });
          state.hasUnsplashKey = Boolean(res.has_unsplash_key);
          if (els.unsplashKeyInput) els.unsplashKeyInput.value = "";
          renderUnsplashConfig();
          showToast(t("unsplashSavedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    if (els.btnClearUnsplashKey) {
      els.btnClearUnsplashKey.addEventListener("click", async () => {
        try {
          const res = await apiRequest("/api/settings", {
            method: "PATCH",
            body: JSON.stringify({ unsplash_access_key: "" })
          });
          state.hasUnsplashKey = Boolean(res.has_unsplash_key);
          if (els.unsplashKeyInput) els.unsplashKeyInput.value = "";
          renderUnsplashConfig();
          showToast(t("unsplashClearedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    if (els.btnSaveAiKey) {
      els.btnSaveAiKey.addEventListener("click", async () => {
        const rawKey = els.aiApiKeyInput ? els.aiApiKeyInput.value.trim() : "";
        const model = els.aiModelSelect ? els.aiModelSelect.value : "gemini-4-hydrogen";
        const body = { model };
        if (rawKey) body.api_key = rawKey;
        try {
          state.aiConfig = await apiRequest("/api/ai/config", {
            method: "PATCH",
            body: JSON.stringify(body)
          });
          if (els.aiApiKeyInput) els.aiApiKeyInput.value = "";
          renderAiConfig();
          showToast(t("aiSavedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    if (els.aiModelSelect) {
      els.aiModelSelect.addEventListener("change", async () => {
        try {
          state.aiConfig = await apiRequest("/api/ai/config", {
            method: "PATCH",
            body: JSON.stringify({ model: els.aiModelSelect.value })
          });
          renderAiConfig();
          showToast(t("aiSavedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    if (els.btnClearAiKey) {
      els.btnClearAiKey.addEventListener("click", async () => {
        try {
          state.aiConfig = await apiRequest("/api/ai/config", {
            method: "PATCH",
            body: JSON.stringify({ api_key: "" })
          });
          if (els.aiApiKeyInput) els.aiApiKeyInput.value = "";
          renderAiConfig();
          showToast(t("aiClearedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    if (els.btnTestAi) {
      els.btnTestAi.addEventListener("click", async () => {
        const overrideKey = els.aiApiKeyInput ? els.aiApiKeyInput.value.trim() : "";
        const model = els.aiModelSelect ? els.aiModelSelect.value : undefined;
        els.btnTestAi.disabled = true;
        try {
          const res = await apiRequest("/api/ai/test", {
            method: "POST",
            body: JSON.stringify({ api_key: overrideKey || undefined, model })
          });
          showToast(t("aiTestSuccess", res.model || model));
        } catch (err) {
          showToast(err.message, true);
        } finally {
          els.btnTestAi.disabled = false;
        }
      });
    }
    if (els.btnAiParse) {
      els.btnAiParse.addEventListener("click", (e) => {
        e.stopPropagation();
        closeMobileAddSheet();
        openAiParseModalFlow();
      });
    }
    if (els.btnCloseAiParse) {
      els.btnCloseAiParse.addEventListener("click", () => els.aiParseModal.classList.add("hidden"));
    }
    if (els.aiParseModal) {
      els.aiParseModal.addEventListener("click", (e) => {
        if (e.target === els.aiParseModal) els.aiParseModal.classList.add("hidden");
      });
    }
    if (els.btnAiParseRun) {
      els.btnAiParseRun.addEventListener("click", async () => {
        const rawText = els.aiParseTextarea ? els.aiParseTextarea.value.trim() : "";
        if (!rawText) return;
        if (!state.aiConfig || !state.aiConfig.configured) {
          if (els.aiParseStatus) els.aiParseStatus.textContent = t("aiNoKeyToast");
          showToast(t("aiNoKeyToast"), true);
          return;
        }
        els.btnAiParseRun.disabled = true;
        if (els.btnAiParseRunText) els.btnAiParseRunText.textContent = t("aiParseLoading");
        if (els.aiParseStatus) els.aiParseStatus.textContent = t("aiParseLoading");
        try {
          const res = await apiRequest("/api/ai/parse-tasks", {
            method: "POST",
            body: JSON.stringify({ text: rawText, lang: state.lang, today: todayISO() })
          });
          state.aiParsedTasks = res.tasks || [];
          if (els.aiParseStatus) {
            els.aiParseStatus.textContent = state.aiParsedTasks.length === 0 ? t("aiParseEmpty") : "";
          }
          renderAiParsedTasks();
        } catch (err) {
          if (els.aiParseStatus) els.aiParseStatus.textContent = err.message;
          showToast(err.message, true);
        } finally {
          els.btnAiParseRun.disabled = false;
          if (els.btnAiParseRunText) els.btnAiParseRunText.textContent = t("aiParseRunBtn");
        }
      });
    }
    if (els.btnAiParseCreate) {
      els.btnAiParseCreate.addEventListener("click", async () => {
        const chosen = (state.aiParsedTasks || []).filter((x) => x._selected !== false);
        if (chosen.length === 0) return;
        els.btnAiParseCreate.disabled = true;
        const today = todayISO();
        const activeViewListId = state.activeView.startsWith("list:") ? state.activeView.slice(5) : null;
        let createdCount = 0;
        for (const item of chosen) {
          try {
            const payload = {
              title: item.title,
              list_id: item.list_id !== undefined && item.list_id !== null ? item.list_id : activeViewListId,
              priority: item.priority || "none",
              important: Boolean(item.important || state.activeView === "important"),
              my_day_date: state.activeView === "my-day" ? today : null,
              start_date: item.start_date || null,
              end_date: item.end_date || null,
              deadline: item.deadline || null,
              duration_minutes: item.duration_minutes || null,
              note: item.note || ""
            };
            const created = await apiRequest("/api/tasks", {
              method: "POST",
              body: JSON.stringify(payload)
            });
            created.steps = [];
            for (const stTitle of item.steps || []) {
              const st = await apiRequest(`/api/tasks/${created.id}/steps`, {
                method: "POST",
                body: JSON.stringify({ title: stTitle })
              });
              created.steps.push(st);
            }
            state.tasks.unshift(created);
            createdCount++;
          } catch (err) {
            showToast(err.message, true);
          }
        }
        state.aiParsedTasks = [];
        if (els.aiParseTextarea) els.aiParseTextarea.value = "";
        els.aiParseModal.classList.add("hidden");
        renderAll();
        if (createdCount > 0) {
          playStepCompleteSound();
          showToast(t("aiParseCreatedToast", createdCount));
        }
      });
    }
    if (els.btnAiSteps) {
      els.btnAiSteps.addEventListener("click", async () => {
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        if (!state.aiConfig || !state.aiConfig.configured) {
          showToast(t("aiNoKeyToast"), true);
          renderAiConfig();
          loadAiConfig();
          els.settingsModal.classList.remove("hidden");
          return;
        }
        els.btnAiSteps.disabled = true;
        if (els.btnAiStepsText) els.btnAiStepsText.textContent = t("aiStepsLoading");
        try {
          const res = await apiRequest("/api/ai/breakdown", {
            method: "POST",
            body: JSON.stringify({ task_id: task.id, lang: state.lang })
          });
          renderAiStepsPreview(task.id, res.steps || []);
        } catch (err) {
          showToast(err.message, true);
        } finally {
          els.btnAiSteps.disabled = false;
          if (els.btnAiStepsText) els.btnAiStepsText.textContent = t("aiStepsBtn");
        }
      });
    }
    if (els.btnCopyTsUrl) {
      els.btnCopyTsUrl.addEventListener("click", async () => {
        const url = els.tsUrlCode ? els.tsUrlCode.textContent : "";
        if (!url) return;
        await copyTextToClipboard(url);
        showToast(t("tsUrlCopiedToast"));
      });
    }
    els.btnCloseSettings.addEventListener("click", () => els.settingsModal.classList.add("hidden"));
    els.settingsModal.addEventListener("click", (e) => {
      if (e.target === els.settingsModal) els.settingsModal.classList.add("hidden");
    });

    if (els.segStyleFluent) {
      els.segStyleFluent.addEventListener("click", () => {
        state.designStyle = "glass";
        localStorage.setItem("localTodo.designStyle", "glass");
        applyThemeAndAccent();
      });
    }
    if (els.segStyleMaterial) {
      els.segStyleMaterial.addEventListener("click", () => {
        state.designStyle = "glass";
        localStorage.setItem("localTodo.designStyle", "glass");
        applyThemeAndAccent();
      });
    }
    if (els.segStyleGlass) {
      els.segStyleGlass.addEventListener("click", () => {
        state.designStyle = "glass";
        localStorage.setItem("localTodo.designStyle", "glass");
        applyThemeAndAccent();
      });
    }

    els.segThemeLight.addEventListener("click", () => {
      state.theme = "light";
      localStorage.setItem("localTodo.theme", "light");
      applyThemeAndAccent();
    });
    els.segThemeDark.addEventListener("click", () => {
      state.theme = "dark";
      localStorage.setItem("localTodo.theme", "dark");
      applyThemeAndAccent();
    });
    if (els.segThemeAuto) {
      els.segThemeAuto.addEventListener("click", () => {
        state.theme = "auto";
        localStorage.setItem("localTodo.theme", "auto");
        applyThemeAndAccent();
      });
    }
    if (systemDarkMq) {
      const handleSystemThemeChange = () => {
        if (state.theme === "auto") applyThemeAndAccent();
      };
      if (typeof systemDarkMq.addEventListener === "function") {
        systemDarkMq.addEventListener("change", handleSystemThemeChange);
      } else if (typeof systemDarkMq.addListener === "function") {
        systemDarkMq.addListener(handleSystemThemeChange);
      }
    }

    els.segLangVi.addEventListener("click", () => {
      state.lang = I18n.setLang("vi");
      renderAll();
      renderUpdateUI();
    });
    els.segLangEn.addEventListener("click", () => {
      state.lang = I18n.setLang("en");
      renderAll();
      renderUpdateUI();
    });

    els.switchNlp.addEventListener("click", () => {
      state.nlpEnabled = !state.nlpEnabled;
      localStorage.setItem("localTodo.nlp", String(state.nlpEnabled));
      applyStaticI18n();
      document.body.classList.toggle("sidebar-collapsed", Boolean(state.sidebarCollapsed));
    renderSettingsControls();
      renderNlpPreview();
    });

    els.switchSound.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      localStorage.setItem("localTodo.sound", String(state.soundEnabled));
      document.body.classList.toggle("sidebar-collapsed", Boolean(state.sidebarCollapsed));
    renderSettingsControls();
      if (state.soundEnabled) playCompleteSound(true);
      showToast(state.soundEnabled ? t("soundOnToast") : t("soundOffToast"));
    });

    if (els.soundStyleSelect) {
      els.soundStyleSelect.addEventListener("change", () => {
        state.soundStyle = els.soundStyleSelect.value;
        localStorage.setItem("localTodo.soundStyle", state.soundStyle);
        playCompleteSound(true);
      });
    }

    if (els.btnTestSound) {
      els.btnTestSound.addEventListener("click", () => {
        playCompleteSound(true);
      });
    }

    if (els.switchNotif) {
      els.switchNotif.addEventListener("click", async () => {
        state.notifEnabled = !state.notifEnabled;
        localStorage.setItem("localTodo.notif", String(state.notifEnabled));
        document.body.classList.toggle("sidebar-collapsed", Boolean(state.sidebarCollapsed));
    renderSettingsControls();
        if (state.notifEnabled) {
          if ("Notification" in window && Notification.permission === "default") {
            try {
              await Notification.requestPermission();
            } catch (_) {}
          }
          if ("Notification" in window && Notification.permission === "denied") {
            showToast(t("notifDeniedToast"));
          } else {
            showToast(t("notifEnabledToast"));
          }
        } else {
          showToast(t("notifDisabledToast"));
        }
      });
    }

    if (els.btnTestNotif) {
      els.btnTestNotif.addEventListener("click", async () => {
        if ("Notification" in window && Notification.permission === "default") {
          try {
            await Notification.requestPermission();
          } catch (_) {}
          renderSettingsControls();
        }
        playReminderSound();
        await sendDesktopNotification(t("notifTestTitle"), t("notifTestBody"), { tag: "local-todo-test-notif" });
        showToast(t("notifTestSentToast"));
      });
    }

    if (els.defaultReminderSelect) {
      els.defaultReminderSelect.addEventListener("change", () => {
        state.defaultReminderOffset = els.defaultReminderSelect.value;
        localStorage.setItem("localTodo.defaultReminderOffset", state.defaultReminderOffset);
      });
    }

    els.btnSuggestions.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers();
      state.suggestionsOpen = !state.suggestionsOpen;
      if (state.suggestionsOpen && state.selectedTaskId) {
        state.selectedTaskId = null;
        renderTasks();
        renderDetailPanel();
      }
      renderHeader();
      renderSuggestions();
    });
    els.suggestionsDrawer.addEventListener("click", (e) => e.stopPropagation());
    els.btnCloseSuggestions.addEventListener("click", () => {
      state.suggestionsOpen = false;
      renderHeader();
      renderSuggestions();
    });

    els.btnSort.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.sortMenu.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) {
        els.sortMenu.classList.remove("hidden");
        els.btnSort.setAttribute("aria-expanded", "true");
      }
    });
    els.sortMenu.addEventListener("click", (e) => e.stopPropagation());

    els.sortMenu.querySelectorAll("[data-vc-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        state.viewControlsTab = tabBtn.dataset.vcTab || "sort";
        renderHeader();
      });
    });

    els.sortMenu.querySelectorAll("[data-sort]").forEach((item) => {
      item.addEventListener("click", () => {
        setViewSetting(getEffectiveViewKey(), { sort_by: item.dataset.sort });
        renderHeader();
        renderTasks();
        triggerViewTransition();
      });
    });

    els.sortMenu.querySelectorAll("[data-group]").forEach((item) => {
      item.addEventListener("click", () => {
        setViewSetting(getEffectiveViewKey(), { group_by: item.dataset.group });
        renderHeader();
        renderTasks();
        triggerViewTransition();
      });
    });

    els.sortMenu.querySelectorAll("[data-filter-priority]").forEach((btn) => {
      btn.addEventListener("click", () => {
        updateViewFilter({ priority: btn.dataset.filterPriority });
        renderHeader();
        renderTasks();
      });
    });

    els.sortMenu.querySelectorAll("[data-filter-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        updateViewFilter({ status: btn.dataset.filterStatus });
        renderHeader();
        renderTasks();
      });
    });

    els.sortMenu.querySelectorAll("[data-filter-due]").forEach((btn) => {
      btn.addEventListener("click", () => {
        updateViewFilter({ due: btn.dataset.filterDue });
        renderHeader();
        renderTasks();
      });
    });

    els.sortMenu.querySelectorAll("[data-filter-flag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.filterFlag;
        const cur = getFilterBy();
        updateViewFilter({ [key]: !cur[key] });
        renderHeader();
        renderTasks();
      });
    });

    if ($("btn-vc-reset")) {
      $("btn-vc-reset").addEventListener("click", () => {
        setViewSetting(getEffectiveViewKey(), { sort_by: "default", group_by: "none", filter_by: null });
        renderHeader();
        renderTasks();
        triggerViewTransition();
      });
    }

    els.btnListOptions.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.listOptionsMenu.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) els.listOptionsMenu.classList.remove("hidden");
    });
    els.listOptionsMenu.addEventListener("click", (e) => e.stopPropagation());
    els.listOptTabStyle.addEventListener("click", () => {
      state.listPopoverTab = "style";
      const customList = getActiveCustomList();
      if (customList) renderListOptionsMenu(customList);
    });
    els.listOptTabBg.addEventListener("click", () => {
      state.listPopoverTab = "bg";
      const customList = getActiveCustomList();
      if (customList) renderListOptionsMenu(customList);
    });

    els.btnBgPicker.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.bgPickerMenu.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) els.bgPickerMenu.classList.remove("hidden");
    });
    els.bgPickerMenu.addEventListener("click", (e) => e.stopPropagation());
    els.sidebarListPopover.addEventListener("click", (e) => e.stopPropagation());

    els.btnRenameList.addEventListener("click", startRenameActiveList);
    els.viewTitle.addEventListener("click", () => {
      if (getActiveCustomList()) startRenameActiveList();
    });
    els.viewTitleInput.addEventListener("blur", commitRenameActiveList);
    els.viewTitleInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitRenameActiveList();
      } else if (e.key === "Escape") {
        els.viewTitleInput.classList.add("hidden");
        els.viewTitle.classList.remove("hidden");
      }
    });

    if (els.btnArchiveList) {
      els.btnArchiveList.addEventListener("click", () => {
        const lst = getActiveCustomList();
        closeAllPopovers();
        if (lst) toggleArchiveList(lst.id, !lst.archived);
      });
    }
    if (els.btnBannerUnarchive) {
      els.btnBannerUnarchive.addEventListener("click", () => {
        const lst = getActiveCustomList();
        if (lst && lst.archived) toggleArchiveList(lst.id, false);
      });
    }

    els.btnDeleteList.addEventListener("click", () => {
      const lst = getActiveCustomList();
      closeAllPopovers();
      if (lst) deleteList(lst.id);
    });

    // Add task form
    els.addTaskInput.addEventListener("focus", () => {
      els.addTaskOptions.classList.remove("hidden");
    });
    els.addTaskInput.addEventListener("input", () => {
      if (!els.addTaskInput.value.trim()) state.nlpIgnoredSpans = [];
      els.btnAddTaskSubmit.classList.toggle("hidden", !els.addTaskInput.value.trim());
      const mSubmit = $("btn-mobile-sheet-submit");
      if (mSubmit) mSubmit.disabled = !els.addTaskInput.value.trim();
      renderNlpPreview();
      updateHashAutocomplete();
    });
    els.addTaskInput.addEventListener("scroll", () => {
      if (els.nlpInputBackdrop) {
        els.nlpInputBackdrop.scrollLeft = els.addTaskInput.scrollLeft;
      }
    });
    els.addTaskInput.addEventListener("keydown", (e) => {
      const ac = state.nlpAutocomplete;
      if (!ac.open || ac.items.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        ac.index = (ac.index + 1) % ac.items.length;
        renderHashAutocomplete();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        ac.index = (ac.index - 1 + ac.items.length) % ac.items.length;
        renderHashAutocomplete();
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        applyHashAutocompleteSelection(ac.items[ac.index]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeHashAutocomplete();
      }
    });
    els.addTaskInput.addEventListener("blur", () => {
      setTimeout(closeHashAutocomplete, 150);
    });
    els.addTaskForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (state.nlpAutocomplete.open && state.nlpAutocomplete.items.length > 0) {
        applyHashAutocompleteSelection(state.nlpAutocomplete.items[state.nlpAutocomplete.index]);
        return;
      }
      createTaskFromInput();
    });

    els.draftMyDay.addEventListener("click", () => {
      state.draft.myDay = !state.draft.myDay;
      renderDraftOptions();
    });
    els.draftImportant.addEventListener("click", () => {
      state.draft.important = !state.draft.important;
      renderDraftOptions();
    });
    document.querySelectorAll("[data-draft-due]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const today = todayISO();
        const kind = btn.dataset.draftDue;
        const target = kind === "today" ? today : kind === "tomorrow" ? addDaysISO(today, 1) : addDaysISO(today, 7);
        state.draft.dueDate = state.draft.dueDate === target ? null : target;
        renderDraftOptions();
      });
    });
    els.draftDueBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openFluentDatePicker(els.draftDueBtn, {
        value: state.draft.dueDate || "",
        includeTime: false,
        onSelect: (iso) => {
          state.draft.dueDate = iso || null;
          renderDraftOptions();
        }
      });
    });
    els.draftDueClear.addEventListener("click", () => {
      state.draft.dueDate = null;
      renderDraftOptions();
    });
    if (els.draftPriorityBtn) {
      els.draftPriorityBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openFluentSelectPopover(els.draftPriorityBtn, {
          value: state.draft.priority || "none",
          groups: [
            {
              label: t("priorityLabel"),
              options: [
                { value: "none", label: t("priorityNone"), icon: "○" },
                { value: "high", label: t("priorityHigh"), icon: "▲", color: "#d13438" },
                { value: "medium", label: t("priorityMedium"), icon: "●", color: "#d97706" },
                { value: "low", label: t("priorityLow"), icon: "▼", color: "#2564cf" }
              ]
            }
          ],
          onSelect: (val) => {
            state.draft.priority = val || "none";
            renderDraftOptions();
          }
        });
      });
    }
    if (els.draftDurationBtn) {
      els.draftDurationBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const minsList = [15, 30, 60, 120, 240, 1440, 2880, 4320, 7200];
        openFluentSelectPopover(els.draftDurationBtn, {
          value: state.draft.durationMinutes ? String(state.draft.durationMinutes) : "",
          groups: [
            {
              label: t("durationLabel"),
              options: [
                { value: "", label: t("priorityNone"), icon: "○" },
                ...minsList.map((m) => ({
                  value: String(m),
                  label: I18n.formatDuration(m, state.lang),
                  icon: "⏱"
                }))
              ]
            }
          ],
          onSelect: (val) => {
            state.draft.durationMinutes = val ? Number(val) : null;
            renderDraftOptions();
          }
        });
      });
    }
    els.draftDeadlineBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openFluentDatePicker(els.draftDeadlineBtn, {
        value: state.draft.deadline || "",
        includeTime: false,
        onSelect: (iso) => {
          state.draft.deadline = iso || null;
          renderDraftOptions();
        }
      });
    });
    els.draftDeadlineClear.addEventListener("click", () => {
      state.draft.deadline = null;
      renderDraftOptions();
    });

    // Detail panel
    els.btnCloseDetail.addEventListener("click", () => {
      state.selectedTaskId = null;
      renderTasks();
      renderDetailPanel();
    });

    els.detailCompleteBtn.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (task) toggleTaskCompleted(task, els.detailCompleteBtn);
    });

    els.detailStarBtn.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (task) toggleTaskImportant(task);
    });

    if (els.detailStatusGroup) {
      els.detailStatusGroup.querySelectorAll(".status-seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const task = getTaskById(state.selectedTaskId);
          if (!task) return;
          const nextStatus = btn.dataset.status;
          if (nextStatus === "done" && !task.completed) {
            playCompleteSound();
            if (task.recurrence) {
              completeRecurringTask(task);
              return;
            }
          }
          updateTask(task.id, { status: nextStatus });
        });
      });
    }

    if (els.detailStepsToggle) {
      els.detailStepsToggle.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (!task || !task.steps || task.steps.length === 0) return;
        if (state.collapsedDetailStepsTasks.has(task.id)) {
          state.collapsedDetailStepsTasks.delete(task.id);
        } else {
          state.collapsedDetailStepsTasks.add(task.id);
        }
        renderDetailPanel();
      });
    }

    if (els.detailDoingBtn) {
      els.detailDoingBtn.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        const cur = getTaskStatus(task);
        updateTask(task.id, { status: cur === "in_progress" ? "todo" : "in_progress" });
      });
    }

    if (els.detailPriorityGroup) {
      els.detailPriorityGroup.querySelectorAll(".prio-seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const task = getTaskById(state.selectedTaskId);
          if (!task) return;
          updateTask(task.id, { priority: btn.dataset.prio || "none" });
        });
      });
    }

    if (els.detailPriorityBtn) {
      els.detailPriorityBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        openFluentSelectPopover(els.detailPriorityBtn, {
          value: task.priority || "none",
          groups: [{
            label: "",
            options: [
              { value: "high", label: t("ctxPriorityHigh").replace(/^[^\s]+\s+/, ""), icon: "🚩", color: "#dc2626" },
              { value: "medium", label: t("ctxPriorityMedium").replace(/^[^\s]+\s+/, ""), icon: "⚑", color: "#ea580c" },
              { value: "low", label: t("ctxPriorityLow").replace(/^[^\s]+\s+/, ""), icon: "⚑", color: "#2563eb" },
              { value: "none", label: t("ctxPriorityNone").replace(/^[^\s]+\s+/, ""), icon: "🏳", color: null }
            ]
          }],
          onSelect: (val) => updateTask(task.id, { priority: val || "none" })
        });
      });
    }

    if (els.detailWhenBtn) {
      els.detailWhenBtn.addEventListener("click", () => {
        state.detailWhenExpanded = !state.detailWhenExpanded;
        renderDetailPanel();
      });
    }
    if (els.detailWhenClear) {
      els.detailWhenClear.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        updateTask(task.id, { start_date: null, end_date: null, scheduled_time: null, duration_minutes: null });
      });
    }
    if (els.detailAddDeadlineBtn) {
      els.detailAddDeadlineBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        openFluentDatePicker(els.detailAddDeadlineBtn, {
          value: task.deadline || "",
          includeTime: false,
          onSelect: (iso) => updateTask(task.id, { deadline: iso || null })
        });
      });
    }
    if (els.detailAddReminderBtn) {
      els.detailAddReminderBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        openFluentReminderPopover(els.detailAddReminderBtn, task);
      });
    }
    if (els.detailAddRepeatBtn) {
      els.detailAddRepeatBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        openFluentRecurrencePopover(els.detailAddRepeatBtn, task);
      });
    }

    els.detailTitleInput.addEventListener("input", () => {
      if (window.innerWidth > 768) {
        els.detailTitleInput.style.height = "auto";
        els.detailTitleInput.style.height = `${els.detailTitleInput.scrollHeight}px`;
      }
    });
    els.detailTitleInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        els.detailTitleInput.blur();
      }
    });
    els.detailTitleInput.addEventListener("blur", () => {
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      const next = els.detailTitleInput.value.trim();
      if (!next) {
        els.detailTitleInput.value = task.title;
        return;
      }
      if (next !== task.title) updateTask(task.id, { title: next });
    });

    els.addStepForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (state.selectedTaskId) {
        addStep(state.selectedTaskId, els.addStepInput.value, state.pendingStepDeadline || null);
      }
    });
    if (els.addStepDeadlineBtn) {
      els.addStepDeadlineBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openFluentDatePicker(els.addStepDeadlineBtn, {
          value: state.pendingStepDeadline || "",
          includeTime: false,
          onSelect: (iso) => {
            state.pendingStepDeadline = iso || null;
            els.addStepDeadlineBtn.classList.toggle("has-date", Boolean(state.pendingStepDeadline));
            els.addStepDeadlineBtn.title = state.pendingStepDeadline
              ? I18n.formatDueDate(state.pendingStepDeadline, state.lang)
              : t("stepDeadlineTitle");
          }
        });
      });
    }

    els.detailMyDayBtn.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      toggleTaskMyDay(task);
    });

    if (els.detailMitBtn) {
      els.detailMitBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        const today = todayISO();
        if (e.target.closest("#detail-mit-remove") && task.mit_date === today) {
          removeTaskFromMit(task.id, today).then(() => showToast(t("mitRemovedToast")));
          return;
        }
        openMitReplaceOrAssign(task, els.detailMitBtn, today);
      });
    }

    // Quick-pick progressive toggles in Detail Panel
    document.querySelectorAll("[data-toggle-quick]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const key = btn.dataset.toggleQuick;
        state.openDetailQuickProp = state.openDetailQuickProp === key ? null : key;
        renderDetailPanel();
      });
    });

    // Start date bindings
    els.detailStartBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      openFluentDatePicker(els.detailStartBtn, {
        value: task.start_date || "",
        includeTime: false,
        onSelect: (iso) => applyStartDateChange(task, iso || null)
      });
    });
    els.detailStartClear.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (task) updateTask(task.id, { start_date: null });
    });

    // End date bindings
    els.detailEndBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      openFluentDatePicker(els.detailEndBtn, {
        value: getTaskEnd(task) || "",
        includeTime: false,
        onSelect: (iso) => applyEndDateChange(task, iso || null)
      });
    });
    els.detailEndClear.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (task) updateTask(task.id, { end_date: null, scheduled_time: null });
    });

    if (els.detailTimeInput) {
      els.detailTimeInput.addEventListener("change", () => {
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        const val = els.detailTimeInput.value.trim();
        const patch = { scheduled_time: val || null };
        if (val && !getTaskEnd(task) && !task.start_date) {
          const td = todayISO();
          patch.start_date = td;
          patch.end_date = td;
        }
        updateTask(task.id, patch);
      });
    }
    if (els.detailTimeClear) {
      els.detailTimeClear.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (task) updateTask(task.id, { scheduled_time: null });
      });
    }

    // Duration bindings
    const commitDurationInput = () => {
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      const raw = els.detailDurationNum.value.trim();
      if (!raw) {
        applyDurationMinutesChange(task, null);
        return;
      }
      const unit = els.detailDurationUnit.value;
      const mins = partsToMinutes(raw, unit);
      if (mins !== null && mins !== task.duration_minutes) {
        applyDurationMinutesChange(task, mins, unit);
      }
    };
    els.detailDurationNum.addEventListener("change", commitDurationInput);
    els.detailDurationNum.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitDurationInput();
      }
    });
    els.detailDurationUnit.addEventListener("change", () => {
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      const raw = els.detailDurationNum.value.trim();
      if (raw) {
        const unit = els.detailDurationUnit.value;
        applyDurationMinutesChange(task, partsToMinutes(raw, unit), unit);
      }
    });
    els.detailDurationClear.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (task) applyDurationMinutesChange(task, null);
    });
    document.querySelectorAll("[data-dur-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        const mins = Number(btn.dataset.durPreset);
        const unit = mins >= 1440 ? "d" : mins >= 60 ? "h" : "m";
        state.openDetailQuickProp = null;
        applyDurationMinutesChange(task, mins, unit);
      });
    });

    // Deadline & Reminder bindings
    els.detailDeadlineBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      openFluentDatePicker(els.detailDeadlineBtn, {
        value: task.deadline || "",
        includeTime: false,
        onSelect: (iso) => updateTask(task.id, { deadline: iso || null })
      });
    });
    els.detailDeadlineClear.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (task) updateTask(task.id, { deadline: null });
    });

    if (els.detailReminderBtn) {
      els.detailReminderBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        openFluentReminderPopover(els.detailReminderBtn, task);
      });
    }
    if (els.detailReminderClear) {
      els.detailReminderClear.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (task) updateTask(task.id, { reminders: null, remind_at: null });
      });
    }
    if (els.detailRecurrenceBtn) {
      els.detailRecurrenceBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        openFluentRecurrencePopover(els.detailRecurrenceBtn, task);
      });
    }
    if (els.detailRecurrenceClear) {
      els.detailRecurrenceClear.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (task) updateTask(task.id, { recurrence: null });
      });
    }
    if (els.detailCompleteForeverBtn) {
      els.detailCompleteForeverBtn.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (task && task.recurrence) {
          completeTaskForever(task, els.detailCompleteBtn);
        }
      });
    }
    if (els.fluentDatePopover) {
      els.fluentDatePopover.addEventListener("click", (e) => e.stopPropagation());
    }
    if (els.fluentSelectPopover) {
      els.fluentSelectPopover.addEventListener("click", (e) => e.stopPropagation());
    }
    if (els.fluentRecurrencePopover) {
      els.fluentRecurrencePopover.addEventListener("click", (e) => e.stopPropagation());
    }
    if (els.fluentReminderPopover) {
      els.fluentReminderPopover.addEventListener("click", (e) => e.stopPropagation());
    }

    if (els.detailListBtn) {
      els.detailListBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        const folderIds = new Set(state.folders.map((f) => f.id));
        const groups = [
          {
            label: "",
            options: [{ value: "", label: t("defaultTasksOption"), icon: "🏠" }]
          }
        ];
        const activeDetailLists = getActiveLists();
        for (const f of state.folders) {
          const childLists = activeDetailLists.filter((l) => l.folder_id === f.id);
          if (childLists.length === 0) continue;
          groups.push({
            label: f.name,
            icon: "📁",
            options: childLists.map((l) => ({
              value: l.id,
              label: l.name,
              icon: l.icon || "☰",
              color: LIST_THEMES.find((c) => c.id === l.theme)?.color || null
            }))
          });
        }
        const ungrouped = activeDetailLists.filter((l) => !l.folder_id || !folderIds.has(l.folder_id));
        if (ungrouped.length > 0) {
          groups.push({
            label: state.folders.length > 0 ? t("listLabel") : "",
            options: ungrouped.map((l) => ({
              value: l.id,
              label: l.name,
              icon: l.icon || "☰",
              color: LIST_THEMES.find((c) => c.id === l.theme)?.color || null
            }))
          });
        }
        openFluentSelectPopover(els.detailListBtn, {
          value: task.list_id || "",
          groups,
          onSelect: (val) => updateTask(task.id, { list_id: val || null })
        });
      });
    }

    if (els.detailGoalBtn) {
      els.detailGoalBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const task = getTaskById(state.selectedTaskId);
        if (!task) return;
        const groups = [
          {
            label: "",
            options: [{ value: "", label: t("goalNoLink"), icon: "○" }]
          }
        ];
        for (const g of (state.goals || [])) {
          if (g.status === "archived") continue;
          const gColor = (LIST_THEMES.find((c) => c.id === g.color) || {}).color || null;
          const opts = [
            { value: `g:${g.id}`, label: `${g.title} (${g.year})`, icon: g.icon || "🎯", color: gColor }
          ];
          for (const sg of (g.sub_goals || [])) {
            opts.push({
              value: `sg:${g.id}:${sg.id}`,
              label: `↳ ${sg.title}`,
              icon: sg.kind === "lifestyle" ? "🌱" : "🎯",
              color: gColor
            });
          }
          groups.push({ label: `${g.icon || "🎯"} ${g.title}`, options: opts });
        }
        const curVal = task.sub_goal_id && task.goal_id
          ? `sg:${task.goal_id}:${task.sub_goal_id}`
          : (task.goal_id ? `g:${task.goal_id}` : "");
        openFluentSelectPopover(els.detailGoalBtn, {
          value: curVal,
          groups,
          onSelect: (val) => {
            if (!val) {
              updateTask(task.id, { goal_id: null, sub_goal_id: null });
            } else if (val.startsWith("sg:")) {
              const [, gid, sgid] = val.split(":");
              updateTask(task.id, { goal_id: gid, sub_goal_id: sgid });
            } else if (val.startsWith("g:")) {
              updateTask(task.id, { goal_id: val.slice(2), sub_goal_id: null });
            }
          }
        });
      });
    }
    if (els.detailGoalClear) {
      els.detailGoalClear.addEventListener("click", () => {
        const task = getTaskById(state.selectedTaskId);
        if (task) updateTask(task.id, { goal_id: null, sub_goal_id: null });
      });
    }

    // Goals & Sub-Goals Modals Event Bindings
    const closeGoalModal = () => {
      if (els.goalModal) els.goalModal.classList.add("hidden");
      state.goalModalOnSaved = null;
    };
    if (els.btnCloseGoalModal) els.btnCloseGoalModal.addEventListener("click", closeGoalModal);
    if (els.btnCancelGoalModal) els.btnCancelGoalModal.addEventListener("click", closeGoalModal);
    if (els.goalModal) {
      els.goalModal.addEventListener("click", (e) => {
        if (e.target === els.goalModal) closeGoalModal();
      });
    }
    if (els.goalCoverFileInput) {
      els.goalCoverFileInput.addEventListener("change", () => {
        const f = els.goalCoverFileInput.files && els.goalCoverFileInput.files[0];
        if (f) uploadGoalCoverFile(f);
        els.goalCoverFileInput.value = "";
      });
    }
    if (els.btnRemoveGoalCover) {
      els.btnRemoveGoalCover.addEventListener("click", () => {
        state.goalModalCoverImage = null;
        state.coverSelectedRemoteId = null;
        renderGoalCoverPreview();
        renderGoalCoverSearchResults();
      });
    }
    if (els.btnCoverTabSearch) els.btnCoverTabSearch.addEventListener("click", () => setGoalCoverTab("search"));
    if (els.btnCoverTabUpload) els.btnCoverTabUpload.addEventListener("click", () => setGoalCoverTab("upload"));
    if (els.btnCoverTabColor) els.btnCoverTabColor.addEventListener("click", () => setGoalCoverTab("color"));
    if (els.btnGoalCoverSearch) {
      els.btnGoalCoverSearch.addEventListener("click", () => {
        if (els.goalCoverSearchInput) runCoverSearch(els.goalCoverSearchInput.value, false);
      });
    }
    if (els.goalCoverSearchInput) {
      els.goalCoverSearchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          e.stopPropagation();
          runCoverSearch(els.goalCoverSearchInput.value, false);
        }
      });
    }
    if (els.btnGoalCoverLoadMore) {
      els.btnGoalCoverLoadMore.addEventListener("click", () => {
        if (state.coverSearchQuery && !state.coverSearchLoading) {
          runCoverSearch(state.coverSearchQuery, true);
        }
      });
    }
    if (els.goalInputArea) {
      els.goalInputArea.addEventListener("change", () => {
        if (state.coverTab === "search") renderGoalCoverChips();
        if (state.coverTab === "color") renderGoalCoverColorPreview();
      });
    }
    if (els.goalInputTitle) {
      els.goalInputTitle.addEventListener("input", () => {
        if (els.goalModal && !els.goalModal.classList.contains("hidden") && state.coverTab === "search") {
          renderGoalCoverChips();
        }
      });
    }
    if (els.btnCoverOpenUnsplashSettings) {
      els.btnCoverOpenUnsplashSettings.addEventListener("click", () => {
        closeGoalModal();
        renderAiConfig();
        renderUnsplashConfig();
        syncMobileSettingsAccordions("settings-sec-unsplash-wrap");
        els.settingsModal.classList.remove("hidden");
        setTimeout(() => {
          $("settings-sec-unsplash-wrap")?.scrollIntoView({ behavior: "smooth", block: "center" });
          els.unsplashKeyInput?.focus();
        }, 60);
      });
    }
    document.addEventListener("paste", (e) => {
      if (!els.goalModal || els.goalModal.classList.contains("hidden")) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            uploadGoalCoverFile(f);
            break;
          }
        }
      }
    });
    if (els.visionDetailModal) {
      els.visionDetailModal.addEventListener("click", (e) => {
        if (e.target === els.visionDetailModal) closeVisionDetailModal();
      });
    }
    document.querySelectorAll("#goal-status-seg [data-goal-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.goalModalStatus = btn.dataset.goalStatus || "active";
        syncGoalStatusSegUI();
      });
    });
    if (els.goalModalForm) {
      els.goalModalForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
          title: els.goalInputTitle.value.trim(),
          why: els.goalInputWhy.value.trim(),
          year: Number(els.goalInputYear.value) || 2027,
          area: els.goalInputArea.value || "personal",
          icon: state.goalModalIcon || "🎯",
          color: state.goalModalColor || "blue",
          status: state.goalModalStatus || "active",
          cover_image: state.goalModalCoverImage || null
        };
        if (!payload.title) return;
        const onSavedCb = state.goalModalOnSaved;
        try {
          if (state.editingGoalId) {
            const updated = await apiRequest(`/api/goals/${state.editingGoalId}`, {
              method: "PATCH",
              body: JSON.stringify(payload)
            });
            upsertGoalInState(updated);
          } else {
            const created = await apiRequest("/api/goals", {
              method: "POST",
              body: JSON.stringify(payload)
            });
            upsertGoalInState(created);
            if (!onSavedCb) state.goalYear = created.year;
          }
          closeGoalModal();
          renderAll();
          notifyGoalsChanged();
          if (typeof onSavedCb === "function") onSavedCb();
          showToast(t("goalSavedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    if (els.btnDeleteGoalModal) {
      els.btnDeleteGoalModal.addEventListener("click", async () => {
        const g = state.goals.find((x) => x.id === state.editingGoalId);
        if (!g || !window.confirm(t("goalDeleteConfirm", g.title))) return;
        const onSavedCb = state.goalModalOnSaved;
        try {
          await apiRequest(`/api/goals/${g.id}`, { method: "DELETE" });
          state.goals = state.goals.filter((x) => x.id !== g.id);
          state.tasks.forEach((tk) => {
            if (tk.goal_id === g.id) { tk.goal_id = null; tk.sub_goal_id = null; }
          });
          if (state.visionDetailGoalId === g.id) closeVisionDetailModal();
          closeGoalModal();
          renderAll();
          notifyGoalsChanged();
          if (typeof onSavedCb === "function") onSavedCb();
          showToast(t("goalDeletedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    const closeSubGoalModal = () => {
      if (els.subgoalModal) els.subgoalModal.classList.add("hidden");
      state.subGoalModalOnSaved = null;
    };
    if (els.btnCloseSubgoalModal) els.btnCloseSubgoalModal.addEventListener("click", closeSubGoalModal);
    if (els.btnCancelSubgoalModal) els.btnCancelSubgoalModal.addEventListener("click", closeSubGoalModal);
    if (els.subgoalModal) {
      els.subgoalModal.addEventListener("click", (e) => {
        if (e.target === els.subgoalModal) closeSubGoalModal();
      });
    }
    if (els.segSgProject) {
      els.segSgProject.addEventListener("click", () => {
        state.subGoalModalKind = "project";
        syncSubGoalModalKindUI();
      });
    }
    if (els.segSgLifestyle) {
      els.segSgLifestyle.addEventListener("click", () => {
        state.subGoalModalKind = "lifestyle";
        syncSubGoalModalKindUI();
      });
    }
    if (els.subgoalInputHorizon) {
      els.subgoalInputHorizon.addEventListener("change", syncSubGoalModalKindUI);
    }
    if (els.subgoalModalForm) {
      els.subgoalModalForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = els.subgoalInputTitle.value.trim();
        if (!title) return;
        const kind = state.subGoalModalKind;
        const payload = { title, kind };
        if (kind === "project") {
          payload.horizon_type = els.subgoalInputHorizon.value || "quarter";
          payload.horizon_quarter = payload.horizon_type === "quarter" ? Number(els.subgoalInputQuarter.value) : null;
          payload.horizon_month = payload.horizon_type === "month" ? Number(els.subgoalInputMonth.value) : null;
          const mtRaw = els.subgoalInputMetricTarget.value.trim();
          payload.metric_target = mtRaw ? Number(mtRaw) : null;
          payload.metric_unit = els.subgoalInputMetricUnit.value.trim();
        } else {
          payload.horizon_type = "year";
          payload.cadence_target = Math.max(1, Math.min(31, Number(els.subgoalInputCadenceTarget.value) || 4));
          payload.cadence_period = els.subgoalInputCadencePeriod.value || "week";
          payload.current_level = (els.subgoalInputCurrentLevel?.value || "").trim().slice(0, 80);
        }
        const onSavedCb = state.subGoalModalOnSaved;
        try {
          if (state.editingSubGoalId) {
            const updated = await apiRequest(`/api/sub-goals/${state.editingSubGoalId}`, {
              method: "PATCH",
              body: JSON.stringify(payload)
            });
            upsertSubGoalInState(updated);
            if (kind === "lifestyle") {
              await loadBootstrap();
            }
          } else {
            const created = await apiRequest(`/api/goals/${state.subGoalParentId}/sub-goals`, {
              method: "POST",
              body: JSON.stringify(payload)
            });
            upsertSubGoalInState(created);
            if (kind === "lifestyle" && els.subgoalAutoTaskCheck && els.subgoalAutoTaskCheck.checked) {
              const td = todayISO();
              const autoTaskTitle = created.current_level
                ? `${created.title} — ${created.current_level}`
                : created.title;
              await createTaskWithSmartDefaults(autoTaskTitle, {
                goal_id: state.subGoalParentId,
                sub_goal_id: created.id,
                start_date: td,
                end_date: td,
                recurrence: { type: "daily", interval: 1, basis: "schedule", text: "everyday" },
                skipNlp: true
              });
            }
          }
          closeSubGoalModal();
          renderAll();
          notifyGoalsChanged();
          if (typeof onSavedCb === "function") onSavedCb();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    if (els.btnDeleteSubgoalModal) {
      els.btnDeleteSubgoalModal.addEventListener("click", async () => {
        const sgId = state.editingSubGoalId;
        if (!sgId) return;
        const g = state.goals.find((x) => x.id === state.subGoalParentId);
        const sg = g ? (g.sub_goals || []).find((x) => x.id === sgId) : null;
        if (!sg || !window.confirm(t("subgoalDeleteConfirm", sg.title))) return;
        try {
          await apiRequest(`/api/sub-goals/${sgId}`, { method: "DELETE" });
          if (g) g.sub_goals = (g.sub_goals || []).filter((x) => x.id !== sgId);
          state.tasks.forEach((tk) => { if (tk.sub_goal_id === sgId) tk.sub_goal_id = null; });
          closeSubGoalModal();
          renderAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    const closeGoalAiModal = () => els.goalAiModal && els.goalAiModal.classList.add("hidden");
    if (els.btnCloseGoalAiModal) els.btnCloseGoalAiModal.addEventListener("click", closeGoalAiModal);
    if (els.goalAiModal) {
      els.goalAiModal.addEventListener("click", (e) => {
        if (e.target === els.goalAiModal) closeGoalAiModal();
      });
    }
    if (els.btnGoalAiApply) {
      els.btnGoalAiApply.addEventListener("click", async () => {
        const selected = (state.goalAiSuggestions || []).filter((x) => x._checked);
        if (!selected.length || !state.goalAiTargetId) return;
        els.btnGoalAiApply.disabled = true;
        let createdCount = 0;
        for (const item of selected) {
          try {
            const sg = await apiRequest(`/api/goals/${state.goalAiTargetId}/sub-goals`, {
              method: "POST",
              body: JSON.stringify(item)
            });
            upsertSubGoalInState(sg);
            createdCount++;
          } catch (_) {}
        }
        closeGoalAiModal();
        renderAll();
        showToast(t("goalAiRoadmapAdded", createdCount));
      });
    }

    const saveNoteNow = async () => {
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      const nextNote = els.detailNoteInput.value;
      if (nextNote === (task.note || "")) return;
      const res = await updateTask(task.id, { note: nextNote });
      if (res) {
        els.noteSaveStatus.textContent = t("noteSaved");
        setTimeout(() => {
          els.noteSaveStatus.textContent = "";
        }, 1600);
      }
    };

    els.detailNoteInput.addEventListener("input", () => {
      clearTimeout(state.noteSaveTimer);
      state.noteSaveTimer = setTimeout(saveNoteNow, 500);
    });
    els.detailNoteInput.addEventListener("blur", () => {
      clearTimeout(state.noteSaveTimer);
      saveNoteNow();
    });

    if (els.noteMdToolbar) {
      els.noteMdToolbar.querySelectorAll("[data-md]").forEach((btn) => {
        btn.addEventListener("mousedown", (e) => e.preventDefault());
        btn.addEventListener("click", () => applyMarkdownAction(btn.dataset.md));
      });
    }
    if (els.btnNotePreview) {
      els.btnNotePreview.addEventListener("click", () => {
        clearTimeout(state.noteSaveTimer);
        saveNoteNow();
        state.notePreviewMode = !state.notePreviewMode;
        const task = getTaskById(state.selectedTaskId);
        renderNoteArea(task);
        if (!state.notePreviewMode) els.detailNoteInput.focus();
      });
    }
    if (els.detailNotePreview) {
      els.detailNotePreview.addEventListener("click", async (e) => {
        const cb = e.target.closest("input[type='checkbox'][data-md-line-idx]");
        if (cb) {
          e.stopPropagation();
          const task = getTaskById(state.selectedTaskId);
          if (!task) return;
          const lineIdx = Number(cb.dataset.mdLineIdx);
          const lines = (els.detailNoteInput.value || task.note || "").replace(/\r\n/g, "\n").split("\n");
          if (lineIdx >= 0 && lineIdx < lines.length) {
            lines[lineIdx] = lines[lineIdx].replace(/^(\s*[-*]\s+\[)[ xX](\])/, (_, pre, post) => `${pre}${cb.checked ? "x" : " "}${post}`);
            const updatedNote = lines.join("\n");
            els.detailNoteInput.value = updatedNote;
            renderNoteArea(task);
            await updateTask(task.id, { note: updatedNote });
          }
          return;
        }
        if (e.target.closest("a")) return;
        if (els.detailNotePreview.classList.contains("is-empty")) {
          state.notePreviewMode = false;
          renderNoteArea(getTaskById(state.selectedTaskId));
          els.detailNoteInput.focus();
        }
      });
    }

    els.detailDeleteBtn.addEventListener("click", () => {
      const task = getTaskById(state.selectedTaskId);
      if (!task) return;
      if (window.confirm(t("deleteTaskConfirm", task.title))) {
        deleteTask(task.id);
      }
    });

    // Export & Import inside Settings Modal (Authenticated fetch works in both Local & Cloud mode)
    els.btnExportJson.addEventListener("click", async () => {
      els.btnExportJson.disabled = true;
      try {
        const res = window.PersonalOSAuth && typeof window.PersonalOSAuth.authenticatedFetch === "function"
          ? await window.PersonalOSAuth.authenticatedFetch("/api/export?download=1", { method: "GET" })
          : await fetch("/api/export?download=1");
        if (!res.ok) {
          let errMsg = `${t("serverErrorPrefix")} (${res.status})`;
          try {
            const d = await res.json();
            if (d && d.error) errMsg = d.error;
          } catch (_) {}
          throw new Error(errMsg);
        }
        const disp = res.headers.get("Content-Disposition") || "";
        const match = /filename="?([^";]+)"?/i.exec(disp);
        const filename = match ? match[1] : `personal-os-backup-${I18n.toISODate(new Date())}.json`;
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast(t("exportToast"));
      } catch (err) {
        showToast(err.message, true);
      } finally {
        els.btnExportJson.disabled = false;
      }
    });
    els.importFileInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const mode = els.importModeSelect.value;
        const result = await apiRequest("/api/import", {
          method: "POST",
          body: JSON.stringify({
            ...parsed,
            mode,
            folders: parsed.folders || [],
            lists: parsed.lists || [],
            tasks: parsed.tasks || [],
            view_prefs: parsed.view_prefs || {}
          })
        });
        els.settingsModal.classList.add("hidden");
        await loadBootstrap();
        showToast(t("importSuccess", result.folders_count || 0, result.lists_count, result.tasks_count));
      } catch (err) {
        showToast(t("importError", err.message), true);
      } finally {
        els.importFileInput.value = "";
      }
    });

    document.addEventListener("click", (e) => {
      closeAllPopovers();
      if (els.addTaskForm && !els.addTaskForm.contains(e.target)) {
        const hasDraft = Boolean(
          els.addTaskInput.value.trim() ||
          state.draft.myDay ||
          state.draft.important ||
          state.draft.dueDate ||
          state.draft.deadline ||
          state.draft.durationMinutes ||
          (state.draft.priority && state.draft.priority !== "none")
        );
        if (!hasDraft) {
          els.addTaskOptions.classList.add("hidden");
        }
      }
    });

    document.addEventListener("keydown", (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        if (window.innerWidth <= 860) {
          if (els.sidebar.classList.contains("open")) closeMobileSidebar();
          else openMobileSidebar();
        } else {
          state.sidebarCollapsed = !state.sidebarCollapsed;
          localStorage.setItem("localTodo.sidebarCollapsed", String(state.sidebarCollapsed));
          document.body.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        els.searchInput.focus();
        els.searchInput.select();
        return;
      }

      if (!isTyping && e.key === "/") {
        e.preventDefault();
        els.searchInput.focus();
        return;
      }

      if (!isTyping && e.key.toLowerCase() === "n") {
        e.preventDefault();
        if (getViewMode() === "board") {
          const boardInput = document.querySelector(".board-add-input");
          if (boardInput) boardInput.focus();
        } else {
          els.addTaskInput.focus();
        }
        return;
      }

      if (e.key === "Escape") {
        if (closeAllPopovers()) return;
        if (els.lifeAreasModal && !els.lifeAreasModal.classList.contains("hidden")) {
          els.lifeAreasModal.classList.add("hidden");
        } else if (els.goalAiModal && !els.goalAiModal.classList.contains("hidden")) {
          els.goalAiModal.classList.add("hidden");
        } else if (els.subgoalModal && !els.subgoalModal.classList.contains("hidden")) {
          els.subgoalModal.classList.add("hidden");
        } else if (els.goalModal && !els.goalModal.classList.contains("hidden")) {
          els.goalModal.classList.add("hidden");
        } else if (els.visionDetailModal && !els.visionDetailModal.classList.contains("hidden")) {
          closeVisionDetailModal();
        } else if (els.aiParseModal && !els.aiParseModal.classList.contains("hidden")) {
          els.aiParseModal.classList.add("hidden");
        } else if (!els.settingsModal.classList.contains("hidden")) {
          els.settingsModal.classList.add("hidden");
        } else if (state.suggestionsOpen) {
          state.suggestionsOpen = false;
          renderHeader();
          renderSuggestions();
        } else if (state.selectedTaskId) {
          state.selectedTaskId = null;
          renderTasks();
          renderDetailPanel();
        }
      }
    });

    // Life Areas Modal bindings
    const closeLifeAreasModal = () => els.lifeAreasModal && els.lifeAreasModal.classList.add("hidden");
    if (els.btnCloseLifeAreasModal) els.btnCloseLifeAreasModal.addEventListener("click", closeLifeAreasModal);
    if (els.lifeAreasModal) {
      els.lifeAreasModal.addEventListener("click", (e) => {
        if (e.target === els.lifeAreasModal) closeLifeAreasModal();
      });
    }
    if (els.lifeAreaAddForm) {
      els.lifeAreaAddForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = els.lifeAreaNameInput.value.trim();
        if (!name) return;
        try {
          const created = await apiRequest("/api/life-areas", {
            method: "POST",
            body: JSON.stringify({
              name,
              icon: state.lifeAreaNewIcon || "🎯",
              color: state.lifeAreaNewColor || "blue"
            })
          });
          state.lifeAreas.push(created);
          els.lifeAreaNameInput.value = "";
          renderLifeAreasModalList();
          renderAll();
          notifyLifeAreasChanged();
          showToast(t("lifeAreaSavedToast"));
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    // Upgrade ALL 10 native <select> elements across the app to Material 3 / Fluent 2 Popovers!
    enhanceNativeSelect(els.goalInputArea, { fullWidth: true });
    enhanceNativeSelect(els.subgoalInputHorizon, { fullWidth: true });
    enhanceNativeSelect(els.subgoalInputQuarter, { fullWidth: true });
    enhanceNativeSelect(els.subgoalInputMonth, { fullWidth: true });
    enhanceNativeSelect(els.subgoalInputCadencePeriod, { fullWidth: true });
    enhanceNativeSelect(els.listFolderSelect, { fullWidth: true, compact: true, keepParentPopover: true });
    enhanceNativeSelect(els.detailDurationUnit, { compact: true });
    enhanceNativeSelect(els.soundStyleSelect, { compact: true });
    enhanceNativeSelect(els.defaultReminderSelect, { compact: true });
    if (els.btnExtCalSyncAll) {
      els.btnExtCalSyncAll.addEventListener("click", () => syncAllExternalCalendars(els.btnExtCalSyncAll));
    }
    if (els.extCalAddForm) {
      els.extCalAddForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = els.extCalNameInput.value.trim();
        const icsUrl = els.extCalUrlInput.value.trim();
        const color = els.extCalColorSelect ? els.extCalColorSelect.value : "blue";
        if (!name || !icsUrl) return;
        els.btnExtCalAdd.disabled = true;
        try {
          const created = await apiRequest("/api/calendars", {
            method: "POST",
            body: JSON.stringify({ name, ics_url: icsUrl, color, sync_now: true })
          });
          state.externalCalendars.push(created);
          state.externalEventsRange = "";
          els.extCalNameInput.value = "";
          els.extCalUrlInput.value = "";
          renderExternalCalendarsSettings();
          renderTasks();
          showToast(t("extCalAddedToast", name));
        } catch (err) {
          showToast(err.message, true);
        } finally {
          els.btnExtCalAdd.disabled = false;
        }
      });
    }
    const btnExtCalFile = $("btn-ext-cal-file-import");
    const inpExtCalFile = $("ext-cal-file-input");
    if (btnExtCalFile && inpExtCalFile) {
      btnExtCalFile.addEventListener("click", () => inpExtCalFile.click());
      inpExtCalFile.addEventListener("change", async () => {
        const file = inpExtCalFile.files && inpExtCalFile.files[0];
        inpExtCalFile.value = "";
        if (!file) return;
        const defaultName = (els.extCalNameInput && els.extCalNameInput.value.trim()) ||
          file.name.replace(/\.ics$/i, "").slice(0, 60) || "Google Calendar";
        const color = els.extCalColorSelect ? els.extCalColorSelect.value : "blue";
        btnExtCalFile.disabled = true;
        try {
          const icsText = await file.text();
          const created = await apiRequest("/api/calendars", {
            method: "POST",
            body: JSON.stringify({ name: defaultName, ics_text: icsText, color })
          });
          state.externalCalendars.push(created);
          state.externalEventsRange = "";
          if (els.extCalNameInput) els.extCalNameInput.value = "";
          renderExternalCalendarsSettings();
          renderTasks();
          showToast(t("extCalAddedToast", defaultName));
        } catch (err) {
          showToast(err.message, true);
        } finally {
          btnExtCalFile.disabled = false;
        }
      });
    }

    const btnStaticTour = $("btn-static-tour");
    if (btnStaticTour) {
      btnStaticTour.addEventListener("click", () => {
        if (window.PersonalOSTutorial && typeof window.PersonalOSTutorial.start === "function") {
          window.PersonalOSTutorial.start({ startStep: 0 });
        }
      });
    }

    const btnSettingsGuide = $("btn-settings-life-os-guide");
    if (btnSettingsGuide) {
      btnSettingsGuide.addEventListener("click", () => {
        els.settingsModal.classList.add("hidden");
        if (window.PersonalOSTutorial && typeof window.PersonalOSTutorial.start === "function") {
          window.PersonalOSTutorial.start({ startStep: 0 });
        }
      });
    }

    enhanceNativeSelect(els.aiModelSelect, { compact: true });
    enhanceNativeSelect(els.importModeSelect, { compact: true });
    if (els.extCalColorSelect) enhanceNativeSelect(els.extCalColorSelect, { compact: true });

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      els.settingsPwaRow.classList.remove("hidden");
    });

    els.btnInstallPwa.addEventListener("click", async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      els.settingsPwaRow.classList.add("hidden");
    });
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
      navigator.serviceWorker.addEventListener("message", (event) => {
        const data = event && event.data;
        if (!data || data.type !== "REMINDER_NOTIFICATION_ACTION" || !data.taskId) return;
        const task = getTaskById(data.taskId);
        if (!task) return;
        if (data.action === "snooze10") {
          setSnoozedReminder(task.id, 10);
        } else if (data.action === "complete") {
          clearSnoozedReminder(task.id);
          if (!task.completed) toggleTaskCompleted(task);
        } else {
          focusAndOpenTask(task.id);
        }
      });
    }
  }

  window.LocalTodoBridge = {
    getState: () => state,
    apiRequest,
    createTaskWithSmartDefaults,
    updateTask,
    upsertTaskLocal: (task) => {
      if (task && task.id) upsertTaskInState(task);
    },
    toggleTaskCompleted,
    selectTask,
    closeDetailPanel: () => {
      if (state.selectedTaskId !== null) {
        state.selectedTaskId = null;
        renderDetailPanel();
      }
    },
    mountWeeklyPlanTimeGrid,
    loadExternalEventsForRange,
    assignTaskToMitSlot,
    removeTaskFromMit,
    openMitPickerPopover,
    openMitReplaceOrAssign,
    openMitSlotSwitchPopover,
    getArchivedListIdsSet,
    getYearVisionForDate,
    updateGoal: patchGoalQuick,
    saveCoachingPrompts,
    loadBootstrap,
    showToast,
    openFluentSelectPopover,
    openLifeAreasModal,
    openGoalModal,
    openSubGoalModal,
    openVisionDetailModal,
    getGoalAreaLabel,
    getGoalAreaIcon,
    getGoalAreaColor,
    goalCoverUrl,
    flushNorthStarSave,
    refreshGoalsView: () => {
      renderAll();
    },
    openGoalsVisionYear: (year) => {
      state.goalHorizon = "year";
      localStorage.setItem("localTodo.goalHorizon", "year");
      if (year) state.goalYear = Number(year);
      state.goalAreaFilter = "all";
      selectView("goals");
    },
    updateYearVisionLocal: (vision) => {
      if (vision && vision.year != null) {
        state.yearVisions[String(vision.year)] = vision;
        const activeEl = document.activeElement;
        const isEditingNs = activeEl && (activeEl.id === "vision-north-star-input" || activeEl.id === "vision-north-star-subtitle");
        if (!isEditingNs && state.activeView === "goals" && state.goalHorizon === "year" && state.goalYear === Number(vision.year)) {
          renderTasks();
        }
      }
    },
    notifyGoalsChanged,
    playCompleteSound,
    closeMobileSidebar,
    syncMobileBottomNav,
    syncMobileFab,
    updateMobileThemeColor
  };

  let pendingRemoteSync = false;
  let remoteSyncDebounce = null;

  function isUserActivelyEditing() {
    const active = document.activeElement;
    if (active) {
      const tag = (active.tagName || "").toUpperCase();
      if (tag === "TEXTAREA" || tag === "INPUT" || active.isContentEditable) {
        return true;
      }
    }
    if (state.pendingNorthStarSave) return true;
    if (window.DiaryShared && typeof window.DiaryShared.isEditingDiary === "function" && window.DiaryShared.isEditingDiary()) {
      return true;
    }
    if (window.DiaryReviews && typeof window.DiaryReviews.isEditingReview === "function" && window.DiaryReviews.isEditingReview()) {
      return true;
    }
    return false;
  }

  function applyRemoteSyncRefresh() {
    if (isUserActivelyEditing()) {
      pendingRemoteSync = true;
      return;
    }
    pendingRemoteSync = false;
    if (remoteSyncDebounce) clearTimeout(remoteSyncDebounce);
    remoteSyncDebounce = setTimeout(async () => {
      try {
        await loadBootstrap();
        if (window.PersonalOSAuth) window.PersonalOSAuth.setSyncStatus("synced");
        window.dispatchEvent(new CustomEvent("personalos:remote-sync-applied"));
      } catch (_) {}
    }, 250);
  }

  document.addEventListener("focusout", () => {
    if (pendingRemoteSync) {
      setTimeout(() => {
        if (pendingRemoteSync && !isUserActivelyEditing()) {
          applyRemoteSyncRefresh();
        }
      }, 350);
    }
  });

  window.addEventListener("personalos:sync-status", () => {
    updateBrandSub();
    renderCloudAccountSettings();
  });

  window.addEventListener("personalos:lang-changed", () => {
    state.lang = I18n.getLang();
    applyStaticTranslations();
    renderAll();
  });

  window.addEventListener("personalos:remote-sync", () => {
    applyRemoteSyncRefresh();
  });

  window.addEventListener("personalos:auth-changed", (ev) => {
    const authed = Boolean(ev && ev.detail && ev.detail.authenticated);
    updateBrandSub();
    renderCloudAccountSettings();
    if (authed) {
      loadBootstrap();
    }
  });

  async function checkDiaryMigrateAvailability() {
    if (!els.diaryMigrateSettingsBox || isCloudMode() || isStaticMode()) return;
    try {
      const res = await api("/api/diary/migrate/preview");
      els.diaryMigrateSettingsBox.classList.toggle("hidden", !(res && res.available));
    } catch (_) {
      els.diaryMigrateSettingsBox.classList.add("hidden");
    }
  }

  // --- Local 1-Click Auto-Update (GitHub Releases) ---
  let updateState = null;
  let updatePollTimer = null;
  let updateBannerDismissed = false;

  function renderUpdateUI() {
    const secWrap = $("settings-sec-update-wrap");
    const secTitle = $("settings-sec-update");
    const verEl = $("update-current-version");
    const badgeEl = $("update-status-badge");
    const descEl = $("update-status-desc");
    const progWrap = $("update-progress-wrap");
    const progBar = $("update-progress-bar");
    const btnCheck = $("btn-check-update");
    const btnApply = $("btn-apply-update");
    const banner = $("update-available-banner");
    const bannerText = $("update-banner-text");
    const btnBannerNow = $("btn-banner-update-now");
    const btnBannerLater = $("btn-banner-update-later");

    if (secTitle) secTitle.textContent = t("settingsSecUpdate");
    if (btnCheck && (!updateState || updateState.state !== "checking")) {
      btnCheck.textContent = t("updateCheckBtn");
    }
    if (btnApply) btnApply.textContent = t("updateApplyBtn");
    if (btnBannerLater) btnBannerLater.textContent = t("updateLaterBtn");

    if (isCloudMode() || isStaticMode() || !updateState || updateState.enabled === false) {
      if (secWrap) secWrap.classList.add("hidden");
      if (banner) banner.classList.add("hidden");
      return;
    }

    if (secWrap) secWrap.classList.remove("hidden");
    const curVer = updateState.current_version || "1.0.0";
    if (verEl) verEl.textContent = `Personal OS v${curVer}`;

    const st = updateState.state || "idle";
    const rel = updateState.release || null;
    const avail = Boolean(updateState.update_available && rel && rel.version);
    const busy = st === "checking" || st === "downloading" || st === "installing";

    if (btnCheck) {
      btnCheck.disabled = busy || !updateState.configured;
      btnCheck.textContent = st === "checking" ? t("updateChecking") : t("updateCheckBtn");
    }

    if (badgeEl) {
      badgeEl.classList.remove("hidden", "is-available", "is-latest", "is-error");
      if (avail) {
        badgeEl.textContent = t("updateBadgeNew", rel.version);
        badgeEl.classList.add("is-available");
      } else if (st === "up_to_date") {
        badgeEl.textContent = t("updateBadgeLatest");
        badgeEl.classList.add("is-latest");
      } else {
        badgeEl.classList.add("hidden");
      }
    }

    if (descEl) {
      if (!updateState.configured) {
        descEl.textContent = t("updateUnconfigured");
      } else if (st === "downloading") {
        descEl.textContent = t("updateDownloading", updateState.progress_pct || 0);
      } else if (st === "installing") {
        descEl.textContent = t("updateInstalling");
      } else if (st === "error" && updateState.error) {
        descEl.textContent = updateState.error;
      } else if (avail) {
        descEl.textContent = t("updateAvailableDesc", rel.version);
      } else if (st === "up_to_date") {
        descEl.textContent = t("updateUpToDate");
      } else {
        descEl.textContent = updateState.repo ? `GitHub: ${updateState.repo}` : "";
      }
    }

    if (progWrap && progBar) {
      const showProg = st === "downloading" || st === "installing";
      progWrap.classList.toggle("hidden", !showProg);
      progBar.style.width = `${st === "installing" ? 100 : (updateState.progress_pct || 0)}%`;
    }

    if (btnApply) {
      btnApply.classList.toggle("hidden", !avail);
      btnApply.disabled = busy;
      btnApply.textContent = updateState.can_self_update ? t("updateApplyBtn") : t("updateOpenReleaseBtn");
    }

    if (banner && bannerText && btnBannerNow) {
      const showBanner = avail && !updateBannerDismissed && st !== "installing";
      banner.classList.toggle("hidden", !showBanner);
      if (showBanner) {
        bannerText.textContent = st === "downloading"
          ? t("updateDownloading", updateState.progress_pct || 0)
          : t("updateAvailableBanner", rel.version);
        btnBannerNow.disabled = busy;
        btnBannerNow.textContent = updateState.can_self_update ? t("updateApplyBtn") : t("updateOpenReleaseBtn");
      }
    }
  }

  async function loadUpdateStatus() {
    if (isCloudMode() || isStaticMode()) return;
    try {
      updateState = await api("/api/update/status");
      renderUpdateUI();
    } catch (_) {
      // Ignore if endpoint unavailable
    }
  }

  async function checkForUpdates(force = false) {
    if (isCloudMode() || isStaticMode()) return;
    try {
      if (updateState) {
        updateState = { ...updateState, state: "checking", error: "" };
        renderUpdateUI();
      }
      updateState = await api("/api/update/check", {
        method: "POST",
        body: JSON.stringify({ force: Boolean(force) })
      });
      if (updateState.update_available) updateBannerDismissed = false;
      renderUpdateUI();
    } catch (err) {
      if (force) showToast(err.message, true);
    }
  }

  function waitForRelaunchAfterUpdate() {
    if (updatePollTimer) clearInterval(updatePollTimer);
    let sawOffline = false;
    updatePollTimer = setInterval(async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (res.ok && sawOffline) {
          clearInterval(updatePollTimer);
          updatePollTimer = null;
          window.location.reload();
        }
      } catch (_) {
        sawOffline = true;
      }
    }, 1500);
  }

  async function applyAppUpdate() {
    if (!updateState || !updateState.release) return;
    const rel = updateState.release;
    if (!updateState.can_self_update) {
      if (rel.html_url) window.open(rel.html_url, "_blank", "noopener,noreferrer");
      return;
    }
    if (!window.confirm(t("updateConfirm", rel.version))) return;
    try {
      updateState = await api("/api/update/apply", { method: "POST", body: "{}" });
      renderUpdateUI();
      if (updatePollTimer) clearInterval(updatePollTimer);
      updatePollTimer = setInterval(async () => {
        try {
          updateState = await api("/api/update/status");
          renderUpdateUI();
          if (updateState.state === "installing") {
            waitForRelaunchAfterUpdate();
          } else if (updateState.state === "error") {
            clearInterval(updatePollTimer);
            updatePollTimer = null;
            if (updateState.error) showToast(updateState.error, true);
          }
        } catch (_) {
          // Server is shutting down for installer
          waitForRelaunchAfterUpdate();
        }
      }, 600);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function bindUpdateEvents() {
    const btnCheck = $("btn-check-update");
    const btnApply = $("btn-apply-update");
    const btnBannerNow = $("btn-banner-update-now");
    const btnBannerLater = $("btn-banner-update-later");
    if (btnCheck) btnCheck.addEventListener("click", () => checkForUpdates(true));
    if (btnApply) btnApply.addEventListener("click", () => applyAppUpdate());
    if (btnBannerNow) btnBannerNow.addEventListener("click", () => applyAppUpdate());
    if (btnBannerLater) {
      btnBannerLater.addEventListener("click", () => {
        updateBannerDismissed = true;
        renderUpdateUI();
      });
    }
  }

  function initMobileSettingsAccordions() {
    const body = document.querySelector(".settings-modal-body");
    if (!body || body.dataset.mobileAccordionBound === "1") return;
    body.dataset.mobileAccordionBound = "1";

    const collapsibleIds = new Set([
      "settings-sec-guide-wrap",
      "settings-sec-ai-wrap",
      "settings-sec-unsplash-wrap",
      "settings-sec-calendars-wrap",
      "settings-sec-remote-wrap",
      "settings-sec-update-wrap"
    ]);

    body.querySelectorAll(".settings-section").forEach((sec) => {
      const hasDataTitle = Boolean(sec.querySelector("#settings-sec-data"));
      const isGuide = sec.id === "settings-sec-guide-wrap";
      if (!collapsibleIds.has(sec.id) && !hasDataTitle) return;

      let titleEl = sec.querySelector(".settings-section-title");
      if (!titleEl && isGuide) {
        const strong = sec.querySelector("#settings-guide-title");
        titleEl = document.createElement("div");
        titleEl.className = "settings-section-title settings-mobile-only-title";
        titleEl.textContent = strong ? strong.textContent : "Life OS Guide";
        sec.insertBefore(titleEl, sec.firstChild);
      }
      if (!titleEl) return;

      sec.classList.add("is-mobile-accordion");
      titleEl.setAttribute("role", "button");
      titleEl.setAttribute("tabindex", "0");
      titleEl.setAttribute("aria-expanded", "true");

      const toggleSec = () => {
        if (window.innerWidth > 768) return;
        const collapsed = sec.classList.toggle("is-mobile-collapsed");
        titleEl.setAttribute("aria-expanded", String(!collapsed));
      };
      titleEl.addEventListener("click", toggleSec);
      titleEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleSec();
        }
      });
    });
  }

  function syncMobileSettingsAccordions(expandSectionId = null) {
    initMobileSettingsAccordions();
    const isMob = window.innerWidth <= 768;
    const body = document.querySelector(".settings-modal-body");
    if (!body) return;
    body.querySelectorAll(".settings-section.is-mobile-accordion").forEach((sec) => {
      const shouldExpand = !isMob || (expandSectionId && sec.id === expandSectionId);
      sec.classList.toggle("is-mobile-collapsed", !shouldExpand);
      const titleEl = sec.querySelector(".settings-section-title");
      if (titleEl) titleEl.setAttribute("aria-expanded", String(Boolean(shouldExpand)));
    });
  }

  bindEvents();
  bindUpdateEvents();
  initMobileSettingsAccordions();
  registerServiceWorker();
  renderAll();
  (async () => {
    const auth = window.PersonalOSAuth;
    if (auth && typeof auth.init === "function") {
      const res = await auth.init();
      updateBrandSub();
      renderCloudAccountSettings();
      if (res && res.authenticated) {
        await loadBootstrap();
      }
    } else {
      await loadBootstrap();
    }
    if (!isCloudMode()) {
      setTimeout(async () => {
        await loadUpdateStatus();
        if (updateState && updateState.enabled && updateState.configured) {
          checkForUpdates(false);
        }
      }, 3000);
    }
  })();
  setInterval(checkDueReminders, 15000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkDueReminders();
  });
  // Handle deep-link from notification click
  try {
    const initParams = new URLSearchParams(window.location.search);
    const openTaskId = initParams.get("task");
    if (openTaskId) {
      const waitAndOpen = () => {
        if (getTaskById(openTaskId)) {
          focusAndOpenTask(openTaskId);
          initParams.delete("task");
          const cleanUrl = window.location.pathname + (initParams.toString() ? `?${initParams}` : "") + window.location.hash;
          window.history.replaceState({}, "", cleanUrl);
        }
      };
      window.addEventListener("localtodo:bootstrap", waitAndOpen, { once: true });
    }
  } catch (_) {}
})();
