const CACHE_NAME = "local-todo-v100";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./diary.css",
  "./life-canvas.css",
  "./liquid-glass.css",
  "./static-config.js",
  "./static-idb.js",
  "./static-backend.js",
  "./i18n.js",
  "./auth.js",
  "./nlp.js",
  "./myday.js",
  "./app.js",
  "./diary.js",
  "./reviews.js",
  "./life-canvas.js",
  "./tutorial.js",
  "./manifest.json",
  "./icon.svg",
  "./icon.ico",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Never cache non-GET, cross-origin (Firebase/Google Auth), API, or auth handler calls
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/__/auth/") ||
    url.pathname.startsWith("/__/firebase/")
  ) {
    return;
  }

  // Network-first with cache fallback for static shell
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const action = event.action || "open";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.focus();
          client.postMessage({
            type: "REMINDER_NOTIFICATION_ACTION",
            taskId: data.taskId || null,
            action
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        const base = (self.registration && self.registration.scope) || "./";
        const targetUrl = data.taskId ? `${base}?task=${encodeURIComponent(data.taskId)}` : base;
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
