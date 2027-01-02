(() => {
  "use strict";

  // =========================================================================
  // Personal OS — Cloud Authentication & Real-Time Multi-Device Sync
  // - Zero-build Vanilla JS (dynamically imports official Firebase Web SDK ESM
  //   ONLY when backend reports `auth_enabled: true`).
  // - Local mode (127.0.0.1 / Tailscale): skips Firebase completely, resolves
  //   immediately with zero network overhead.
  // - Cloud mode: Google Sign-In (popup with redirect fallback for mobile PWA),
  //   auto-refreshed Bearer ID Token, synced HttpOnly `__session` cookie,
  //   unique per-tab `X-Client-Id`, and 1-doc `onSnapshot` on
  //   `users/{uid}/meta/sync_state` + `visibilitychange`/`online` fallback.
  // =========================================================================

  const FIREBASE_SDK_VERSION = "11.6.0";
  const TOKEN_REFRESH_INTERVAL_MS = 45 * 60 * 1000; // 45 minutes
  const SESSION_RESYNC_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 hours
  const CLIENT_ID_STORAGE_KEY = "personalOS.clientId";
  const AUTH_HINT_STORAGE_KEY = "personalOS.authHint";
  const EXPECT_REDIRECT_KEY = "personalOS.expectRedirect";

  function hasAuthHint() {
    try {
      return localStorage.getItem(AUTH_HINT_STORAGE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setAuthHint(val) {
    try {
      if (val) localStorage.setItem(AUTH_HINT_STORAGE_KEY, "1");
      else localStorage.removeItem(AUTH_HINT_STORAGE_KEY);
    } catch (_) {}
  }

  function isExpectingRedirect() {
    try {
      return sessionStorage.getItem(EXPECT_REDIRECT_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setExpectingRedirect(val) {
    try {
      if (val) sessionStorage.setItem(EXPECT_REDIRECT_KEY, "1");
      else sessionStorage.removeItem(EXPECT_REDIRECT_KEY);
    } catch (_) {}
  }

  function generateClientId() {
    try {
      const existing = sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
      if (existing && existing.length >= 8) return existing;
    } catch (_) {}
    let id = "";
    try {
      if (window.crypto && typeof window.crypto.randomUUID === "function") {
        id = "tab_" + window.crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      }
    } catch (_) {}
    if (!id) {
      id = "tab_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
    }
    try {
      sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, id);
    } catch (_) {}
    return id;
  }

  const clientId = generateClientId();

  const state = {
    initialized: false,
    initPromise: null,
    authEnabled: false,
    appMode: "local",
    firebaseConfig: null,
    authenticated: false,
    user: null, // { uid, email, name, picture }
    syncStatus: "local", // local | synced | syncing | offline
    lastKnownRevision: null,
    lastSessionSyncAt: 0,
    errorCode: "",
    errorMessage: "",
    busy: false,
    silentVerify: false,
    // Firebase SDK handles (Cloud mode only)
    fbApp: null,
    fbAuth: null,
    fbDb: null,
    fbAuthMod: null,
    fbFsMod: null,
    fbCurrentUser: null,
    unsubAuth: null,
    unsubSync: null,
    refreshTimer: null,
    readyResolvers: [],
    listenersBound: false
  };

  function t(key, fallbackVi, fallbackEn) {
    const I18n = window.TodoI18n;
    if (I18n && typeof I18n.t === "function") {
      const val = I18n.t(key);
      if (val && val !== key) return val;
    }
    const lang = window.TodoI18n ? window.TodoI18n.getLang() : (document.documentElement.lang === "vi" ? "vi" : "en");
    return lang === "en" ? (fallbackEn || fallbackVi || key) : (fallbackVi || key);
  }

  function emit(name, detail = {}) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    } catch (_) {}
  }

  function setSyncStatus(nextStatus) {
    if (state.syncStatus === nextStatus) return;
    state.syncStatus = nextStatus;
    emit("personalos:sync-status", {
      status: nextStatus,
      isCloudMode: state.authEnabled
    });
  }

  function resolveReadyWaiters() {
    if (!state.readyResolvers.length) return;
    const payload = {
      authEnabled: state.authEnabled,
      authenticated: state.authenticated,
      user: state.user
    };
    const list = state.readyResolvers.splice(0, state.readyResolvers.length);
    for (const resolve of list) {
      try {
        resolve(payload);
      } catch (_) {}
    }
  }

  // -------------------------------------------------------------------------
  // Auth Gate Overlay UI Controller (Material 3 / Fluent 2, vi/en)
  // -------------------------------------------------------------------------
  function getGateEls() {
    return {
      overlay: document.getElementById("auth-gate-overlay"),
      title: document.getElementById("auth-gate-title"),
      subtitle: document.getElementById("auth-gate-subtitle"),
      btnSignIn: document.getElementById("btn-auth-google-signin"),
      btnSignInText: document.getElementById("auth-gate-signin-text"),
      statusRow: document.getElementById("auth-gate-status"),
      statusText: document.getElementById("auth-gate-status-text"),
      errorBox: document.getElementById("auth-gate-error"),
      privacyNote: document.getElementById("auth-gate-privacy-note"),
      langBtn: document.getElementById("btn-auth-gate-lang")
    };
  }

  function renderAuthGate() {
    const g = getGateEls();
    if (!g.overlay) return;

    if (!state.authEnabled || state.authenticated || (state.silentVerify && !state.errorMessage)) {
      g.overlay.classList.add("hidden");
      document.body.classList.remove("auth-gate-active");
      return;
    }

    g.overlay.classList.remove("hidden");
    document.body.classList.add("auth-gate-active");

    if (g.title) g.title.textContent = t("authGateTitle", "Personal OS Cloud", "Personal OS Cloud");
    if (g.subtitle) {
      g.subtitle.textContent = t(
        "authGateSubtitle",
        "Đăng nhập bằng tài khoản Google được cấp phép để đồng bộ dữ liệu an toàn trên mọi thiết bị.",
        "Sign in with your authorized Google account to sync securely across all your devices."
      );
    }
    if (g.btnSignInText) {
      g.btnSignInText.textContent = state.busy
        ? t("authGateSigningIn", "Đang đăng nhập...", "Signing in...")
        : t("authGateSignInBtn", "Tiếp tục với Google", "Continue with Google");
    }
    if (g.btnSignIn) {
      g.btnSignIn.disabled = state.busy || state.errorCode === "auth_config_error";
    }
    if (g.statusRow && g.statusText) {
      if (state.busy) {
        g.statusRow.classList.remove("hidden");
        g.statusText.textContent = t("authGateChecking", "Đang xác thực phiên đăng nhập...", "Verifying session...");
      } else {
        g.statusRow.classList.add("hidden");
      }
    }
    if (g.errorBox) {
      if (state.errorMessage) {
        g.errorBox.textContent = state.errorMessage;
        g.errorBox.classList.remove("hidden");
      } else {
        g.errorBox.textContent = "";
        g.errorBox.classList.add("hidden");
      }
    }
    if (g.privacyNote) {
      g.privacyNote.textContent = t(
        "authGatePrivacyNote",
        "Bảo vệ 3 lớp: Firebase Auth + Cloud Run + Firestore Rules khóa cứng 1 tài khoản duy nhất.",
        "3-layer security: Firebase Auth + Cloud Run + Firestore Rules locked to a single owner account."
      );
    }
    if (g.langBtn) {
      const lang = window.TodoI18n ? window.TodoI18n.getLang() : (document.documentElement.lang === "vi" ? "vi" : "en");
      g.langBtn.textContent = lang === "en" ? "VI" : "EN";
    }
  }

  function bindGateUI() {
    if (state.listenersBound) return;
    state.listenersBound = true;

    const g = getGateEls();
    if (g.btnSignIn) {
      g.btnSignIn.addEventListener("click", () => {
        signInWithGoogle();
      });
    }
    if (g.langBtn) {
      g.langBtn.addEventListener("click", () => {
        const I18n = window.TodoI18n;
        if (I18n) {
          const next = I18n.getLang() === "en" ? "vi" : "en";
          I18n.setLang(next);
        } else {
          document.documentElement.lang = document.documentElement.lang === "en" ? "vi" : "en";
        }
        renderAuthGate();
        emit("personalos:lang-changed", { lang: document.documentElement.lang });
      });
    }

    // Re-translate gate if language changes elsewhere
    try {
      new MutationObserver(() => {
        if (state.authEnabled && !state.authenticated) renderAuthGate();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    } catch (_) {}

    // Fallback sync on mobile PWA wake-up & reconnect
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && state.authEnabled && state.authenticated) {
        checkSyncStateFallback();
        maybeResyncSessionCookie();
      }
    });
    window.addEventListener("online", () => {
      if (state.authEnabled && state.authenticated) {
        setSyncStatus("syncing");
        checkSyncStateFallback();
        maybeResyncSessionCookie();
      }
    });
    window.addEventListener("offline", () => {
      if (state.authEnabled) {
        setSyncStatus("offline");
      }
    });
  }

  // -------------------------------------------------------------------------
  // Firebase Web SDK (Lazy ESM Load — Cloud Mode Only)
  // -------------------------------------------------------------------------
  async function loadFirebaseSdk(config) {
    if (state.fbApp && state.fbAuth && state.fbDb) return;
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`)
    ]);
    state.fbAuthMod = authMod;
    state.fbFsMod = fsMod;
    state.fbApp = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(config);
    state.fbAuth = authMod.getAuth(state.fbApp);
    state.fbDb = fsMod.getFirestore(state.fbApp);
  }

  function isStandaloneMobilePWA() {
    const ua = navigator.userAgent || "";
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone = Boolean(
      window.navigator.standalone ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
    return isIOS && isStandalone;
  }

  // -------------------------------------------------------------------------
  // Session Cookie Sync & Token Refresh
  // -------------------------------------------------------------------------
  async function syncServerSession(idToken) {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`,
        "X-Client-Id": clientId
      },
      body: JSON.stringify({})
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `HTTP ${res.status}`);
      err.status = res.status;
      err.code = (data && data.code) || "";
      throw err;
    }
    state.lastSessionSyncAt = Date.now();
    return data;
  }

  async function maybeResyncSessionCookie() {
    if (!state.authEnabled || !state.fbCurrentUser) return;
    if (Date.now() - state.lastSessionSyncAt < SESSION_RESYNC_INTERVAL_MS) return;
    try {
      const token = await state.fbCurrentUser.getIdToken(false);
      await syncServerSession(token);
    } catch (_) {}
  }

  function startTokenRefreshLoop() {
    stopTokenRefreshLoop();
    state.refreshTimer = setInterval(async () => {
      if (!state.authEnabled || !state.fbCurrentUser || !state.authenticated) return;
      try {
        const freshToken = await state.fbCurrentUser.getIdToken(true);
        await syncServerSession(freshToken);
      } catch (err) {
        if (err && (err.status === 401 || err.status === 403)) {
          await handleUnauthorized(err.status, { code: err.code, error: err.message });
        }
      }
    }, TOKEN_REFRESH_INTERVAL_MS);
  }

  function stopTokenRefreshLoop() {
    if (state.refreshTimer) {
      clearInterval(state.refreshTimer);
      state.refreshTimer = null;
    }
  }

  // -------------------------------------------------------------------------
  // 1-Document Realtime Sync Listener (`users/{uid}/meta/sync_state`)
  // -------------------------------------------------------------------------
  function stopSyncListener() {
    if (typeof state.unsubSync === "function") {
      try {
        state.unsubSync();
      } catch (_) {}
      state.unsubSync = null;
    }
  }

  function handleSyncSnapshotData(data, source) {
    if (!data || typeof data !== "object") return;
    const rev = Number(data.revision || 0);
    const lastCid = String(data.last_client_id || "");
    const domain = String(data.domain || "");
    const updatedAt = String(data.updated_at || "");

    if (state.lastKnownRevision === null) {
      state.lastKnownRevision = rev;
      setSyncStatus("synced");
      return;
    }

    if (rev > state.lastKnownRevision) {
      state.lastKnownRevision = rev;
      if (lastCid && lastCid === clientId) {
        setSyncStatus("synced");
        return;
      }
      setSyncStatus("syncing");
      emit("personalos:remote-sync", {
        revision: rev,
        domain,
        updated_at: updatedAt,
        last_client_id: lastCid,
        source
      });
    } else {
      setSyncStatus("synced");
    }
  }

  function startSyncListener(uid) {
    stopSyncListener();
    if (!state.fbDb || !state.fbFsMod || !uid) return;
    try {
      const ref = state.fbFsMod.doc(state.fbDb, "users", uid, "meta", "sync_state");
      state.unsubSync = state.fbFsMod.onSnapshot(
        ref,
        (snap) => {
          if (snap && snap.exists()) {
            handleSyncSnapshotData(snap.data(), "snapshot");
          } else {
            setSyncStatus("synced");
          }
        },
        () => {
          // Network or transient error: fall back to visibilitychange polling
          setSyncStatus(navigator.onLine ? "synced" : "offline");
        }
      );
    } catch (_) {
      setSyncStatus("synced");
    }
  }

  async function checkSyncStateFallback() {
    if (!state.authEnabled || !state.authenticated) return;
    try {
      const res = await authenticatedFetch("/api/sync-state", { method: "GET" });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data) {
        handleSyncSnapshotData(data, "visibility_fallback");
      }
    } catch (_) {
      if (!navigator.onLine) setSyncStatus("offline");
    }
  }

  // -------------------------------------------------------------------------
  // Auth Lifecycle Handlers
  // -------------------------------------------------------------------------
  async function handleSignedInUser(fbUser) {
    const isSameSignedInUser = Boolean(
      state.authenticated && state.user && fbUser && state.user.uid === fbUser.uid
    );
    state.fbCurrentUser = fbUser;
    if (!isSameSignedInUser) {
      state.busy = true;
      state.errorCode = "";
      state.errorMessage = "";
      renderAuthGate();
    }

    try {
      const idToken = await fbUser.getIdToken();
      const sessionRes = await syncServerSession(idToken);
      const serverUser = (sessionRes && sessionRes.user) || {};
      state.user = {
        uid: serverUser.uid || fbUser.uid,
        email: serverUser.email || fbUser.email || "",
        name: serverUser.name || fbUser.displayName || "",
        picture: serverUser.picture || fbUser.photoURL || ""
      };
      const wasAuthed = state.authenticated;
      state.authenticated = true;
      state.busy = false;
      state.silentVerify = false;
      setAuthHint(true);
      if (!isSameSignedInUser) {
        setSyncStatus("synced");
        renderAuthGate();
        startTokenRefreshLoop();
        startSyncListener(state.user.uid);
        resolveReadyWaiters();
      }
      if (!wasAuthed) {
        emit("personalos:auth-changed", {
          authenticated: true,
          user: state.user
        });
      }
    } catch (err) {
      state.busy = false;
      state.silentVerify = false;
      state.authenticated = false;
      state.user = null;
      setAuthHint(false);
      stopSyncListener();
      stopTokenRefreshLoop();

      // Unauthorized Google account -> force signOut immediately
      if (err && err.status === 403) {
        state.errorCode = err.code || "unauthorized_account";
        state.errorMessage = t(
          "authGateUnauthorized",
          "Tài khoản Google này không được phép truy cập. Vui lòng đăng nhập đúng tài khoản chủ sở hữu.",
          "This Google account is not authorized. Please sign in with the owner account."
        );
        try {
          if (state.fbAuthMod && state.fbAuth) {
            await state.fbAuthMod.signOut(state.fbAuth);
          }
        } catch (_) {}
      } else {
        state.errorCode = (err && err.code) || "auth_error";
        state.errorMessage = (err && err.message) || t(
          "authGateSessionExpired",
          "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
          "Your session has expired. Please sign in again."
        );
      }
      renderAuthGate();
      emit("personalos:auth-changed", { authenticated: false, user: null });
    }
  }

  function handleSignedOutState(reasonCode = "", reasonMsg = "") {
    const wasAuthed = state.authenticated;
    state.fbCurrentUser = null;
    state.authenticated = false;
    state.user = null;
    state.busy = false;
    state.silentVerify = false;
    state.lastKnownRevision = null;
    setAuthHint(false);
    stopSyncListener();
    stopTokenRefreshLoop();
    if (reasonCode) state.errorCode = reasonCode;
    if (reasonMsg) state.errorMessage = reasonMsg;
    renderAuthGate();
    if (wasAuthed) {
      emit("personalos:auth-changed", { authenticated: false, user: null });
    }
  }

  async function signInWithGoogle() {
    if (!state.authEnabled || !state.fbAuth || !state.fbAuthMod) return;
    state.busy = true;
    state.errorCode = "";
    state.errorMessage = "";
    renderAuthGate();

    const provider = new state.fbAuthMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      if (isStandaloneMobilePWA()) {
        setExpectingRedirect(true);
        await state.fbAuthMod.signInWithRedirect(state.fbAuth, provider);
        return;
      }
      await state.fbAuthMod.signInWithPopup(state.fbAuth, provider);
    } catch (err) {
      const code = (err && err.code) || "";
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        try {
          setExpectingRedirect(true);
          await state.fbAuthMod.signInWithRedirect(state.fbAuth, provider);
          return;
        } catch (redirErr) {
          state.busy = false;
          state.errorCode = redirErr.code || "redirect_failed";
          state.errorMessage = redirErr.message || t(
            "authGatePopupBlocked",
            "Trình duyệt đã chặn cửa sổ đăng nhập. Vui lòng cho phép popup và thử lại.",
            "Sign-in popup was blocked. Please allow popups and try again."
          );
          renderAuthGate();
          return;
        }
      }
      state.busy = false;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        state.errorCode = "";
        state.errorMessage = "";
      } else {
        state.errorCode = code || "signin_failed";
        state.errorMessage = (err && err.message) || "Google Sign-In failed.";
      }
      renderAuthGate();
    }
  }

  async function signOut(options = {}) {
    if (!state.authEnabled) return;
    const revoke = Boolean(options && options.revoke);
    const headers = {
      "Content-Type": "application/json",
      "X-Client-Id": clientId
    };
    if (revoke && state.fbCurrentUser) {
      try {
        const tok = await state.fbCurrentUser.getIdToken();
        headers["Authorization"] = `Bearer ${tok}`;
      } catch (_) {}
    }
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify({ revoke })
      });
    } catch (_) {}

    stopSyncListener();
    stopTokenRefreshLoop();
    try {
      if (state.fbAuthMod && state.fbAuth) {
        await state.fbAuthMod.signOut(state.fbAuth);
      }
    } catch (_) {}
    handleSignedOutState("", "");
  }

  async function handleUnauthorized(status, errPayload = {}) {
    if (!state.authEnabled) return;
    const code = String((errPayload && errPayload.code) || "");
    if (status === 403 || code === "unauthorized_account" || code === "email_unverified") {
      try {
        if (state.fbAuthMod && state.fbAuth) {
          await state.fbAuthMod.signOut(state.fbAuth);
        }
      } catch (_) {}
      handleSignedOutState(
        "unauthorized_account",
        t(
          "authGateUnauthorized",
          "Tài khoản Google này không được phép truy cập. Vui lòng đăng nhập đúng tài khoản chủ sở hữu.",
          "This Google account is not authorized. Please sign in with the owner account."
        )
      );
      return;
    }
    if (status === 401) {
      handleSignedOutState(
        "session_expired",
        t(
          "authGateSessionExpired",
          "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
          "Your session has expired. Please sign in again."
        )
      );
    }
  }

  // -------------------------------------------------------------------------
  // Public API Helpers (Bearer Token + X-Client-Id + Auto Retry on 401)
  // -------------------------------------------------------------------------
  async function getIdToken(forceRefresh = false) {
    if (!state.authEnabled) return null;
    if (!state.fbCurrentUser) return null;
    try {
      return await state.fbCurrentUser.getIdToken(Boolean(forceRefresh));
    } catch (_) {
      return null;
    }
  }

  async function getAuthHeaders(extraHeaders = {}, forceRefresh = false) {
    const out = { ...(extraHeaders || {}), "X-Client-Id": clientId };
    if (state.authEnabled) {
      const tok = await getIdToken(forceRefresh);
      if (tok) {
        out["Authorization"] = `Bearer ${tok}`;
      }
    }
    return out;
  }

  async function authenticatedFetch(url, options = {}) {
    const reqOpts = { ...options, credentials: "same-origin" };
    reqOpts.headers = await getAuthHeaders(options.headers || {}, false);

    let res = await fetch(url, reqOpts);

    // On 401 in Cloud mode, try 1 forced token refresh + retry
    if (res.status === 401 && state.authEnabled && state.fbCurrentUser) {
      const refreshedToken = await getIdToken(true);
      if (refreshedToken) {
        syncServerSession(refreshedToken).catch(() => {});
        const retryOpts = {
          ...options,
          credentials: "same-origin",
          headers: {
            ...(options.headers || {}),
            "X-Client-Id": clientId,
            "Authorization": `Bearer ${refreshedToken}`
          }
        };
        res = await fetch(url, retryOpts);
      }
    }

    if ((res.status === 401 || res.status === 403) && state.authEnabled) {
      let errData = null;
      try {
        errData = await res.clone().json();
      } catch (_) {}
      const code = errData && errData.code ? String(errData.code) : "";
      // Only trigger auth gate for auth errors (not feature-level 403 like Secret Manager lock)
      const authCodes = new Set([
        "auth_required",
        "invalid_token",
        "token_expired",
        "token_revoked",
        "invalid_auth_header",
        "csrf_bearer_required",
        "unauthorized_account",
        "unauthorized_provider",
        "email_unverified",
        "user_disabled"
      ]);
      if (res.status === 401 || authCodes.has(code)) {
        await handleUnauthorized(res.status, errData || {});
      }
    }

    return res;
  }

  // -------------------------------------------------------------------------
  // -------------------------------------------------------------------------
  // Ephemeral Cloud Demo Banner (Rendered ONLY when app_mode === "demo")
  // -------------------------------------------------------------------------
  function mountDemoBanner(ttlSeconds) {
    if (document.getElementById("demo-mode-banner")) return;
    const mins = Math.max(1, Math.round((Number(ttlSeconds) || 1800) / 60));
    const isEn = window.TodoI18n ? window.TodoI18n.getLang() === "en" : (document.documentElement.lang !== "vi");

    const style = document.createElement("style");
    style.id = "demo-mode-banner-style";
    style.textContent = [
      "#demo-mode-banner{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9500;",
      "display:inline-flex;align-items:center;gap:8px;padding:5px 10px 5px 12px;border-radius:999px;",
      "background:rgba(255,248,230,0.92);color:#5c3d00;border:1px solid rgba(196,134,0,0.35);",
      "box-shadow:0 4px 16px rgba(0,0,0,0.12);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);",
      "font:500 12px/1.3 'Segoe UI',system-ui,-apple-system,sans-serif;max-width:calc(100vw - 24px);white-space:nowrap;}",
      "@media (prefers-color-scheme:dark){#demo-mode-banner{background:rgba(48,38,16,0.92);color:#ffd98a;border-color:rgba(255,196,61,0.35);}}",
      ":root[data-theme='dark'] #demo-mode-banner{background:rgba(48,38,16,0.92);color:#ffd98a;border-color:rgba(255,196,61,0.35);}",
      "#demo-mode-banner .demo-banner-text{overflow:hidden;text-overflow:ellipsis;}",
      "#demo-mode-banner .demo-banner-btn{appearance:none;border:1px solid rgba(196,134,0,0.45);background:rgba(255,255,255,0.75);",
      "color:#5c3d00;border-radius:999px;padding:3px 9px;font:600 11.5px/1.2 inherit;cursor:pointer;}",
      ":root[data-theme='dark'] #demo-mode-banner .demo-banner-btn{background:rgba(255,196,61,0.16);color:#ffe2a6;border-color:rgba(255,196,61,0.4);}",
      "#demo-mode-banner .demo-banner-btn:hover{filter:brightness(0.95);}",
      "#demo-mode-banner .demo-banner-close{appearance:none;border:none;background:transparent;color:inherit;opacity:0.7;",
      "cursor:pointer;font-size:14px;line-height:1;padding:2px 4px;border-radius:50%;}",
      "#demo-mode-banner .demo-banner-close:hover{opacity:1;}"
    ].join("");
    document.head.appendChild(style);

    const banner = document.createElement("div");
    banner.id = "demo-mode-banner";
    banner.setAttribute("role", "status");

    const text = document.createElement("span");
    text.className = "demo-banner-text";
    text.textContent = isEn
      ? `Demo mode — data resets after ${mins}m idle`
      : `Bản Demo — dữ liệu tự xoá sau ${mins} phút không hoạt động`;

    const tourBtn = document.createElement("button");
    tourBtn.type = "button";
    tourBtn.className = "demo-banner-btn";
    tourBtn.textContent = isEn ? "? Tour" : "? Hướng dẫn";
    tourBtn.addEventListener("click", () => {
      if (window.PersonalOSTutorial && typeof window.PersonalOSTutorial.start === "function") {
        window.PersonalOSTutorial.start({ startStep: 0 });
      }
    });

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "demo-banner-btn";
    resetBtn.textContent = isEn ? "Reset" : "Đặt lại";
    resetBtn.addEventListener("click", async () => {
      resetBtn.disabled = true;
      resetBtn.textContent = isEn ? "Resetting..." : "Đang đặt lại...";
      try {
        if (window.PersonalOSTutorial && typeof window.PersonalOSTutorial.resetSeen === "function") {
          window.PersonalOSTutorial.resetSeen();
        }
        await fetch("/api/demo/reset", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store"
        });
      } catch (_) {}
      window.location.reload();
    });

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "demo-banner-close";
    closeBtn.setAttribute("aria-label", isEn ? "Dismiss" : "Ẩn");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => {
      banner.remove();
    });

    banner.appendChild(text);
    banner.appendChild(tourBtn);
    banner.appendChild(resetBtn);
    banner.appendChild(closeBtn);
    document.body.appendChild(banner);

    setTimeout(() => {
      if (window.PersonalOSTutorial && typeof window.PersonalOSTutorial.maybeAutoStart === "function") {
        window.PersonalOSTutorial.maybeAutoStart();
      }
    }, 300);
  }

  // Main Initialization
  // -------------------------------------------------------------------------
  async function init() {
    if (state.initPromise) return state.initPromise;
    state.initPromise = (async () => {
      bindGateUI();
      let cfg = null;
      try {
        const res = await fetch("/api/auth/config", {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin"
        });
        if (res.ok) {
          cfg = await res.json();
        }
      } catch (_) {
        cfg = null;
      }

      if (!cfg || !cfg.auth_enabled) {
        state.initialized = true;
        state.authEnabled = false;
        const isStatic = Boolean(
          (cfg && cfg.app_mode === "static") ||
          (window.PersonalOSStatic && typeof window.PersonalOSStatic.isActive === "function" && window.PersonalOSStatic.isActive())
        );
        state.appMode = isStatic ? "static" : (cfg && cfg.app_mode === "demo" ? "demo" : "local");
        if (isStatic && document.body) {
          document.body.classList.add("static-mode");
        }
        state.authenticated = true;
        state.syncStatus = "local";
        renderAuthGate();
        if (state.appMode === "demo") {
          mountDemoBanner(cfg && cfg.demo_ttl_seconds);
        } else if (state.appMode === "static") {
          setTimeout(() => {
            if (window.PersonalOSTutorial && typeof window.PersonalOSTutorial.maybeAutoStart === "function") {
              window.PersonalOSTutorial.maybeAutoStart();
            }
          }, 400);
        }
        resolveReadyWaiters();
        return { authEnabled: false, authenticated: true, user: null };
      }

      const expectingRedirect = isExpectingRedirect();
      state.authEnabled = true;
      state.appMode = "cloud";
      state.firebaseConfig = cfg.firebase || {};
      state.busy = true;
      state.silentVerify = hasAuthHint() && !expectingRedirect;
      if (state.silentVerify) {
        setSyncStatus("syncing");
      }
      renderAuthGate();

      if (!state.firebaseConfig.apiKey || !state.firebaseConfig.projectId) {
        state.initialized = true;
        state.busy = false;
        state.silentVerify = false;
        state.errorCode = "auth_config_error";
        state.errorMessage = t(
          "authGateConfigError",
          "Thiếu cấu hình Firebase Web SDK trên máy chủ Cloud.",
          "Firebase Web SDK configuration is missing on the Cloud server."
        );
        renderAuthGate();
        return { authEnabled: true, authenticated: false, user: null };
      }

      try {
        await loadFirebaseSdk(state.firebaseConfig);
        // Only check redirect result when returning from an explicit signInWithRedirect
        if (expectingRedirect) {
          setExpectingRedirect(false);
          try {
            await state.fbAuthMod.getRedirectResult(state.fbAuth);
          } catch (redirErr) {
            if (redirErr && redirErr.code && redirErr.code !== "auth/no-auth-event") {
              state.silentVerify = false;
              state.errorCode = redirErr.code;
              state.errorMessage = redirErr.message || "";
            }
          }
        }

        await new Promise((resolveInitialAuth) => {
          let settled = false;
          state.unsubAuth = state.fbAuthMod.onIdTokenChanged(state.fbAuth, async (fbUser) => {
            if (fbUser) {
              await handleSignedInUser(fbUser);
            } else {
              handleSignedOutState();
            }
            if (!settled) {
              settled = true;
              resolveInitialAuth();
            }
          });
        });
      } catch (err) {
        state.busy = false;
        state.errorCode = "sdk_load_error";
        state.errorMessage = (err && err.message) || "Failed to initialize Firebase Authentication.";
        renderAuthGate();
      }

      state.initialized = true;
      return {
        authEnabled: state.authEnabled,
        authenticated: state.authenticated,
        user: state.user
      };
    })();
    return state.initPromise;
  }

  function waitUntilReady() {
    if (state.initialized && (!state.authEnabled || state.authenticated)) {
      return Promise.resolve({
        authEnabled: state.authEnabled,
        authenticated: state.authenticated,
        user: state.user
      });
    }
    return new Promise((resolve) => {
      state.readyResolvers.push(resolve);
    });
  }

  window.PersonalOSAuth = {
    init,
    waitUntilReady,
    isCloudMode: () => Boolean(state.authEnabled),
    isStaticMode: () => state.appMode === "static",
    getAppMode: () => state.appMode,
    isAuthenticated: () => Boolean(state.authenticated),
    getUser: () => state.user,
    getClientId: () => clientId,
    getSyncStatus: () => state.syncStatus,
    setSyncStatus,
    getIdToken,
    getAuthHeaders,
    authenticatedFetch,
    signInWithGoogle,
    signOut,
    handleUnauthorized,
    checkSyncStateFallback
  };
})();
