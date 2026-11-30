// Module: sw.js
// UUIDv7: 01a22e94-4a40-7008-babd-c2f8f1fb623d
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 347d414a9eb17da6a9e68876ac9f89a10e2a829ded33436ff383581005d2926c

const CACHE_NAME = "promptmanager-v4.0.0-cache";

const STATIC_PRECACHE_URLS = [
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
  "./src/audit.js",
  "./src/banner.js",
  "./src/prompt_table.js",
  "./src/workspace.js",
  "./src/variables.js",
  "./src/tokenizer.js",
  "./src/indexeddb_archive.js",
  "./src/broadcast.js",
  "./src/conflict_resolver.js",
  "./src/dlp_scanner.js",
  "./src/test_suite.js",
  "./src/provenance.js",
  "./src/pwa_manager.js",
  "./src/taxonomy_visualizer.js",
  "./src/transpiler.js",
  "./src/linter.js",
  "./src/palette.js",
  "./src/hyperparameters.js",
  "./src/branching.js",
  "./src/changelog_engine.js",
  "./src/eval_exporter.js",
  "./src/topology_graph.js",
  "./src/vector_catalog.js",
  "./src/remote_sync.js",
  "./src/voice.js",
  "./src/crypto_vault.js",
  "./src/transclusion.js",
  "./src/schema_builder.js",
  "./src/compressor.js",
  "./src/editor_syntax.js",
  "./src/webgpu_runner.js",
  "./src/duckdb_engine.js",
  "./src/pqc_signer.js",
  "./src/p2p_collab.js",
  "./src/elo_arena.js",
  "./src/zk_proof.js",
  "./src/webauthn_vault.js",
  "./src/diff_privacy.js",
  "./src/python_sandbox.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(STATIC_PRECACHE_URLS)));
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
      if (cached) return cached;
      return fetch(req).then((netRes) => {
        if (!netRes || netRes.status !== 200 || netRes.type !== "basic") return netRes;
        const toCache = netRes.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, toCache));
        return netRes;
      });
    })
  );
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});