(() => {
  "use strict";

  // =========================================================================
  // Personal OS — Static Local-First IndexedDB Storage Layer
  // - Zero external dependencies; works 100% offline in modern browsers.
  // - Compatible with Local SQLite & Cloud Firestore JSON backup schema (v11).
  // - Never exports secret keys (gemini_api_key, unsplash_access_key, etc.).
  // =========================================================================

  const DB_NAME = "personal-os-local-v1";
  const DB_VERSION = 1;

  const STORES = [
    { name: "kv", keyPath: "key" },
    { name: "folders", keyPath: "id" },
    { name: "lists", keyPath: "id" },
    { name: "tasks", keyPath: "id" },
    { name: "life_areas", keyPath: "id" },
    { name: "goals", keyPath: "id" },
    { name: "sub_goals", keyPath: "id" },
    { name: "year_visions", keyPath: "year" },
    { name: "diary_days", keyPath: "date" },
    { name: "diary_notes", keyPath: "id" },
    { name: "wheel_reviews", keyPath: "id" },
    { name: "assets", keyPath: "key" }
  ];

  const DEFAULT_LIFE_AREAS = [
    { id: "career", name: "Sự nghiệp", icon: "💼", color: "blue", position: 0 },
    { id: "health", name: "Sức khỏe", icon: "🏃", color: "green", position: 1 },
    { id: "finance", name: "Tài chính", icon: "💰", color: "orange", position: 2 },
    { id: "learning", name: "Học tập", icon: "📚", color: "purple", position: 3 },
    { id: "personal", name: "Cá nhân", icon: "🌱", color: "teal", position: 4 },
    { id: "creative", name: "Sáng tạo", icon: "🎨", color: "pink", position: 5 }
  ];

  const ALLOWED_THEMES = new Set([
    "blue", "purple", "pink", "red", "green", "teal", "orange", "slate"
  ]);
  const ALLOWED_GOAL_STATUSES = new Set(["active", "completed", "archived", "deferred"]);
  const ALLOWED_FOCUS_TIERS = new Set(["must_win", "maintenance"]);
  const LOOKBACK_TEXT_KEYS = ["moments", "gratitude", "lessons", "wins", "redo"];
  const ALLOWED_COACHING_PROMPT_SCOPES = new Set([
    "life_canvas_lookback",
    "life_canvas_ahead",
    "daily_close",
    "daily_wrapup",
    "weekly_review",
    "weekly_plan"
  ]);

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

  function normalizeFocusAreas(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    for (const item of raw) {
      if (item == null || typeof item === "object" || typeof item === "boolean") continue;
      const aid = String(item).trim().slice(0, 80);
      if (!aid || seen.has(aid)) continue;
      seen.add(aid);
      out.push(aid);
      if (out.length >= 12) break;
    }
    return out;
  }

  function normalizeAreaResources(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      const aid = String(k || "").trim().slice(0, 80);
      if (!aid || v == null) continue;
      const txt = String(v).replace(/\r\n/g, "\n").trim().slice(0, 1000);
      if (txt) out[aid] = txt;
      if (Object.keys(out).length >= 32) break;
    }
    return out;
  }

  function normalizeLookback(raw, existing = null) {
    const base = emptyLookback();
    if (existing && typeof existing === "object") {
      base.mode = existing.mode === "mid_year" ? "mid_year" : "full_year";
      for (const k of LOOKBACK_TEXT_KEYS) {
        base[k] = String(existing[k] || "").replace(/\r\n/g, "\n").slice(0, 4000);
      }
      if (existing.custom_answers && typeof existing.custom_answers === "object") {
        for (const [ck, cv] of Object.entries(existing.custom_answers).slice(0, 30)) {
          const cid = String(ck || "").trim().slice(0, 80);
          if (cid && String(cv || "").trim()) {
            base.custom_answers[cid] = String(cv).replace(/\r\n/g, "\n").slice(0, 4000);
          }
        }
      }
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return raw === null ? emptyLookback() : base;
    }
    if (raw.mode !== undefined) {
      base.mode = raw.mode === "mid_year" ? "mid_year" : "full_year";
    }
    for (const k of LOOKBACK_TEXT_KEYS) {
      if (raw[k] !== undefined) {
        base[k] = String(raw[k] || "").replace(/\r\n/g, "\n").slice(0, 4000);
      }
    }
    if (raw.custom_answers !== undefined) {
      if (!raw.custom_answers || typeof raw.custom_answers !== "object" || Array.isArray(raw.custom_answers)) {
        base.custom_answers = {};
      } else {
        const cleanCa = {};
        for (const [ck, cv] of Object.entries(raw.custom_answers).slice(0, 30)) {
          const cid = String(ck || "").trim().slice(0, 80);
          if (!cid) continue;
          const txt = String(cv || "").replace(/\r\n/g, "\n").slice(0, 4000);
          if (txt.trim()) cleanCa[cid] = txt;
        }
        base.custom_answers = cleanCa;
      }
    }
    return base;
  }

  function yearVisionHasContent(ns, sub, focusAreas, areaResources, lookback) {
    if (String(ns || "").trim() || String(sub || "").trim()) return true;
    if (Array.isArray(focusAreas) && focusAreas.length > 0) return true;
    if (areaResources && Object.values(areaResources).some((v) => String(v || "").trim())) return true;
    if (lookback && typeof lookback === "object") {
      if (LOOKBACK_TEXT_KEYS.some((k) => String(lookback[k] || "").trim())) return true;
      if (
        lookback.custom_answers &&
        typeof lookback.custom_answers === "object" &&
        Object.values(lookback.custom_answers).some((v) => String(v || "").trim())
      ) {
        return true;
      }
    }
    return false;
  }

  function formatYearVisionRecord(yr, raw) {
    const ns = String((raw && raw.north_star) || "").slice(0, 300);
    const sub = String((raw && raw.subtitle) || "").slice(0, 500);
    const focusAreas = normalizeFocusAreas(raw && raw.focus_areas);
    const areaResources = normalizeAreaResources(raw && raw.area_resources);
    const lookback = normalizeLookback(raw && raw.lookback);
    return {
      year: Number(yr),
      north_star: ns,
      subtitle: sub,
      focus_areas: focusAreas,
      area_resources: areaResources,
      lookback,
      updated_at: String((raw && raw.updated_at) || ""),
      exists: yearVisionHasContent(ns, sub, focusAreas, areaResources, lookback)
    };
  }

  function isValidIsoDateStr(s) {
    const m = String(s || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
  }

  function sanitizeMitForImport(rawDate, rawRank) {
    if (rawDate == null || rawDate === "" || rawRank == null || rawRank === "" || typeof rawRank === "boolean") {
      return { mit_date: null, mit_rank: null };
    }
    const d = String(rawDate).trim();
    const r = Number(rawRank);
    if (!isValidIsoDateStr(d) || !Number.isInteger(r) || r < 1 || r > 3) {
      return { mit_date: null, mit_rank: null };
    }
    return { mit_date: d, mit_rank: r };
  }

  function sanitizeFocusItems(rawList) {
    if (!Array.isArray(rawList)) return [];
    const out = [];
    const seen = new Set();
    for (let i = 0; i < Math.min(100, rawList.length); i++) {
      const it = rawList[i];
      if (!it || typeof it !== "object") continue;
      const tid = it.task_id ? String(it.task_id).trim().slice(0, 80) : null;
      const text = String(it.text || "").trim().slice(0, 300);
      if (!text && !tid) continue;
      const fid = String(it.id || (tid ? `tf-${tid}` : `nf-${uuid().slice(0, 8)}`)).trim().slice(0, 80);
      if (seen.has(fid)) continue;
      seen.add(fid);
      const rawTier = String(it.tier || "").trim().toLowerCase();
      const tier = ALLOWED_FOCUS_TIERS.has(rawTier) ? rawTier : null;
      out.push({
        id: fid,
        text,
        task_id: tid,
        area_id: it.area_id ? String(it.area_id).trim().slice(0, 80) : null,
        goal_id: it.goal_id ? String(it.goal_id).trim().slice(0, 80) : null,
        tier,
        completed: Boolean(it.completed)
      });
    }
    return out;
  }

  function sanitizePromptTree(val, depth = 0) {
    if (depth > 4) return null;
    if (val === null || typeof val === "boolean" || typeof val === "number") return val;
    if (typeof val === "string") return val.replace(/\r\n/g, "\n").slice(0, 1000);
    if (Array.isArray(val)) {
      return val.slice(0, 40).map((x) => sanitizePromptTree(x, depth + 1)).filter((x) => x !== null);
    }
    if (typeof val === "object") {
      const out = {};
      for (const [k, v] of Object.entries(val).slice(0, 40)) {
        const key = String(k || "").trim().slice(0, 80);
        if (key) out[key] = sanitizePromptTree(v, depth + 1);
      }
      return out;
    }
    return String(val).slice(0, 1000);
  }

  function sanitizeCoachingPromptsForImport(raw, existing = {}) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = { ...(existing && typeof existing === "object" ? existing : {}) };
    for (const [sc, cfg] of Object.entries(raw)) {
      if (!ALLOWED_COACHING_PROMPT_SCOPES.has(sc)) continue;
      if (cfg === null) {
        delete out[sc];
      } else if (cfg && typeof cfg === "object") {
        const cleaned = sanitizePromptTree(cfg, 1);
        if (cleaned && Object.keys(cleaned).length > 0) out[sc] = cleaned;
        else delete out[sc];
      }
    }
    return out;
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function uuid() {
    try {
      if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
      }
    } catch (_) {}
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function dataUrlToBlob(dataUrl) {
    const raw = String(dataUrl || "").trim();
    const match = raw.match(/^data:([^;]+);base64,(.+)$/i);
    if (!match) {
      throw new Error("Invalid data_url format");
    }
    const contentType = match[1].toLowerCase();
    const b64 = match[2];
    let bytes;
    if (typeof atob === "function") {
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
    } else if (typeof Buffer !== "undefined") {
      bytes = new Uint8Array(Buffer.from(b64, "base64"));
    } else {
      throw new Error("Base64 decoding not supported");
    }
    const blob = typeof Blob !== "undefined"
      ? new Blob([bytes], { type: contentType })
      : { bytes, type: contentType, size: bytes.length };
    return { blob, bytes, contentType, dataUrl: raw };
  }

  function extForMime(mime) {
    const m = String(mime || "").toLowerCase();
    if (m.includes("png")) return "png";
    if (m.includes("webp")) return "webp";
    if (m.includes("gif")) return "gif";
    if (m.includes("svg")) return "svg";
    return "jpg";
  }

  class StaticIDBStore {
    constructor(idbFactory = null) {
      this._idbFactory = idbFactory;
      this._db = null;
      this._openPromise = null;
      this._assetUrlCache = new Map(); // logical apiPath -> blob:/data: URL
    }

    _getIDB() {
      if (this._idbFactory) return this._idbFactory;
      if (typeof indexedDB !== "undefined") return indexedDB;
      throw new Error("IndexedDB is not available in this environment");
    }

    async open() {
      if (this._db) return this._db;
      if (this._openPromise) return this._openPromise;
      this._openPromise = new Promise((resolve, reject) => {
        const req = this._getIDB().open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (event) => {
          const db = event.target.result;
          for (const spec of STORES) {
            if (!db.objectStoreNames.contains(spec.name)) {
              db.createObjectStore(spec.name, { keyPath: spec.keyPath });
            }
          }
        };
        req.onsuccess = async () => {
          this._db = req.result;
          this._db.onversionchange = () => {
            try { this._db.close(); } catch (_) {}
            this._db = null;
            this._openPromise = null;
          };
          try {
            await this._ensureInitialized();
            await this._hydrateAssetUrls();
            resolve(this._db);
          } catch (err) {
            reject(err);
          }
        };
        req.onerror = () => {
          this._openPromise = null;
          reject(req.error || new Error("Failed to open IndexedDB"));
        };
      });
      return this._openPromise;
    }

    async _tx(storeNames, mode, fn) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let result;
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
        tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
        try {
          const stores = Array.isArray(storeNames)
            ? storeNames.map((n) => tx.objectStore(n))
            : tx.objectStore(storeNames);
          result = fn(stores, tx);
        } catch (err) {
          try { tx.abort(); } catch (_) {}
          reject(err);
        }
      });
    }

    _req(idbRequest) {
      return new Promise((resolve, reject) => {
        idbRequest.onsuccess = () => resolve(idbRequest.result);
        idbRequest.onerror = () => reject(idbRequest.error);
      });
    }

    async getAll(storeName) {
      const db = await this.open();
      const tx = db.transaction(storeName, "readonly");
      return this._req(tx.objectStore(storeName).getAll());
    }

    async get(storeName, key) {
      const db = await this.open();
      const tx = db.transaction(storeName, "readonly");
      return this._req(tx.objectStore(storeName).get(key));
    }

    async put(storeName, value) {
      const db = await this.open();
      const tx = db.transaction(storeName, "readwrite");
      await this._req(tx.objectStore(storeName).put(value));
      return value;
    }

    async putMany(storeName, values) {
      if (!values || !values.length) return;
      const db = await this.open();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const os = tx.objectStore(storeName);
        for (const v of values) os.put(v);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    async delete(storeName, key) {
      const db = await this.open();
      const tx = db.transaction(storeName, "readwrite");
      await this._req(tx.objectStore(storeName).delete(key));
    }

    async clear(storeName) {
      const db = await this.open();
      const tx = db.transaction(storeName, "readwrite");
      await this._req(tx.objectStore(storeName).clear());
    }

    async getKV(key, defaultValue = null) {
      const row = await this.get("kv", key);
      return row ? row.value : defaultValue;
    }

    async setKV(key, value) {
      await this.put("kv", { key, value, updated_at: nowIso() });
      return value;
    }

    async _ensureInitialized() {
      const db = this._db;
      const seededRow = await new Promise((resolve, reject) => {
        const tx = db.transaction("kv", "readonly");
        const r = tx.objectStore("kv").get("seeded_life_areas");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      if (!seededRow) {
        const ts = nowIso();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(["life_areas", "kv"], "readwrite");
          const laStore = tx.objectStore("life_areas");
          for (const a of DEFAULT_LIFE_AREAS) {
            laStore.put({ ...a, created_at: ts, updated_at: ts });
          }
          tx.objectStore("kv").put({ key: "seeded_life_areas", value: true, updated_at: ts });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      }
      // Best-effort persistent storage request so browsers don't evict user data
      try {
        if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
          navigator.storage.persist().catch(() => {});
        }
      } catch (_) {}
    }

    // -----------------------------------------------------------------------
    // Asset Storage & Synchronous ObjectURL Resolution
    // -----------------------------------------------------------------------
    _registerAssetUrl(apiPath, record) {
      if (!record) return apiPath;
      const prev = this._assetUrlCache.get(apiPath);
      if (prev && prev.startsWith("blob:") && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        try { URL.revokeObjectURL(prev); } catch (_) {}
      }
      let resolved = "";
      if (
        record.blob &&
        typeof URL !== "undefined" &&
        typeof URL.createObjectURL === "function" &&
        typeof Blob !== "undefined" &&
        record.blob instanceof Blob
      ) {
        resolved = URL.createObjectURL(record.blob);
      } else if (record.data_url) {
        resolved = record.data_url;
      }
      if (resolved) {
        this._assetUrlCache.set(apiPath, resolved);
      }
      return resolved || apiPath;
    }

    async _hydrateAssetUrls() {
      const db = this._db;
      const allAssets = await new Promise((resolve, reject) => {
        const tx = db.transaction("assets", "readonly");
        const r = tx.objectStore("assets").getAll();
        r.onsuccess = () => resolve(r.result || []);
        r.onerror = () => reject(r.error);
      });
      for (const rec of allAssets) {
        if (rec && rec.key) {
          this._registerAssetUrl(rec.key, rec);
        }
      }
    }

    resolveAssetUrl(url) {
      const raw = String(url || "").trim();
      if (!raw) return "";
      if (raw.startsWith("blob:") || raw.startsWith("data:") || raw.startsWith("http://") || raw.startsWith("https://")) {
        return raw;
      }
      const direct = this._assetUrlCache.get(raw);
      if (direct) return direct;
      // Handle encoded/unencoded path variants
      try {
        const decoded = decodeURI(raw);
        if (this._assetUrlCache.has(decoded)) {
          return this._assetUrlCache.get(decoded);
        }
      } catch (_) {}
      return raw;
    }

    async saveAssetFromDataUrl(category, relPath, dataUrl) {
      const { blob, contentType, dataUrl: cleanDataUrl } = dataUrlToBlob(dataUrl);
      const cleanRel = String(relPath || "").replace(/^\/+/, "");
      const apiPath = category === "backgrounds"
        ? `/api/backgrounds/${cleanRel}`
        : category === "goals"
          ? `/api/goals/assets/${cleanRel}`
          : `/api/diary/assets/${cleanRel}`;
      const rec = {
        key: apiPath,
        category,
        rel_path: cleanRel,
        content_type: contentType,
        blob,
        data_url: typeof Blob !== "undefined" && blob instanceof Blob ? "" : cleanDataUrl,
        size: blob.size || 0,
        created_at: nowIso()
      };
      await this.put("assets", rec);
      this._registerAssetUrl(apiPath, rec);
      return {
        apiPath,
        relPath: cleanRel,
        contentType,
        size: rec.size
      };
    }

    async getAsset(apiPath) {
      const rec = await this.get("assets", apiPath);
      if (rec) return rec;
      try {
        const decoded = decodeURI(apiPath);
        if (decoded !== apiPath) {
          return await this.get("assets", decoded);
        }
      } catch (_) {}
      return null;
    }

    async deleteAsset(apiPath) {
      const prev = this._assetUrlCache.get(apiPath);
      if (prev && prev.startsWith("blob:") && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        try { URL.revokeObjectURL(prev); } catch (_) {}
      }
      this._assetUrlCache.delete(apiPath);
      await this.delete("assets", apiPath);
    }

    async getStorageEstimate() {
      try {
        if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.estimate === "function") {
          const est = await navigator.storage.estimate();
          const persisted = typeof navigator.storage.persisted === "function"
            ? await navigator.storage.persisted().catch(() => false)
            : false;
          return {
            usage: Number(est.usage || 0),
            quota: Number(est.quota || 0),
            persisted: Boolean(persisted)
          };
        }
      } catch (_) {}
      return { usage: 0, quota: 0, persisted: false };
    }

    async clearAllData() {
      for (const spec of STORES) {
        await this.clear(spec.name);
      }
      for (const url of this._assetUrlCache.values()) {
        if (url && url.startsWith("blob:") && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
          try { URL.revokeObjectURL(url); } catch (_) {}
        }
      }
      this._assetUrlCache.clear();
      await this._ensureInitialized();
    }

    // -----------------------------------------------------------------------
    // Backup Export / Import (100% compatible with SQLite & Cloud v12 schema)
    // -----------------------------------------------------------------------
    async exportBackup(bootstrapData) {
      const [diaryDays, diaryNotes, customEmotions, coachingPrompts] = await Promise.all([
        this.getAll("diary_days"),
        this.getAll("diary_notes"),
        this.getKV("diary_custom_emotions", []),
        this.getKV("coaching_prompts", {})
      ]);
      diaryDays.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      diaryNotes.sort((a, b) => {
        const d = String(a.date).localeCompare(String(b.date));
        if (d !== 0) return d;
        return (a.sort_order || 0) - (b.sort_order || 0);
      });
      return {
        version: 12,
        exported_at: nowIso(),
        folders: bootstrapData.folders || [],
        lists: bootstrapData.lists || [],
        tasks: bootstrapData.tasks || [],
        goals: bootstrapData.goals || [],
        year_visions: bootstrapData.year_visions || {},
        life_areas: bootstrapData.life_areas || [],
        wheel_reviews: bootstrapData.wheel_reviews || [],
        view_prefs: bootstrapData.view_prefs || {},
        view_settings: bootstrapData.view_settings || {},
        coaching_prompts: bootstrapData.coaching_prompts || sanitizeCoachingPromptsForImport(coachingPrompts),
        diary_days: diaryDays,
        diary_notes: diaryNotes,
        diary_custom_emotions: Array.isArray(customEmotions) ? customEmotions : []
      };
    }

    async importBackup(payload) {
      if (!payload || typeof payload !== "object") {
        throw new Error("Invalid backup payload");
      }
      const foldersIn = payload.folders || [];
      const listsIn = payload.lists;
      const tasksIn = payload.tasks;
      const goalsIn = payload.goals || [];
      const yearVisionsIn = payload.year_visions || [];
      const lifeAreasIn = payload.life_areas;
      const wheelReviewsIn = payload.wheel_reviews || [];
      const viewPrefsIn = payload.view_prefs || {};
      const viewSettingsIn = payload.view_settings || {};
      const diaryDaysIn = payload.diary_days || [];
      const diaryNotesIn = payload.diary_notes || [];
      const diaryCustomEmotionsIn = payload.diary_custom_emotions;

      if (!Array.isArray(listsIn) || !Array.isArray(tasksIn)) {
        throw new Error("Backup JSON must contain 'lists' and 'tasks' arrays");
      }
      const mode = payload.mode === "merge" ? "merge" : "replace";
      const ts = nowIso();

      if (mode === "replace") {
        await Promise.all([
          this.clear("folders"),
          this.clear("lists"),
          this.clear("tasks"),
          this.clear("goals"),
          this.clear("sub_goals"),
          this.clear("year_visions"),
          this.clear("wheel_reviews"),
          this.clear("diary_days"),
          this.clear("diary_notes"),
          Array.isArray(lifeAreasIn) ? this.clear("life_areas") : Promise.resolve()
        ]);
      }

      if (Array.isArray(lifeAreasIn)) {
        const areas = lifeAreasIn
          .filter((a) => a && typeof a === "object" && String(a.name || "").trim())
          .map((a, idx) => ({
            id: String(a.id || uuid()),
            name: String(a.name).trim(),
            icon: String(a.icon || "🎯").trim().slice(0, 8) || "🎯",
            color: ALLOWED_THEMES.has(a.color) ? a.color : "blue",
            position: Number.isFinite(Number(a.position)) ? Number(a.position) : idx,
            created_at: String(a.created_at || ts),
            updated_at: String(a.updated_at || ts)
          }));
        await this.putMany("life_areas", areas);
      }

      const folders = (Array.isArray(foldersIn) ? foldersIn : [])
        .filter((f) => f && typeof f === "object" && String(f.name || "").trim())
        .map((f, idx) => ({
          id: String(f.id || uuid()),
          name: String(f.name).trim(),
          collapsed: Boolean(f.collapsed),
          position: Number.isFinite(Number(f.position)) ? Number(f.position) : idx,
          created_at: String(f.created_at || ts),
          updated_at: String(f.updated_at || ts)
        }));
      await this.putMany("folders", folders);

      const lists = listsIn
        .filter((l) => l && typeof l === "object" && String(l.name || "").trim())
        .map((l, idx) => ({
          id: String(l.id || uuid()),
          folder_id: l.folder_id ? String(l.folder_id) : null,
          name: String(l.name).trim(),
          icon: String(l.icon || "📋").slice(0, 8),
          theme: ALLOWED_THEMES.has(l.theme) ? l.theme : "blue",
          position: Number.isFinite(Number(l.position)) ? Number(l.position) : idx,
          created_at: String(l.created_at || ts),
          updated_at: String(l.updated_at || ts)
        }));
      await this.putMany("lists", lists);

      const goals = [];
      const subGoals = [];
      if (Array.isArray(goalsIn)) {
        goalsIn.forEach((g, gIdx) => {
          if (!g || typeof g !== "object" || !String(g.title || "").trim()) return;
          const gid = String(g.id || uuid());
          goals.push({
            id: gid,
            title: String(g.title).trim(),
            why: String(g.why || ""),
            area: String(g.area || ""),
            year: Number(g.year) || new Date().getFullYear(),
            icon: String(g.icon || "🎯").slice(0, 8),
            color: ALLOWED_THEMES.has(g.color) ? g.color : "blue",
            cover_image: g.cover_image || null,
            status: ALLOWED_GOAL_STATUSES.has(g.status) ? g.status : "active",
            position: Number.isFinite(Number(g.position)) ? Number(g.position) : gIdx,
            created_at: String(g.created_at || ts),
            updated_at: String(g.updated_at || ts)
          });
          if (Array.isArray(g.sub_goals)) {
            g.sub_goals.forEach((sg, sgIdx) => {
              if (!sg || typeof sg !== "object" || !String(sg.title || "").trim()) return;
              subGoals.push({
                id: String(sg.id || uuid()),
                goal_id: gid,
                title: String(sg.title).trim(),
                kind: sg.kind === "lifestyle" ? "lifestyle" : "project",
                horizon_type: ["year", "quarter", "month"].includes(sg.horizon_type) ? sg.horizon_type : "year",
                horizon_value: String(sg.horizon_value || String(g.year || new Date().getFullYear())),
                target_count: Math.max(1, Number(sg.target_count) || 1),
                cadence_period: sg.cadence_period === "month" ? "month" : "week",
                unit: String(sg.unit || ""),
                completed: Boolean(sg.completed),
                checkins: Array.isArray(sg.checkins) ? Array.from(new Set(sg.checkins.map(String))).sort() : [],
                monthly_targets: sg.monthly_targets && typeof sg.monthly_targets === "object" ? sg.monthly_targets : {},
                position: Number.isFinite(Number(sg.position)) ? Number(sg.position) : sgIdx,
                created_at: String(sg.created_at || ts),
                updated_at: String(sg.updated_at || ts)
              });
            });
          }
        });
      }
      await this.putMany("goals", goals);
      await this.putMany("sub_goals", subGoals);

      const yvList = Array.isArray(yearVisionsIn)
        ? yearVisionsIn
        : (yearVisionsIn && typeof yearVisionsIn === "object"
          ? Object.entries(yearVisionsIn).map(([yr, obj]) => ({ ...(obj && typeof obj === "object" ? obj : {}), year: obj && obj.year ? obj.year : Number(yr) }))
          : []);
      if (yvList.length) {
        const yvs = yvList
          .filter((v) => v && typeof v === "object" && Number.isFinite(Number(v.year)))
          .map((v) => ({
            year: Number(v.year),
            north_star: String(v.north_star || "").slice(0, 300),
            subtitle: String(v.subtitle || "").slice(0, 500),
            focus_areas: normalizeFocusAreas(v.focus_areas),
            area_resources: normalizeAreaResources(v.area_resources),
            lookback: normalizeLookback(v.lookback),
            updated_at: String(v.updated_at || ts)
          }));
        await this.putMany("year_visions", yvs);
      }

      if (Array.isArray(wheelReviewsIn)) {
        const wrs = wheelReviewsIn
          .filter((wr) => wr && typeof wr === "object" && wr.period_type && wr.period_key)
          .map((wr) => ({
            id: String(wr.id || `${wr.period_type}:${wr.period_key}`),
            period_type: String(wr.period_type),
            period_key: String(wr.period_key),
            scores: wr.scores && typeof wr.scores === "object" ? wr.scores : {},
            wins: String(wr.wins || ""),
            improvements: String(wr.improvements || "").slice(0, 20000),
            lessons: String(wr.lessons || ""),
            action_items: Array.isArray(wr.action_items) ? wr.action_items : [],
            highlights_md: String(wr.highlights_md || ""),
            lessons_md: String(wr.lessons_md || ""),
            prev_focus_review: Array.isArray(wr.prev_focus_review) ? wr.prev_focus_review : [],
            next_focus: sanitizeFocusItems(wr.next_focus),
            use_custom_scores: wr.use_custom_scores !== undefined ? Boolean(wr.use_custom_scores) : true,
            ai_draft: wr.ai_draft && typeof wr.ai_draft === "object" ? wr.ai_draft : null,
            created_at: String(wr.created_at || ts),
            updated_at: String(wr.updated_at || ts)
          }));
        await this.putMany("wheel_reviews", wrs);
      }

      const seenMitSlots = new Set();
      if (mode === "merge") {
        const curTasks = await this.getAll("tasks");
        for (const ct of curTasks) {
          const sm = sanitizeMitForImport(ct.mit_date, ct.mit_rank);
          if (sm.mit_date && sm.mit_rank) seenMitSlots.add(`${sm.mit_date}:${sm.mit_rank}`);
        }
      }
      const tasks = tasksIn
        .filter((t) => t && typeof t === "object" && String(t.title || "").trim())
        .map((t, idx) => {
          const tid = String(t.id || uuid());
          const steps = Array.isArray(t.steps)
            ? t.steps
                .filter((s) => s && typeof s === "object" && String(s.title || "").trim())
                .map((s, sIdx) => ({
                  id: String(s.id || uuid()),
                  task_id: tid,
                  title: String(s.title).trim(),
                  completed: Boolean(s.completed),
                  deadline: s.deadline || null,
                  position: Number.isFinite(Number(s.position)) ? Number(s.position) : sIdx,
                  created_at: String(s.created_at || ts)
                }))
            : [];
          const completed = Boolean(t.completed) || t.status === "done";
          const status = completed ? "done" : (t.status === "in_progress" ? "in_progress" : "todo");
          let { mit_date, mit_rank } = sanitizeMitForImport(t.mit_date, t.mit_rank);
          if (mit_date && mit_rank) {
            const slotKey = `${mit_date}:${mit_rank}`;
            if (seenMitSlots.has(slotKey)) {
              mit_date = null;
              mit_rank = null;
            } else {
              seenMitSlots.add(slotKey);
            }
          }
          return {
            id: tid,
            list_id: t.list_id ? String(t.list_id) : null,
            goal_id: t.goal_id ? String(t.goal_id) : null,
            sub_goal_id: t.sub_goal_id ? String(t.sub_goal_id) : null,
            title: String(t.title).trim(),
            status,
            completed,
            completed_at: completed ? (t.completed_at || ts) : null,
            important: Boolean(t.important),
            priority: ["none", "low", "medium", "high"].includes(t.priority) ? t.priority : "none",
            my_day_date: t.my_day_date || null,
            start_date: t.start_date || null,
            end_date: t.end_date || t.due_date || null,
            due_date: t.due_date || t.end_date || null,
            deadline: t.deadline || null,
            remind_at: t.remind_at || null,
            reminders: Array.isArray(t.reminders) && t.reminders.length ? t.reminders : null,
            duration_minutes: t.duration_minutes != null ? Number(t.duration_minutes) : null,
            scheduled_time: t.scheduled_time || null,
            recurrence: t.recurrence && typeof t.recurrence === "object" ? t.recurrence : null,
            mit_date,
            mit_rank,
            note: String(t.note || ""),
            position: Number.isFinite(Number(t.position)) ? Number(t.position) : idx,
            created_at: String(t.created_at || ts),
            updated_at: String(t.updated_at || ts),
            steps
          };
        });
      await this.putMany("tasks", tasks);

      if (payload.coaching_prompts && typeof payload.coaching_prompts === "object" && !Array.isArray(payload.coaching_prompts)) {
        const curCp = mode === "merge" ? (await this.getKV("coaching_prompts", {})) : {};
        await this.setKV("coaching_prompts", sanitizeCoachingPromptsForImport(payload.coaching_prompts, curCp));
      } else if (mode === "replace") {
        await this.setKV("coaching_prompts", {});
      }

      if (viewPrefsIn && typeof viewPrefsIn === "object") {
        const cur = mode === "merge" ? (await this.getKV("view_prefs", {})) : {};
        await this.setKV("view_prefs", { ...cur, ...viewPrefsIn });
      }
      if (viewSettingsIn && typeof viewSettingsIn === "object") {
        const cur = mode === "merge" ? (await this.getKV("view_settings", {})) : {};
        await this.setKV("view_settings", { ...cur, ...viewSettingsIn });
      }

      if (Array.isArray(diaryDaysIn) && diaryDaysIn.length) {
        await this.putMany("diary_days", diaryDaysIn.filter((d) => d && d.date));
      }
      if (Array.isArray(diaryNotesIn) && diaryNotesIn.length) {
        await this.putMany("diary_notes", diaryNotesIn.filter((n) => n && n.id && n.date));
      }
      if (Array.isArray(diaryCustomEmotionsIn)) {
        const cur = mode === "merge" ? (await this.getKV("diary_custom_emotions", [])) : [];
        const map = new Map();
        for (const e of [...cur, ...diaryCustomEmotionsIn]) {
          if (e && e.id) map.set(e.id, e);
        }
        await this.setKV("diary_custom_emotions", Array.from(map.values()));
      }

      return {
        imported_folders: folders.length,
        imported_lists: lists.length,
        imported_tasks: tasks.length,
        imported_goals: goals.length,
        imported_diary_notes: Array.isArray(diaryNotesIn) ? diaryNotesIn.length : 0
      };
    }
  }

  const exported = {
    DB_NAME,
    DB_VERSION,
    DEFAULT_LIFE_AREAS,
    ALLOWED_THEMES,
    ALLOWED_GOAL_STATUSES,
    ALLOWED_FOCUS_TIERS,
    ALLOWED_COACHING_PROMPT_SCOPES,
    StaticIDBStore,
    nowIso,
    uuid,
    dataUrlToBlob,
    extForMime,
    emptyLookback,
    normalizeFocusAreas,
    normalizeAreaResources,
    normalizeLookback,
    yearVisionHasContent,
    formatYearVisionRecord,
    sanitizeMitForImport,
    sanitizeFocusItems,
    sanitizePromptTree,
    sanitizeCoachingPromptsForImport
  };

  if (typeof window !== "undefined") {
    window.PersonalOSStaticIDB = exported;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})();
