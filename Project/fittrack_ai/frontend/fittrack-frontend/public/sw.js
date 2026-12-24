/*
 * AnCai service worker.
 *
 * Rules (do not relax without reviewing deploy behaviour):
 *  - /api/* and every non-GET or cross-origin request is never intercepted or cached.
 *  - Navigations are network-first; the last good HTML is only an offline fallback,
 *    so a new deploy is served as soon as the network answers.
 *  - Push payloads come from our backend; a click only opens paths of this site.
 *  - Only content-hashed /assets/* files are cached (cache-first, immutable).
 */
const VERSION = "v2";
const ASSET_CACHE = `ancai-assets-${VERSION}`;
const SHELL_CACHE = `ancai-shell-${VERSION}`;
const SHELL_KEY = "/__ancai-shell__";
const MAX_ASSETS = 150;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([ASSET_CACHE, SHELL_CACHE]);
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith("ancai-") && !keep.has(name)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

function isHashedAsset(url) {
  return url.pathname.startsWith("/assets/");
}

async function trimAssets() {
  const cache = await caches.open(ASSET_CACHE);
  const keys = await cache.keys();
  for (let index = 0; index < keys.length - MAX_ASSETS; index++) await cache.delete(keys[index]);
}

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic" && (response.headers.get("content-type") || "").includes("text/html")) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(SHELL_KEY, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(SHELL_KEY, { cacheName: SHELL_CACHE });
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  // A file missing during a deploy can come back as the HTML shell; keeping it would break that page for good.
  const html = (response.headers.get("content-type") || "").includes("text/html");
  if (response.ok && response.type === "basic" && !html) {
    await cache.put(request, response.clone());
    trimAssets();
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }
  if (isHashedAsset(url)) {
    event.respondWith(cacheFirstAsset(request));
  }
  // Everything else (manifest, icons, sw.js, branding) goes straight to the network.
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    /* Browsers require a visible notification for every push, so fall back to a generic one. */
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "AnCai", {
      body: data.body || "Bạn có thông báo mới.",
      icon: "/pwa/icon-192.png",
      tag: data.tag,
      lang: "vi",
      data: { url: data.url },
    }),
  );
});

function safePath(value) {
  try {
    const url = new URL(typeof value === "string" ? value : "/", self.location.origin);
    return url.origin === self.location.origin ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = safePath(event.notification.data && event.notification.data.url);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // The page navigates itself (see AppLayout), so unsaved input elsewhere in the app is not reloaded away.
      const open = windows.find((client) => client.focused) || windows[0];
      if (open) {
        open.postMessage({ type: "ancai-open", path });
        await open.focus();
      } else {
        await self.clients.openWindow(path);
      }
    })(),
  );
});
