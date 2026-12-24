// Daily Desk service worker: caches the app so it opens instantly and offline.
// Works from any sub-folder (GitHub Pages). Never caches calls to the
// Apps Script backend: your mail and calendar data are fetched fresh.
const CACHE = "daily-desk-v2";
const SCOPE = new URL(self.registration.scope).pathname; // e.g. "/daily-desk/"
const SHELL = [SCOPE, `${SCOPE}manifest.webmanifest`, `${SCOPE}icons/icon.svg`];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const put = (req, res) => {
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
};

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(SCOPE)) return;
  // Build assets and icons never change for a given URL: cache first.
  if (url.pathname.includes("/_next/static/") || url.pathname.includes("/icons/")) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => put(e.request, res))));
    return;
  }
  // Pages and route data: network first, cached copy when offline.
  e.respondWith(
    fetch(e.request)
      .then((res) => put(e.request, res))
      .catch(() => caches.match(e.request).then((r) => r || caches.match(SCOPE))),
  );
});
