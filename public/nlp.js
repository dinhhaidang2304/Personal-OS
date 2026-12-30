(() => {
  "use strict";

  const MONTHS_EN = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12
  };

  const WEEKDAY_EN = {
    sun: 0, sunday: 0, sundays: 0,
    mon: 1, monday: 1, mondays: 1,
    tue: 2, tues: 2, tuesday: 2, tuesdays: 2,
    wed: 3, weds: 3, wednesday: 3, wednesdays: 3,
    thu: 4, thur: 4, thurs: 4, thursday: 4, thursdays: 4,
    fri: 5, friday: 5, fridays: 5,
    sat: 6, saturday: 6, saturdays: 6
  };

  const WEEKDAY_NAMES_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const WEEKDAY_NAMES_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const WEEKDAY_FULL_VI = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  const MONTH_NAMES_EN = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function stripDiacritics(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D");
  }

  /**
   * Build a lowercase diacritic-stripped string with an exact 1-to-1 map
   * back to UTF-16 character indices in `raw`.
   */
  function normalizeWithMap(raw) {
    let norm = "";
    const origStart = [];
    const origEnd = [];
    let i = 0;
    while (i < raw.length) {
      // Group base char + any following combining marks (NFD inputs)
      let j = i + 1;
      while (j < raw.length && /[\u0300-\u036f]/.test(raw[j])) {
        j++;
      }
      const cluster = raw.slice(i, j);
      const stripped = cluster
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "d")
        .toLowerCase();
      for (let k = 0; k < stripped.length; k++) {
        norm += stripped[k];
        origStart.push(i);
        origEnd.push(j);
      }
      i = j;
    }
    return { norm, origStart, origEnd };
  }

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

  function addDaysISO(baseISO, days) {
    const dt = parseISODate(baseISO);
    dt.setDate(dt.getDate() + days);
    return toISODate(dt);
  }

  function daysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
  }

  function addMonthsISO(baseISO, months, forceDay = null) {
    const dt = parseISODate(baseISO);
    const total = dt.getFullYear() * 12 + dt.getMonth() + months;
    const ny = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    const maxD = daysInMonth(ny, nm);
    const d = forceDay === -1 ? maxD : Math.min(forceDay != null ? forceDay : dt.getDate(), maxD);
    return toISODate(new Date(ny, nm - 1, d));
  }

  function makeValidDateISO(year, month, day) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const dt = new Date(year, month - 1, day);
    if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
      return null;
    }
    return toISODate(dt);
  }

  function nthWeekdayInMonthISO(year, month, nth, jsWeekday) {
    const lastD = daysInMonth(year, month);
    if (nth === -1) {
      const lastDt = new Date(year, month - 1, lastD);
      const diff = (lastDt.getDay() - jsWeekday + 7) % 7;
      return toISODate(new Date(year, month - 1, lastD - diff));
    }
    const firstDt = new Date(year, month - 1, 1);
    const diff = (jsWeekday - firstDt.getDay() + 7) % 7;
    let dayNum = 1 + diff + (nth - 1) * 7;
    if (dayNum > lastD) dayNum -= 7;
    return toISODate(new Date(year, month - 1, dayNum));
  }

  function resolveWeekday(targetJsDay, modifier, todayISO, allowToday = false) {
    const todayDt = parseISODate(todayISO);
    const curDay = todayDt.getDay();
    let diff = (targetJsDay - curDay + 7) % 7;

    const modNorm = stripDiacritics((modifier || "").toLowerCase()).trim();
    if (modNorm === "next" || modNorm === "tuan sau") {
      const daysUntilNextMon = ((1 - curDay + 7) % 7) || 7;
      const offsetFromMon = (targetJsDay - 1 + 7) % 7;
      return addDaysISO(todayISO, daysUntilNextMon + offsetFromMon);
    }
    if (modNorm === "this" || modNorm === "tuan nay") {
      const curMonOffset = curDay === 0 ? -6 : 1 - curDay;
      const targetOffset = targetJsDay === 0 ? 6 : targetJsDay - 1;
      return addDaysISO(todayISO, curMonOffset + targetOffset);
    }
    if (diff === 0 && !allowToday) diff = 7;
    return addDaysISO(todayISO, diff);
  }

  function parseSingleWeekdayToken(tok) {
    const norm = stripDiacritics(String(tok || "").toLowerCase()).replace(/\s+/g, "").trim();
    if (!norm) return null;
    if (WEEKDAY_EN[norm] !== undefined) return WEEKDAY_EN[norm];
    if (norm === "chunhat" || norm === "cn") return 0;
    const mVi = norm.match(/^(?:thu|t)([2-7])$/);
    if (mVi) {
      const n = Number(mVi[1]);
      return n === 7 ? 6 : n - 1;
    }
    return null;
  }

  function parseWeekdayList(str) {
    const norm = stripDiacritics(String(str || "").toLowerCase())
      .replace(/\b(and|va|&)\b/g, ",")
      .replace(/\s*&\s*/g, ",")
      .trim();
    const parts = norm.split(/\s*,\s*/).filter(Boolean);
    if (!parts.length) return null;
    const days = new Set();
    let sawViPrefix = false;
    for (const p of parts) {
      const trimmed = p.trim();
      if (/^(?:thu|t)\s*[2-7]$/.test(trimmed)) sawViPrefix = true;
      let d = parseSingleWeekdayToken(trimmed);
      if (d === null && sawViPrefix && /^[2-7]$/.test(trimmed)) {
        const n = Number(trimmed);
        d = n === 7 ? 6 : n - 1;
      }
      if (d === null) return null;
      days.add(d);
    }
    if (!days.size) return null;
    return Array.from(days).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  }

  function computeFirstOccurrence(rule, todayISO, explicitStartISO = null) {
    const baseISO = explicitStartISO || todayISO;
    const baseDt = parseISODate(baseISO);
    const curJs = baseDt.getDay();

    if (!rule) return baseISO;

    if (rule.type === "daily") {
      return baseISO;
    }
    if (rule.type === "weekdays") {
      if (curJs >= 1 && curJs <= 5) return baseISO;
      const diff = curJs === 6 ? 2 : 1;
      return addDaysISO(baseISO, diff);
    }
    if (rule.type === "weekends") {
      if (curJs === 0 || curJs === 6) return baseISO;
      return addDaysISO(baseISO, 6 - curJs);
    }
    if (rule.type === "weekly") {
      if (rule.weekdays && rule.weekdays.length) {
        let bestDiff = 8;
        for (const d of rule.weekdays) {
          const diff = (d - curJs + 7) % 7;
          if (diff < bestDiff) bestDiff = diff;
        }
        return addDaysISO(baseISO, bestDiff === 8 ? 0 : bestDiff);
      }
      return baseISO;
    }
    if (rule.type === "monthly") {
      const y = baseDt.getFullYear();
      const m = baseDt.getMonth() + 1;
      const maxD = daysInMonth(y, m);
      const targetD = rule.day_of_month === -1
        ? maxD
        : (rule.day_of_month != null ? Math.min(rule.day_of_month, maxD) : baseDt.getDate());
      const thisMonthISO = toISODate(new Date(y, m - 1, targetD));
      if (thisMonthISO >= baseISO) return thisMonthISO;
      return addMonthsISO(toISODate(new Date(y, m - 1, 1)), 1, rule.day_of_month != null ? rule.day_of_month : baseDt.getDate());
    }
    if (rule.type === "monthly_nth") {
      const y = baseDt.getFullYear();
      const m = baseDt.getMonth() + 1;
      const cand = nthWeekdayInMonthISO(y, m, rule.nth, rule.nth_weekday);
      if (cand >= baseISO) return cand;
      const ny = m === 12 ? y + 1 : y;
      const nm = m === 12 ? 1 : m + 1;
      return nthWeekdayInMonthISO(ny, nm, rule.nth, rule.nth_weekday);
    }
    if (rule.type === "yearly") {
      const y = baseDt.getFullYear();
      const mo = rule.month || (baseDt.getMonth() + 1);
      const maxD = daysInMonth(y, mo);
      const dom = rule.day_of_month === -1
        ? maxD
        : Math.min(rule.day_of_month || baseDt.getDate(), maxD);
      const thisYearISO = toISODate(new Date(y, mo - 1, dom));
      if (thisYearISO >= baseISO) return thisYearISO;
      const ny = y + 1;
      const nMax = daysInMonth(ny, mo);
      const nDom = rule.day_of_month === -1 ? nMax : Math.min(rule.day_of_month || baseDt.getDate(), nMax);
      return toISODate(new Date(ny, mo - 1, nDom));
    }
    return baseISO;
  }

  function parseDateFragment(fragment, todayISO) {
    const raw = (fragment || "").trim();
    if (!raw) return null;
    const norm = stripDiacritics(raw.toLowerCase()).replace(/\s+/g, " ").trim();
    const baseDt = parseISODate(todayISO);
    const curYear = baseDt.getFullYear();
    const curMonth = baseDt.getMonth() + 1;

    // Relative keywords (EN + VI + Todoist shortcuts)
    if (/^(today|tod|hom nay|hnay)$/.test(norm)) return todayISO;
    if (/^(tomorrow|tom|tmr|tmrw|ngay mai|mai)$/.test(norm)) return addDaysISO(todayISO, 1);
    if (/^(day after tomorrow|ngay kia|ngay mot|mot)$/.test(norm)) return addDaysISO(todayISO, 2);
    if (/^(next week|tuan sau)$/.test(norm)) {
      // Todoist: next week = Monday of next week if today is not Sunday? Keep +7d for consistency with existing expectations, or next Mon?
      // Existing Local To-Do uses +7 days consistently with "Tuần sau" pill.
      return addDaysISO(todayISO, 7);
    }
    if (/^(next month|thang sau)$/.test(norm)) {
      return addMonthsISO(todayISO, 1);
    }
    if (/^(this weekend|weekend|cuoi tuan|cuoi tuan nay)$/.test(norm)) {
      const d = baseDt.getDay();
      const toSat = (6 - d + 7) % 7;
      return addDaysISO(todayISO, toSat);
    }
    if (/^(end of month|eom|cuoi thang|cuoi thang nay)$/.test(norm)) {
      return toISODate(new Date(curYear, curMonth, 0));
    }
    if (/^(end of week|eow)$/.test(norm)) {
      const d = baseDt.getDay();
      const toSun = (7 - d) % 7;
      return addDaysISO(todayISO, toSun);
    }

    let m = norm.match(/^(?:in\s+)?(\d+)\s+days?$/);
    if (m) return addDaysISO(todayISO, Number(m[1]));

    m = norm.match(/^(\d+)\s+ngay\s+nua$/);
    if (m) return addDaysISO(todayISO, Number(m[1]));

    m = norm.match(/^(?:in\s+)?(\d+)\s+weeks?$/);
    if (m) return addDaysISO(todayISO, Number(m[1]) * 7);

    m = norm.match(/^(\d+)\s+tuan\s+nua$/);
    if (m) return addDaysISO(todayISO, Number(m[1]) * 7);

    m = norm.match(/^(?:in\s+)?(\d+)\s+months?$/);
    if (m) return addMonthsISO(todayISO, Number(m[1]));

    m = norm.match(/^(\d+)\s+thang\s+nua$/);
    if (m) return addMonthsISO(todayISO, Number(m[1]));

    // ISO YYYY-MM-DD
    m = norm.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return makeValidDateISO(Number(m[1]), Number(m[2]), Number(m[3]));

    // VI: ngay 16 thang 12 (nam 2026)
    m = norm.match(/^ngay\s+(\d{1,2})\s+thang\s+(\d{1,2})(?:\s+nam\s+(\d{4}))?$/);
    if (m) {
      const y = m[3] ? Number(m[3]) : curYear;
      let iso = makeValidDateISO(y, Number(m[2]), Number(m[1]));
      if (iso && !m[3] && iso < todayISO) {
        const nextIso = makeValidDateISO(curYear + 1, Number(m[2]), Number(m[1]));
        if (nextIso && (parseISODate(todayISO) - parseISODate(iso)) > 60 * 86400000) {
          iso = nextIso;
        }
      }
      return iso;
    }

    // Numeric dd/mm or dd/mm/yyyy
    m = norm.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
    if (m) {
      const day = Number(m[1]);
      const month = Number(m[2]);
      let year = curYear;
      if (m[3]) {
        year = Number(m[3]);
        if (year < 100) year += 2000;
      }
      let iso = makeValidDateISO(year, month, day);
      if (iso && !m[3] && (parseISODate(todayISO) - parseISODate(iso)) > 60 * 86400000) {
        iso = makeValidDateISO(curYear + 1, month, day) || iso;
      }
      return iso;
    }

    // EN month names: dec 18, 2026 | dec 18th | 18 dec | 18th dec
    m = norm.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/);
    if (m && MONTHS_EN[m[1]]) {
      const year = m[3] ? Number(m[3]) : curYear;
      let iso = makeValidDateISO(year, MONTHS_EN[m[1]], Number(m[2]));
      if (iso && !m[3] && (parseISODate(todayISO) - parseISODate(iso)) > 60 * 86400000) {
        iso = makeValidDateISO(curYear + 1, MONTHS_EN[m[1]], Number(m[2])) || iso;
      }
      return iso;
    }

    m = norm.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)(?:\s+(\d{4}))?$/);
    if (m && MONTHS_EN[m[2]]) {
      const year = m[3] ? Number(m[3]) : curYear;
      let iso = makeValidDateISO(year, MONTHS_EN[m[2]], Number(m[1]));
      if (iso && !m[3] && (parseISODate(todayISO) - parseISODate(iso)) > 60 * 86400000) {
        iso = makeValidDateISO(curYear + 1, MONTHS_EN[m[2]], Number(m[1])) || iso;
      }
      return iso;
    }

    // Ordinal day of month: "15th", "on the 20th", "ngay 15", "mung 5"
    m = norm.match(/^(?:(?:on\s+)?the\s+)?(\d{1,2})(?:st|nd|rd|th)$/) ||
        norm.match(/^(?:ngay|mung)\s+(\d{1,2})$/);
    if (m) {
      const dom = Number(m[1]);
      if (dom >= 1 && dom <= 31) {
        const thisMax = daysInMonth(curYear, curMonth);
        if (dom <= thisMax) {
          const cand = makeValidDateISO(curYear, curMonth, dom);
          if (cand && cand >= todayISO) return cand;
        }
        return addMonthsISO(toISODate(new Date(curYear, curMonth - 1, 1)), 1, dom);
      }
    }

    // VI weekdays: thu 2..7, t2..t7, chu nhat, cn
    m = norm.match(/^(?:(thu\s*[2-7]|t[2-7]|chu\s*nhat|cn))(?:\s+(tuan\s*sau|tuan\s*nay))?$/);
    if (m) {
      const jsDay = parseSingleWeekdayToken(m[1]);
      if (jsDay !== null) return resolveWeekday(jsDay, m[2] || "", todayISO);
    }

    // EN weekdays
    m = norm.match(/^(?:(next|this)\s+)?(monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)$/);
    if (m) {
      const jsDay = WEEKDAY_EN[m[2]];
      if (jsDay !== undefined) return resolveWeekday(jsDay, m[1] || "", todayISO);
    }

    return null;
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatTimeHHMM(hour, minute) {
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return `${pad2(hour)}:${pad2(minute)}`;
  }

  /**
   * Parse a standalone recurrence phrase (without needing surrounding task text).
   * Returns { rule, startDate } or null.
   */
  function parseRecurrenceFragment(normFragment, todayISO) {
    const s = String(normFragment || "").replace(/\s+/g, " ").trim();
    if (!s) return null;

    let body = s;
    let basis = "schedule";

    // Detect completion-based Todoist "every!" / "ev!" / "moi!" / "everyday!"
    if (/^(?:everyday|daily)\s*!/.test(body)) {
      basis = "completion";
      body = body.replace(/^(everyday|daily)\s*!\s*/, "every day ").trim();
    } else if (/^(?:every|ev|moi|hang)\s*!/.test(body)) {
      basis = "completion";
      body = body.replace(/^(every|ev|moi|hang)\s*!\s*/, "$1 ").trim();
    }

    // Extract optional trailing "starting <date>" / "until <date>"
    let explicitStart = null;
    let untilDate = null;
    let startRawText = null;
    let untilRawText = null;

    const DATE_TAIL =
      "\\d{4}-\\d{1,2}-\\d{1,2}" +
      "|ngay\\s+\\d{1,2}\\s+thang\\s+\\d{1,2}(?:\\s+nam\\s+\\d{4})?" +
      "|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?" +
      "|(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?" +
      "|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:\\s+\\d{4})?" +
      "|(?:thu\\s*[2-7]|t[2-7]|chu\\s*nhat|cn)(?:\\s+(?:tuan\\s*sau|tuan\\s*nay))?" +
      "|(?:(?:next|this)\\s+)?(?:monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)" +
      "|hom\\s+nay|hnay|ngay\\s+mai|mai|ngay\\s+kia|ngay\\s+mot|tuan\\s+sau|thang\\s+sau|cuoi\\s+tuan|cuoi\\s+thang" +
      "|today|tod|tomorrow|tom|tmr|tmrw|day\\s+after\\s+tomorrow|next\\s+week|next\\s+month|this\\s+weekend|end\\s+of\\s+month";

    const untilRx = new RegExp(`\\s+(?:until|ending|to|den|toi)\\s+(${DATE_TAIL})$`, "i");
    const mUntil = body.match(untilRx);
    if (mUntil) {
      const d = parseDateFragment(mUntil[1], todayISO);
      if (d) {
        untilDate = d;
        untilRawText = mUntil[1];
        body = body.slice(0, mUntil.index).trim();
      }
    }

    const startRx = new RegExp(`\\s+(?:starting|from|tu|bat\\s+dau(?:\\s+tu)?)\\s+(${DATE_TAIL})$`, "i");
    const mStart = body.match(startRx);
    if (mStart) {
      const d = parseDateFragment(mStart[1], todayISO);
      if (d) {
        explicitStart = d;
        startRawText = mStart[1];
        body = body.slice(0, mStart.index).trim();
      }
    }

    // Also handle until before starting
    if (!untilDate) {
      const mUntil2 = body.match(untilRx);
      if (mUntil2) {
        const d = parseDateFragment(mUntil2[1], todayISO);
        if (d) {
          untilDate = d;
          untilRawText = mUntil2[1];
          body = body.slice(0, mUntil2.index).trim();
        }
      }
    }

    // Inherit explicit year between `from`/`starting` and `until` when one omits the year
    if (explicitStart && untilDate && startRawText && untilRawText) {
      const startHasYear = /\b\d{4}\b|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(startRawText);
      const untilHasYear = /\b\d{4}\b|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(untilRawText);
      if (!startHasYear && untilHasYear) {
        const untilYear = Number(untilDate.slice(0, 4));
        const [, sm, sd] = explicitStart.split("-").map(Number);
        const aligned = makeValidDateISO(untilYear, sm, sd);
        if (aligned && aligned <= untilDate) {
          explicitStart = aligned;
        }
      } else if (startHasYear && !untilHasYear) {
        const startYear = Number(explicitStart.slice(0, 4));
        const [, um, ud] = untilDate.split("-").map(Number);
        const aligned = makeValidDateISO(startYear, um, ud);
        if (aligned && aligned >= explicitStart) {
          untilDate = aligned;
        }
      }
    }

    let rule = null;
    let m;

    // 1. Daily shortcuts
    if (/^(?:everyday|every\s+day|ev\s+day|daily|hang\s+ngay|moi\s+ngay)$/.test(body)) {
      rule = { type: "daily", interval: 1, basis };
    }
    // Every other day / cach ngay
    else if (/^(?:every\s+other\s+day|ev\s+other\s+day|cach\s+ngay|cach\s+1\s+ngay)$/.test(body)) {
      rule = { type: "daily", interval: 2, basis };
    }
    // Every N days / moi N ngay / N ngay 1 lan
    else if ((m = body.match(/^(?:every|ev|moi|hang)\s+(\d+)\s*(?:days?|d|ngay)$/)) ||
             (m = body.match(/^(\d+)\s+ngay\s+(?:1|mot)\s+lan$/))) {
      const n = Math.max(1, Math.min(365, Number(m[1])));
      rule = { type: "daily", interval: n, basis };
    }
    // 2. Weekdays / Workdays
    else if (/^(?:(?:every|ev|moi|hang)\s+)?(?:weekday|weekdays|workday|workdays|business\s+day|business\s+days|ngay\s+lam\s+viec|ngay\s+trong\s+tuan)$/.test(body)) {
      rule = { type: "weekdays", interval: 1, basis };
    }
    // 3. Weekends
    else if (/^(?:(?:every|ev|moi|hang)\s+)?(?:weekend|weekends|cuoi\s+tuan)$/.test(body) &&
             /^(?:every|ev|moi|hang|weekends)/.test(body)) {
      rule = { type: "weekends", interval: 1, basis };
    }
    // 4. Every N weeks on <weekdays>
    else if ((m = body.match(/^(?:every|ev|moi|hang)\s+(\d+)\s*(?:weeks?|w|tuan)\s+(?:on|vao)\s+(.+)$/))) {
      const days = parseWeekdayList(m[2]);
      if (days) {
        rule = { type: "weekly", interval: Math.max(1, Math.min(52, Number(m[1]))), weekdays: days, basis };
      }
    }
    // Every other week / biweekly
    else if (/^(?:every\s+other\s+week|ev\s+other\s+week|biweekly|bi-weekly|cach\s+tuan|2\s+tuan\s+(?:1|mot)\s+lan)$/.test(body)) {
      rule = { type: "weekly", interval: 2, basis };
    }
    // Weekly / every week / every N weeks
    else if (/^(?:every\s+week|ev\s+week|weekly|hang\s+tuan|moi\s+tuan)$/.test(body)) {
      rule = { type: "weekly", interval: 1, basis };
    }
    else if ((m = body.match(/^(?:every|ev|moi|hang)\s+(\d+)\s*(?:weeks?|w|tuan)$/)) ||
             (m = body.match(/^(\d+)\s+tuan\s+(?:1|mot)\s+lan$/))) {
      rule = { type: "weekly", interval: Math.max(1, Math.min(52, Number(m[1]))), basis };
    }
    // 5. Monthly nth weekday: "every 1st monday", "every last friday", "thu 2 dau thang", "thu 6 cuoi thang"
    else if ((m = body.match(/^(?:every|ev)\s+(1st|first|2nd|second|3rd|third|4th|fourth|last)\s+(monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)(?:\s+of\s+(?:the\s+)?month)?$/))) {
      const nthMap = { "1st": 1, first: 1, "2nd": 2, second: 2, "3rd": 3, third: 3, "4th": 4, fourth: 4, last: -1 };
      const wd = WEEKDAY_EN[m[2]];
      if (wd !== undefined) {
        rule = { type: "monthly_nth", interval: 1, nth: nthMap[m[1]], nth_weekday: wd, basis };
      }
    }
    else if ((m = body.match(/^(?:(?:moi|hang)\s+)?(thu\s*[2-7]|t[2-7]|chu\s*nhat|cn)\s+(dau|cuoi)\s+(?:moi\s+)?thang$/))) {
      const wd = parseSingleWeekdayToken(m[1]);
      if (wd !== null) {
        rule = { type: "monthly_nth", interval: 1, nth: m[2] === "dau" ? 1 : -1, nth_weekday: wd, basis };
      }
    }
    // 6. Monthly last day: "every last day", "every last day of the month", "ngay cuoi thang", "cuoi moi thang"
    else if (/^(?:(?:every|ev)\s+last\s+day(?:\s+of\s+(?:the\s+)?month)?|(?:moi\s+)?ngay\s+cuoi\s+thang|cuoi\s+moi\s+thang|ngay\s+cuoi\s+moi\s+thang)$/.test(body)) {
      rule = { type: "monthly", interval: 1, day_of_month: -1, basis };
    }
    // 7. Monthly specific day: "every 15th", "every 15th of the month", "moi ngay 15", "ngay 15 hang thang", "mung 1 hang thang"
    else if ((m = body.match(/^(?:every|ev)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)(?:\s+of\s+(?:the\s+)?month)?$/)) ||
             (m = body.match(/^(?:moi|hang)\s+(?:ngay|mung)\s+(\d{1,2})(?:\s+hang\s+thang)?$/)) ||
             (m = body.match(/^(?:ngay|mung)\s+(\d{1,2})\s+(?:hang|moi)\s+thang$/))) {
      const dom = Number(m[1]);
      if (dom >= 1 && dom <= 31) {
        rule = { type: "monthly", interval: 1, day_of_month: dom, basis };
      }
    }
    // 8. Monthly / quarterly / every N months
    else if (/^(?:every\s+month|ev\s+month|monthly|hang\s+thang|moi\s+thang)$/.test(body)) {
      rule = { type: "monthly", interval: 1, basis };
    }
    else if (/^(?:every\s+other\s+month|ev\s+other\s+month|cach\s+thang)$/.test(body)) {
      rule = { type: "monthly", interval: 2, basis };
    }
    else if (/^(?:quarterly|hang\s+quy|moi\s+quy|every\s+quarter)$/.test(body)) {
      rule = { type: "monthly", interval: 3, basis };
    }
    else if ((m = body.match(/^(?:every|ev|moi|hang)\s+(\d+)\s*(?:months?|mos?|thang)$/)) ||
             (m = body.match(/^(\d+)\s+thang\s+(?:1|mot)\s+lan$/))) {
      rule = { type: "monthly", interval: Math.max(1, Math.min(60, Number(m[1]))), basis };
    }
    // 9. Yearly with specific date: "every Dec 25", "every 25 Dec", "every 25/12", "moi 25/12", "ngay 25/12 hang nam"
    else if ((m = body.match(/^(?:every|ev)\s+([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?$/)) && MONTHS_EN[m[1]]) {
      const dom = Number(m[2]);
      if (dom >= 1 && dom <= 31) {
        rule = { type: "yearly", interval: 1, month: MONTHS_EN[m[1]], day_of_month: dom, basis };
      }
    }
    else if ((m = body.match(/^(?:every|ev)\s+(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)$/)) && MONTHS_EN[m[2]]) {
      const dom = Number(m[1]);
      if (dom >= 1 && dom <= 31) {
        rule = { type: "yearly", interval: 1, month: MONTHS_EN[m[2]], day_of_month: dom, basis };
      }
    }
    else if ((m = body.match(/^(?:every|ev|moi|hang)\s+(?:ngay\s+)?(\d{1,2})[/-](\d{1,2})(?:\s+(?:hang|moi)\s+nam)?$/)) ||
             (m = body.match(/^(?:ngay\s+)?(\d{1,2})[/-](\d{1,2})\s+(?:hang|moi)\s+nam$/))) {
      const dom = Number(m[1]);
      const mo = Number(m[2]);
      if (mo >= 1 && mo <= 12 && dom >= 1 && dom <= 31) {
        rule = { type: "yearly", interval: 1, month: mo, day_of_month: dom, basis };
      }
    }
    else if (/^(?:every\s+year|ev\s+year|yearly|annually|hang\s+nam|moi\s+nam)$/.test(body)) {
      rule = { type: "yearly", interval: 1, basis };
    }
    else if ((m = body.match(/^(?:every|ev|moi|hang)\s+(\d+)\s*(?:years?|y|nam)$/))) {
      rule = { type: "yearly", interval: Math.max(1, Math.min(20, Number(m[1]))), basis };
    }
    // 10. Specific weekdays: "every mon", "every mon, wed, fri", "moi thu 2, 4, 6", "hang cn", "thu 2 hang tuan", "t2, t4, t6 hang tuan"
    else if ((m = body.match(/^(.+?)\s+(?:hang|moi)\s+tuan$/))) {
      const days = parseWeekdayList(m[1]);
      if (days) {
        rule = { type: "weekly", interval: 1, weekdays: days, basis };
      }
    }
    else if ((m = body.match(/^(?:every|ev|moi|hang)\s+(.+)$/))) {
      const days = parseWeekdayList(m[1]);
      if (days) {
        rule = { type: "weekly", interval: 1, weekdays: days, basis };
      }
    }

    if (!rule) return null;
    if (explicitStart) rule.start = explicitStart;
    if (untilDate) rule.until = untilDate;

    const firstDate = computeFirstOccurrence(rule, todayISO, explicitStart);
    return { rule, startDate: firstDate, hasExplicitStart: Boolean(explicitStart) };
  }

  function formatRecurrence(rule, lang = "vi") {
    if (!rule || !rule.type) return "";
    const isVi = lang === "vi";
    const interval = Number(rule.interval || 1);
    const bang = rule.basis === "completion" ? "!" : "";
    let text = "";

    if (rule.type === "daily") {
      if (interval === 1) {
        text = isVi ? (bang ? "Mỗi! ngày" : "Hàng ngày") : (bang ? "Every! day" : "Every day");
      } else {
        text = isVi ? `Mỗi${bang} ${interval} ngày` : `Every${bang} ${interval} days`;
      }
    } else if (rule.type === "weekdays") {
      text = isVi ? "Ngày làm việc (T2–T6)" : "Every weekday";
    } else if (rule.type === "weekends") {
      text = isVi ? "Cuối tuần (T7–CN)" : "Every weekend";
    } else if (rule.type === "weekly") {
      const wds = Array.isArray(rule.weekdays) && rule.weekdays.length ? rule.weekdays : null;
      if (wds) {
        const names = wds.map((d) => (isVi ? WEEKDAY_NAMES_VI[d] : WEEKDAY_NAMES_EN[d])).join(", ");
        if (interval === 1) {
          text = isVi ? `Mỗi${bang} ${names}` : `Every${bang} ${names}`;
        } else {
          text = isVi ? `Mỗi${bang} ${interval} tuần (${names})` : `Every${bang} ${interval} wks (${names})`;
        }
      } else if (interval === 1) {
        text = isVi ? (bang ? "Mỗi! tuần" : "Hàng tuần") : (bang ? "Every! week" : "Every week");
      } else {
        text = isVi ? `Mỗi${bang} ${interval} tuần` : `Every${bang} ${interval} weeks`;
      }
    } else if (rule.type === "monthly") {
      if (rule.day_of_month === -1) {
        text = isVi ? "Ngày cuối tháng" : "Last day of month";
      } else if (rule.day_of_month) {
        if (isVi) {
          text = interval === 1
            ? `Ngày ${rule.day_of_month} hàng tháng`
            : `Ngày ${rule.day_of_month} mỗi${bang} ${interval} tháng`;
        } else {
          const ord = ordinalEN(rule.day_of_month);
          text = interval === 1 ? `Every${bang} ${ord}` : `Every${bang} ${interval} mos (${ord})`;
        }
      } else if (interval === 1) {
        text = isVi ? (bang ? "Mỗi! tháng" : "Hàng tháng") : (bang ? "Every! month" : "Every month");
      } else if (interval === 3) {
        text = isVi ? "Hàng quý" : "Quarterly";
      } else {
        text = isVi ? `Mỗi${bang} ${interval} tháng` : `Every${bang} ${interval} months`;
      }
    } else if (rule.type === "monthly_nth") {
      const wdName = isVi ? WEEKDAY_FULL_VI[rule.nth_weekday] : WEEKDAY_NAMES_EN[rule.nth_weekday];
      if (rule.nth === -1) {
        text = isVi ? `${wdName} cuối tháng` : `Last ${wdName} of month`;
      } else {
        text = isVi
          ? `${wdName} tuần ${rule.nth} hàng tháng`
          : `${ordinalEN(rule.nth)} ${wdName} of month`;
      }
    } else if (rule.type === "yearly") {
      if (rule.month && rule.day_of_month) {
        text = isVi
          ? `Hàng năm (${rule.day_of_month}/${rule.month})`
          : `Every year (${MONTH_NAMES_EN[rule.month]} ${rule.day_of_month})`;
      } else if (interval === 1) {
        text = isVi ? (bang ? "Mỗi! năm" : "Hàng năm") : (bang ? "Every! year" : "Every year");
      } else {
        text = isVi ? `Mỗi${bang} ${interval} năm` : `Every${bang} ${interval} years`;
      }
    }

    if (rule.start && rule.until) {
      const sp = rule.start.split("-");
      const up = rule.until.split("-");
      const shortS = `${Number(sp[2])}/${Number(sp[1])}`;
      const shortU = `${Number(up[2])}/${Number(up[1])}`;
      text += ` (${shortS} – ${shortU})`;
    } else if (rule.start) {
      const parts = rule.start.split("-");
      const shortS = `${Number(parts[2])}/${Number(parts[1])}`;
      text += isVi ? ` (từ ${shortS})` : ` (from ${shortS})`;
    } else if (rule.until) {
      const parts = rule.until.split("-");
      const shortD = `${Number(parts[2])}/${Number(parts[1])}`;
      text += isVi ? ` (đến ${shortD})` : ` (until ${shortD})`;
    }

    return text;
  }

  function ordinalEN(n) {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    const mod10 = n % 10;
    if (mod10 === 1) return `${n}st`;
    if (mod10 === 2) return `${n}nd`;
    if (mod10 === 3) return `${n}rd`;
    return `${n}th`;
  }

  function parseRecurrenceText(rawText, todayISO = toISODate(new Date())) {
    const norm = stripDiacritics(String(rawText || "").toLowerCase()).replace(/\s+/g, " ").trim();
    return parseRecurrenceFragment(norm, todayISO);
  }

  function parse(rawText, options = {}) {
    const raw = String(rawText || "");
    const input = raw.trim();
    const lists = options.lists || [];
    const todayISO = options.todayISO || toISODate(new Date());
    const nowDt = options.now instanceof Date ? options.now : new Date();
    const nowMinutes = options.nowMinutes !== undefined
      ? options.nowMinutes
      : nowDt.getHours() * 60 + nowDt.getMinutes();
    const ignoredSpans = Array.isArray(options.ignoredSpans) ? options.ignoredSpans : [];

    const result = {
      cleanTitle: input,
      startDate: null,
      endDate: null,
      dueDate: null,
      deadline: null,
      remindAt: null,
      time: null, // "HH:MM"
      recurrence: null,
      durationMinutes: null,
      important: false,
      priority: null,
      myDay: false,
      status: null,
      listId: undefined,
      listName: null,
      tokens: [],
      spans: [] // [{ id, kind, start, end, raw }] in exact `raw` coordinates
    };

    if (!input) return result;

    const { norm, origStart, origEnd } = normalizeWithMap(raw);
    const claimedNorm = new Array(norm.length).fill(false);

    // Build masked normalized string where claimed/ignored ranges are spaces of equal length
    function getMaskedNorm(extraIgnoredKind = null) {
      const chars = norm.split("");
      for (let i = 0; i < norm.length; i++) {
        if (claimedNorm[i]) {
          chars[i] = " ";
        }
      }
      if (ignoredSpans.length) {
        for (const ig of ignoredSpans) {
          if (extraIgnoredKind && ig.kind && ig.kind !== extraIgnoredKind) continue;
          const igStart = ig.start;
          const igEnd = ig.end;
          const igRaw = String(ig.raw || "").toLowerCase();
          if (
            typeof igStart === "number" &&
            typeof igEnd === "number" &&
            raw.slice(igStart, igEnd).toLowerCase() === igRaw
          ) {
            for (let i = 0; i < norm.length; i++) {
              if (origStart[i] >= igStart && origEnd[i] <= igEnd) {
                chars[i] = " ";
              }
            }
          } else if (igRaw) {
            // Fallback if text shifted due to edits before the ignored token
            const idx = raw.toLowerCase().indexOf(igRaw);
            if (idx !== -1) {
              const eIdx = idx + igRaw.length;
              for (let i = 0; i < norm.length; i++) {
                if (origStart[i] >= idx && origEnd[i] <= eIdx) {
                  chars[i] = " ";
                }
              }
            }
          }
        }
      }
      return chars.join("");
    }

    function claimNormRange(nStart, nEnd, kind, meta = {}) {
      // Trim leading/trailing spaces or already-claimed masked positions so highlights are razor-sharp
      let s = nStart;
      let e = nEnd;
      while (s < e && (/\s/.test(norm[s]) || claimedNorm[s])) s++;
      while (e > s && (/\s/.test(norm[e - 1]) || claimedNorm[e - 1])) e--;
      if (s >= e) return null;
      // Reject any overlapping span
      for (let i = s; i < e; i++) {
        if (claimedNorm[i]) return null;
      }

      const rStart = origStart[s];
      const rEnd = origEnd[e - 1];
      const rawSlice = raw.slice(rStart, rEnd);

      // Check if this exact span was ignored by user
      for (const ig of ignoredSpans) {
        const igRaw = String(ig.raw || "").toLowerCase();
        if (
          (ig.start === rStart && ig.end === rEnd) ||
          (igRaw && igRaw === rawSlice.toLowerCase() && (!ig.kind || ig.kind === kind))
        ) {
          return null;
        }
      }

      for (let i = s; i < e; i++) {
        claimedNorm[i] = true;
      }

      const span = {
        id: `${kind}:${rStart}:${rEnd}`,
        kind,
        start: rStart,
        end: rEnd,
        raw: rawSlice,
        ...meta
      };
      result.spans.push(span);
      return span;
    }

    // ------------------------------------------------------------------
    // 1. List matching (#"quoted" or #<list name> or #tasks)
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("list");
      const quotedHash = masked.match(/(?:^|\s)#"([^"]+)"(?=$|\s|[,.!?;:])/u);
      if (quotedHash) {
        const qName = quotedHash[1].trim();
        const matched = lists.find((l) => stripDiacritics(l.name.toLowerCase()) === qName);
        if (matched) {
          const sp = claimNormRange(quotedHash.index, quotedHash.index + quotedHash[0].length, "list");
          if (sp) {
            result.listId = matched.id;
            result.listName = matched.name;
            result.tokens.push(`#${matched.name}`);
          }
        } else if (["tasks", "tac vu"].includes(qName)) {
          const sp = claimNormRange(quotedHash.index, quotedHash.index + quotedHash[0].length, "list");
          if (sp) {
            result.listId = null;
            result.listName = "Tasks";
            result.tokens.push("#Tasks");
          }
        }
      } else {
        const sortedLists = [...lists].sort((a, b) => b.name.length - a.name.length);
        let matchedList = false;
        for (const lst of sortedLists) {
          if (!masked.includes("#")) break;
          const normName = stripDiacritics(lst.name.toLowerCase());
          const rx = new RegExp(`(?:^|\\s)#${escapeRegExp(normName)}(?=$|\\s|[,.!?;:])`, "iu");
          const m = masked.match(rx);
          if (m) {
            const sp = claimNormRange(m.index, m.index + m[0].length, "list");
            if (sp) {
              result.listId = lst.id;
              result.listName = lst.name;
              result.tokens.push(`#${lst.name}`);
              matchedList = true;
              break;
            }
          }
        }
        if (!matchedList) {
          const mTasks = masked.match(/(?:^|\s)#(tasks|tac\s*vu|inbox)(?=$|\s|[,.!?;:])/iu);
          if (mTasks) {
            const sp = claimNormRange(mTasks.index, mTasks.index + mTasks[0].length, "list");
            if (sp) {
              result.listId = null;
              result.listName = "Tasks";
              result.tokens.push("#Tasks");
            }
          }
        }
      }
    }

    // Shared DATE_EXPR pattern (normalized lowercase without diacritics)
    const DATE_EXPR =
      "(?:" +
      "\\d{4}-\\d{1,2}-\\d{1,2}" +
      "|ngay\\s+\\d{1,2}\\s+thang\\s+\\d{1,2}(?:\\s+nam\\s+\\d{4})?" +
      "|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?" +
      "|(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?" +
      "|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:\\s+\\d{4})?" +
      "|(?:thu\\s*[2-7]|t[2-7]|chu\\s*nhat|cn)(?:\\s+(?:tuan\\s*sau|tuan\\s*nay))?" +
      "|(?:(?:next|this)\\s+)?(?:monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)" +
      "|hom\\s+nay|hnay|ngay\\s+mai|mai|ngay\\s+kia|ngay\\s+mot|tuan\\s+sau|thang\\s+sau|cuoi\\s+tuan(?:\\s+nay)?|cuoi\\s+thang(?:\\s+nay)?" +
      "|today|tod|tomorrow|tom|tmr|tmrw|day\\s+after\\s+tomorrow|next\\s+week|next\\s+month|this\\s+weekend|end\\s+of\\s+month|eom|end\\s+of\\s+week|eow" +
      "|in\\s+\\d+\\s+(?:days?|weeks?|months?)" +
      "|\\d+\\s+(?:ngay|tuan|thang)\\s+nua" +
      "|(?:(?:on\\s+)?the\\s+)?\\d{1,2}(?:st|nd|rd|th)" +
      "|(?:ngay|mung)\\s+\\d{1,2}" +
      ")";

    // ------------------------------------------------------------------
    // 2. Deadlines: Todoist `{date}` curly-brace syntax OR explicit keywords
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("deadline");
      const curlyRx = new RegExp(`(?:^|\\s)\\{\\s*(${DATE_EXPR})\\s*\\}(?=$|\\s|[,.!?;:])`, "iu");
      const mCurly = masked.match(curlyRx);
      if (mCurly) {
        const parsedDl = parseDateFragment(mCurly[1], todayISO);
        if (parsedDl) {
          const sp = claimNormRange(mCurly.index, mCurly.index + mCurly[0].length, "deadline");
          if (sp) {
            result.deadline = parsedDl;
            result.tokens.push("deadline");
          }
        }
      }
      if (!result.deadline) {
        const dlRx = new RegExp(
          `(?:^|\\s)(?:deadline|dl|han\\s*chot|cham\\s*nhat|truoc|due\\s+by|before)\\s*:?\\s*(${DATE_EXPR})(?=$|\\s|[,.!?;:])`,
          "iu"
        );
        const m = masked.match(dlRx);
        if (m) {
          const parsedDl = parseDateFragment(m[1], todayISO);
          if (parsedDl) {
            const sp = claimNormRange(m.index, m.index + m[0].length, "deadline");
            if (sp) {
              result.deadline = parsedDl;
              result.tokens.push("deadline");
            }
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 3. Status tags (@doing, @wip, @inprogress, in progress, dang lam)
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("status");
      const m = masked.match(/(?:^|\s)(@(?:doing|wip|inprogress|in-progress|dang\s*lam)|in\s+progress|dang\s+lam)(?=$|\s|[,.!?;:])/iu);
      if (m) {
        const sp = claimNormRange(m.index, m.index + m[0].length, "status");
        if (sp) {
          result.status = "in_progress";
          result.tokens.push("in_progress");
        }
      }
    }

    // ------------------------------------------------------------------
    // 4. My Day tags (@myday, @today, my day, ngay cua toi)
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("myDay");
      const m = masked.match(/(?:^|\s)(@(?:myday|today)|my\s+day|ngay\s+cua\s+toi)(?=$|\s|[,.!?;:])/iu);
      if (m) {
        const sp = claimNormRange(m.index, m.index + m[0].length, "myDay");
        if (sp) {
          result.myDay = true;
          result.tokens.push("myDay");
        }
      }
    }

    // ------------------------------------------------------------------
    // 5. Priority (Todoist p1/p2/p3/p4 + EN/VI) & Importance (!)
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("priority");
      const prioMatch = masked.match(
        /(?:^|\s)(p[1234]|priority\s*:\s*(?:high|medium|med|low|none)|(?:high|medium|med|low)\s+priority|uu\s+tien\s+(?:cao|trung\s+binh|tb|thap)|khan\s+cap)(?=$|\s|[,.?;:])/iu
      );
      if (prioMatch) {
        const tok = prioMatch[1].toLowerCase().replace(/\s+/g, " ");
        let prioVal = null;
        if (tok === "p1" || tok.includes("high") || tok.includes("cao") || tok.includes("khan cap")) {
          prioVal = "high";
        } else if (tok === "p2" || tok.includes("med") || tok.includes("trung binh") || tok.includes("tb")) {
          prioVal = "medium";
        } else if (tok === "p3" || tok.includes("low") || tok.includes("thap")) {
          prioVal = "low";
        } else if (tok === "p4" || tok.includes("none")) {
          prioVal = "none";
        }
        if (prioVal !== null) {
          const sp = claimNormRange(prioMatch.index, prioMatch.index + prioMatch[0].length, "priority", { priority: prioVal });
          if (sp) {
            result.priority = prioVal;
            result.tokens.push("priority");
          }
        }
      }
    }

    {
      const masked = getMaskedNorm("important");
      const m = masked.match(/(?:^|\s)(!!?|!1|\*|urgent|important|quan\s+trong|gap)(?=$|\s|[,.?;:])/iu);
      if (m) {
        const sp = claimNormRange(m.index, m.index + m[0].length, "important");
        if (sp) {
          result.important = true;
          if ((m[1] === "urgent" || m[1] === "gap" || m[1] === "!1") && !result.priority) {
            result.priority = "high";
          }
          result.tokens.push("important");
        }
      }
    }

    // ------------------------------------------------------------------
    // 6. Todoist Recurrence (EN + VI, including `every!` and bounds)
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("recurrence");
      const WD_ONE = "(?:thu\\s*[2-7]|t[2-7]|chu\\s*nhat|cn|monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)";
      const WD_LIST = `${WD_ONE}(?:\\s*(?:,|\\band\\b|\\bva\\b|&)\\s*(?:${WD_ONE}|[2-7]))*`;
      const MONTH_EN = "(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)";
      const BOUNDS = `(?:\\s+(?:starting|from|tu|bat\\s+dau(?:\\s+tu)?|until|ending|to|den|toi)\\s+${DATE_EXPR}){0,2}`;

      const REC_CORE =
        "(?:" +
        `(?:every|ev|moi|hang)(?:\\s*!\\s*|\\s+)\\d+\\s*(?:weeks?|w|tuan)\\s+(?:on|vao)\\s+${WD_LIST}` +
        `|(?:every|ev)(?:\\s*!\\s*|\\s+)(?:1st|first|2nd|second|3rd|third|4th|fourth|last)\\s+(?:monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)(?:\\s+of\\s+(?:the\\s+)?month)?` +
        `|(?:(?:moi|hang)\\s+)?(?:thu\\s*[2-7]|t[2-7]|chu\\s*nhat|cn)\\s+(?:dau|cuoi)\\s+(?:moi\\s+)?thang` +
        `|(?:every|ev)(?:\\s*!\\s*|\\s+)last\\s+day(?:\\s+of\\s+(?:the\\s+)?month)?` +
        `|(?:moi\\s+)?ngay\\s+cuoi\\s+thang|cuoi\\s+moi\\s+thang|ngay\\s+cuoi\\s+moi\\s+thang` +
        `|(?:every|ev)(?:\\s*!\\s*|\\s+)(?:${MONTH_EN}\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_EN})` +
        `|(?:every|ev|moi|hang)(?:\\s*!\\s*|\\s+)(?:ngay\\s+)?\\d{1,2}[/-]\\d{1,2}(?:\\s+(?:hang|moi)\\s+nam)?` +
        `|(?:ngay\\s+)?\\d{1,2}[/-]\\d{1,2}\\s+(?:hang|moi)\\s+nam` +
        `|(?:every|ev)(?:\\s*!\\s*|\\s+)(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)(?:\\s+of\\s+(?:the\\s+)?month)?` +
        `|(?:moi|hang)(?:\\s*!\\s*|\\s+)(?:ngay|mung)\\s+\\d{1,2}(?:\\s+hang\\s+thang)?` +
        `|(?:ngay|mung)\\s+\\d{1,2}\\s+(?:hang|moi)\\s+thang` +
        `|(?:every|ev|moi|hang)(?:\\s*!\\s*|\\s+)other\\s+(?:day|week|month)` +
        `|(?:every|ev|moi|hang)(?:\\s*!\\s*|\\s+)\\d+\\s*(?:days?|d|weeks?|w|months?|mos?|years?|y|ngay|tuan|thang|nam)` +
        `|\\d+\\s+(?:ngay|tuan|thang)\\s+(?:1|mot)\\s+lan` +
        `|${WD_LIST}\\s+(?:hang|moi)\\s+tuan` +
        `|(?:every|ev|moi|hang)(?:\\s*!\\s*|\\s+)${WD_LIST}` +
        `|(?:every|ev|moi|hang)(?:\\s*!\\s*|\\s+)(?:weekday|weekdays|workday|workdays|business\\s+days?|weekend|weekends|ngay\\s+lam\\s+viec|ngay\\s+trong\\s+tuan|cuoi\\s+tuan|day|week|month|quarter|year|ngay|tuan|thang|quy|nam)` +
        `|everyday!?|daily!?|weekdays|workdays|weekends|weekly|biweekly|bi-weekly|monthly|quarterly|yearly|annually` +
        `|cach\\s+(?:1\\s+)?ngay|cach\\s+tuan|cach\\s+thang` +
        ")";

      const recRx = new RegExp(`(?:^|\\s)(${REC_CORE}${BOUNDS})(?=$|\\s|[,.?;:])`, "iu");
      const m = masked.match(recRx);
      if (m) {
        const parsedRec = parseRecurrenceFragment(m[1], todayISO);
        if (parsedRec && parsedRec.rule) {
          const sp = claimNormRange(m.index, m.index + m[0].length, "recurrence");
          if (sp) {
            result.recurrence = {
              ...parsedRec.rule,
              text: sp.raw
            };
            result.startDate = parsedRec.startDate;
            result.endDate = parsedRec.startDate;
            result.tokens.push("recurrence");
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 7. Date Ranges (from X to Y | tu X den Y | dd/mm - dd/mm)
    // ------------------------------------------------------------------
    if (!result.recurrence) {
      const masked = getMaskedNorm("range");
      const rangeViEn = new RegExp(
        `(?:^|\\s)(?:tu|from)\\s+(${DATE_EXPR})\\s+(?:den|toi|to|until|-)\\s+(${DATE_EXPR})(?=$|\\s|[,.!?;:])`,
        "iu"
      );
      const compactRange = /(?:^|\s)(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)\s*(?:-|–|->)\s*(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)(?=$|\s|[,.!?;:])/iu;

      const m = masked.match(rangeViEn) || masked.match(compactRange);
      if (m) {
        const d1 = parseDateFragment(m[1], todayISO);
        const d2 = parseDateFragment(m[2], todayISO);
        if (d1 && d2) {
          const sp = claimNormRange(m.index, m.index + m[0].length, "range");
          if (sp) {
            if (d1 <= d2) {
              result.startDate = d1;
              result.endDate = d2;
            } else {
              result.startDate = d2;
              result.endDate = d1;
            }
            result.tokens.push("range");
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 8. Explicit Start Date & End Date
    // ------------------------------------------------------------------
    if (!result.startDate) {
      const masked = getMaskedNorm("startDate");
      const startRx = new RegExp(
        `(?:^|\\s)(?:bat\\s*dau|start|from|tu)\\s*:?\\s*(${DATE_EXPR})(?=$|\\s|[,.!?;:])`,
        "iu"
      );
      const m = masked.match(startRx);
      if (m) {
        const d = parseDateFragment(m[1], todayISO);
        if (d) {
          const sp = claimNormRange(m.index, m.index + m[0].length, "startDate");
          if (sp) {
            result.startDate = d;
            result.tokens.push("startDate");
          }
        }
      }
    }

    if (!result.endDate) {
      const masked = getMaskedNorm("endDate");
      const endRx = new RegExp(
        `(?:^|\\s)(?:ket\\s*thuc|end|until|den)\\s*:?\\s*(${DATE_EXPR})(?=$|\\s|[,.!?;:])`,
        "iu"
      );
      const m = masked.match(endRx);
      if (m) {
        const d = parseDateFragment(m[1], todayISO);
        if (d) {
          const sp = claimNormRange(m.index, m.index + m[0].length, "endDate");
          if (sp) {
            result.endDate = d;
            result.tokens.push("endDate");
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 9. Duration (for 1h30m, 1h30m, 2h, 1.5h, 45m, 30p, 3d, trong 2 gio)
    //    Runs BEFORE time-of-day only for unambiguous duration forms, while
    //    explicit clock times (luc 8h30, 8h sang, 14:30, 9am) are left for step 10.
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("duration");
      // Compound duration: "for 1h30m", "1h30m", "1g30p", "2 hours 15 min", "1 tieng 30 phut"
      const compoundRx = /(?:^|\s)(?:(?:trong|keo\s*dai|for|dur:|~)\s*)?(\d+)\s*(?:gio|tieng|hrs?|hours?|h|g)\s*(\d{1,2})\s*(?:phut|p|mins?|minutes?|m)(?=$|\s|[,.!?;:])/iu;
      // Explicit prefix compound: "for 1h30", "trong 1h30"
      const prefixedCompoundRx = /(?:^|\s)(?:trong|keo\s*dai|for|dur:|~)\s*(\d+)\s*h\s*(\d{2})(?=$|\s|[,.!?;:])/iu;
      // Standard single-unit duration: avoids "in 3 days", "3 ngay nua", and avoids "8h sang/chieu/toi/dem" or "luc 8h"
      const singleDurRx = /(?:^|\s)(?<!\b(?:in|luc|at|vao|khoang)\s)(?:(?:trong|keo\s*dai|for|dur:|~)\s*)?(\d+(?:[.,]\d+)?)\s*(phut|p|mins?|minutes?|m|gio|tieng|hrs?|hours?|h|ngay|days?|d|tuan|weeks?|w)(?!\s*(?:nua|sang|trua|chieu|toi|dem|am|pm))(?=$|\s|[,.!?;:])/iu;

      let m = masked.match(compoundRx) || masked.match(prefixedCompoundRx);
      if (m) {
        const hrs = Number(m[1]);
        const mins = Number(m[2]);
        const total = hrs * 60 + mins;
        if (total > 0) {
          const sp = claimNormRange(m.index, m.index + m[0].length, "duration");
          if (sp) {
            result.durationMinutes = total;
            result.tokens.push("duration");
          }
        }
      } else {
        const iter = masked.matchAll(new RegExp(singleDurRx.source, "giu"));
        for (const cand of iter) {
          const num = parseFloat(cand[1].replace(",", "."));
          const unit = cand[2].toLowerCase();
          const hasDurPrefix = /(?:trong|keo\s*dai|for|dur:|~)/i.test(cand[0]);
          const looksLikeViClock = !hasDurPrefix && unit === "h" && Number.isInteger(num) && num >= 13 && num <= 23;
          if (!looksLikeViClock && !Number.isNaN(num) && num > 0) {
            let mult = 1;
            if (/^(gio|tieng|hrs?|hours?|h)$/.test(unit)) mult = 60;
            else if (/^(ngay|days?|d)$/.test(unit)) mult = 1440;
            else if (/^(tuan|weeks?|w)$/.test(unit)) mult = 10080;
            const sp = claimNormRange(cand.index, cand.index + cand[0].length, "duration");
            if (sp) {
              result.durationMinutes = Math.max(1, Math.round(num * mult));
              result.tokens.push("duration");
              break;
            }
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 10. Combined Time-of-Day + Relative Date ("tonight", "toi nay", "sang mai", "chieu nay", "this evening")
    // ------------------------------------------------------------------
    {
      const masked = getMaskedNorm("time");
      const comboList = [
        { rx: /(?:^|\s)(tonight|this\s+evening|toi\s+nay)(?=$|\s|[,.!?;:])/iu, dayOffset: 0, time: "19:00" },
        { rx: /(?:^|\s)(this\s+morning|sang\s+nay)(?=$|\s|[,.!?;:])/iu, dayOffset: 0, time: "09:00" },
        { rx: /(?:^|\s)(this\s+afternoon|chieu\s+nay)(?=$|\s|[,.!?;:])/iu, dayOffset: 0, time: "14:00" },
        { rx: /(?:^|\s)(trua\s+nay)(?=$|\s|[,.!?;:])/iu, dayOffset: 0, time: "12:00" },
        { rx: /(?:^|\s)(tomorrow\s+morning|sang\s+mai|sang\s+ngay\s+mai)(?=$|\s|[,.!?;:])/iu, dayOffset: 1, time: "09:00" },
        { rx: /(?:^|\s)(tomorrow\s+afternoon|chieu\s+mai|chieu\s+ngay\s+mai)(?=$|\s|[,.!?;:])/iu, dayOffset: 1, time: "14:00" },
        { rx: /(?:^|\s)(tomorrow\s+(?:evening|night)|toi\s+mai|toi\s+ngay\s+mai)(?=$|\s|[,.!?;:])/iu, dayOffset: 1, time: "19:00" },
        { rx: /(?:^|\s)(trua\s+mai|trua\s+ngay\s+mai)(?=$|\s|[,.!?;:])/iu, dayOffset: 1, time: "12:00" }
      ];
      for (const item of comboList) {
        const m = masked.match(item.rx);
        if (m) {
          const sp = claimNormRange(m.index, m.index + m[0].length, "time");
          if (sp) {
            result.time = item.time;
            if (!result.startDate && !result.endDate) {
              const d = addDaysISO(todayISO, item.dayOffset);
              result.startDate = d;
              result.endDate = d;
            }
            result.tokens.push("time");
            break;
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 11. Explicit Clock Time (at 9am, 9:30pm, 14:00, luc 8h30, 8h sang, 3h chieu, 15h)
    // ------------------------------------------------------------------
    if (!result.time) {
      const masked = getMaskedNorm("time");
      let timeFound = null;
      let matchObj = null;

      // 11a. 12-hour am/pm: "at 9am", "9:30pm", "12:15 am", "at 5 pm"
      const ampmRx = /(?:^|\s)(?:(?:at|@|luc|vao)\s+)?(\d{1,2})(?:[:h](\d{2}))?\s*(am|pm)(?=$|\s|[,.!?;:])/iu;
      // 11b. 24-hour colon: "at 14:30", "08:00", "luc 9:15"
      const colonRx = /(?:^|\s)(?:(?:at|@|luc|vao)\s+)?(\d{1,2}):(\d{2})(?=$|\s|[,.!?;:])/iu;
      // 11c. Vietnamese h-format: "luc 8h30", "8h30", "8h sang", "3h chieu", "9h toi", "15h", "luc 9 gio 30", "9 gio sang"
      const viTimeRx = /(?:^|\s)(?:(?:luc|vao|khoang|at)\s+)?(\d{1,2})\s*(?:h|gio)(?:\s*(\d{2}))?(?:\s+(sang|trua|chieu|toi|dem))?(?=$|\s|[,.!?;:])/iu;

      let m;
      if ((m = masked.match(ampmRx))) {
        let hr = Number(m[1]);
        const mn = m[2] ? Number(m[2]) : 0;
        const mer = m[3].toLowerCase();
        if (hr >= 1 && hr <= 12 && mn >= 0 && mn <= 59) {
          if (mer === "am") hr = hr === 12 ? 0 : hr;
          else hr = hr === 12 ? 12 : hr + 12;
          timeFound = formatTimeHHMM(hr, mn);
          matchObj = m;
        }
      } else if ((m = masked.match(colonRx))) {
        const hr = Number(m[1]);
        const mn = Number(m[2]);
        if (hr >= 0 && hr <= 23 && mn >= 0 && mn <= 59) {
          timeFound = formatTimeHHMM(hr, mn);
          matchObj = m;
        }
      } else if ((m = masked.match(viTimeRx))) {
        const hasLead = /(?:^|\s)(?:luc|vao|khoang|at)\s+/i.test(m[0]);
        let hr = Number(m[1]);
        const mn = m[2] ? Number(m[2]) : 0;
        const period = m[3] ? m[3].toLowerCase() : "";
        // Accept if: has leading "luc/vao/at", OR has period ("sang/chieu/toi"), OR has minutes ("8h30"), OR 13..23h ("15h")
        const isClock = hasLead || Boolean(period) || Boolean(m[2]) || (hr >= 13 && hr <= 23);
        if (isClock && hr >= 0 && hr <= 23 && mn >= 0 && mn <= 59) {
          if ((period === "chieu" || period === "toi" || period === "dem") && hr >= 1 && hr <= 11) {
            hr += 12;
          } else if (period === "trua" && hr >= 1 && hr <= 2) {
            hr += 12;
          } else if (period === "sang" && hr === 12) {
            hr = 0;
          }
          timeFound = formatTimeHHMM(hr, mn);
          matchObj = m;
        }
      } else {
        // Standalone time-of-day keywords when paired with date/recurrence or prefixed with "in the" / "buoi"
        const periodRx = /(?:^|\s)(?:(?:in\s+the|buoi|vao\s+buoi)\s+)?(morning|noon|afternoon|evening|night)(?=$|\s|[,.!?;:])/iu;
        m = masked.match(periodRx);
        if (m) {
          const map = { morning: "09:00", noon: "12:00", afternoon: "14:00", evening: "19:00", night: "21:00" };
          timeFound = map[m[1].toLowerCase()];
          matchObj = m;
        }
      }

      if (timeFound && matchObj) {
        const sp = claimNormRange(matchObj.index, matchObj.index + matchObj[0].length, "time");
        if (sp) {
          result.time = timeFound;
          result.tokens.push("time");
        }
      }
    }

    // ------------------------------------------------------------------
    // 12. Plain Single Date (if neither startDate nor endDate was set)
    // ------------------------------------------------------------------
    if (!result.startDate && !result.endDate) {
      const masked = getMaskedNorm("date");
      const singleRx = new RegExp(
        `(?:^|\\s)(?:(?:vao|on|by|due)\\s+)?(${DATE_EXPR})(?=$|\\s|[,.!?;:])`,
        "iu"
      );
      const m = masked.match(singleRx);
      if (m) {
        const parsedDate = parseDateFragment(m[1], todayISO);
        if (parsedDate) {
          const sp = claimNormRange(m.index, m.index + m[0].length, "date");
          if (sp) {
            result.startDate = parsedDate;
            result.endDate = parsedDate;
            result.tokens.push("endDate");
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 13. Smart Reconciliation (dates, duration, time -> remindAt)
    // ------------------------------------------------------------------
    if (result.time && !result.startDate && !result.endDate) {
      // Todoist behavior: time without date defaults to today if upcoming, else tomorrow
      const [hh, mm] = result.time.split(":").map(Number);
      const targetMins = hh * 60 + mm;
      const d = targetMins > nowMinutes ? todayISO : addDaysISO(todayISO, 1);
      result.startDate = d;
      result.endDate = d;
    }

    if (result.startDate && result.endDate) {
      if (result.startDate > result.endDate) {
        const tmp = result.startDate;
        result.startDate = result.endDate;
        result.endDate = tmp;
      }
      if (!result.durationMinutes && result.endDate > result.startDate) {
        const spanDays = Math.round((parseISODate(result.endDate) - parseISODate(result.startDate)) / 86400000) + 1;
        result.durationMinutes = spanDays * 1440;
      }
    } else if (result.startDate && !result.endDate) {
      if (result.durationMinutes && result.durationMinutes >= 1440) {
        const days = Math.max(1, Math.round(result.durationMinutes / 1440));
        result.endDate = addDaysISO(result.startDate, days - 1);
      } else {
        result.endDate = result.startDate;
      }
    } else if (!result.startDate && result.endDate && result.durationMinutes && result.durationMinutes >= 1440) {
      const days = Math.max(1, Math.round(result.durationMinutes / 1440));
      result.startDate = addDaysISO(result.endDate, -(days - 1));
    }

    result.dueDate = result.endDate;

    if (result.time && (result.endDate || result.startDate)) {
      result.remindAt = `${result.endDate || result.startDate}T${result.time}`;
    }

    // Build cleanTitle by removing claimed raw spans
    result.spans.sort((a, b) => a.start - b.start);
    let clean = "";
    let cursor = 0;
    for (const sp of result.spans) {
      if (sp.start > cursor) {
        clean += raw.slice(cursor, sp.start);
      }
      clean += " ";
      cursor = Math.max(cursor, sp.end);
    }
    if (cursor < raw.length) {
      clean += raw.slice(cursor);
    }

    clean = clean
      .replace(/\s{2,}/g, " ")
      .replace(/^[,;:\-–]+\s*|\s*[,;:\-–]+$/g, "")
      .trim();

    result.cleanTitle = clean || input;
    return result;
  }

  const api = {
    parse,
    parseDateFragment,
    parseRecurrenceText,
    formatRecurrence,
    computeFirstOccurrence
  };

  if (typeof window !== "undefined") {
    window.TodoNLP = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
