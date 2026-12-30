/* Keeps the last page and list on the device, so the library opens without internet.
   With internet the newest page always comes first; a slow line waits four seconds at most. */
const STORE = "qak-library-1", PAGE = "./";
self.addEventListener("install", (e) => e.waitUntil(caches.open(STORE).then((c) => c.addAll([PAGE, "data.json", "manifest.webmanifest", "icon-192.png"])).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("qak-library-") && k !== STORE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === "navigate" ? PAGE : u.origin + u.pathname;
  const net = fetch(e.request.mode === "navigate" ? new Request(PAGE, { cache: "no-cache" }) : e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(STORE).then((c) => c.put(key, copy))); }
    return r;
  });
  const kept = () => caches.open(STORE).then((c) => c.match(key));
  e.respondWith(Promise.race([net, new Promise((ok) => setTimeout(ok, 4000))]).catch(() => null).then(async (r) => (r && r.ok ? r : (await kept()) || net)));
});
