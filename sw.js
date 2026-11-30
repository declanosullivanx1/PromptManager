// Module: sw.js
// UUIDv7: 01a22ecb-38c0-7007-93bf-67a4260bf9a2
// SemVer: 4.0.2
// SHA256: 63daee2927a641f97f273baecdcd3edd8c3e9aab6fa7e76fe2a913562e434770

const CACHE_NAME = "promptmanager-v4.0.2";
const ASSETS = [
  "./",
  "./index.html",
  "./theme-loader.js",
  "./manifest.json",
  "./src/styles.css",
  "./src/main.js",
  "./src/types.js",
  "./src/storage.js",
  "./src/taxonomy.js",
  "./src/uuid.js",
  "./src/diff.js",
  "./src/versioning.js",
  "./src/integrity.js",
  "./src/serialization.js",
  "./src/log_items.js",
  "./src/telemetry.js",
  "./src/banner.js",
  "./src/prompt_table.js",
  "./src/workspace.js",
  "./src/pwa_manager.js",
  "./src/palette.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((k) => (k !== CACHE_NAME ? caches.delete(k) : null)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      caches.open(CACHE_NAME).then(async (c) => {
        const cached = await c.match("./index.html");
        const netPromise = fetch(req).then((res) => {
          if (res && res.status === 200) c.put("./index.html", res.clone());
          return res;
        }).catch(() => cached);
        return cached || netPromise;
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((cached) => {
      return cached || fetch(req).then((res) => {
        if (!res || res.status !== 200 || res.type !== "basic") return res;
        const resClone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, resClone));
        return res;
      });
    })
  );
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});