(() => {
  "use strict";

  // =========================================================================
  // Personal OS — Static Local-First Web PWA Backend Adapter (IndexedDB)
  // - Activates ONLY when running in Static mode (`__PERSONAL_OS_STATIC__`,
  //   `*.github.io`, or `?mode=static`).
  // - In Local SQLite and Cloud Run modes, exits immediately with zero hooks.
  // - Intercepts `window.fetch("/api/...")` and `navigator.sendBeacon("/api/...")`
  //   and fulfills the full Personal OS API contract against IndexedDB.
  // =========================================================================

  const IDBMod = typeof window !== "undefined"
    ? window.PersonalOSStaticIDB
    : (typeof require === "function" ? require("./static-idb.js") : null);

  const ALLOWED_THEMES = new Set(["blue", "purple", "pink", "red", "green", "teal", "orange", "slate"]);
  const ALLOWED_STATUSES = new Set(["todo", "in_progress", "done"]);
  const ALLOWED_PRIORITIES = new Set(["none", "low", "medium", "high"]);
  const ALLOWED_GOAL_STATUSES = new Set(["active", "completed", "archived", "deferred"]);
  const ALLOWED_FOCUS_TIERS = new Set(["must_win", "maintenance"]);
  const ALLOWED_COACHING_PROMPT_SCOPES = new Set([
    "life_canvas_lookback",
    "life_canvas_ahead",
    "daily_close",
    "daily_wrapup",
    "weekly_review",
    "weekly_plan"
  ]);
  const ALLOWED_PAPER_COLORS = new Set(["cream", "butter", "sage", "sky", "lavender", "blush", "sand", "white"]);
  const ALLOWED_QUADRANTS = new Set(["yellow", "green", "red", "blue"]);

  class ApiErr extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function uuid() {
    return IDBMod ? IDBMod.uuid() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function stripAccents(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  // -------------------------------------------------------------------------
  // Pure Date & Recurrence Helpers (Matches storage_backend.py)
  // -------------------------------------------------------------------------
  function parseIsoDate(s) {
    const m = String(s || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
      return null;
    }
    return d;
  }

  function formatUtcDate(d) {
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDays(d, n) {
    const out = new Date(d.getTime());
    out.setUTCDate(out.getUTCDate() + n);
    return out;
  }

  function daysInMonth(year, month1) {
    return new Date(Date.UTC(year, month1, 0)).getUTCDate();
  }

  function addMonthsClamped(d, months, preferredDay = null) {
    const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + months;
    const y = Math.floor(total / 12);
    const m0 = ((total % 12) + 12) % 12;
    const maxDay = daysInMonth(y, m0 + 1);
    const day = Math.min(preferredDay || d.getUTCDate(), maxDay);
    return new Date(Date.UTC(y, m0, day));
  }

  // JS getUTCDay(): 0=Sun..6=Sat -> Python weekday(): 0=Mon..6=Sun
  function pyWeekday(d) {
    return (d.getUTCDay() + 6) % 7;
  }

  function computeNextOccurrence(baseDate, rule) {
    const rtype = String((rule && rule.type) || "").toLowerCase();
    const interval = Math.max(1, Number((rule && rule.interval) || 1));

    if (rtype === "daily") {
      return addDays(baseDate, interval);
    }
    if (rtype === "weekdays") {
      let cur = addDays(baseDate, 1);
      while (pyWeekday(cur) >= 5) cur = addDays(cur, 1);
      return cur;
    }
    if (rtype === "weekends") {
      let cur = addDays(baseDate, 1);
      while (pyWeekday(cur) < 5) cur = addDays(cur, 1);
      return cur;
    }
    if (rtype === "weekly") {
      const days = Array.isArray(rule.days_of_week) && rule.days_of_week.length
        ? Array.from(new Set(rule.days_of_week.map(Number).filter((x) => x >= 0 && x <= 6))).sort((a, b) => a - b)
        : [pyWeekday(baseDate)];
      const curWd = pyWeekday(baseDate);
      const later = days.find((wd) => wd > curWd);
      if (later !== undefined) {
        return addDays(baseDate, later - curWd);
      }
      const deltaToNextMonday = 7 - curWd + (interval - 1) * 7;
      return addDays(baseDate, deltaToNextMonday + days[0]);
    }
    if (rtype === "monthly") {
      const dom = Number(rule.day_of_month) || baseDate.getUTCDate();
      return addMonthsClamped(baseDate, interval, dom);
    }
    if (rtype === "monthly_nth") {
      const nth = Number(rule.nth) || 1;
      const wd = Number(rule.weekday ?? pyWeekday(baseDate));
      const targetMonth = addMonthsClamped(new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), 1)), interval, 1);
      const y = targetMonth.getUTCFullYear();
      const m0 = targetMonth.getUTCMonth();
      const lastDay = daysInMonth(y, m0 + 1);
      const matching = [];
      for (let day = 1; day <= lastDay; day++) {
        const cand = new Date(Date.UTC(y, m0, day));
        if (pyWeekday(cand) === wd) matching.push(cand);
      }
      if (!matching.length) return addMonthsClamped(baseDate, interval);
      return nth < 0 ? matching[matching.length - 1] : matching[Math.min(nth - 1, matching.length - 1)];
    }
    if (rtype === "yearly") {
      return addMonthsClamped(baseDate, interval * 12, baseDate.getUTCDate());
    }
    return addDays(baseDate, 1);
  }

  function shiftIsoTimestampByDays(isoStr, deltaDays) {
    if (!isoStr || !deltaDays) return isoStr;
    const m = String(isoStr).match(/^(\d{4}-\d{2}-\d{2})(.*)$/);
    if (!m) return isoStr;
    const d = parseIsoDate(m[1]);
    if (!d) return isoStr;
    return formatUtcDate(addDays(d, deltaDays)) + m[2];
  }

  // -------------------------------------------------------------------------
  // Period Date Range Helpers (ISO-8601 week / month / quarter / year)
  // -------------------------------------------------------------------------
  function isoWeekToMonday(year, week) {
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const jan4Wd = pyWeekday(jan4);
    const week1Mon = addDays(jan4, -jan4Wd);
    return addDays(week1Mon, (week - 1) * 7);
  }

  function dateToIsoWeekKey(d) {
    const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dayNr = pyWeekday(target);
    target.setUTCDate(target.getUTCDate() - dayNr + 3);
    const isoYear = target.getUTCFullYear();
    const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
    const firstDayNr = pyWeekday(firstThursday);
    firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNr + 3);
    const weekNo = 1 + Math.round((target - firstThursday) / (7 * 86400000));
    return `${isoYear}-W${String(weekNo).padStart(2, "0")}`;
  }

  function periodDateRange(pt, pk) {
    const s = String(pk || "").trim();
    if (pt === "week") {
      const m = s.match(/^(\d{4})-W(\d{2})$/i);
      if (!m) throw new ApiErr(400, "Invalid week key (expected YYYY-Www)");
      const mon = isoWeekToMonday(Number(m[1]), Number(m[2]));
      return [mon, addDays(mon, 6)];
    }
    if (pt === "month") {
      const m = s.match(/^(\d{4})-(\d{2})$/);
      if (!m) throw new ApiErr(400, "Invalid month key (expected YYYY-MM)");
      const y = Number(m[1]);
      const mo = Number(m[2]);
      return [new Date(Date.UTC(y, mo - 1, 1)), new Date(Date.UTC(y, mo - 1, daysInMonth(y, mo)))];
    }
    if (pt === "quarter") {
      const m = s.match(/^(\d{4})-Q([1-4])$/i);
      if (!m) throw new ApiErr(400, "Invalid quarter key (expected YYYY-Q1..Q4)");
      const y = Number(m[1]);
      const q = Number(m[2]);
      const startMo = (q - 1) * 3 + 1;
      const endMo = startMo + 2;
      return [new Date(Date.UTC(y, startMo - 1, 1)), new Date(Date.UTC(y, endMo - 1, daysInMonth(y, endMo)))];
    }
    if (pt === "year") {
      const m = s.match(/^(\d{4})$/);
      if (!m) throw new ApiErr(400, "Invalid year key (expected YYYY)");
      const y = Number(m[1]);
      return [new Date(Date.UTC(y, 0, 1)), new Date(Date.UTC(y, 11, 31))];
    }
    throw new ApiErr(400, "Unsupported period_type");
  }

  function shiftPeriodKey(pt, pk, delta) {
    if (pt === "week") {
      const [mon] = periodDateRange("week", pk);
      return dateToIsoWeekKey(addDays(mon, delta * 7));
    }
    if (pt === "month") {
      const m = pk.match(/^(\d{4})-(\d{2})$/);
      const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + delta;
      const y = Math.floor(total / 12);
      const mo = ((total % 12) + 12) % 12 + 1;
      return `${y}-${String(mo).padStart(2, "0")}`;
    }
    if (pt === "quarter") {
      const m = pk.match(/^(\d{4})-Q([1-4])$/i);
      const total = Number(m[1]) * 4 + (Number(m[2]) - 1) + delta;
      const y = Math.floor(total / 4);
      const q = ((total % 4) + 4) % 4 + 1;
      return `${y}-Q${q}`;
    }
    if (pt === "year") {
      return String(Number(pk) + delta);
    }
    return pk;
  }

  function formatPeriodLabel(pt, pk, lang) {
    const isEn = lang === "en";
    if (pt === "week") {
      const m = pk.match(/^(\d{4})-W(\d{2})$/i);
      const w = m ? Number(m[2]) : pk;
      const y = m ? m[1] : "";
      return isEn ? `Week ${w}, ${y}` : `Tuần ${w} · ${y}`;
    }
    if (pt === "month") {
      const m = pk.match(/^(\d{4})-(\d{2})$/);
      const mo = m ? Number(m[2]) : pk;
      const y = m ? m[1] : "";
      return isEn ? `${pk}` : `Tháng ${mo}/${y}`;
    }
    if (pt === "quarter") {
      const m = pk.match(/^(\d{4})-Q([1-4])$/i);
      const q = m ? m[2] : pk;
      const y = m ? m[1] : "";
      return isEn ? `Q${q} ${y}` : `Quý ${q}/${y}`;
    }
    return isEn ? `Year ${pk}` : `Năm ${pk}`;
  }

  function childPeriodKeys(pt, pk) {
    if (pt === "month") {
      const [startD, endD] = periodDateRange("month", pk);
      const keys = [];
      const seen = new Set();
      let cur = startD;
      while (cur <= endD) {
        const wk = dateToIsoWeekKey(cur);
        if (!seen.has(wk)) {
          seen.add(wk);
          keys.push(wk);
        }
        cur = addDays(cur, 1);
      }
      return { childType: "week", keys };
    }
    if (pt === "quarter") {
      const m = pk.match(/^(\d{4})-Q([1-4])$/i);
      const y = Number(m[1]);
      const q = Number(m[2]);
      const sMo = (q - 1) * 3 + 1;
      return {
        childType: "month",
        keys: [0, 1, 2].map((i) => `${y}-${String(sMo + i).padStart(2, "0")}`)
      };
    }
    if (pt === "year") {
      return {
        childType: "quarter",
        keys: [1, 2, 3, 4].map((q) => `${pk}-Q${q}`)
      };
    }
    return { childType: null, keys: [] };
  }

  // -------------------------------------------------------------------------
  // Pure JS Minimal Uncompressed (STORE) ZIP Writer for Diary Export
  // -------------------------------------------------------------------------
  const CRC32_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBytes(entries) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = enc.encode(String(entry.name || "file.txt"));
      const dataBytes = entry.bytes instanceof Uint8Array
        ? entry.bytes
        : enc.encode(String(entry.text || ""));
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);
      lhv.setUint16(6, 0x0800, true); // UTF-8 flag
      lhv.setUint16(8, 0, true); // STORE
      lhv.setUint16(10, 0, true);
      lhv.setUint16(12, 0, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, size, true);
      lhv.setUint32(22, size, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      localParts.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0x0800, true);
      chv.setUint16(10, 0, true);
      chv.setUint16(12, 0, true);
      chv.setUint16(14, 0, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, size, true);
      chv.setUint32(24, size, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centralParts.push(ch);

      offset += lh.length + dataBytes.length;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of localParts) { out.set(p, pos); pos += p.length; }
    for (const p of centralParts) { out.set(p, pos); pos += p.length; }
    out.set(eocd, pos);
    return out;
  }

  // -------------------------------------------------------------------------
  // Diary Day Summary Aggregation Helper
  // -------------------------------------------------------------------------
  function computeDiaryDaySummary(dateStr, notes, ts) {
    if (!notes || !notes.length) {
      return {
        date: dateStr,
        primary_quadrant: "",
        top_emotion: "",
        note_count: 0,
        has_starred: false,
        updated_at: ts || nowIso()
      };
    }
    const quadCounts = { yellow: 0, green: 0, red: 0, blue: 0 };
    const emoCounts = new Map();
    let hasStarred = false;
    for (const n of notes) {
      if (n.is_starred || String(n.lesson_text || "").trim()) hasStarred = true;
      for (const em of (n.emotions || [])) {
        if (!em || typeof em !== "object") continue;
        if (ALLOWED_QUADRANTS.has(em.quadrant)) {
          quadCounts[em.quadrant]++;
        }
        const lbl = String(em.label_vi || em.label || em.label_en || "").trim();
        if (lbl) emoCounts.set(lbl, (emoCounts.get(lbl) || 0) + 1);
      }
    }
    let primaryQuad = "";
    let bestQ = 0;
    for (const [q, cnt] of Object.entries(quadCounts)) {
      if (cnt > bestQ) {
        bestQ = cnt;
        primaryQuad = q;
      }
    }
    let topEmo = "";
    let bestE = 0;
    for (const [lbl, cnt] of emoCounts.entries()) {
      if (cnt > bestE) {
        bestE = cnt;
        topEmo = lbl;
      }
    }
    return {
      date: dateStr,
      primary_quadrant: primaryQuad,
      top_emotion: topEmo,
      note_count: notes.length,
      has_starred: hasStarred,
      updated_at: ts || nowIso()
    };
  }

  function sanitizeNote(raw, defaultDate, defaultOrder, ts) {
    const paper = String(raw.paper_color || "cream").trim().toLowerCase();
    const lessonText = String(raw.lesson_text || "").replace(/\r\n/g, "\n").trim().slice(0, 4000);
    const emotions = Array.isArray(raw.emotions)
      ? raw.emotions
          .filter((e) => e && typeof e === "object")
          .slice(0, 12)
          .map((e) => ({
            id: String(e.id || "").slice(0, 80),
            label: String(e.label || e.label_vi || e.label_en || "").slice(0, 80),
            label_vi: String(e.label_vi || e.label || "").slice(0, 80),
            label_en: String(e.label_en || e.label || "").slice(0, 80),
            quadrant: ALLOWED_QUADRANTS.has(e.quadrant) ? e.quadrant : "green"
          }))
      : [];
    const areaIds = Array.isArray(raw.area_ids)
      ? raw.area_ids.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 12)
      : [];
    const images = Array.isArray(raw.images)
      ? raw.images.map((x) => String(x || "").trim().replace(/^\/+/, "")).filter(Boolean).slice(0, 16)
      : [];
    return {
      id: String(raw.id || `dn-${uuid().replace(/-/g, "").slice(0, 12)}`).slice(0, 80),
      date: defaultDate,
      sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : defaultOrder,
      paper_color: ALLOWED_PAPER_COLORS.has(paper) ? paper : "cream",
      title: String(raw.title || "").trim().slice(0, 200),
      time_label: String(raw.time_label || "").trim().slice(0, 16),
      content_md: String(raw.content_md || "").replace(/\r\n/g, "\n").slice(0, 40000),
      lesson_text: lessonText,
      is_starred: Boolean(raw.is_starred) || Boolean(lessonText),
      emotions,
      area_ids: areaIds,
      images,
      linked_task_id: raw.linked_task_id ? String(raw.linked_task_id).trim().slice(0, 80) : null,
      linked_goal_id: raw.linked_goal_id ? String(raw.linked_goal_id).trim().slice(0, 80) : null,
      source_ref: raw.source_ref ? String(raw.source_ref).trim().slice(0, 120) : null,
      created_at: String(raw.created_at || ts),
      updated_at: ts
    };
  }

  function sanitizeScores(rawScores) {
    if (!rawScores || typeof rawScores !== "object") return {};
    const out = {};
    for (const [k, v] of Object.entries(rawScores)) {
      const ak = String(k || "").trim().slice(0, 80);
      if (!ak) continue;
      if (typeof v === "number") {
        const sc = Math.max(1, Math.min(10, Math.round(v * 10) / 10));
        out[ak] = { score: sc, note: "", name: "", icon: "🎯", color: "blue" };
      } else if (v && typeof v === "object") {
        const rawSc = Number(v.score);
        const sc = Number.isFinite(rawSc) ? Math.max(1, Math.min(10, Math.round(rawSc * 10) / 10)) : 5;
        out[ak] = {
          score: sc,
          note: String(v.note || "").trim().slice(0, 400),
          name: String(v.name || "").trim().slice(0, 80),
          icon: String(v.icon || "🎯").trim().slice(0, 8) || "🎯",
          color: ALLOWED_THEMES.has(v.color) ? v.color : "blue"
        };
      }
    }
    return out;
  }

  function parseMitDateStrict(val) {
    if (val === null || val === "") return null;
    const s = String(val).trim();
    if (!parseIsoDate(s)) {
      throw new ApiErr(400, "mit_date must be a valid YYYY-MM-DD date or null");
    }
    return s;
  }

  function parseMitRankStrict(val) {
    if (val === null || val === "") return null;
    if (typeof val === "boolean") {
      throw new ApiErr(400, "mit_rank must be 1, 2, 3, or null");
    }
    const rk = Number(val);
    if (!Number.isInteger(rk) || rk < 1 || rk > 3) {
      throw new ApiErr(400, "mit_rank must be 1, 2, 3, or null");
    }
    return rk;
  }

  function resolveMitFields(body, existingDate = null, existingRank = null, isCreate = false) {
    const hasDate = Object.prototype.hasOwnProperty.call(body, "mit_date");
    const hasRank = Object.prototype.hasOwnProperty.call(body, "mit_rank");
    if (!hasDate && !hasRank) {
      return { mit_date: existingDate || null, mit_rank: existingDate ? existingRank : null };
    }
    if (hasDate) {
      const mitDate = parseMitDateStrict(body.mit_date);
      if (mitDate === null) {
        return { mit_date: null, mit_rank: null };
      }
      if (hasRank) {
        const mitRank = parseMitRankStrict(body.mit_rank);
        if (mitRank === null) {
          throw new ApiErr(400, "mit_rank (1..3) is required when mit_date is set");
        }
        return { mit_date: mitDate, mit_rank: mitRank };
      }
      if (!isCreate && [1, 2, 3].includes(existingRank)) {
        return { mit_date: mitDate, mit_rank: existingRank };
      }
      throw new ApiErr(400, "mit_rank (1..3) is required when mit_date is set");
    }
    const mitRank = parseMitRankStrict(body.mit_rank);
    if (mitRank === null) {
      return { mit_date: null, mit_rank: null };
    }
    if (!isCreate && existingDate && parseIsoDate(existingDate)) {
      return { mit_date: existingDate, mit_rank: mitRank };
    }
    throw new ApiErr(400, "mit_date (YYYY-MM-DD) is required when mit_rank is set");
  }

  function normalizeCoachingPromptsStrict(raw, existing = {}) {
    if (raw === null) return {};
    if (typeof raw !== "object" || Array.isArray(raw)) {
      throw new ApiErr(400, "coaching_prompts must be an object");
    }
    if (Object.keys(raw).length === 0) return {};
    const out = { ...(existing && typeof existing === "object" ? existing : {}) };
    for (const [scope, cfg] of Object.entries(raw)) {
      if (!ALLOWED_COACHING_PROMPT_SCOPES.has(scope)) {
        throw new ApiErr(400, `Unsupported coaching_prompts scope: ${scope}`);
      }
      if (cfg === null) {
        delete out[scope];
        continue;
      }
      if (typeof cfg !== "object") {
        throw new ApiErr(400, `coaching_prompts.${scope} must be an object or array`);
      }
      const cleaned = IDBMod ? IDBMod.sanitizePromptTree(cfg, 1) : cfg;
      if (!cleaned || (Array.isArray(cleaned) ? cleaned.length === 0 : Object.keys(cleaned).length === 0)) {
        delete out[scope];
      } else {
        out[scope] = cleaned;
      }
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Pure JS RFC-5545 iCal (.ics) Parser (Google Calendar / Outlook / Apple)
  // -------------------------------------------------------------------------
  function unescapeIcsText(s) {
    return String(s || "")
      .replace(/\\n/gi, "\n")
      .replace(/\\,/g, ",")
      .replace(/\\;/g, ";")
      .replace(/\\\\/g, "\\")
      .trim();
  }

  function parseIcsDateVal(rawVal, paramsStr) {
    const val = String(rawVal || "").trim();
    const isDateOnly = /VALUE=DATE\b/i.test(paramsStr || "") || /^\d{8}$/.test(val);
    if (isDateOnly) {
      const m = val.match(/^(\d{4})(\d{2})(\d{2})/);
      if (!m) return null;
      return {
        date: `${m[1]}-${m[2]}-${m[3]}`,
        time: null,
        allDay: true,
        utcMs: Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
      };
    }
    const m = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    const hh = Number(m[4]);
    const mm = Number(m[5]);
    const ss = Number(m[6] || 0);
    if (m[7]) {
      const dt = new Date(Date.UTC(y, mo, d, hh, mm, ss));
      const ly = dt.getFullYear();
      const lmo = String(dt.getMonth() + 1).padStart(2, "0");
      const ld = String(dt.getDate()).padStart(2, "0");
      const lhh = String(dt.getHours()).padStart(2, "0");
      const lmm = String(dt.getMinutes()).padStart(2, "0");
      return { date: `${ly}-${lmo}-${ld}`, time: `${lhh}:${lmm}`, allDay: false, utcMs: dt.getTime() };
    }
    return {
      date: `${m[1]}-${m[2]}-${m[3]}`,
      time: `${m[4]}:${m[5]}`,
      allDay: false,
      utcMs: Date.UTC(y, mo, d, hh, mm, ss)
    };
  }

  function parseIcsEvents(icsText) {
    const raw = String(icsText || "");
    if (!raw.toUpperCase().includes("BEGIN:VCALENDAR")) {
      throw new ApiErr(400, "File hoặc đường dẫn không phải định dạng lịch iCal (.ics) hợp lệ.");
    }
    // Unfold RFC 5545 folded lines
    const unfolded = raw.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
    const lines = unfolded.split(/\r?\n/);

    const todayD = parseIsoDate(todayIso());
    const winStartIso = formatUtcDate(addDays(todayD, -60));
    const winEndIso = formatUtcDate(addDays(todayD, 365));
    const winEndDate = parseIsoDate(winEndIso);

    const events = [];
    let inEvent = false;
    let cur = null;

    const pushIfInWindow = (ev) => {
      if (ev.end_date >= winStartIso && ev.start_date <= winEndIso) {
        events.push(ev);
      }
    };

    const flushEvent = () => {
      if (!cur || !cur.dtstart) return;
      const startInfo = cur.dtstart;
      let endInfo = cur.dtend || startInfo;
      let endDateStr = endInfo.date;
      if (startInfo.allDay && cur.dtend && endDateStr > startInfo.date) {
        const ed = parseIsoDate(endDateStr);
        if (ed) endDateStr = formatUtcDate(addDays(ed, -1));
      }
      if (endDateStr < startInfo.date) endDateStr = startInfo.date;

      const baseEv = {
        uid: cur.uid || uuid(),
        title: cur.summary || "(Không tiêu đề)",
        start_date: startInfo.date,
        end_date: endDateStr,
        start_time: startInfo.allDay ? null : startInfo.time,
        end_time: startInfo.allDay ? null : (cur.dtend ? cur.dtend.time : null),
        all_day: Boolean(startInfo.allDay),
        location: cur.location || "",
        description: (cur.description || "").slice(0, 600)
      };

      if (!cur.rrule) {
        pushIfInWindow(baseEv);
        return;
      }

      // Expand basic RRULE (DAILY / WEEKLY / MONTHLY / YEARLY) within window
      const rParts = {};
      for (const seg of String(cur.rrule).split(";")) {
        const [k, v] = seg.split("=");
        if (k && v) rParts[k.toUpperCase()] = v;
      }
      const freq = rParts.FREQ || "";
      const interval = Math.max(1, Number(rParts.INTERVAL || 1));
      const maxCount = rParts.COUNT ? Math.min(200, Number(rParts.COUNT)) : 200;
      const untilInfo = rParts.UNTIL ? parseIcsDateVal(rParts.UNTIL, "") : null;
      const untilDate = untilInfo ? parseIsoDate(untilInfo.date) : winEndDate;
      const capDate = untilDate && untilDate < winEndDate ? untilDate : winEndDate;

      const startD = parseIsoDate(baseEv.start_date);
      const endD = parseIsoDate(baseEv.end_date);
      if (!startD) {
        pushIfInWindow(baseEv);
        return;
      }
      const spanDays = endD ? Math.max(0, Math.round((endD - startD) / 86400000)) : 0;

      const ruleMap = { DAILY: "daily", WEEKLY: "weekly", MONTHLY: "monthly", YEARLY: "yearly" };
      const mappedType = ruleMap[freq];
      if (!mappedType) {
        pushIfInWindow(baseEv);
        return;
      }
      const ruleObj = { type: mappedType, interval };
      if (mappedType === "weekly" && rParts.BYDAY) {
        const wdMap = { MO: 0, TU: 1, WE: 2, TH: 3, FR: 4, SA: 5, SU: 6 };
        const dows = rParts.BYDAY.split(",").map((x) => wdMap[x.slice(-2).toUpperCase()]).filter((x) => x !== undefined);
        if (dows.length) ruleObj.days_of_week = dows;
      }

      let curD = startD;
      let count = 0;
      while (curD <= capDate && count < maxCount) {
        const sIso = formatUtcDate(curD);
        const eIso = formatUtcDate(addDays(curD, spanDays));
        pushIfInWindow({ ...baseEv, start_date: sIso, end_date: eIso });
        count++;
        const nextD = computeNextOccurrence(curD, ruleObj);
        if (!nextD || nextD <= curD) break;
        curD = nextD;
      }
    };

    for (const line of lines) {
      if (line === "BEGIN:VEVENT") {
        inEvent = true;
        cur = {};
        continue;
      }
      if (line === "END:VEVENT") {
        if (inEvent) flushEvent();
        inEvent = false;
        cur = null;
        continue;
      }
      if (!inEvent || !cur) continue;
      const colonIdx = line.indexOf(":");
      if (colonIdx <= 0) continue;
      const left = line.slice(0, colonIdx);
      const val = line.slice(colonIdx + 1);
      const semiIdx = left.indexOf(";");
      const propName = (semiIdx === -1 ? left : left.slice(0, semiIdx)).toUpperCase();
      const paramsStr = semiIdx === -1 ? "" : left.slice(semiIdx + 1);

      if (propName === "UID") cur.uid = val.trim();
      else if (propName === "SUMMARY") cur.summary = unescapeIcsText(val);
      else if (propName === "LOCATION") cur.location = unescapeIcsText(val);
      else if (propName === "DESCRIPTION") cur.description = unescapeIcsText(val);
      else if (propName === "RRULE") cur.rrule = val.trim();
      else if (propName === "DTSTART") cur.dtstart = parseIcsDateVal(val, paramsStr);
      else if (propName === "DTEND") cur.dtend = parseIcsDateVal(val, paramsStr);
    }

    return events;
  }

  function maskIcsUrl(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!s) return "File .ics đã nhập từ máy";
    try {
      const u = new URL(s);
      return `${u.hostname}/...`;
    } catch (_) {
      return "iCal URL";
    }
  }

  // -------------------------------------------------------------------------
  // Core Static API Router (Testable in both Browser & Node.js)
  // -------------------------------------------------------------------------
  function createStaticApiHandler(store, options = {}) {
    const rawFetch = options.rawFetch || (typeof window !== "undefined" && window.fetch ? window.fetch.bind(window) : null);

    async function fetchIcsViaProxy(icsUrl) {
      if (!rawFetch) {
        throw new ApiErr(400, "Không thể tải link lịch trong môi trường này — hãy chọn nhập file .ics từ máy.");
      }
      const proxyUrl = `./ics-proxy?url=${encodeURIComponent(icsUrl)}`;
      let res;
      try {
        res = await rawFetch(proxyUrl, { method: "GET", cache: "no-store" });
      } catch (_) {
        throw new ApiErr(400, "Không thể tải link lịch trực tiếp trên host này. Hãy dùng nút 'Chọn file .ics từ máy' ngay bên dưới!");
      }
      const text = await res.text();
      if (!res.ok) {
        let msg = "";
        try { msg = JSON.parse(text).error || ""; } catch (_) {}
        if (res.status === 404 || res.status === 405) {
          throw new ApiErr(400, "Host hiện tại chưa bật cổng đồng bộ link tự động. Bạn hãy bấm 'Chọn file .ics từ máy' (hoặc dùng bản Cloudflare) nhé!");
        }
        throw new ApiErr(res.status, msg || "Không thể tải lịch từ đường dẫn này. Vui lòng kiểm tra lại link .ics.");
      }
      return text;
    }

    async function formatExternalCalendarOut(cal, allEvents) {
      const cnt = allEvents.filter((e) => e.calendar_id === cal.id).length;
      return {
        id: cal.id,
        name: cal.name,
        url_masked: maskIcsUrl(cal.ics_url),
        source_type: cal.ics_url ? "url" : "file",
        color: ALLOWED_THEMES.has(cal.color) ? cal.color : "blue",
        enabled: Boolean(cal.enabled),
        last_synced_at: cal.last_synced_at || null,
        last_error: cal.last_error || null,
        event_count: cnt,
        created_at: cal.created_at,
        updated_at: cal.updated_at
      };
    }
    async function fetchAllGoalsWithChildren() {
      const [goals, subGoals, notes] = await Promise.all([
        store.getAll("goals"),
        store.getAll("sub_goals"),
        store.getAll("diary_notes")
      ]);
      const sgByGoal = new Map();
      for (const sg of subGoals) {
        if (!sgByGoal.has(sg.goal_id)) sgByGoal.set(sg.goal_id, []);
        sgByGoal.get(sg.goal_id).push(sg);
      }
      for (const arr of sgByGoal.values()) {
        arr.sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
      }
      const noteCntByGoal = new Map();
      for (const n of notes) {
        if (n.linked_goal_id) {
          noteCntByGoal.set(n.linked_goal_id, (noteCntByGoal.get(n.linked_goal_id) || 0) + 1);
        }
      }
      goals.sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
      return goals.map((g) => ({
        ...g,
        linked_notes_count: noteCntByGoal.get(g.id) || 0,
        sub_goals: sgByGoal.get(g.id) || []
      }));
    }

    async function fetchBootstrap() {
      const [
        folders,
        lists,
        tasks,
        goals,
        yearVisions,
        lifeAreas,
        wheelReviews,
        viewPrefs,
        viewSettings,
        diaryDays,
        diaryNotes,
        customEmotions,
        extCalendars,
        extEvents,
        coachingPrompts
      ] = await Promise.all([
        store.getAll("folders"),
        store.getAll("lists"),
        store.getAll("tasks"),
        fetchAllGoalsWithChildren(),
        store.getAll("year_visions"),
        store.getAll("life_areas"),
        store.getAll("wheel_reviews"),
        store.getKV("view_prefs", {}),
        store.getKV("view_settings", {}),
        store.getAll("diary_days"),
        store.getAll("diary_notes"),
        store.getKV("diary_custom_emotions", []),
        store.getKV("external_calendars", []),
        store.getKV("external_events", []),
        store.getKV("coaching_prompts", {})
      ]);

      folders.sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
      lists.sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
      tasks.sort((a, b) => (a.position - b.position) || String(b.created_at).localeCompare(String(a.created_at)));
      lifeAreas.sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
      yearVisions.sort((a, b) => a.year - b.year);

      const today = todayIso();
      const todayDay = diaryDays.find((d) => d.date === today);
      const starredCount = diaryNotes.filter((n) => n.is_starred || String(n.lesson_text || "").trim()).length;
      const totalDays = diaryDays.filter((d) => (d.note_count || 0) > 0).length;

      const yearVisionsMap = {};
      for (const v of yearVisions) {
        if (v && Number.isFinite(Number(v.year))) {
          yearVisionsMap[String(Number(v.year))] = IDBMod ? IDBMod.formatYearVisionRecord(v.year, v) : v;
        }
      }

      return {
        folders,
        lists,
        tasks: tasks.map((t) => {
          const sm = IDBMod ? IDBMod.sanitizeMitForImport(t.mit_date, t.mit_rank) : { mit_date: t.mit_date || null, mit_rank: t.mit_rank || null };
          return {
            ...t,
            mit_date: sm.mit_date,
            mit_rank: sm.mit_rank,
            steps: Array.isArray(t.steps) ? t.steps : []
          };
        }),
        goals,
        year_visions: yearVisionsMap,
        life_areas: lifeAreas,
        wheel_reviews: wheelReviews,
        external_calendars: await Promise.all(
          (Array.isArray(extCalendars) ? extCalendars : []).map((c) => formatExternalCalendarOut(c, Array.isArray(extEvents) ? extEvents : []))
        ),
        view_prefs: viewPrefs || {},
        view_settings: viewSettings || {},
        has_unsplash_key: false,
        coaching_prompts: IDBMod ? IDBMod.sanitizeCoachingPromptsForImport(coachingPrompts) : (coachingPrompts || {}),
        diary_meta: {
          today,
          today_quadrant: todayDay ? (todayDay.primary_quadrant || "") : "",
          today_note_count: todayDay ? Number(todayDay.note_count || 0) : 0,
          starred_count: starredCount,
          total_days: totalDays,
          custom_emotions: Array.isArray(customEmotions) ? customEmotions : []
        }
      };
    }

    async function syncDiaryDay(dateStr) {
      const allNotes = await store.getAll("diary_notes");
      const dayNotes = allNotes
        .filter((n) => n.date === dateStr)
        .sort((a, b) => (a.sort_order - b.sort_order) || String(a.created_at).localeCompare(String(b.created_at)));
      const summary = computeDiaryDaySummary(dateStr, dayNotes, nowIso());
      if (dayNotes.length === 0) {
        await store.delete("diary_days", dateStr);
      } else {
        await store.put("diary_days", summary);
      }
      return { dayNotes, summary };
    }

    async function buildDayBundle(dateStr) {
      if (!parseIsoDate(dateStr)) throw new ApiErr(400, "Invalid date (YYYY-MM-DD)");
      const [dayRow, allNotes, allTasks, allSubGoals, allGoals, customEmotions] = await Promise.all([
        store.get("diary_days", dateStr),
        store.getAll("diary_notes"),
        store.getAll("tasks"),
        store.getAll("sub_goals"),
        store.getAll("goals"),
        store.getKV("diary_custom_emotions", [])
      ]);
      const notes = allNotes
        .filter((n) => n.date === dateStr)
        .sort((a, b) => (a.sort_order - b.sort_order) || String(a.created_at).localeCompare(String(b.created_at)));
      const daySummary = dayRow || {
        date: dateStr,
        primary_quadrant: "",
        top_emotion: "",
        note_count: 0,
        has_starred: false,
        updated_at: ""
      };

      // Day context: tasks completed/due on dateStr + habit checkins on dateStr
      const completedTasks = allTasks
        .filter((t) => t.completed && String(t.completed_at || "").slice(0, 10) === dateStr)
        .slice(0, 20)
        .map((t) => ({ id: t.id, title: t.title, completed: true }));
      const goalMap = new Map(allGoals.map((g) => [g.id, g]));
      const habitCheckins = allSubGoals
        .filter((sg) => Array.isArray(sg.checkins) && sg.checkins.includes(dateStr))
        .map((sg) => {
          const g = goalMap.get(sg.goal_id);
          return {
            id: sg.id,
            title: sg.title,
            goal_title: g ? g.title : "",
            icon: g ? g.icon : "🎯"
          };
        });

      // On this day memories (same MM-DD in previous years)
      const mmdd = dateStr.slice(5);
      const yr = Number(dateStr.slice(0, 4));
      const memories = allNotes
        .filter((n) => n.date.slice(5) === mmdd && Number(n.date.slice(0, 4)) < yr)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 10);

      return {
        date: dateStr,
        exists: Boolean(dayRow) && notes.length > 0,
        day_summary: daySummary,
        notes,
        day_context: {
          completed_tasks: completedTasks,
          habit_checkins: habitCheckins
        },
        memories,
        custom_emotions: Array.isArray(customEmotions) ? customEmotions : []
      };
    }

    async function buildReviewBundle(periodType, periodKey) {
      const pt = String(periodType || "").trim().toLowerCase();
      const pk = String(periodKey || "").trim();
      const [startD, endD] = periodDateRange(pt, pk);
      const startIso = formatUtcDate(startD);
      const endIso = formatUtcDate(endD);
      const prevKey = shiftPeriodKey(pt, pk, -1);
      const nextKey = shiftPeriodKey(pt, pk, 1);
      const [nextStartD] = periodDateRange(pt, nextKey);

      const [allReviews, allNotes, allTasks, allGoals, allSubGoals, allYearVisions, allAreas] = await Promise.all([
        store.getAll("wheel_reviews"),
        store.getAll("diary_notes"),
        store.getAll("tasks"),
        fetchAllGoalsWithChildren(),
        store.getAll("sub_goals"),
        store.getAll("year_visions"),
        store.getAll("life_areas")
      ]);

      const revMap = new Map(allReviews.map((r) => [`${r.period_type}:${r.period_key}`, r]));
      const emptyReview = (t, k) => ({
        id: `${t}:${k}`,
        period_type: t,
        period_key: k,
        exists: false,
        scores: {},
        wins: "",
        improvements: "",
        lessons: "",
        action_items: [],
        highlights_md: "",
        lessons_md: "",
        prev_focus_review: [],
        next_focus: [],
        use_custom_scores: true,
        ai_draft: null,
        created_at: "",
        updated_at: ""
      });

      const curRow = revMap.get(`${pt}:${pk}`);
      const review = curRow ? { ...emptyReview(pt, pk), ...curRow, exists: true } : emptyReview(pt, pk);
      const prevRow = revMap.get(`${pt}:${prevKey}`);
      const prevRev = prevRow ? { ...emptyReview(pt, prevKey), ...prevRow, exists: true } : emptyReview(pt, prevKey);

      // Compute auto-rollup scores from child periods
      const { childType, keys: childKeys } = childPeriodKeys(pt, pk);
      const autoRollup = {};
      const trendSeries = [];
      if (childType && childKeys.length) {
        const acc = new Map();
        for (const ck of childKeys) {
          const cr = revMap.get(`${childType}:${ck}`);
          const cScores = (cr && cr.scores) || {};
          const vals = Object.values(cScores).map((x) => Number(x && x.score)).filter(Number.isFinite);
          trendSeries.push({
            period_type: childType,
            period_key: ck,
            label_vi: formatPeriodLabel(childType, ck, "vi"),
            label_en: formatPeriodLabel(childType, ck, "en"),
            avg: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null,
            scores: cScores
          });
          for (const [ak, info] of Object.entries(cScores)) {
            const sc = Number(info && info.score);
            if (!Number.isFinite(sc)) continue;
            if (!acc.has(ak)) acc.set(ak, { sum: 0, count: 0, meta: info });
            const item = acc.get(ak);
            item.sum += sc;
            item.count += 1;
          }
        }
        for (const [ak, item] of acc.entries()) {
          autoRollup[ak] = {
            score: Math.round((item.sum / item.count) * 10) / 10,
            note: "",
            name: item.meta.name || "",
            icon: item.meta.icon || "🎯",
            color: item.meta.color || "blue"
          };
        }
        if (!review.exists && Object.keys(autoRollup).length > 0) {
          review.use_custom_scores = false;
        }
      }

      // Prev focus items merged with current overrides
      const prevOverrides = new Map(
        (review.prev_focus_review || [])
          .filter((x) => x && x.id)
          .map((x) => [String(x.id), Boolean(x.completed)])
      );
      const taskMap = new Map(allTasks.map((t) => [t.id, t]));
      review.next_focus = (review.next_focus || []).map((it) => {
        const copy = { ...it };
        if (copy.task_id && taskMap.has(copy.task_id)) {
          const tk = taskMap.get(copy.task_id);
          copy.completed = Boolean(tk.completed);
          copy.task_exists = true;
          if (tk.goal_id) copy.goal_id = tk.goal_id;
          if (tk.due_date) copy.due_date = tk.due_date;
          if (tk.deadline) copy.deadline = tk.deadline;
          if (tk.duration_minutes != null) copy.duration_minutes = Number(tk.duration_minutes);
        } else {
          copy.task_exists = false;
        }
        return copy;
      });
      const prevFocusItems = (prevRev.next_focus || []).map((it) => {
        const copy = { ...it };
        if (copy.task_id && taskMap.has(copy.task_id)) {
          const tk = taskMap.get(copy.task_id);
          copy.completed = Boolean(tk.completed);
          copy.task_exists = true;
          if (tk.goal_id) copy.goal_id = tk.goal_id;
        } else if (prevOverrides.has(String(copy.id))) {
          copy.completed = prevOverrides.get(String(copy.id));
        }
        return copy;
      });

      // Mood summary from diary_notes in period
      const notesInPeriod = allNotes
        .filter((n) => n.date >= startIso && n.date <= endIso)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.sort_order - b.sort_order));
      const quadCounts = { yellow: 0, green: 0, red: 0, blue: 0 };
      const emoFreq = new Map();
      for (const n of notesInPeriod) {
        for (const em of (n.emotions || [])) {
          if (ALLOWED_QUADRANTS.has(em.quadrant)) quadCounts[em.quadrant]++;
          const lbl = String(em.label_vi || em.label || em.label_en || "").trim();
          if (lbl) emoFreq.set(lbl, (emoFreq.get(lbl) || 0) + 1);
        }
      }
      const topEmotions = Array.from(emoFreq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([label, count]) => ({ label, count }));
      const totalMoods = quadCounts.yellow + quadCounts.green + quadCounts.red + quadCounts.blue;
      const moodSummary = {
        yellow: quadCounts.yellow,
        green: quadCounts.green,
        red: quadCounts.red,
        blue: quadCounts.blue,
        total: totalMoods,
        total_notes: notesInPeriod.length,
        total_days: new Set(notesInPeriod.map((n) => n.date)).size,
        quadrant_counts: quadCounts,
        top_emotions: topEmotions
      };

      // Execution summary (tasks + habits in period)
      const goalsById = new Map(allGoals.map((g) => [g.id, g]));
      const areasById = new Map((allAreas || []).map((a) => [a.id, a]));
      const tasksCompletedRaw = allTasks.filter((t) => {
        if (!t.completed) return false;
        const cat = String(t.completed_at || "").slice(0, 10);
        if (cat) return cat >= startIso && cat <= endIso;
        const fb = String(t.my_day_date || t.due_date || "");
        return fb >= startIso && fb <= endIso;
      });
      let totalDurMin = 0;
      const completedTasksList = tasksCompletedRaw.map((t) => {
        const dm = t.duration_minutes != null ? Number(t.duration_minutes) : null;
        if (dm && dm > 0) totalDurMin += dm;
        const g = t.goal_id ? goalsById.get(t.goal_id) : null;
        return {
          id: t.id,
          title: t.title,
          duration_minutes: dm,
          goal_id: t.goal_id || null,
          sub_goal_id: t.sub_goal_id || null,
          goal_title: (g && g.title) || "",
          area_id: (g && g.area) || "",
          completed_date: String(t.completed_at || "").slice(0, 10) || t.my_day_date || t.due_date || ""
        };
      });
      const tasksPlanned = allTasks.filter((t) => {
        const d = t.end_date || t.due_date || t.start_date || "";
        return d >= startIso && d <= endIso;
      });
      let habitCheckinCount = 0;
      const habitsSummary = [];
      for (const sg of allSubGoals) {
        let cnt = 0;
        for (const d of (sg.checkins || [])) {
          if (d >= startIso && d <= endIso) cnt++;
        }
        if (cnt > 0) {
          habitCheckinCount += cnt;
          const g = sg.goal_id ? goalsById.get(sg.goal_id) : null;
          habitsSummary.push({
            id: sg.id,
            title: sg.title,
            goal_id: sg.goal_id || null,
            goal_title: (g && g.title) || "",
            area_id: (g && g.area) || "",
            icon: (g && g.icon) || "🌱",
            count: cnt
          });
        }
      }
      habitsSummary.sort((a, b) => b.count - a.count || String(a.title || "").localeCompare(String(b.title || "")));

      const periodYear = Number(pk.slice(0, 4)) || Number(startIso.slice(0, 4));
      const yvMap = new Map(allYearVisions.map((v) => [Number(v.year), v]));
      const getYv = (yr) => IDBMod
        ? IDBMod.formatYearVisionRecord(yr, yvMap.get(yr))
        : (yvMap.get(yr) || { year: yr, north_star: "", subtitle: "", focus_areas: [], area_resources: {}, lookback: {}, updated_at: "", exists: false });

      const activeGoals = allGoals.filter((g) => g.status === "active");
      let periodActiveGoals = activeGoals.filter((g) => Number(g.year) === periodYear);
      if (!periodActiveGoals.length && pt !== "year") {
        periodActiveGoals = activeGoals.slice(0, 12);
      }
      const goalsProgress = periodActiveGoals.map((g) => {
        const sgs = g.sub_goals || [];
        const doneSgs = sgs.filter((sg) => sg.completed).length;
        return {
          id: g.id,
          title: g.title,
          icon: g.icon || "🎯",
          color: g.color || "blue",
          area: g.area || "",
          year: Number(g.year),
          progress_pct: sgs.length ? Math.round((doneSgs / sgs.length) * 100) : 0,
          completed_tasks_in_period: completedTasksList.filter((t) => t.goal_id === g.id).length
        };
      });

      // Compute Alignment Mirror (focus vs maintenance vs unlinked)
      const periodVision = getYv(periodYear);
      const focusAreaIds = [];
      const focusAreaSet = new Set();
      for (const rawAid of (periodVision.focus_areas || [])) {
        const aid = String(rawAid || "").trim();
        if (aid && !focusAreaSet.has(aid)) {
          focusAreaSet.add(aid);
          focusAreaIds.push(aid);
        }
      }
      const hasExplicitFocusAreas = focusAreaIds.length > 0;
      const taskAreaFallback = new Map();
      for (const it of prevFocusItems) {
        if (it && it.task_id && it.area_id) taskAreaFallback.set(String(it.task_id), String(it.area_id));
      }
      for (const it of (review.next_focus || [])) {
        if (it && it.task_id && it.area_id && !taskAreaFallback.has(String(it.task_id))) {
          taskAreaFallback.set(String(it.task_id), String(it.area_id));
        }
      }
      const activeGoalIds = new Set(goalsProgress.map((g) => String(g.id)));
      const byFocusMap = new Map();
      for (const aid of focusAreaIds) {
        const aMeta = areasById.get(aid) || {};
        byFocusMap.set(aid, {
          area_id: aid,
          name: aMeta.name || aid,
          icon: aMeta.icon || "🎯",
          minutes: 0,
          actions: 0
        });
      }
      let focusMinutes = 0;
      let maintenanceMinutes = 0;
      let unlinkedMinutes = 0;
      let focusActions = 0;
      let maintenanceActions = 0;
      let unlinkedActions = 0;

      const classifyBucket = (aid, gid) => {
        if (hasExplicitFocusAreas) {
          if (focusAreaSet.has(aid)) return "focus";
          if (aid && areasById.has(aid)) return "maintenance";
          return "unlinked";
        }
        if (gid && activeGoalIds.has(String(gid))) return "focus";
        if (aid && areasById.has(aid)) return "maintenance";
        return "unlinked";
      };

      for (const tk of completedTasksList) {
        const aid = String(tk.area_id || "").trim() || taskAreaFallback.get(String(tk.id)) || "";
        const mins = Math.max(0, Number(tk.duration_minutes || 0));
        const bucket = classifyBucket(aid, tk.goal_id);
        if (bucket === "focus") {
          focusActions += 1;
          focusMinutes += mins;
        } else if (bucket === "maintenance") {
          maintenanceActions += 1;
          maintenanceMinutes += mins;
        } else {
          unlinkedActions += 1;
          unlinkedMinutes += mins;
        }
        if (byFocusMap.has(aid)) {
          const entry = byFocusMap.get(aid);
          entry.actions += 1;
          entry.minutes += mins;
        }
      }
      for (const hb of habitsSummary) {
        const cnt = Math.max(0, Number(hb.count || 0));
        if (cnt <= 0) continue;
        const aid = String(hb.area_id || "").trim();
        const bucket = classifyBucket(aid, hb.goal_id);
        if (bucket === "focus") focusActions += cnt;
        else if (bucket === "maintenance") maintenanceActions += cnt;
        else unlinkedActions += cnt;
        if (byFocusMap.has(aid)) {
          byFocusMap.get(aid).actions += cnt;
        }
      }

      const roundPcts100 = (vals) => {
        const tot = vals[0] + vals[1] + vals[2];
        if (tot <= 0) return [0, 0, 0];
        const raw = vals.map((v) => (v * 100) / tot);
        const floors = raw.map((x) => Math.floor(x));
        const rem = 100 - (floors[0] + floors[1] + floors[2]);
        if (rem > 0) {
          const order = [0, 1, 2].sort((a, b) => (raw[b] - floors[b]) - (raw[a] - floors[a]) || vals[b] - vals[a]);
          for (let i = 0; i < rem; i++) floors[order[i]] += 1;
        }
        return floors;
      };

      const totalMinutes = focusMinutes + maintenanceMinutes + unlinkedMinutes;
      const totalActions = focusActions + maintenanceActions + unlinkedActions;
      const mirrorBasis = totalMinutes > 0 ? "minutes" : "actions";
      const [focusPct, maintenancePct, unlinkedPct] = mirrorBasis === "minutes"
        ? roundPcts100([focusMinutes, maintenanceMinutes, unlinkedMinutes])
        : roundPcts100([focusActions, maintenanceActions, unlinkedActions]);

      const alignmentMirror = {
        year: periodYear,
        basis: mirrorBasis,
        has_explicit_focus_areas: hasExplicitFocusAreas,
        total_minutes: totalMinutes,
        total_actions: totalActions,
        focus_minutes: focusMinutes,
        maintenance_minutes: maintenanceMinutes,
        unlinked_minutes: unlinkedMinutes,
        focus_actions: focusActions,
        maintenance_actions: maintenanceActions,
        unlinked_actions: unlinkedActions,
        focus_pct: focusPct,
        maintenance_pct: maintenancePct,
        unlinked_pct: unlinkedPct,
        by_focus_area: focusAreaIds.map((aid) => byFocusMap.get(aid))
      };

      const executionSummary = {
        tasks_completed: completedTasksList.length,
        tasks_planned: tasksPlanned.length,
        habit_checkins: habitCheckinCount,
        diary_days: moodSummary.total_days,
        lessons_count: notesInPeriod.filter((n) => String(n.lesson_text || "").trim()).length,
        completed_tasks: completedTasksList,
        completed_tasks_count: completedTasksList.length,
        total_duration_minutes: totalDurMin,
        habit_checkins_count: habitCheckinCount,
        habits_summary: habitsSummary,
        goals_progress: goalsProgress,
        alignment_mirror: alignmentMirror
      };

      // Source cards (starred/lesson notes) & goals summary cards
      const sourceCards = notesInPeriod
        .filter((n) => n.is_starred || String(n.lesson_text || "").trim())
        .slice(0, 30)
        .map((n) => ({
          kind: "note",
          id: n.id,
          date: n.date,
          title: n.title,
          lesson_text: n.lesson_text,
          content_md: n.content_md.slice(0, 300),
          paper_color: n.paper_color,
          emotions: n.emotions,
          area_ids: n.area_ids || []
        }));

      const curYear = Number(startIso.slice(0, 4));
      const goalsSummaryCards = allGoals
        .filter((g) => g.year === curYear && g.status !== "archived" && g.status !== "deferred")
        .map((g) => {
          const sgs = g.sub_goals || [];
          const doneSgs = sgs.filter((sg) => sg.completed).length;
          return {
            id: g.id,
            title: g.title,
            why: g.why,
            area: g.area,
            year: g.year,
            icon: g.icon,
            color: g.color,
            cover_image: g.cover_image,
            status: g.status,
            sub_goals_total: sgs.length,
            sub_goals_done: doneSgs,
            progress_pct: g.status === "completed" ? 100 : (sgs.length ? Math.round((doneSgs / sgs.length) * 100) : 0)
          };
        });

      const bundle = {
        period_type: pt,
        period_key: pk,
        label_vi: formatPeriodLabel(pt, pk, "vi"),
        label_en: formatPeriodLabel(pt, pk, "en"),
        start_date: startIso,
        end_date: endIso,
        prev_key: prevKey,
        prev_exists: Boolean(prevRev.exists),
        next_key: nextKey,
        next_period_start_date: formatUtcDate(nextStartD),
        review,
        prev_scores: prevRev.scores || {},
        auto_rollup_scores: autoRollup,
        trend_series: trendSeries,
        prev_focus_items: prevFocusItems,
        execution_summary: executionSummary,
        alignment_mirror: alignmentMirror,
        mood_summary: moodSummary,
        source_cards: sourceCards,
        goals_summary_cards: goalsSummaryCards
      };

      if (pt === "week" || pt === "month" || pt === "quarter") {
        const pkYr = Number(pk.slice(0, 4)) || curYear;
        const curCompass = getYv(pkYr);
        bundle.compass_vision = curCompass;
        if (pt === "week") {
          const nextPkYr = Number(nextKey.slice(0, 4)) || pkYr;
          bundle.next_compass_vision = nextPkYr === pkYr ? curCompass : getYv(nextPkYr);
        }
      }

      if (pt === "month") {
        bundle.progressive_habits = allSubGoals
          .filter((sg) => sg.kind === "lifestyle")
          .map((sg) => {
            const g = allGoals.find((x) => x.id === sg.goal_id);
            const monthCheckins = (sg.checkins || []).filter((d) => d.startsWith(pk)).length;
            const target = Number((sg.monthly_targets && sg.monthly_targets[pk]) || sg.target_count || 1);
            return {
              id: sg.id,
              goal_id: sg.goal_id,
              goal_title: g ? g.title : "",
              icon: g ? g.icon : "🎯",
              color: g ? g.color : "blue",
              title: sg.title,
              unit: sg.unit || "",
              cadence_period: sg.cadence_period || "week",
              target_count: sg.target_count || 1,
              month_target: target,
              month_checkins: monthCheckins,
              monthly_targets: sg.monthly_targets || {}
            };
          });
      }

      if (pt === "year") {
        const nextYr = curYear + 1;
        bundle.current_year_goals = goalsSummaryCards;
        bundle.current_year_vision = getYv(curYear);
        bundle.next_year = nextYr;
        bundle.next_year_vision = getYv(nextYr);
        bundle.next_year_goals = allGoals
          .filter((g) => g.year === nextYr && g.status !== "archived")
          .sort((a, b) => ((a.status === "deferred" ? 1 : 0) - (b.status === "deferred" ? 1 : 0)) || (a.position - b.position))
          .map((g) => ({
            id: g.id,
            title: g.title,
            why: g.why,
            area: g.area,
            year: g.year,
            icon: g.icon,
            color: g.color,
            cover_image: g.cover_image,
            status: g.status
          }));
      }

      return bundle;
    }

    // -----------------------------------------------------------------------
    // Main Route Dispatcher
    // -----------------------------------------------------------------------
    async function handleRequest(methodRaw, urlStr, bodyObj = null) {
      const method = String(methodRaw || "GET").toUpperCase();
      const parsed = new URL(urlStr, "http://static.local");
      const path = parsed.pathname;
      const parts = path.split("/").filter(Boolean);
      const q = parsed.searchParams;
      const body = bodyObj && typeof bodyObj === "object" ? bodyObj : {};
      const ts = nowIso();

      // --- Health, Auth Config, Sync, Local-only stubs ---
      if (method === "GET" && path === "/api/health") {
        return { status: 200, json: { ok: true, mode: "static", storage: "indexeddb" } };
      }
      if (method === "GET" && path === "/api/auth/config") {
        return { status: 200, json: { auth_enabled: false, app_mode: "static", storage: "indexeddb" } };
      }
      if (method === "GET" && path === "/api/sync-state") {
        return { status: 200, json: { revision: 1, mode: "static" } };
      }
      if (method === "GET" && path === "/api/network-info") {
        return {
          status: 200,
          json: {
            mode: "static",
            local_url: typeof window !== "undefined" ? window.location.href : "",
            urls: [],
            tailscale_only: false
          }
        };
      }
      if (path.startsWith("/api/update/")) {
        return { status: 200, json: { enabled: false, mode: "static", available: false } };
      }
      if (path.startsWith("/api/diary/migrate/")) {
        throw new ApiErr(403, "Local Diary 15 migrator is disabled in static web mode");
      }

      // --- Settings ---
      if (path === "/api/settings") {
        const [cur, curPrompts] = await Promise.all([
          store.getKV("settings", {}),
          store.getKV("coaching_prompts", {})
        ]);
        const safeSettings = { ...(cur || {}) };
        delete safeSettings.gemini_api_key;
        delete safeSettings.unsplash_access_key;
        delete safeSettings.api_key;
        if (method === "GET") {
          return {
            status: 200,
            json: {
              has_unsplash_key: false,
              ...safeSettings,
              coaching_prompts: IDBMod ? IDBMod.sanitizeCoachingPromptsForImport(curPrompts) : (curPrompts || {})
            }
          };
        }
        if (method === "PUT" || method === "PATCH" || method === "POST") {
          let nextPrompts = IDBMod ? IDBMod.sanitizeCoachingPromptsForImport(curPrompts) : (curPrompts || {});
          if (Object.prototype.hasOwnProperty.call(body, "coaching_prompts")) {
            nextPrompts = normalizeCoachingPromptsStrict(body.coaching_prompts, nextPrompts);
            await store.setKV("coaching_prompts", nextPrompts);
          }
          const rest = { ...body };
          delete rest.coaching_prompts;
          delete rest.gemini_api_key;
          delete rest.unsplash_access_key;
          delete rest.api_key;
          const next = { ...safeSettings, ...rest };
          await store.setKV("settings", next);
          return {
            status: 200,
            json: {
              has_unsplash_key: false,
              ...next,
              coaching_prompts: nextPrompts
            }
          };
        }
      }

      // --- AI (Temporarily hidden in Static Web UI; safe stubs kept in backend) ---
      if (path === "/api/ai/config") {
        return {
          status: 200,
          json: {
            configured: false,
            enabled: false,
            has_key: false,
            key_masked: "",
            model: "gemini-4-hydrogen",
            models: ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-4-neon"]
          }
        };
      }
      if (path.startsWith("/api/ai/") || path === "/api/reviews/ai-draft") {
        throw new ApiErr(503, "Tính năng AI tạm thời chưa bật trên bản Web Static.");
      }

      // --- Bootstrap, Export, Import ---
      if (method === "GET" && path === "/api/bootstrap") {
        return { status: 200, json: await fetchBootstrap() };
      }
      if (method === "GET" && path === "/api/export") {
        const boot = await fetchBootstrap();
        const backup = await store.exportBackup(boot);
        const headers = {};
        if (q.get("download") === "1") {
          headers["Content-Disposition"] = 'attachment; filename="personal-os-backup.json"';
        }
        return { status: 200, json: backup, headers };
      }
      if (method === "POST" && path === "/api/import") {
        const res = await store.importBackup(body);
        return { status: 200, json: res };
      }
      if (method === "POST" && path === "/api/static/clear-all") {
        await store.clearAllData();
        return { status: 200, json: { ok: true } };
      }

      // --- Folders ---
      if (parts.length === 2 && parts[1] === "folders" && method === "POST") {
        const name = String(body.name || "").trim();
        if (!name) throw new ApiErr(400, "Folder name is required");
        const existing = await store.getAll("folders");
        const folder = {
          id: uuid(),
          name: name.slice(0, 80),
          collapsed: Boolean(body.collapsed),
          position: existing.length,
          created_at: ts,
          updated_at: ts
        };
        await store.put("folders", folder);
        return { status: 201, json: folder };
      }
      if (parts.length === 3 && parts[1] === "folders") {
        const id = decodeURIComponent(parts[2]);
        const cur = await store.get("folders", id);
        if (!cur) throw new ApiErr(404, "Folder not found");
        if (method === "PATCH") {
          const updated = {
            ...cur,
            name: body.name !== undefined ? String(body.name).trim().slice(0, 80) : cur.name,
            collapsed: body.collapsed !== undefined ? Boolean(body.collapsed) : cur.collapsed,
            position: body.position !== undefined ? Number(body.position) : cur.position,
            updated_at: ts
          };
          await store.put("folders", updated);
          return { status: 200, json: updated };
        }
        if (method === "DELETE") {
          await store.delete("folders", id);
          const lists = await store.getAll("lists");
          for (const l of lists) {
            if (l.folder_id === id) {
              await store.put("lists", { ...l, folder_id: null, updated_at: ts });
            }
          }
          return { status: 200, json: { deleted: id } };
        }
      }

      // --- Lists ---
      if (parts.length === 2 && parts[1] === "lists" && method === "POST") {
        const name = String(body.name || "").trim();
        if (!name) throw new ApiErr(400, "List name is required");
        const existing = await store.getAll("lists");
        const listObj = {
          id: uuid(),
          folder_id: body.folder_id ? String(body.folder_id) : null,
          name: name.slice(0, 80),
          icon: String(body.icon || "📋").slice(0, 8),
          theme: ALLOWED_THEMES.has(body.theme) ? body.theme : "blue",
          position: existing.length,
          created_at: ts,
          updated_at: ts
        };
        await store.put("lists", listObj);
        return { status: 201, json: listObj };
      }
      if (parts.length === 3 && parts[1] === "lists") {
        const id = decodeURIComponent(parts[2]);
        const cur = await store.get("lists", id);
        if (!cur) throw new ApiErr(404, "List not found");
        if (method === "PATCH") {
          const updated = {
            ...cur,
            name: body.name !== undefined ? String(body.name).trim().slice(0, 80) : cur.name,
            icon: body.icon !== undefined ? String(body.icon).slice(0, 8) : cur.icon,
            theme: body.theme !== undefined && ALLOWED_THEMES.has(body.theme) ? body.theme : cur.theme,
            folder_id: body.folder_id !== undefined ? (body.folder_id ? String(body.folder_id) : null) : cur.folder_id,
            position: body.position !== undefined ? Number(body.position) : cur.position,
            updated_at: ts
          };
          await store.put("lists", updated);
          return { status: 200, json: updated };
        }
        if (method === "DELETE") {
          await store.delete("lists", id);
          const tasks = await store.getAll("tasks");
          for (const t of tasks) {
            if (t.list_id === id) {
              await store.delete("tasks", t.id);
            }
          }
          return { status: 200, json: { deleted: id } };
        }
      }

      // --- View Prefs & Settings ---
      if (parts.length === 3 && parts[1] === "view-prefs" && method === "PATCH") {
        const viewKey = decodeURIComponent(parts[2]);
        const cur = (await store.getKV("view_prefs", {})) || {};
        if (body.background === null || body.background === "") {
          delete cur[viewKey];
        } else if (body.background !== undefined) {
          cur[viewKey] = String(body.background);
        }
        await store.setKV("view_prefs", cur);
        return { status: 200, json: { view_key: viewKey, background: cur[viewKey] || null } };
      }
      if (parts.length === 3 && parts[1] === "view-settings" && method === "PATCH") {
        const viewKey = decodeURIComponent(parts[2]);
        const cur = (await store.getKV("view_settings", {})) || {};
        const prev = cur[viewKey] || { view_mode: null, sort_by: null, group_by: null, filter_by: null };
        cur[viewKey] = {
          view_mode: body.view_mode !== undefined ? body.view_mode : prev.view_mode,
          sort_by: body.sort_by !== undefined ? body.sort_by : prev.sort_by,
          group_by: body.group_by !== undefined ? body.group_by : prev.group_by,
          filter_by: body.filter_by !== undefined ? body.filter_by : prev.filter_by
        };
        await store.setKV("view_settings", cur);
        return { status: 200, json: { view_key: viewKey, ...cur[viewKey] } };
      }

      // --- Backgrounds ---
      if (parts.length === 2 && parts[1] === "backgrounds" && method === "POST") {
        const dataUrl = String(body.data_url || "");
        const ext = IDBMod.extForMime((dataUrl.match(/^data:([^;]+);/i) || [])[1]);
        const filename = `bg-${uuid().replace(/-/g, "").slice(0, 12)}.${ext}`;
        await store.saveAssetFromDataUrl("backgrounds", filename, dataUrl);
        return { status: 201, json: { filename, url: `/api/backgrounds/${filename}` } };
      }
      if (parts.length === 3 && parts[1] === "backgrounds" && method === "GET") {
        const filename = decodeURIComponent(parts[2]);
        const rec = await store.getAsset(`/api/backgrounds/${filename}`);
        if (!rec) throw new ApiErr(404, "Background not found");
        return { status: 200, blob: rec.blob, contentType: rec.content_type };
      }

      async function clearMitSlotConflict(mitDate, mitRank, excludeTaskId) {
        if (!mitDate || !mitRank) return;
        const allTasks = await store.getAll("tasks");
        for (const t of allTasks) {
          if (t.id !== excludeTaskId && t.mit_date === mitDate && Number(t.mit_rank) === Number(mitRank)) {
            await store.put("tasks", { ...t, mit_date: null, mit_rank: null, updated_at: ts });
          }
        }
      }

      // --- Tasks ---
      if (parts.length === 2 && parts[1] === "tasks" && method === "POST") {
        const title = String(body.title || "").trim();
        if (!title) throw new ApiErr(400, "Task title is required");
        const { mit_date, mit_rank } = resolveMitFields(body, null, null, true);
        const existing = await store.getAll("tasks");
        const completed = Boolean(body.completed) || body.status === "done";
        const status = completed ? "done" : (ALLOWED_STATUSES.has(body.status) ? body.status : "todo");
        const endDate = body.end_date !== undefined ? (body.end_date || null) : (body.due_date || null);
        const newId = uuid();
        await clearMitSlotConflict(mit_date, mit_rank, newId);
        const task = {
          id: newId,
          list_id: body.list_id ? String(body.list_id) : null,
          goal_id: body.goal_id ? String(body.goal_id) : null,
          sub_goal_id: body.sub_goal_id ? String(body.sub_goal_id) : null,
          title: title.slice(0, 300),
          status,
          completed,
          completed_at: completed ? ts : null,
          important: Boolean(body.important),
          priority: ALLOWED_PRIORITIES.has(body.priority) ? body.priority : "none",
          my_day_date: body.my_day_date || null,
          start_date: body.start_date || null,
          end_date: endDate,
          due_date: endDate,
          deadline: body.deadline || null,
          remind_at: body.remind_at || null,
          reminders: Array.isArray(body.reminders) && body.reminders.length ? body.reminders : null,
          duration_minutes: body.duration_minutes != null ? Number(body.duration_minutes) : null,
          scheduled_time: body.scheduled_time || null,
          recurrence: body.recurrence && typeof body.recurrence === "object" ? body.recurrence : null,
          mit_date,
          mit_rank,
          note: String(body.note || ""),
          position: existing.length,
          created_at: ts,
          updated_at: ts,
          steps: []
        };
        await store.put("tasks", task);
        return { status: 201, json: task };
      }

      if (parts.length === 3 && parts[1] === "tasks") {
        const id = decodeURIComponent(parts[2]);
        const cur = await store.get("tasks", id);
        if (!cur) throw new ApiErr(404, "Task not found");
        if (method === "PATCH") {
          const next = { ...cur, updated_at: ts };
          if (body.title !== undefined) {
            const t = String(body.title).trim();
            if (!t) throw new ApiErr(400, "Task title cannot be empty");
            next.title = t.slice(0, 300);
          }
          if (body.list_id !== undefined) next.list_id = body.list_id ? String(body.list_id) : null;
          if (body.goal_id !== undefined) next.goal_id = body.goal_id ? String(body.goal_id) : null;
          if (body.sub_goal_id !== undefined) next.sub_goal_id = body.sub_goal_id ? String(body.sub_goal_id) : null;
          if (body.important !== undefined) next.important = Boolean(body.important);
          if (body.priority !== undefined && ALLOWED_PRIORITIES.has(body.priority)) next.priority = body.priority;
          if (body.my_day_date !== undefined) next.my_day_date = body.my_day_date || null;
          if (body.start_date !== undefined) next.start_date = body.start_date || null;
          if (body.end_date !== undefined || body.due_date !== undefined) {
            const ed = body.end_date !== undefined ? (body.end_date || null) : (body.due_date || null);
            next.end_date = ed;
            next.due_date = ed;
          }
          if (body.deadline !== undefined) next.deadline = body.deadline || null;
          if (body.remind_at !== undefined) next.remind_at = body.remind_at || null;
          if (body.reminders !== undefined) {
            next.reminders = Array.isArray(body.reminders) && body.reminders.length ? body.reminders : null;
          }
          if (body.duration_minutes !== undefined) {
            next.duration_minutes = body.duration_minutes != null ? Number(body.duration_minutes) : null;
          }
          if (body.scheduled_time !== undefined) next.scheduled_time = body.scheduled_time || null;
          if (body.recurrence !== undefined) {
            next.recurrence = body.recurrence && typeof body.recurrence === "object" ? body.recurrence : null;
          }
          if (Object.prototype.hasOwnProperty.call(body, "mit_date") || Object.prototype.hasOwnProperty.call(body, "mit_rank")) {
            const curMit = IDBMod ? IDBMod.sanitizeMitForImport(cur.mit_date, cur.mit_rank) : { mit_date: cur.mit_date || null, mit_rank: cur.mit_rank || null };
            const resolvedMit = resolveMitFields(body, curMit.mit_date, curMit.mit_rank, false);
            await clearMitSlotConflict(resolvedMit.mit_date, resolvedMit.mit_rank, id);
            next.mit_date = resolvedMit.mit_date;
            next.mit_rank = resolvedMit.mit_rank;
          }
          if (body.note !== undefined) next.note = String(body.note || "");
          if (body.position !== undefined) next.position = Number(body.position);

          if (body.status !== undefined && ALLOWED_STATUSES.has(body.status)) {
            next.status = body.status;
            next.completed = body.status === "done";
            next.completed_at = next.completed ? (cur.completed_at || ts) : null;
          } else if (body.completed !== undefined) {
            next.completed = Boolean(body.completed);
            next.status = next.completed ? "done" : (cur.status === "done" ? "todo" : cur.status);
            next.completed_at = next.completed ? (cur.completed_at || ts) : null;
          }
          await store.put("tasks", next);
          return { status: 200, json: next };
        }
        if (method === "DELETE") {
          await store.delete("tasks", id);
          return { status: 200, json: { deleted: id } };
        }
      }

      // --- Recurring Task Actions ---
      if (parts.length === 4 && parts[1] === "tasks" && method === "POST") {
        const taskId = decodeURIComponent(parts[2]);
        const action = parts[3];
        const task = await store.get("tasks", taskId);
        if (!task) throw new ApiErr(404, "Task not found");

        if (action === "complete-recurring") {
          const rule = task.recurrence;
          if (!rule) throw new ApiErr(400, "Task does not have a recurrence rule");
          const todayRef = parseIsoDate(body.today) ? String(body.today) : todayIso();
          const basis = rule.basis === "completion" ? "completion" : "schedule";
          const anchorIso = basis === "completion"
            ? todayRef
            : (task.end_date || task.due_date || task.start_date || todayRef);
          const anchorDate = parseIsoDate(anchorIso) || parseIsoDate(todayRef);
          const nextDate = computeNextOccurrence(anchorDate, rule);
          const nextIso = formatUtcDate(nextDate);

          const untilDate = rule.until ? parseIsoDate(rule.until) : null;
          if (untilDate && nextDate > untilDate) {
            const doneTask = { ...task, status: "done", completed: true, completed_at: ts, updated_at: ts };
            await store.put("tasks", doneTask);
            return {
              status: 200,
              json: { task: doneTask, advanced: false, next_date: null, previous: null, sub_goal: null }
            };
          }

          const oldEnd = parseIsoDate(task.end_date || task.due_date);
          const oldStart = parseIsoDate(task.start_date);
          const spanDays = (oldEnd && oldStart) ? Math.max(0, Math.round((oldEnd - oldStart) / 86400000)) : 0;
          const deltaDays = oldEnd ? Math.round((nextDate - oldEnd) / 86400000) : 0;
          const newEnd = nextIso;
          const newStart = oldStart ? formatUtcDate(addDays(nextDate, -spanDays)) : null;

          const previousState = {
            status: task.status,
            completed: task.completed,
            completed_at: task.completed_at,
            start_date: task.start_date,
            end_date: task.end_date,
            due_date: task.due_date,
            remind_at: task.remind_at,
            reminders: task.reminders,
            my_day_date: task.my_day_date,
            mit_date: task.mit_date || null,
            mit_rank: task.mit_rank || null,
            completed_step_ids: (task.steps || []).filter((s) => s.completed).map((s) => s.id),
            auto_checkin_sub_goal_id: null,
            auto_checkin_date: null
          };

          // Auto check-in linked lifestyle sub_goal if applicable
          let updatedSg = null;
          if (task.sub_goal_id) {
            const sg = await store.get("sub_goals", task.sub_goal_id);
            if (sg && sg.kind === "lifestyle") {
              const set = new Set(sg.checkins || []);
              if (!set.has(todayRef)) {
                set.add(todayRef);
                updatedSg = { ...sg, checkins: Array.from(set).sort(), updated_at: ts };
                await store.put("sub_goals", updatedSg);
                previousState.auto_checkin_sub_goal_id = sg.id;
                previousState.auto_checkin_date = todayRef;
              }
            }
          }

          const updatedTask = {
            ...task,
            status: "todo",
            completed: false,
            completed_at: null,
            start_date: newStart,
            end_date: newEnd,
            due_date: newEnd,
            remind_at: deltaDays ? shiftIsoTimestampByDays(task.remind_at, deltaDays) : task.remind_at,
            my_day_date: task.my_day_date && nextIso > todayRef ? null : task.my_day_date,
            mit_date: null,
            mit_rank: null,
            steps: (task.steps || []).map((s) => ({ ...s, completed: false })),
            updated_at: ts
          };
          await store.put("tasks", updatedTask);
          return {
            status: 200,
            json: {
              task: updatedTask,
              advanced: true,
              next_date: nextIso,
              previous: previousState,
              sub_goal: updatedSg
            }
          };
        }

        if (action === "complete-forever") {
          const updatedTask = {
            ...task,
            status: "done",
            completed: true,
            completed_at: ts,
            recurrence: null,
            updated_at: ts
          };
          await store.put("tasks", updatedTask);
          return { status: 200, json: { task: updatedTask } };
        }

        if (action === "restore-recurring") {
          const stepSet = new Set(Array.isArray(body.completed_step_ids) ? body.completed_step_ids : []);
          let nextMitDate = task.mit_date || null;
          let nextMitRank = task.mit_rank || null;
          if (Object.prototype.hasOwnProperty.call(body, "mit_date") || Object.prototype.hasOwnProperty.call(body, "mit_rank")) {
            const sm = IDBMod ? IDBMod.sanitizeMitForImport(body.mit_date, body.mit_rank) : { mit_date: null, mit_rank: null };
            nextMitDate = sm.mit_date;
            nextMitRank = sm.mit_rank;
            await clearMitSlotConflict(nextMitDate, nextMitRank, taskId);
          }
          const restored = {
            ...task,
            status: body.status || "todo",
            completed: Boolean(body.completed),
            completed_at: body.completed_at || null,
            start_date: body.start_date !== undefined ? body.start_date : task.start_date,
            end_date: body.end_date !== undefined ? body.end_date : task.end_date,
            due_date: body.due_date !== undefined ? body.due_date : task.due_date,
            remind_at: body.remind_at !== undefined ? body.remind_at : task.remind_at,
            reminders: body.reminders !== undefined ? body.reminders : task.reminders,
            my_day_date: body.my_day_date !== undefined ? body.my_day_date : task.my_day_date,
            mit_date: nextMitDate,
            mit_rank: nextMitRank,
            recurrence: body.recurrence !== undefined ? body.recurrence : task.recurrence,
            steps: (task.steps || []).map((s) => ({ ...s, completed: stepSet.has(s.id) })),
            updated_at: ts
          };
          if (body.auto_checkin_sub_goal_id && body.auto_checkin_date) {
            const sg = await store.get("sub_goals", body.auto_checkin_sub_goal_id);
            if (sg) {
              const filtered = (sg.checkins || []).filter((d) => d !== body.auto_checkin_date);
              await store.put("sub_goals", { ...sg, checkins: filtered, updated_at: ts });
            }
          }
          await store.put("tasks", restored);
          return { status: 200, json: restored };
        }

        if (action === "absorb-task") {
          const srcId = String(body.source_task_id || "").trim();
          if (!srcId || srcId === taskId) throw new ApiErr(400, "Invalid source_task_id");
          const src = await store.get("tasks", srcId);
          if (!src) throw new ApiErr(404, "Source task not found");
          const steps = [...(task.steps || [])];
          let pos = steps.length;
          steps.push({
            id: uuid(),
            task_id: taskId,
            title: src.title,
            completed: Boolean(src.completed),
            deadline: src.deadline || src.end_date || src.due_date || null,
            position: pos++,
            created_at: ts
          });
          for (const s of (src.steps || [])) {
            const t = String(s.title || "").trim();
            steps.push({
              id: uuid(),
              task_id: taskId,
              title: t.startsWith("↳ ") ? t : `↳ ${t}`,
              completed: Boolean(s.completed),
              deadline: s.deadline || null,
              position: pos++,
              created_at: ts
            });
          }
          const updated = { ...task, steps, updated_at: ts };
          await store.put("tasks", updated);
          await store.delete("tasks", srcId);
          return { status: 200, json: { task: updated, deleted_task_id: srcId } };
        }

        if (action === "steps") {
          const title = String(body.title || "").trim();
          if (!title) throw new ApiErr(400, "Step title is required");
          const steps = [...(task.steps || [])];
          const step = {
            id: uuid(),
            task_id: taskId,
            title: title.slice(0, 300),
            completed: Boolean(body.completed),
            deadline: body.deadline || null,
            position: steps.length,
            created_at: ts
          };
          steps.push(step);
          await store.put("tasks", { ...task, steps, updated_at: ts });
          return { status: 201, json: step };
        }
      }

      // --- Steps PATCH / DELETE ---
      if (parts.length === 3 && parts[1] === "steps") {
        const stepId = decodeURIComponent(parts[2]);
        const allTasks = await store.getAll("tasks");
        for (const task of allTasks) {
          const idx = (task.steps || []).findIndex((s) => s.id === stepId);
          if (idx === -1) continue;
          const steps = [...task.steps];
          if (method === "PATCH") {
            const cur = steps[idx];
            steps[idx] = {
              ...cur,
              title: body.title !== undefined ? String(body.title).trim().slice(0, 300) : cur.title,
              completed: body.completed !== undefined ? Boolean(body.completed) : cur.completed,
              deadline: body.deadline !== undefined ? (body.deadline || null) : cur.deadline,
              position: body.position !== undefined ? Number(body.position) : cur.position
            };
            await store.put("tasks", { ...task, steps, updated_at: ts });
            return { status: 200, json: steps[idx] };
          }
          if (method === "DELETE") {
            steps.splice(idx, 1);
            await store.put("tasks", { ...task, steps, updated_at: ts });
            return { status: 200, json: { deleted: stepId } };
          }
        }
        throw new ApiErr(404, "Step not found");
      }

      // --- Year Visions (Partial Merge v12) ---
      if (parts.length === 3 && parts[1] === "year-visions") {
        const yr = Number(parts[2]);
        if (!Number.isFinite(yr) || yr < 1900 || yr > 2200) throw new ApiErr(400, "Invalid year");
        if (method === "GET") {
          const cur = await store.get("year_visions", yr);
          return {
            status: 200,
            json: IDBMod ? IDBMod.formatYearVisionRecord(yr, cur) : (cur || { year: yr, north_star: "", subtitle: "", exists: false })
          };
        }
        if (method === "PUT" || method === "POST" || method === "PATCH") {
          const existing = IDBMod
            ? IDBMod.formatYearVisionRecord(yr, await store.get("year_visions", yr))
            : ((await store.get("year_visions", yr)) || { north_star: "", subtitle: "", focus_areas: [], area_resources: {}, lookback: {} });
          if (Object.prototype.hasOwnProperty.call(body, "focus_areas") && body.focus_areas !== null && !Array.isArray(body.focus_areas)) {
            throw new ApiErr(400, "focus_areas must be an array");
          }
          if (Object.prototype.hasOwnProperty.call(body, "area_resources") && body.area_resources !== null && (typeof body.area_resources !== "object" || Array.isArray(body.area_resources))) {
            throw new ApiErr(400, "area_resources must be an object");
          }
          if (Object.prototype.hasOwnProperty.call(body, "lookback") && body.lookback !== null && (typeof body.lookback !== "object" || Array.isArray(body.lookback))) {
            throw new ApiErr(400, "lookback must be an object");
          }
          const rec = {
            year: yr,
            north_star: Object.prototype.hasOwnProperty.call(body, "north_star")
              ? String(body.north_star || "").trim().slice(0, 300)
              : existing.north_star,
            subtitle: Object.prototype.hasOwnProperty.call(body, "subtitle")
              ? String(body.subtitle || "").trim().slice(0, 500)
              : existing.subtitle,
            focus_areas: Object.prototype.hasOwnProperty.call(body, "focus_areas")
              ? (IDBMod ? IDBMod.normalizeFocusAreas(body.focus_areas) : [])
              : existing.focus_areas,
            area_resources: Object.prototype.hasOwnProperty.call(body, "area_resources")
              ? (IDBMod ? IDBMod.normalizeAreaResources(body.area_resources) : {})
              : existing.area_resources,
            lookback: Object.prototype.hasOwnProperty.call(body, "lookback")
              ? (IDBMod ? IDBMod.normalizeLookback(body.lookback, existing.lookback) : {})
              : existing.lookback,
            updated_at: ts
          };
          await store.put("year_visions", rec);
          return {
            status: 200,
            json: IDBMod ? IDBMod.formatYearVisionRecord(yr, rec) : rec
          };
        }
      }

      // --- Life Areas ---
      if (parts.length === 2 && parts[1] === "life-areas") {
        if (method === "GET") {
          const areas = await store.getAll("life_areas");
          areas.sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
          return { status: 200, json: { life_areas: areas } };
        }
        if (method === "POST") {
          const name = String(body.name || "").trim();
          if (!name) throw new ApiErr(400, "Life area name is required");
          const existing = await store.getAll("life_areas");
          const area = {
            id: uuid(),
            name: name.slice(0, 60),
            icon: String(body.icon || "🎯").trim().slice(0, 8) || "🎯",
            color: ALLOWED_THEMES.has(body.color) ? body.color : "blue",
            position: existing.length,
            created_at: ts,
            updated_at: ts
          };
          await store.put("life_areas", area);
          return { status: 201, json: area };
        }
      }
      if (parts.length === 3 && parts[1] === "life-areas") {
        const id = decodeURIComponent(parts[2]);
        const cur = await store.get("life_areas", id);
        if (!cur) throw new ApiErr(404, "Life area not found");
        if (method === "PATCH") {
          const updated = {
            ...cur,
            name: body.name !== undefined ? String(body.name).trim().slice(0, 60) : cur.name,
            icon: body.icon !== undefined ? String(body.icon).trim().slice(0, 8) : cur.icon,
            color: body.color !== undefined && ALLOWED_THEMES.has(body.color) ? body.color : cur.color,
            position: body.position !== undefined ? Number(body.position) : cur.position,
            updated_at: ts
          };
          await store.put("life_areas", updated);
          return { status: 200, json: updated };
        }
        if (method === "DELETE") {
          await store.delete("life_areas", id);
          return { status: 200, json: { deleted: id } };
        }
      }

      // --- Goals Assets & Cover Search ---
      if (parts.length === 3 && parts[1] === "goals" && parts[2] === "cover-search" && method === "GET") {
        return {
          status: 200,
          json: {
            results: [],
            has_key: false,
            notice: "Static mode: hãy tải ảnh bìa trực tiếp từ thiết bị của bạn."
          }
        };
      }
      if (parts.length === 4 && parts[1] === "goals" && parts[2] === "assets" && parts[3] === "from-url" && method === "POST") {
        throw new ApiErr(400, "Chế độ Web Static không tải ảnh từ URL ngoài do CORS — vui lòng tải ảnh từ thiết bị.");
      }
      if (parts.length === 3 && parts[1] === "goals" && parts[2] === "assets" && method === "POST") {
        const dataUrl = String(body.data_url || "");
        const ext = IDBMod.extForMime((dataUrl.match(/^data:([^;]+);/i) || [])[1]);
        const relPath = `goal-${uuid().replace(/-/g, "").slice(0, 12)}.${ext}`;
        await store.saveAssetFromDataUrl("goals", relPath, dataUrl);
        return { status: 201, json: { path: relPath, url: `/api/goals/assets/${relPath}` } };
      }
      if (parts.length >= 4 && parts[1] === "goals" && parts[2] === "assets") {
        const relPath = parts.slice(3).map(decodeURIComponent).join("/");
        const apiPath = `/api/goals/assets/${relPath}`;
        if (method === "GET") {
          const rec = await store.getAsset(apiPath);
          if (!rec) throw new ApiErr(404, "Goal asset not found");
          return { status: 200, blob: rec.blob, contentType: rec.content_type };
        }
        if (method === "DELETE") {
          await store.deleteAsset(apiPath);
          return { status: 200, json: { deleted: relPath } };
        }
      }

      // --- Goals CRUD ---
      if (parts.length === 2 && parts[1] === "goals") {
        if (method === "GET") {
          return { status: 200, json: { goals: await fetchAllGoalsWithChildren() } };
        }
        if (method === "POST") {
          const title = String(body.title || "").trim();
          if (!title) throw new ApiErr(400, "Goal title is required");
          const existing = await store.getAll("goals");
          const goal = {
            id: uuid(),
            title: title.slice(0, 160),
            why: String(body.why || "").slice(0, 1000),
            area: String(body.area || ""),
            year: Number(body.year) || new Date().getFullYear(),
            icon: String(body.icon || "🎯").slice(0, 8),
            color: ALLOWED_THEMES.has(body.color) ? body.color : "blue",
            cover_image: body.cover_image || null,
            status: ALLOWED_GOAL_STATUSES.has(body.status) ? body.status : "active",
            position: existing.length,
            created_at: ts,
            updated_at: ts
          };
          await store.put("goals", goal);
          return { status: 201, json: { ...goal, linked_notes_count: 0, sub_goals: [] } };
        }
      }
      if (parts.length === 4 && parts[1] === "goals" && parts[3] === "notes" && method === "GET") {
        const goalId = decodeURIComponent(parts[2]);
        const notes = (await store.getAll("diary_notes"))
          .filter((n) => n.linked_goal_id === goalId)
          .sort((a, b) => b.date.localeCompare(a.date));
        return { status: 200, json: { notes } };
      }
      if (parts.length === 3 && parts[1] === "goals") {
        const id = decodeURIComponent(parts[2]);
        const cur = await store.get("goals", id);
        if (!cur) throw new ApiErr(404, "Goal not found");
        if (method === "PATCH") {
          if (body.status !== undefined && !ALLOWED_GOAL_STATUSES.has(body.status)) {
            throw new ApiErr(400, "Invalid goal status");
          }
          const updated = {
            ...cur,
            title: body.title !== undefined ? String(body.title).trim().slice(0, 160) : cur.title,
            why: body.why !== undefined ? String(body.why || "").slice(0, 1000) : cur.why,
            area: body.area !== undefined ? String(body.area || "") : cur.area,
            year: body.year !== undefined ? Number(body.year) : cur.year,
            icon: body.icon !== undefined ? String(body.icon || "🎯").slice(0, 8) : cur.icon,
            color: body.color !== undefined && ALLOWED_THEMES.has(body.color) ? body.color : cur.color,
            cover_image: body.cover_image !== undefined ? (body.cover_image || null) : cur.cover_image,
            status: body.status !== undefined ? body.status : cur.status,
            position: body.position !== undefined ? Number(body.position) : cur.position,
            updated_at: ts
          };
          await store.put("goals", updated);
          const all = await fetchAllGoalsWithChildren();
          return { status: 200, json: all.find((g) => g.id === id) || updated };
        }
        if (method === "DELETE") {
          await store.delete("goals", id);
          const sgs = await store.getAll("sub_goals");
          for (const sg of sgs) {
            if (sg.goal_id === id) await store.delete("sub_goals", sg.id);
          }
          return { status: 200, json: { deleted: id } };
        }
      }

      // --- Sub-Goals & Check-ins ---
      if (
        ((parts.length === 2 && parts[1] === "sub-goals") ||
          (parts.length === 4 && parts[1] === "goals" && parts[3] === "sub-goals")) &&
        method === "POST"
      ) {
        const goalId = parts.length === 4 ? decodeURIComponent(parts[2]) : String(body.goal_id || "");
        const goal = await store.get("goals", goalId);
        if (!goal) throw new ApiErr(404, "Parent goal not found");
        const title = String(body.title || "").trim();
        if (!title) throw new ApiErr(400, "Sub-goal title is required");
        const existing = (await store.getAll("sub_goals")).filter((s) => s.goal_id === goalId);
        const sg = {
          id: uuid(),
          goal_id: goalId,
          title: title.slice(0, 200),
          kind: body.kind === "lifestyle" ? "lifestyle" : "project",
          horizon_type: ["year", "quarter", "month"].includes(body.horizon_type) ? body.horizon_type : "year",
          horizon_value: String(body.horizon_value || String(goal.year)),
          target_count: Math.max(1, Number(body.target_count) || 1),
          cadence_period: body.cadence_period === "month" ? "month" : "week",
          unit: String(body.unit || "").slice(0, 40),
          completed: Boolean(body.completed),
          checkins: [],
          monthly_targets: body.monthly_targets && typeof body.monthly_targets === "object" ? body.monthly_targets : {},
          position: existing.length,
          created_at: ts,
          updated_at: ts
        };
        await store.put("sub_goals", sg);
        return { status: 201, json: sg };
      }

      if (parts.length === 3 && parts[1] === "sub-goals") {
        const id = decodeURIComponent(parts[2]);
        const cur = await store.get("sub_goals", id);
        if (!cur) throw new ApiErr(404, "Sub-goal not found");
        if (method === "PATCH") {
          const updated = {
            ...cur,
            title: body.title !== undefined ? String(body.title).trim().slice(0, 200) : cur.title,
            kind: body.kind !== undefined ? (body.kind === "lifestyle" ? "lifestyle" : "project") : cur.kind,
            horizon_type: body.horizon_type !== undefined ? body.horizon_type : cur.horizon_type,
            horizon_value: body.horizon_value !== undefined ? String(body.horizon_value) : cur.horizon_value,
            target_count: body.target_count !== undefined ? Math.max(1, Number(body.target_count) || 1) : cur.target_count,
            cadence_period: body.cadence_period !== undefined ? (body.cadence_period === "month" ? "month" : "week") : cur.cadence_period,
            unit: body.unit !== undefined ? String(body.unit || "").slice(0, 40) : cur.unit,
            completed: body.completed !== undefined ? Boolean(body.completed) : cur.completed,
            monthly_targets: body.monthly_targets !== undefined && typeof body.monthly_targets === "object"
              ? { ...(cur.monthly_targets || {}), ...body.monthly_targets }
              : (cur.monthly_targets || {}),
            position: body.position !== undefined ? Number(body.position) : cur.position,
            updated_at: ts
          };
          await store.put("sub_goals", updated);
          return { status: 200, json: updated };
        }
        if (method === "DELETE") {
          await store.delete("sub_goals", id);
          return { status: 200, json: { deleted: id } };
        }
      }

      if (parts.length === 4 && parts[1] === "sub-goals" && parts[3] === "checkin" && method === "POST") {
        const id = decodeURIComponent(parts[2]);
        const cur = await store.get("sub_goals", id);
        if (!cur) throw new ApiErr(404, "Sub-goal not found");
        const dateStr = parseIsoDate(body.date) ? String(body.date) : todayIso();
        const set = new Set(cur.checkins || []);
        let checked = false;
        if (set.has(dateStr)) {
          set.delete(dateStr);
          checked = false;
        } else {
          set.add(dateStr);
          checked = true;
        }
        const updated = { ...cur, checkins: Array.from(set).sort(), updated_at: ts };
        await store.put("sub_goals", updated);
        return { status: 200, json: { sub_goal: updated, date: dateStr, checked } };
      }

      // --- External Calendars (Supports both .ics file import & Cloudflare /ics-proxy URL sync) ---
      if (parts[1] === "calendars") {
        const cals = (await store.getKV("external_calendars", [])) || [];
        const allEvs = (await store.getKV("external_events", [])) || [];

        if (parts.length === 2 && method === "GET") {
          const out = await Promise.all(cals.map((c) => formatExternalCalendarOut(c, allEvs)));
          return { status: 200, json: { calendars: out } };
        }

        if (parts.length === 2 && method === "POST") {
          const name = String(body.name || "").trim().slice(0, 60);
          if (!name) throw new ApiErr(400, "Vui lòng nhập tên lịch.");
          const color = ALLOWED_THEMES.has(body.color) ? body.color : "blue";
          const icsTextIn = typeof body.ics_text === "string" ? body.ics_text : "";
          const icsUrlIn = String(body.ics_url || "").trim();
          if (!icsTextIn && !icsUrlIn) {
            throw new ApiErr(400, "Vui lòng dán đường dẫn iCal (.ics) hoặc chọn file .ics từ máy.");
          }

          let rawIcs = icsTextIn;
          if (!rawIcs && icsUrlIn) {
            rawIcs = await fetchIcsViaProxy(icsUrlIn);
          }
          const parsedEvents = parseIcsEvents(rawIcs);
          const calId = uuid();
          const newCal = {
            id: calId,
            name,
            ics_url: icsUrlIn || "",
            color,
            enabled: true,
            last_synced_at: ts,
            last_error: null,
            created_at: ts,
            updated_at: ts
          };
          const mappedEvs = parsedEvents.map((ev) => ({ ...ev, id: uuid(), calendar_id: calId }));
          cals.push(newCal);
          const nextEvs = [...allEvs, ...mappedEvs];
          await Promise.all([
            store.setKV("external_calendars", cals),
            store.setKV("external_events", nextEvs)
          ]);
          return { status: 201, json: await formatExternalCalendarOut(newCal, nextEvs) };
        }

        if (parts.length === 3 && parts[2] === "sync-all" && method === "POST") {
          let synced = 0;
          let nextEvs = [...allEvs];
          for (let i = 0; i < cals.length; i++) {
            const c = cals[i];
            if (!c.ics_url) continue; // File-imported calendars stay intact
            try {
              const rawIcs = await fetchIcsViaProxy(c.ics_url);
              const parsed = parseIcsEvents(rawIcs);
              nextEvs = nextEvs.filter((e) => e.calendar_id !== c.id);
              nextEvs.push(...parsed.map((ev) => ({ ...ev, id: uuid(), calendar_id: c.id })));
              cals[i] = { ...c, last_synced_at: ts, last_error: null, updated_at: ts };
              synced++;
            } catch (err) {
              cals[i] = { ...c, last_error: err.message || "Sync error", updated_at: ts };
            }
          }
          await Promise.all([
            store.setKV("external_calendars", cals),
            store.setKV("external_events", nextEvs)
          ]);
          const out = await Promise.all(cals.map((c) => formatExternalCalendarOut(c, nextEvs)));
          return { status: 200, json: { calendars: out, synced } };
        }

        if (parts.length === 4 && parts[3] === "sync" && method === "POST") {
          const calId = decodeURIComponent(parts[2]);
          const idx = cals.findIndex((c) => c.id === calId);
          if (idx === -1) throw new ApiErr(404, "External calendar not found");
          const c = cals[idx];
          const icsTextIn = typeof body.ics_text === "string" ? body.ics_text : "";
          if (!icsTextIn && !c.ics_url) {
            return { status: 200, json: await formatExternalCalendarOut(c, allEvs) };
          }
          const rawIcs = icsTextIn || (await fetchIcsViaProxy(c.ics_url));
          const parsed = parseIcsEvents(rawIcs);
          const nextEvs = allEvs.filter((e) => e.calendar_id !== calId);
          nextEvs.push(...parsed.map((ev) => ({ ...ev, id: uuid(), calendar_id: calId })));
          cals[idx] = { ...c, last_synced_at: ts, last_error: null, updated_at: ts };
          await Promise.all([
            store.setKV("external_calendars", cals),
            store.setKV("external_events", nextEvs)
          ]);
          return { status: 200, json: await formatExternalCalendarOut(cals[idx], nextEvs) };
        }

        if (parts.length === 3) {
          const calId = decodeURIComponent(parts[2]);
          const idx = cals.findIndex((c) => c.id === calId);
          if (idx === -1) throw new ApiErr(404, "External calendar not found");
          if (method === "PATCH") {
            const cur = cals[idx];
            cals[idx] = {
              ...cur,
              name: body.name !== undefined ? String(body.name).trim().slice(0, 60) : cur.name,
              color: body.color !== undefined && ALLOWED_THEMES.has(body.color) ? body.color : cur.color,
              enabled: body.enabled !== undefined ? Boolean(body.enabled) : cur.enabled,
              updated_at: ts
            };
            await store.setKV("external_calendars", cals);
            return { status: 200, json: await formatExternalCalendarOut(cals[idx], allEvs) };
          }
          if (method === "DELETE") {
            cals.splice(idx, 1);
            const nextEvs = allEvs.filter((e) => e.calendar_id !== calId);
            await Promise.all([
              store.setKV("external_calendars", cals),
              store.setKV("external_events", nextEvs)
            ]);
            return { status: 200, json: { deleted: calId } };
          }
        }
      }

      if (path === "/api/calendar-events" && method === "GET") {
        const startQ = String(q.get("start") || "").trim();
        const endQ = String(q.get("end") || "").trim();
        const [cals, allEvs] = await Promise.all([
          store.getKV("external_calendars", []),
          store.getKV("external_events", [])
        ]);
        const enabledMap = new Map((cals || []).filter((c) => c.enabled).map((c) => [c.id, c]));
        const events = (allEvs || [])
          .filter((ev) => {
            if (!enabledMap.has(ev.calendar_id)) return false;
            if (startQ && ev.end_date < startQ) return false;
            if (endQ && ev.start_date > endQ) return false;
            return true;
          })
          .map((ev) => {
            const c = enabledMap.get(ev.calendar_id);
            return {
              ...ev,
              calendar_name: c.name,
              calendar_color: ALLOWED_THEMES.has(c.color) ? c.color : "blue"
            };
          })
          .sort((a, b) => (
            a.start_date.localeCompare(b.start_date) ||
            (b.all_day ? 1 : 0) - (a.all_day ? 1 : 0) ||
            String(a.start_time || "").localeCompare(String(b.start_time || "")) ||
            a.title.localeCompare(b.title)
          ));
        return { status: 200, json: { events } };
      }

      // --- Diary Endpoints ---
      if (parts[1] === "diary") {
        if (parts.length === 3 && parts[2] === "month" && method === "GET") {
          const monthStr = String(q.get("month") || todayIso().slice(0, 7)).trim();
          const days = await store.getAll("diary_days");
          const map = {};
          for (const d of days) {
            if (String(d.date || "").startsWith(monthStr) && (d.note_count || 0) > 0) {
              map[d.date] = d;
            }
          }
          return { status: 200, json: { month: monthStr, days: map } };
        }

        if (parts.length === 4 && parts[2] === "day") {
          const dateStr = decodeURIComponent(parts[3]);
          if (!parseIsoDate(dateStr)) throw new ApiErr(400, "Invalid date");
          if (method === "GET") {
            return { status: 200, json: await buildDayBundle(dateStr) };
          }
          if (method === "PUT" || method === "POST") {
            const incoming = Array.isArray(body.notes) ? body.notes : [];
            const allNotes = await store.getAll("diary_notes");
            const oldById = new Map();
            const oldBySrc = new Map();
            for (const old of allNotes) {
              if (old.date === dateStr) {
                oldById.set(old.id, old);
                if (old.source_ref) oldBySrc.set(old.source_ref, old);
                await store.delete("diary_notes", old.id);
              }
            }
            const cleaned = [];
            const seenSrcIdx = new Map();
            incoming.forEach((raw, idx) => {
              if (!raw || typeof raw !== "object") return;
              const n = sanitizeNote(raw, dateStr, idx, ts);
              const prevId = oldById.get(n.id);
              if (prevId) {
                n.created_at = prevId.created_at || ts;
                if (!n.source_ref && prevId.source_ref) n.source_ref = prevId.source_ref;
              } else if (n.source_ref && oldBySrc.has(n.source_ref)) {
                const prevSr = oldBySrc.get(n.source_ref);
                n.id = prevSr.id;
                n.created_at = prevSr.created_at || ts;
              }
              const meaningful = Boolean(
                n.title || n.content_md.trim() || n.lesson_text || n.emotions.length || n.images.length
              );
              if (!meaningful) return;
              if (n.source_ref && seenSrcIdx.has(n.source_ref)) {
                cleaned[seenSrcIdx.get(n.source_ref)] = n;
              } else {
                if (n.source_ref) seenSrcIdx.set(n.source_ref, cleaned.length);
                cleaned.push(n);
              }
            });
            await store.putMany("diary_notes", cleaned);
            await syncDiaryDay(dateStr);
            return { status: 200, json: await buildDayBundle(dateStr) };
          }
          if (method === "DELETE") {
            const allNotes = await store.getAll("diary_notes");
            for (const old of allNotes) {
              if (old.date === dateStr) await store.delete("diary_notes", old.id);
            }
            await store.delete("diary_days", dateStr);
            return { status: 200, json: { deleted: dateStr } };
          }
        }

        if (parts.length === 3 && parts[2] === "notes" && method === "POST") {
          const dateStr = parseIsoDate(body.date) ? String(body.date) : todayIso();
          const allNotes = await store.getAll("diary_notes");
          const sameDay = allNotes.filter((n) => n.date === dateStr);
          let note = sanitizeNote(body, dateStr, sameDay.length, ts);
          if (note.source_ref) {
            const existingSr = allNotes.find((n) => n.source_ref === note.source_ref);
            if (existingSr) {
              note = sanitizeNote(
                { ...existingSr, ...body, id: existingSr.id, created_at: existingSr.created_at, sort_order: existingSr.sort_order },
                dateStr,
                existingSr.sort_order,
                ts
              );
            }
          }
          await store.put("diary_notes", note);
          await syncDiaryDay(dateStr);
          return { status: 201, json: note };
        }

        if (parts.length === 4 && parts[2] === "notes") {
          const noteId = decodeURIComponent(parts[3]);
          const cur = await store.get("diary_notes", noteId);
          if (!cur) throw new ApiErr(404, "Diary note not found");
          if (method === "PATCH") {
            const merged = sanitizeNote({ ...cur, ...body, id: cur.id, created_at: cur.created_at }, cur.date, cur.sort_order, ts);
            await store.put("diary_notes", merged);
            await syncDiaryDay(cur.date);
            return { status: 200, json: merged };
          }
          if (method === "DELETE") {
            await store.delete("diary_notes", noteId);
            await syncDiaryDay(cur.date);
            return { status: 200, json: { deleted: noteId } };
          }
        }

        if (parts.length === 3 && parts[2] === "lessons" && method === "GET") {
          const qNorm = stripAccents(q.get("q") || "");
          const areaF = String(q.get("area") || "").trim();
          const quadF = String(q.get("quadrant") || "").trim().toLowerCase();
          const notes = (await store.getAll("diary_notes"))
            .filter((n) => n.is_starred || String(n.lesson_text || "").trim())
            .sort((a, b) => b.date.localeCompare(a.date) || (a.sort_order - b.sort_order));
          const filtered = notes.filter((n) => {
            if (areaF && areaF !== "all" && !(n.area_ids || []).includes(areaF)) return false;
            if (quadF && quadF !== "all" && !(n.emotions || []).some((e) => e.quadrant === quadF)) return false;
            if (qNorm && !stripAccents(`${n.title} ${n.lesson_text} ${n.content_md}`).includes(qNorm)) return false;
            return true;
          });
          return { status: 200, json: { lessons: filtered, total: filtered.length } };
        }

        if (parts.length === 3 && parts[2] === "year-pixels" && method === "GET") {
          const yrStr = String(q.get("year") || todayIso().slice(0, 4)).trim();
          const [days, notes] = await Promise.all([
            store.getAll("diary_days"),
            store.getAll("diary_notes")
          ]);
          const monthQuads = {};
          const monthDays = {};
          for (let m = 1; m <= 12; m++) {
            monthQuads[m] = { yellow: 0, green: 0, red: 0, blue: 0 };
            monthDays[m] = 0;
          }
          const firstTitleByDate = {};
          for (const n of notes) {
            if (!String(n.date || "").startsWith(`${yrStr}-`)) continue;
            const mo = Number(n.date.slice(5, 7));
            if (!firstTitleByDate[n.date] && n.title) firstTitleByDate[n.date] = n.title;
            for (const em of (n.emotions || [])) {
              if (em && ALLOWED_QUADRANTS.has(em.quadrant)) monthQuads[mo][em.quadrant]++;
            }
          }
          const daysMap = {};
          let totalEntries = 0;
          for (const d of days) {
            if (!String(d.date || "").startsWith(`${yrStr}-`) || !(d.note_count > 0)) continue;
            const mo = Number(d.date.slice(5, 7));
            monthDays[mo]++;
            totalEntries += d.note_count;
            daysMap[d.date] = {
              primary_quadrant: d.primary_quadrant || "",
              top_emotion: d.top_emotion || "",
              note_count: d.note_count,
              has_starred: Boolean(d.has_starred),
              title: firstTitleByDate[d.date] || ""
            };
          }
          return {
            status: 200,
            json: {
              year: Number(yrStr),
              days: daysMap,
              month_quadrants: monthQuads,
              month_days: monthDays,
              total_days: Object.keys(daysMap).length,
              total_notes: totalEntries
            }
          };
        }

        if (parts.length === 3 && parts[2] === "custom-emotions") {
          const cur = (await store.getKV("diary_custom_emotions", [])) || [];
          if (method === "GET") return { status: 200, json: { custom_emotions: cur } };
          if (method === "POST") {
            const label = String(body.label || body.label_vi || body.label_en || "").trim().slice(0, 60);
            if (!label) throw new ApiErr(400, "Emotion label is required");
            const quad = ALLOWED_QUADRANTS.has(body.quadrant) ? body.quadrant : "green";
            const item = {
              id: `custom-${uuid().replace(/-/g, "").slice(0, 10)}`,
              label,
              label_vi: String(body.label_vi || label).slice(0, 60),
              label_en: String(body.label_en || label).slice(0, 60),
              quadrant: quad,
              custom: true
            };
            cur.push(item);
            await store.setKV("diary_custom_emotions", cur);
            return { status: 201, json: item };
          }
        }

        if (parts.length === 3 && parts[2] === "assets" && method === "POST") {
          const dateStr = parseIsoDate(body.date) ? String(body.date) : todayIso();
          const dataUrl = String(body.data_url || "");
          const ext = IDBMod.extForMime((dataUrl.match(/^data:([^;]+);/i) || [])[1]);
          const relPath = `${dateStr}/${uuid().replace(/-/g, "").slice(0, 12)}.${ext}`;
          await store.saveAssetFromDataUrl("diary", relPath, dataUrl);
          return { status: 201, json: { path: relPath, url: `/api/diary/assets/${relPath}` } };
        }

        if (parts.length >= 4 && parts[2] === "assets") {
          const relPath = parts.slice(3).map(decodeURIComponent).join("/");
          const apiPath = `/api/diary/assets/${relPath}`;
          if (method === "GET") {
            const rec = await store.getAsset(apiPath);
            if (!rec) throw new ApiErr(404, "Diary asset not found");
            return { status: 200, blob: rec.blob, contentType: rec.content_type };
          }
          if (method === "DELETE") {
            await store.deleteAsset(apiPath);
            return { status: 200, json: { deleted: relPath } };
          }
        }

        if (parts.length === 3 && parts[2] === "search" && method === "GET") {
          const rawQ = String(q.get("q") || "").trim();
          const qNorm = stripAccents(rawQ);
          if (!qNorm) return { status: 200, json: { query: "", notes: [], reviews: [], total: 0 } };
          const [allNotes, allReviews] = await Promise.all([
            store.getAll("diary_notes"),
            store.getAll("wheel_reviews")
          ]);
          const noteHits = [];
          for (const n of allNotes.sort((a, b) => b.date.localeCompare(a.date))) {
            const emoTxt = (n.emotions || []).map((e) => `${e.label || ""} ${e.label_vi || ""} ${e.label_en || ""}`).join(" ");
            const hay = stripAccents(`${n.date} ${n.title} ${n.content_md} ${n.lesson_text} ${emoTxt}`);
            if (!hay.includes(qNorm)) continue;
            noteHits.push({
              id: n.id,
              date: n.date,
              title: n.title,
              paper_color: n.paper_color,
              snippet: (n.lesson_text || n.content_md || n.title || "").slice(0, 180),
              lesson_text: (n.lesson_text || "").slice(0, 180),
              is_starred: Boolean(n.is_starred),
              emotions: n.emotions || [],
              area_ids: n.area_ids || []
            });
            if (noteHits.length >= 40) break;
          }
          const revHits = [];
          for (const r of allReviews) {
            const hay = stripAccents(`${r.period_key} ${r.wins || ""} ${r.improvements || ""} ${r.lessons || ""} ${r.highlights_md || ""} ${r.lessons_md || ""}`);
            if (!hay.includes(qNorm)) continue;
            revHits.push({
              period_type: r.period_type,
              period_key: r.period_key,
              label_vi: formatPeriodLabel(r.period_type, r.period_key, "vi"),
              label_en: formatPeriodLabel(r.period_type, r.period_key, "en"),
              snippet: (r.highlights_md || r.lessons_md || r.wins || r.lessons || "").slice(0, 180)
            });
            if (revHits.length >= 20) break;
          }
          return {
            status: 200,
            json: { query: rawQ, notes: noteHits, reviews: revHits, total: noteHits.length + revHits.length }
          };
        }

        if (parts.length === 3 && parts[2] === "export-zip" && method === "GET") {
          const [allNotes, allReviews, allAssets, allYearVisions, allAreas, allGoals] = await Promise.all([
            store.getAll("diary_notes"),
            store.getAll("wheel_reviews"),
            store.getAll("assets"),
            store.getAll("year_visions"),
            store.getAll("life_areas"),
            store.getAll("goals")
          ]);
          const areaMap = new Map(allAreas.map((a) => [a.id, a]));
          const byDate = new Map();
          for (const n of allNotes) {
            if (!byDate.has(n.date)) byDate.set(n.date, []);
            byDate.get(n.date).push(n);
          }
          const zipEntries = [];
          for (const [dt, dayNotes] of Array.from(byDate.entries()).sort()) {
            dayNotes.sort((a, b) => a.sort_order - b.sort_order);
            const lines = [`# ${dt}`, ""];
            for (const n of dayNotes) {
              if (n.title) lines.push(`## ${n.title}`);
              if (n.emotions && n.emotions.length) {
                lines.push(`*Emotions:* ${n.emotions.map((e) => e.label_vi || e.label || e.label_en).join(", ")}`);
              }
              if (n.content_md) lines.push("", n.content_md);
              if (n.lesson_text) lines.push("", `> **Lesson:** ${n.lesson_text}`);
              lines.push("", "---", "");
            }
            zipEntries.push({ name: `diary/${dt.slice(0, 7)}/${dt}.md`, text: lines.join("\n") });
          }
          for (const r of allReviews) {
            const mdLines = [
              `# Review ${r.period_type} ${r.period_key}`,
              "",
              r.highlights_md || r.wins || "",
              ""
            ];
            if (r.improvements) {
              mdLines.push("## Điều sẽ làm khác đi / Cải thiện", String(r.improvements), "");
            }
            mdLines.push(r.lessons_md || r.lessons || "");
            zipEntries.push({ name: `reviews/${r.period_type}/${r.period_key}.md`, text: mdLines.join("\n") });
          }
          for (const rawYv of allYearVisions) {
            const yv = IDBMod ? IDBMod.formatYearVisionRecord(rawYv.year, rawYv) : rawYv;
            if (!yv || !yv.exists) continue;
            const lc = [`# Bức Tranh Cuộc Đời ${yv.year}`, ""];
            if (yv.north_star || yv.subtitle) {
              lc.push("## 🧭 Kim chỉ nam (North Star)");
              if (yv.north_star) lc.push(`**${yv.north_star}**`);
              if (yv.subtitle) lc.push(`*${yv.subtitle}*`);
              lc.push("");
            }
            if ((yv.focus_areas && yv.focus_areas.length) || (yv.area_resources && Object.keys(yv.area_resources).length)) {
              lc.push("## ★ Lĩnh vực Trọng tâm & Nguồn lực");
              const ids = Array.from(new Set([...(yv.focus_areas || []), ...Object.keys(yv.area_resources || {})]));
              for (const aid of ids) {
                const a = areaMap.get(aid);
                const nm = a ? `${a.icon || "★"} ${a.name}` : aid;
                const res = (yv.area_resources && yv.area_resources[aid]) ? `: ${yv.area_resources[aid]}` : "";
                lc.push(`- **${nm}**${res}`);
              }
              lc.push("");
            }
            const lb = yv.lookback || {};
            const lbPairs = [
              ["moments", "Khoảnh khắc nhớ nhất / tự hào nhất"],
              ["gratitude", "Người cảm thấy biết ơn / trân trọng nhất"],
              ["lessons", "Bài học / nhận thức sâu sắc nhất"],
              ["wins", "Thành tựu muốn neo lại nhất"],
              ["redo", "Điều sẽ chọn làm khác đi"]
            ];
            if (lbPairs.some(([k]) => String(lb[k] || "").trim())) {
              lc.push("## 🪞 Nhìn lại");
              for (const [k, lbl] of lbPairs) {
                if (String(lb[k] || "").trim()) {
                  lc.push(`### ${lbl}`, String(lb[k]).trim(), "");
                }
              }
            }
            const yrGoals = allGoals.filter((g) => Number(g.year) === Number(yv.year) && g.status !== "archived");
            if (yrGoals.length) {
              lc.push(`## 🎯 Mục tiêu ${yv.year}`);
              for (const g of yrGoals) {
                const tag = g.status === "deferred" ? "🌱 *(Để dành mùa sau)* " : "🎯 ";
                lc.push(`- ${tag}**${g.title}**${g.why ? ` — *${g.why}*` : ""}`);
              }
              lc.push("");
            }
            zipEntries.push({ name: `life-canvas/${yv.year}.md`, text: lc.join("\n") });
          }
          for (const a of allAssets) {
            if (a.category === "diary" && a.blob) {
              let bytes = null;
              if (typeof a.blob.arrayBuffer === "function") {
                bytes = new Uint8Array(await a.blob.arrayBuffer());
              } else if (a.blob.bytes instanceof Uint8Array) {
                bytes = a.blob.bytes;
              }
              if (bytes) {
                zipEntries.push({ name: `assets/${a.rel_path}`, bytes });
              }
            }
          }
          if (!zipEntries.length) {
            zipEntries.push({ name: "README.txt", text: "Personal OS Diary Export (empty)\n" });
          }
          const zipBytes = buildZipBytes(zipEntries);
          const filename = `personal-os-diary-${todayIso()}.zip`;
          return {
            status: 200,
            bytes: zipBytes,
            contentType: "application/zip",
            headers: { "Content-Disposition": `attachment; filename="${filename}"` }
          };
        }
      }

      // --- Reviews & Wheel Reviews ---
      if (parts.length === 3 && parts[1] === "reviews" && parts[2] === "ai-prompt" && method === "POST") {
        const pt = String(body.period_type || "week");
        const pk = String(body.period_key || "");
        const lang = body.lang === "en" ? "en" : "vi";
        const en = lang === "en";
        const bundle = await buildReviewBundle(pt, pk);
        const allAreas = await store.getAll("life_areas");
        const areasById = new Map((allAreas || []).map((a) => [a.id, a]));
        const areaDisp = (aid) => {
          const meta = areasById.get(aid) || {};
          return `${meta.icon || "🎯"} ${meta.name || aid}`.trim();
        };
        const periodYear = Number(String(bundle.period_key || "").slice(0, 4)) || Number(String(bundle.start_date || "").slice(0, 4));
        const vision = bundle.compass_vision || bundle.current_year_vision || {};
        const northStar = String(vision.north_star || "").trim();
        const subtitle = String(vision.subtitle || "").trim();
        const focusIds = (vision.focus_areas || []).map((x) => String(x || "").trim()).filter(Boolean);
        const areaResources = (vision.area_resources && typeof vision.area_resources === "object") ? vision.area_resources : {};
        const am = bundle.alignment_mirror || (bundle.execution_summary && bundle.execution_summary.alignment_mirror) || {};
        const prevFocus = bundle.prev_focus_items || [];
        const curRev = bundle.review || {};
        const lines = [];

        if (en) {
          lines.push(`# ICF Co-Coach Reflection Request — ${bundle.label_en}`);
          lines.push("You are a warm, non-judgmental, ICF-aligned Co-Coach and reflection partner. Do NOT lecture or assign numeric Wheel of Life scores on my behalf.");
          lines.push("Mirror the honest gap or harmony between my Life Canvas Compass (North Star, Focus Areas, Stated Resources) and my actual actions, emotions, and what I wish I had done differently.");
          lines.push("");
          lines.push("## Life Canvas Compass");
          lines.push(`- North Star (${periodYear}): ${northStar ? `${northStar}${subtitle ? ` — ${subtitle}` : ""}` : "(Not set yet)"}`);
          if (focusIds.length) {
            lines.push("- Focus Areas & Stated Resources:");
            for (const aid of focusIds) {
              const resTxt = String(areaResources[aid] || "").trim();
              lines.push(`  - ★ ${areaDisp(aid)} — Stated Resources: ${resTxt || "(none listed)"}`);
            }
          } else {
            lines.push("- Focus Areas: (Not selected yet for this year)");
          }
          if (am && am.basis) {
            const basisLbl = am.basis === "minutes" ? "logged minutes" : "completed actions";
            lines.push(`- Alignment Mirror (${basisLbl}): ★ Focus ${am.focus_pct || 0}% (${am.focus_minutes || 0}m / ${am.focus_actions || 0} actions) | 🛡️ Maintenance ${am.maintenance_pct || 0}% (${am.maintenance_minutes || 0}m / ${am.maintenance_actions || 0} actions) | ⚪ Unlinked ${am.unlinked_pct || 0}% (${am.unlinked_minutes || 0}m / ${am.unlinked_actions || 0} actions)`);
            const zeroFa = (am.by_focus_area || []).filter((fa) => Number(fa.actions || 0) === 0);
            if (zeroFa.length) {
              lines.push(`- Focus Areas with 0 recorded actions this period: ${zeroFa.map((fa) => `${fa.icon || "🎯"} ${fa.name || fa.area_id}`).join(", ")}`);
            }
          }
          if (prevFocus.length) {
            lines.push("- Must-Win & Focus Outcomes carried into this period:");
            for (const it of prevFocus.slice(0, 12)) {
              lines.push(`  - ${it.completed ? "[x]" : "[ ]"}${it.tier === "must_win" ? " [Must-Win]" : ""} ${it.text || ""}`);
            }
          }
          lines.push("");
          lines.push("## 1. Execution & Mood Context");
          lines.push(`- Tasks completed: ${bundle.execution_summary.tasks_completed}/${bundle.execution_summary.tasks_planned} (logged duration: ${bundle.execution_summary.total_duration_minutes || 0} min)`);
          lines.push(`- Habit check-ins: ${bundle.execution_summary.habit_checkins}`);
          lines.push(`- Diary notes: ${bundle.mood_summary.total_notes} across ${bundle.mood_summary.total_days} days`);
          lines.push("");
          lines.push("## 2. Key Highlights & Lessons from My Journal");
          if (bundle.source_cards.length) {
            for (const c of bundle.source_cards) {
              lines.push(`- [${c.date}] ${c.title || ""}: ${c.lesson_text || c.content_md}`);
            }
          } else {
            lines.push("- (No diary notes recorded yet.)");
          }
          if (curRev.highlights_md || curRev.improvements || curRev.lessons_md) {
            lines.push("");
            lines.push("## 3. My Current Draft Notes on This Review Sheet");
            if (curRev.highlights_md) lines.push(`- Highlights draft: ${String(curRev.highlights_md).slice(0, 1000)}`);
            if (curRev.improvements) lines.push(`- What I wish I had done differently: ${String(curRev.improvements).slice(0, 1200)}`);
            if (curRev.lessons_md) lines.push(`- Lessons & insights draft: ${String(curRev.lessons_md).slice(0, 1000)}`);
          }
          lines.push("");
          lines.push("Please return: (1) 2–4 concise highlights bullets, (2) 2–3 core lessons, (3) 1 non-judgmental Pattern & Resource Mirror paragraph recalling my Stated Resources where relevant, (4) a brief Mood Meter energy insight, and (5) up to 3 open-ended ICF coaching questions (What.../How...; no Yes/No or advice).");
        } else {
          lines.push(`# Yêu cầu Đồng hành Khai vấn (AI Co-Coach) — ${bundle.label_vi}`);
          lines.push("Bạn là AI Co-Coach theo tinh thần Khai vấn chuẩn ICF: ấm áp, trung thực, không phán xét, tuyệt đối KHÔNG tự chấm điểm Bánh Xe Cuộc Sống thay tôi.");
          lines.push("Hãy phản chiếu độ khớp giữa La bàn Bức Tranh Cuộc Đời (North Star, Lĩnh vực Trọng tâm, Nguồn lực hỗ trợ) với hành động, cảm xúc và điều ước làm khác đi; nhắc nhẹ Nguồn lực hỗ trợ tôi đã tự ghi nếu thấy lực cản.");
          lines.push("");
          lines.push("## La bàn Bức Tranh Cuộc Đời (Life Canvas Compass)");
          lines.push(`- North Star (${periodYear}): ${northStar ? `${northStar}${subtitle ? ` — ${subtitle}` : ""}` : "(Chưa đặt)"}`);
          if (focusIds.length) {
            lines.push("- Lĩnh vực Trọng tâm (Focus Areas) & Nguồn lực hỗ trợ:");
            for (const aid of focusIds) {
              const resTxt = String(areaResources[aid] || "").trim();
              lines.push(`  - ★ ${areaDisp(aid)} — Nguồn lực hỗ trợ: ${resTxt || "(chưa ghi)"}`);
            }
          } else {
            lines.push("- Lĩnh vực Trọng tâm: (Chưa chọn cho năm này)");
          }
          if (am && am.basis) {
            const basisLbl = am.basis === "minutes" ? "theo thời lượng phút" : "theo số lượng hành động";
            lines.push(`- Gương soi Quỹ đạo (Alignment Mirror · ${basisLbl}): ★ Trọng tâm ${am.focus_pct || 0}% (${am.focus_minutes || 0}p / ${am.focus_actions || 0} hoạt động) | 🛡️ Duy trì ${am.maintenance_pct || 0}% (${am.maintenance_minutes || 0}p / ${am.maintenance_actions || 0} hoạt động) | ⚪ Vận hành khác ${am.unlinked_pct || 0}% (${am.unlinked_minutes || 0}p / ${am.unlinked_actions || 0} hoạt động)`);
            const zeroFa = (am.by_focus_area || []).filter((fa) => Number(fa.actions || 0) === 0);
            if (zeroFa.length) {
              lines.push(`- Lĩnh vực Trọng tâm đang bằng 0 hoạt động trong kỳ: ${zeroFa.map((fa) => `${fa.icon || "🎯"} ${fa.name || fa.area_id}`).join(", ")}`);
            }
          }
          if (prevFocus.length) {
            lines.push("- Kết quả Must-Win & Trọng tâm đã đặt cho kỳ này:");
            for (const it of prevFocus.slice(0, 12)) {
              lines.push(`  - ${it.completed ? "[x]" : "[ ]"}${it.tier === "must_win" ? " [Must-Win]" : ""} ${it.text || ""}`);
            }
          }
          lines.push("");
          lines.push("## 1. Thực thi & Cảm xúc");
          lines.push(`- Tác vụ hoàn thành: ${bundle.execution_summary.tasks_completed}/${bundle.execution_summary.tasks_planned} (tổng thời lượng: ${bundle.execution_summary.total_duration_minutes || 0} phút)`);
          lines.push(`- Check-in thói quen: ${bundle.execution_summary.habit_checkins}`);
          lines.push(`- Nhật ký: ${bundle.mood_summary.total_notes} ghi chú trong ${bundle.mood_summary.total_days} ngày`);
          lines.push("");
          lines.push("## 2. Những ghi chú & bài học nổi bật");
          if (bundle.source_cards.length) {
            for (const c of bundle.source_cards) {
              lines.push(`- [${c.date}] ${c.title || ""}: ${c.lesson_text || c.content_md}`);
            }
          } else {
            lines.push("- (Chưa có ghi chú ngày.)");
          }
          if (curRev.highlights_md || curRev.improvements || curRev.lessons_md) {
            lines.push("");
            lines.push("## 3. Ghi nhận nháp hiện tại trên tờ Tổng kết này");
            if (curRev.highlights_md) lines.push(`- Điểm sáng đã ghi: ${String(curRev.highlights_md).slice(0, 1000)}`);
            if (curRev.improvements) lines.push(`- Điều ước gì mình đã làm khác đi: ${String(curRev.improvements).slice(0, 1200)}`);
            if (curRev.lessons_md) lines.push(`- Bài học & nhận thức đã ghi: ${String(curRev.lessons_md).slice(0, 1000)}`);
          }
          lines.push("");
          lines.push("Hãy trả về: (1) 2–4 gạch đầu dòng Điểm sáng, (2) 2–3 Bài học cốt lõi, (3) 1 đoạn 'Phản chiếu quy luật & Nguồn lực' trung thực không phán xét nhắc nhẹ Nguồn lực hỗ trợ nếu phù hợp, (4) 1 nhận xét nhịp năng lượng Mood Meter, và (5) tối đa 3 câu hỏi mở chuẩn Khai vấn ICF (Điều gì.../Như thế nào.../Đâu là...).");
        }
        return { status: 200, json: { prompt: lines.join("\n") } };
      }

      if (parts.length === 4 && (parts[1] === "reviews" || parts[1] === "wheel-reviews")) {
        const pt = decodeURIComponent(parts[2]).toLowerCase();
        const pk = decodeURIComponent(parts[3]);
        if (method === "GET") {
          const bundle = await buildReviewBundle(pt, pk);
          return { status: 200, json: parts[1] === "wheel-reviews" ? bundle.review : bundle };
        }
        if (method === "PUT" || method === "POST" || method === "PATCH") {
          const revId = `${pt}:${pk}`;
          const cur = (await store.get("wheel_reviews", revId)) || {};
          const updated = {
            id: revId,
            period_type: pt,
            period_key: pk,
            scores: body.scores !== undefined ? sanitizeScores(body.scores) : (cur.scores || {}),
            wins: body.wins !== undefined ? String(body.wins || "").slice(0, 4000) : (cur.wins || ""),
            improvements: body.improvements !== undefined ? String(body.improvements || "").replace(/\r\n/g, "\n").slice(0, 20000) : (cur.improvements || ""),
            lessons: body.lessons !== undefined ? String(body.lessons || "").slice(0, 4000) : (cur.lessons || ""),
            action_items: body.action_items !== undefined && Array.isArray(body.action_items) ? body.action_items : (cur.action_items || []),
            highlights_md: body.highlights_md !== undefined ? String(body.highlights_md || "").slice(0, 40000) : (cur.highlights_md || ""),
            lessons_md: body.lessons_md !== undefined ? String(body.lessons_md || "").slice(0, 20000) : (cur.lessons_md || ""),
            prev_focus_review: body.prev_focus_review !== undefined && Array.isArray(body.prev_focus_review) ? body.prev_focus_review : (cur.prev_focus_review || []),
            next_focus: body.next_focus !== undefined && Array.isArray(body.next_focus)
              ? (IDBMod ? IDBMod.sanitizeFocusItems(body.next_focus) : body.next_focus)
              : (cur.next_focus || []),
            use_custom_scores: body.use_custom_scores !== undefined ? Boolean(body.use_custom_scores) : (cur.use_custom_scores !== undefined ? cur.use_custom_scores : true),
            ai_draft: cur.ai_draft || null,
            created_at: cur.created_at || ts,
            updated_at: ts
          };
          await store.put("wheel_reviews", updated);
          const bundle = await buildReviewBundle(pt, pk);
          return { status: 200, json: parts[1] === "wheel-reviews" ? updated : bundle };
        }
      }

      throw new ApiErr(404, `Static API route not found: ${method} ${path}`);
    }

    return { handleRequest, store };
  }

  // -------------------------------------------------------------------------
  // Browser Activation & Fetch / SendBeacon Hook (ONLY in Static Mode)
  // -------------------------------------------------------------------------
  function detectStaticMode() {
    if (typeof window === "undefined") return false;
    if (window.__PERSONAL_OS_STATIC__ === true) return true;
    try {
      const host = String(window.location.hostname || "").toLowerCase();
      if (host.endsWith(".github.io") || host.endsWith(".pages.dev") || host.endsWith(".workers.dev")) return true;
      const params = new URLSearchParams(window.location.search || "");
      if (params.get("mode") === "static") return true;
    } catch (_) {}
    return false;
  }

  function makeResponse(result) {
    const headers = new Headers(result.headers || {});
    if (result.blob) {
      headers.set("Content-Type", result.contentType || result.blob.type || "application/octet-stream");
      return new Response(result.blob, { status: result.status || 200, headers });
    }
    if (result.bytes) {
      headers.set("Content-Type", result.contentType || "application/octet-stream");
      return new Response(result.bytes, { status: result.status || 200, headers });
    }
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify(result.json ?? {}), { status: result.status || 200, headers });
  }

  if (typeof window !== "undefined") {
    const active = detectStaticMode();
    if (active && IDBMod) {
      const store = new IDBMod.StaticIDBStore();
      const nativeFetch = window.fetch.bind(window);
      const api = createStaticApiHandler(store, { rawFetch: nativeFetch });

      window.fetch = async (input, init = {}) => {
        const urlStr = typeof input === "string"
          ? input
          : (input && typeof input.url === "string" ? input.url : String(input));
        let pathname = "";
        try {
          const u = new URL(urlStr, window.location.origin);
          if (u.origin !== window.location.origin) {
            return nativeFetch(input, init);
          }
          pathname = u.pathname;
        } catch (_) {
          return nativeFetch(input, init);
        }

        if (!pathname.startsWith("/api/")) {
          return nativeFetch(input, init);
        }

        const method = (init && init.method) || (input && input.method) || "GET";
        let bodyObj = null;
        if (init && init.body) {
          if (typeof init.body === "string") {
            try { bodyObj = JSON.parse(init.body); } catch (_) { bodyObj = null; }
          } else if (typeof Blob !== "undefined" && init.body instanceof Blob) {
            try { bodyObj = JSON.parse(await init.body.text()); } catch (_) { bodyObj = null; }
          }
        }

        try {
          const result = await api.handleRequest(method, urlStr, bodyObj);
          return makeResponse(result);
        } catch (err) {
          const status = err instanceof ApiErr ? err.status : 500;
          const msg = (err && err.message) || "Static storage error";
          return new Response(JSON.stringify({ error: msg }), {
            status,
            headers: { "Content-Type": "application/json; charset=utf-8" }
          });
        }
      };

      // Intercept navigator.sendBeacon for /api/* so beforeunload auto-saves persist to IndexedDB
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        const nativeBeacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = (url, data) => {
          const urlStr = String(url || "");
          if (!urlStr.startsWith("/api/")) {
            return nativeBeacon(url, data);
          }
          (async () => {
            let bodyObj = null;
            try {
              if (typeof data === "string") bodyObj = JSON.parse(data);
              else if (typeof Blob !== "undefined" && data instanceof Blob) bodyObj = JSON.parse(await data.text());
            } catch (_) {}
            try {
              await api.handleRequest("POST", urlStr, bodyObj);
            } catch (_) {}
          })();
          return true;
        };
      }

      window.PersonalOSStatic = {
        isActive: () => true,
        store,
        resolveAssetUrl: (u) => store.resolveAssetUrl(u),
        getStorageEstimate: () => store.getStorageEstimate(),
        clearAllData: () => store.clearAllData()
      };
    } else {
      window.PersonalOSStatic = {
        isActive: () => false,
        resolveAssetUrl: (u) => u,
        getStorageEstimate: async () => ({ usage: 0, quota: 0, persisted: false }),
        clearAllData: async () => {}
      };
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      createStaticApiHandler,
      computeNextOccurrence,
      periodDateRange,
      shiftPeriodKey,
      buildZipBytes,
      ApiErr
    };
  }
})();
