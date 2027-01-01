(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MyDay = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const PRIORITY_ORDER = { high: 3, medium: 2, low: 1, none: 0 };

  function toSet(input) {
    if (!input) return new Set();
    if (input instanceof Set) return input;
    return new Set(input);
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatUTCDate(dt) {
    return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
  }

  function parseISO(iso) {
    if (!iso || typeof iso !== "string") return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (Number.isNaN(dt.getTime())) return null;
    return dt;
  }

  function addDaysISO(iso, delta) {
    const dt = parseISO(iso);
    if (!dt) return iso;
    dt.setUTCDate(dt.getUTCDate() + Number(delta || 0));
    return formatUTCDate(dt);
  }

  function diffDaysISO(a, b) {
    const da = parseISO(a);
    const db = parseISO(b);
    if (!da || !db) return 0;
    return Math.round((db.getTime() - da.getTime()) / 86400000);
  }

  function isoWeekParts(iso) {
    const dt = parseISO(iso);
    if (!dt) return { isoYear: 0, week: 0, key: "" };
    const dayNum = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
    const isoYear = dt.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const week = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
    return { isoYear, week, key: `${isoYear}-W${pad2(week)}` };
  }

  function isoWeekRange(weekKey) {
    const m = /^(\d{4})-W(\d{2})$/.exec(String(weekKey || ""));
    if (!m) return { start: "", end: "" };
    const yr = Number(m[1]);
    const wk = Number(m[2]);
    const jan4 = new Date(Date.UTC(yr, 0, 4));
    const jan4Dow = jan4.getUTCDay() || 7;
    const mon1 = new Date(jan4);
    mon1.setUTCDate(jan4.getUTCDate() - (jan4Dow - 1));
    const mon = new Date(mon1);
    mon.setUTCDate(mon1.getUTCDate() + (wk - 1) * 7);
    const sun = new Date(mon);
    sun.setUTCDate(mon.getUTCDate() + 6);
    return { start: formatUTCDate(mon), end: formatUTCDate(sun) };
  }

  function shiftWeekKey(weekKey, deltaWeeks) {
    const range = isoWeekRange(weekKey);
    if (!range.start) return weekKey;
    return isoWeekParts(addDaysISO(range.start, Number(deltaWeeks || 0) * 7)).key;
  }

  function getTaskEnd(task) {
    if (!task) return null;
    return task.end_date || task.due_date || null;
  }

  function getCompletedLocalDate(task) {
    if (!task || !task.completed_at) return null;
    const raw = String(task.completed_at).trim();
    if (!raw) return null;
    if (raw.includes("T")) {
      const dt = new Date(raw);
      if (!Number.isNaN(dt.getTime())) {
        return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
      }
    }
    return raw.slice(0, 10);
  }

  function isAutoScheduledToday(task, today) {
    if (!task || !today) return false;
    const end = getTaskEnd(task);
    if (task.start_date === today) return true;
    if (end === today) return true;
    if (task.start_date && end && task.start_date <= today && end >= today) return true;
    if (task.deadline === today) return true;
    if (Array.isArray(task.steps) && task.steps.some((s) => s && !s.completed && s.deadline === today)) {
      return true;
    }
    return false;
  }

  function isOverdueForMyDay(task, today) {
    if (!task || !today) return false;
    if (isAutoScheduledToday(task, today)) return false;
    const end = getTaskEnd(task);
    if (end && end < today) return true;
    if (!end && task.start_date && task.start_date < today) return true;
    if (!end && !task.start_date && task.deadline && task.deadline < today) return true;
    return false;
  }

  function normalizeMitRank(rank) {
    const n = Number(rank);
    if (n === 1 || n === 2 || n === 3) return n;
    return null;
  }

  function isArchivedTask(task, archivedListIdsSet) {
    if (!task) return true;
    if (task._archived || task.list_archived) return true;
    if (archivedListIdsSet && archivedListIdsSet.size > 0 && task.list_id) {
      return archivedListIdsSet.has(task.list_id);
    }
    return false;
  }

  function extractArchivedSet(optionsOrSet) {
    if (!optionsOrSet) return new Set();
    if (optionsOrSet instanceof Set || Array.isArray(optionsOrSet)) {
      return toSet(optionsOrSet);
    }
    if (typeof optionsOrSet === "object" && optionsOrSet.archivedListIds) {
      return toSet(optionsOrSet.archivedListIds);
    }
    return new Set();
  }

  function getMyDayMembership(task, today, hiddenTodaySet = new Set()) {
    const hiddenSet = toSet(hiddenTodaySet);
    if (!task || !today) {
      return { inMyDay: false, bucket: null, reason: null };
    }

    if (task.mit_date === today) {
      const mitRank = normalizeMitRank(task.mit_rank) || 1;
      if (task.completed) {
        return { inMyDay: true, bucket: "mit_completed", reason: "mit_completed", mitRank };
      }
      return { inMyDay: true, bucket: "mit", reason: "mit", mitRank };
    }

    if (task.completed) {
      const compDate = getCompletedLocalDate(task);
      const isPicked = task.my_day_date === today;
      const isScheduled = isAutoScheduledToday(task, today) && (!compDate || compDate === today);
      const isOverdueCompletedToday = compDate === today && isOverdueForMyDay(task, today);
      if (isPicked || isScheduled || isOverdueCompletedToday) {
        return { inMyDay: true, bucket: "completed", reason: "completed" };
      }
      return { inMyDay: false, bucket: null, reason: null };
    }

    if (task.my_day_date === today) {
      return { inMyDay: true, bucket: "today", reason: "picked" };
    }

    if (hiddenSet.has(task.id)) {
      return { inMyDay: false, bucket: null, reason: null };
    }

    if (isAutoScheduledToday(task, today)) {
      return { inMyDay: true, bucket: "today", reason: "scheduled" };
    }

    if (isOverdueForMyDay(task, today)) {
      return { inMyDay: true, bucket: "overdue", reason: "overdue" };
    }

    return { inMyDay: false, bucket: null, reason: null };
  }

  function getMitSlotsForDate(tasks, dateIso, archivedOptions = null) {
    const slots = [
      { rank: 1, task: null },
      { rank: 2, task: null },
      { rank: 3, task: null }
    ];
    if (!dateIso || !Array.isArray(tasks)) return slots;

    const archivedSet = extractArchivedSet(archivedOptions);
    const matching = tasks.filter(
      (t) => t && t.mit_date === dateIso && !isArchivedTask(t, archivedSet)
    );
    if (!matching.length) return slots;

    const overflow = [];
    for (const task of matching) {
      const rk = normalizeMitRank(task.mit_rank);
      if (rk && !slots[rk - 1].task) {
        slots[rk - 1].task = task;
      } else {
        overflow.push(task);
      }
    }

    for (const task of overflow) {
      const emptySlot = slots.find((s) => !s.task);
      if (!emptySlot) break;
      emptySlot.task = task;
    }

    return slots;
  }

  function computeMyDaySummary(tasks, today, hiddenTodaySet = new Set(), archivedOptions = null) {
    const hiddenSet = toSet(hiddenTodaySet);
    const archivedSet = extractArchivedSet(archivedOptions);
    const activePool = (tasks || []).filter((t) => t && !isArchivedTask(t, archivedSet));
    const mitSlots = getMitSlotsForDate(activePool, today, archivedSet);
    const mitTaskIds = new Set();
    let mitTotalCount = 0;
    let mitCompletedCount = 0;
    let mitActiveCount = 0;
    let totalMinutes = 0;

    for (const slot of mitSlots) {
      if (!slot.task) continue;
      mitTaskIds.add(slot.task.id);
      mitTotalCount++;
      if (slot.task.completed) {
        mitCompletedCount++;
      } else {
        mitActiveCount++;
        const mins = Number(slot.task.duration_minutes) || 0;
        if (mins > 0) totalMinutes += mins;
      }
    }

    const todayTasks = [];
    const overdueTasks = [];
    const completedTasks = [];

    for (const task of activePool) {
      if (mitTaskIds.has(task.id)) continue;
      const m = getMyDayMembership(task, today, hiddenSet);
      if (!m.inMyDay) continue;
      if (m.bucket === "mit" || m.bucket === "mit_completed") continue;
      if (m.bucket === "today") {
        todayTasks.push(task);
        const mins = Number(task.duration_minutes) || 0;
        if (mins > 0) totalMinutes += mins;
      } else if (m.bucket === "overdue") {
        overdueTasks.push(task);
        const mins = Number(task.duration_minutes) || 0;
        if (mins > 0) totalMinutes += mins;
      } else if (m.bucket === "completed") {
        completedTasks.push(task);
      }
    }

    return {
      mitSlots,
      mitCompletedCount,
      mitTotalCount,
      mitActiveCount,
      todayTasks,
      overdueTasks,
      completedTasks,
      activeCount: mitActiveCount + todayTasks.length + overdueTasks.length,
      totalMinutes
    };
  }

  function buildMitCandidates({
    tasks,
    goals,
    yearVision,
    wheelReviews,
    targetDate,
    today,
    archivedListIds
  } = {}) {
    const allTasks = Array.isArray(tasks) ? tasks : [];
    const archivedSet = extractArchivedSet(archivedListIds);
    const refToday = today || targetDate;
    const targetWeek = isoWeekParts(targetDate);
    const targetWeekRange = isoWeekRange(targetWeek.key);

    // 1. Collect weekly next_focus task IDs and their tier for targetDate's ISO week
    const mustWinIds = new Set();
    const weeklyFocusIds = new Set();
    const weekMatchKeys = new Set([targetWeek.key, targetWeekRange.start].filter(Boolean));
    for (const wr of wheelReviews || []) {
      if (!wr || wr.period_type !== "week" || !weekMatchKeys.has(wr.period_key)) continue;
      for (const it of wr.next_focus || []) {
        if (!it || !it.task_id) continue;
        weeklyFocusIds.add(it.task_id);
        if (it.tier === "must_win") mustWinIds.add(it.task_id);
      }
      for (const ai of wr.action_items || []) {
        if (ai && ai.task_id) weeklyFocusIds.add(ai.task_id);
      }
    }

    // 2. Collect goal IDs belonging to yearVision.focus_areas
    const focusAreas = new Set(
      Array.isArray(yearVision && yearVision.focus_areas)
        ? yearVision.focus_areas.map((a) => String(a || "").trim()).filter(Boolean)
        : []
    );
    const focusGoalIds = new Set();
    if (focusAreas.size > 0 && Array.isArray(goals)) {
      for (const g of goals) {
        if (!g || !g.id || g.status === "archived" || g.status === "deferred") continue;
        if (g.area && focusAreas.has(String(g.area))) {
          focusGoalIds.add(g.id);
        }
      }
    }

    const eligible = allTasks.filter((t) => {
      if (!t || t.completed) return false;
      if (isArchivedTask(t, archivedSet)) return false;
      if (t.mit_date === targetDate) return false;
      return true;
    });

    const reasonsById = {};
    const group1 = [];
    const group2 = [];
    const otherTasks = [];

    for (const t of eligible) {
      const isMustWin = mustWinIds.has(t.id);
      const isWeeklyFocus = weeklyFocusIds.has(t.id);
      const isFocusAreaGoal = Boolean(t.goal_id && focusGoalIds.has(t.goal_id));

      if (isMustWin || isWeeklyFocus || isFocusAreaGoal) {
        reasonsById[t.id] = isMustWin
          ? "must_win"
          : isWeeklyFocus
            ? "weekly_focus"
            : "focus_area";
        group1.push(t);
        continue;
      }

      const isScheduledForTarget = isAutoScheduledToday(t, targetDate);
      const isOverdueNow = Boolean(refToday && targetDate === refToday && isOverdueForMyDay(t, targetDate));
      const isUrgent = Boolean(t.important || t.priority === "high");

      if (isScheduledForTarget || isOverdueNow || isUrgent) {
        reasonsById[t.id] = isScheduledForTarget
          ? "scheduled"
          : isOverdueNow
            ? "overdue"
            : "urgent";
        group2.push(t);
        continue;
      }

      otherTasks.push(t);
    }

    const g1Rank = (t) => {
      if (mustWinIds.has(t.id)) return 0;
      if (weeklyFocusIds.has(t.id)) return 1;
      return 2;
    };

    group1.sort((a, b) => {
      const ra = g1Rank(a);
      const rb = g1Rank(b);
      if (ra !== rb) return ra - rb;
      const sa = isAutoScheduledToday(a, targetDate) ? 0 : 1;
      const sb = isAutoScheduledToday(b, targetDate) ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return (
        Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
        getPriorityRank(b) - getPriorityRank(a) ||
        (getPrimaryRefDate(a) || "9999-99-99").localeCompare(getPrimaryRefDate(b) || "9999-99-99") ||
        (b.created_at || "").localeCompare(a.created_at || "")
      );
    });

    const g2Rank = (t) => {
      if (isAutoScheduledToday(t, targetDate)) return 0;
      if (refToday && targetDate === refToday && isOverdueForMyDay(t, targetDate)) return 1;
      return 2;
    };

    group2.sort((a, b) => {
      const ra = g2Rank(a);
      const rb = g2Rank(b);
      if (ra !== rb) return ra - rb;
      return (
        Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
        getPriorityRank(b) - getPriorityRank(a) ||
        (a.scheduled_time || "99:99").localeCompare(b.scheduled_time || "99:99") ||
        (getPrimaryRefDate(a) || "9999-99-99").localeCompare(getPrimaryRefDate(b) || "9999-99-99") ||
        (b.created_at || "").localeCompare(a.created_at || "")
      );
    });

    otherTasks.sort((a, b) => {
      const ma = a.my_day_date === targetDate ? 0 : 1;
      const mb = b.my_day_date === targetDate ? 0 : 1;
      if (ma !== mb) return ma - mb;
      return (
        (getPrimaryRefDate(a) || "9999-99-99").localeCompare(getPrimaryRefDate(b) || "9999-99-99") ||
        (b.created_at || "").localeCompare(a.created_at || "")
      );
    });

    const groups = [
      { key: "must_win_focus", items: group1 },
      { key: "scheduled_or_urgent", items: group2 }
    ].filter((g) => g.items.length > 0);

    return {
      groups,
      mustWinFocus: group1,
      scheduledOrUrgent: group2,
      otherTasks,
      allCandidates: [...group1, ...group2, ...otherTasks],
      reasonsById
    };
  }

  function getTriageTasks(tasks, today, triagedIdsSet = new Set(), archivedOptions = null) {
    if (!Array.isArray(tasks)) return [];
    const triagedSet = toSet(triagedIdsSet);
    const archivedSet = extractArchivedSet(archivedOptions);

    return tasks
      .filter((task) => {
        if (!task || task.completed) return false;
        if (isArchivedTask(task, archivedSet)) return false;
        if (task.list_id) return false;
        if (task.mit_date) return false;
        if (task.goal_id || task.sub_goal_id) return false;
        if (
          task.start_date ||
          task.end_date ||
          task.due_date ||
          task.deadline ||
          task.scheduled_time
        ) {
          return false;
        }
        if (today && task.my_day_date === today) return false;
        if (triagedSet.has(task.id)) return false;
        return true;
      })
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }

  function getEarliestFutureDate(task, today) {
    const candidates = [task.start_date, getTaskEnd(task), task.deadline]
      .filter((d) => d && typeof d === "string" && d > today)
      .sort();
    return candidates.length ? candidates[0] : null;
  }

  function getPriorityRank(task) {
    return PRIORITY_ORDER[task && task.priority ? task.priority : "none"] || 0;
  }

  function getPrimaryRefDate(task) {
    return task.deadline || getTaskEnd(task) || task.start_date || null;
  }

  function buildSuggestions({ tasks, wheelReviews, today, hiddenTodayIds, dismissedIds } = {}) {
    const allTasks = Array.isArray(tasks) ? tasks : [];
    const hiddenSet = toSet(hiddenTodayIds);
    const dismissedSet = toSet(dismissedIds);

    let dismissedCount = 0;
    const eligible = [];

    for (const task of allTasks) {
      if (!task || task.completed) continue;
      const inMyDayByState = getMyDayMembership(task, today, hiddenSet).inMyDay;
      const isDismissed = dismissedSet.has(task.id);
      const isHidden = hiddenSet.has(task.id) && task.my_day_date !== today;

      if (isDismissed || isHidden) {
        dismissedCount++;
        continue;
      }
      if (inMyDayByState) continue;
      eligible.push(task);
    }

    const seen = new Set();

    // 1. Recent unfinished My Day (1-3 days ago, cap 8)
    const recentItems = eligible
      .filter((t) => {
        if (!t.my_day_date || t.my_day_date >= today) return false;
        const delta = diffDaysISO(t.my_day_date, today);
        return delta >= 1 && delta <= 3;
      })
      .sort((a, b) => {
        return (
          (b.my_day_date || "").localeCompare(a.my_day_date || "") ||
          Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
          getPriorityRank(b) - getPriorityRank(a) ||
          (b.created_at || "").localeCompare(a.created_at || "")
        );
      })
      .slice(0, 8);
    recentItems.forEach((t) => seen.add(t.id));

    // 2. Weekly Focus (cap 6)
    const curWeek = isoWeekParts(today);
    const prevWeekKey = shiftWeekKey(curWeek.key, -1);
    const curRange = isoWeekRange(curWeek.key);
    const prevRange = isoWeekRange(prevWeekKey);

    const focusTaskIds = new Set();
    const matchKeys = new Set([curWeek.key, prevWeekKey, curRange.start, prevRange.start]);
    for (const wr of wheelReviews || []) {
      if (!wr || wr.period_type !== "week" || !matchKeys.has(wr.period_key)) continue;
      for (const it of wr.next_focus || []) {
        if (it && it.task_id) focusTaskIds.add(it.task_id);
      }
      for (const ai of wr.action_items || []) {
        if (ai && ai.task_id) focusTaskIds.add(ai.task_id);
      }
    }

    const remainingForWeekly = eligible.filter((t) => !seen.has(t.id));
    const explicitFocus = remainingForWeekly.filter((t) => focusTaskIds.has(t.id));
    const weeklyPool = explicitFocus.length
      ? explicitFocus
      : remainingForWeekly.filter((t) => {
          const refDate = getPrimaryRefDate(t);
          const inCurrentWeekAfterToday =
            refDate && refDate > today && curRange.end && refDate <= curRange.end;
          if (!inCurrentWeekAfterToday) return false;
          return Boolean(t.goal_id || t.sub_goal_id || t.important || t.priority === "high");
        });

    const weeklyItems = weeklyPool
      .sort((a, b) => {
        const aExp = focusTaskIds.has(a.id) ? 0 : 1;
        const bExp = focusTaskIds.has(b.id) ? 0 : 1;
        if (aExp !== bExp) return aExp - bExp;
        const da = getPrimaryRefDate(a) || "9999-99-99";
        const db = getPrimaryRefDate(b) || "9999-99-99";
        if (da !== db) return da.localeCompare(db);
        return (
          Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
          getPriorityRank(b) - getPriorityRank(a)
        );
      })
      .slice(0, 6);
    weeklyItems.forEach((t) => seen.add(t.id));

    // 3. Upcoming (next 7 days, cap 6)
    const next7 = addDaysISO(today, 7);
    const upcomingItems = eligible
      .filter((t) => {
        if (seen.has(t.id)) return false;
        const earliest = getEarliestFutureDate(t, today);
        return Boolean(earliest && earliest <= next7);
      })
      .sort((a, b) => {
        const da = getEarliestFutureDate(a, today) || "9999-99-99";
        const db = getEarliestFutureDate(b, today) || "9999-99-99";
        if (da !== db) return da.localeCompare(db);
        return (
          Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
          getPriorityRank(b) - getPriorityRank(a)
        );
      })
      .slice(0, 6);
    upcomingItems.forEach((t) => seen.add(t.id));

    // 4. Important & High Priority (undated or within 14 days, cap 5)
    const next14 = addDaysISO(today, 14);
    const importantItems = eligible
      .filter((t) => {
        if (seen.has(t.id)) return false;
        if (!(t.important || t.priority === "high")) return false;
        const earliest = getEarliestFutureDate(t, today);
        return !earliest || earliest <= next14;
      })
      .sort((a, b) => {
        return (
          Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
          getPriorityRank(b) - getPriorityRank(a) ||
          (b.created_at || "").localeCompare(a.created_at || "")
        );
      })
      .slice(0, 5);
    importantItems.forEach((t) => seen.add(t.id));

    // 5. Backlog overflow (collapsed by default)
    const backlog = eligible
      .filter((t) => !seen.has(t.id))
      .sort((a, b) => {
        const da = getEarliestFutureDate(a, today) || "9999-99-99";
        const db = getEarliestFutureDate(b, today) || "9999-99-99";
        if (da !== db) return da.localeCompare(db);
        return (b.created_at || "").localeCompare(a.created_at || "");
      });

    const groups = [
      { key: "recent_my_day", items: recentItems },
      { key: "weekly_focus", items: weeklyItems },
      { key: "upcoming", items: upcomingItems },
      { key: "important", items: importantItems }
    ].filter((g) => g.items.length > 0);

    const curatedCount = groups.reduce((acc, g) => acc + g.items.length, 0);

    return {
      groups,
      curatedCount,
      backlog,
      dismissedCount
    };
  }

  return {
    parseISO,
    addDaysISO,
    diffDaysISO,
    isoWeekParts,
    isoWeekRange,
    shiftWeekKey,
    getTaskEnd,
    getCompletedLocalDate,
    getEarliestFutureDate,
    isAutoScheduledToday,
    isOverdueForMyDay,
    getMyDayMembership,
    getMitSlotsForDate,
    computeMyDaySummary,
    buildMitCandidates,
    getTriageTasks,
    buildSuggestions
  };
});
