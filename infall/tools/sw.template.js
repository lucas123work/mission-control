/* sw.js: made by tools/build.mjs. Keeps a copy of the whole app, so it opens with no signal. */
const NAME = "infall-__HASH__", FILES = __FILES__;
self.addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("infall-") && x !== NAME).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;      // weather goes straight out, and is never kept
  e.respondWith(caches.open(NAME).then(c => c.match(e.request.mode === "navigate" && !/\.html$/.test(u.pathname) ? "index.html" : e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
self.addEventListener("notificationclick", e => { e.notification.close(); const go = (e.notification.data || {}).go || "now"; e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => { if (l[0]) { l[0].postMessage({ go }); return l[0].focus(); } return self.clients.openWindow("./index.html#" + go); })); });
