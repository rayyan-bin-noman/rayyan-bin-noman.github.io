/* Keeps the page, its scripts and its fonts on the device. Planners are not kept here. */
const V = 'b5ab180fcd', SHELL = 'planner-' + V, FONTS = 'planner-fonts-1', FILES = ["fonts.8c1045f63a.css","app.235b3537f7.css","calc.1d3583ad0c.js","cloud.4f0e9acd01.js","merge.dad3b35a80.js","sync.57325a3a34.js","net.f76dabd95e.js","fonts.12ee1f16ca.js","disk.065ef5201a.js","xlsx.2d4d2df67a.js","qr.beb23b81a8.js","app.d8770952f6.js","x-core.fa0ac931ee.js","x-more.f2dcaa77f0.js","x-tools.c6023c30a6.js","render.30379c7333.js","presets.2d34700361.js","sheet.04d969a217.js","logic.82d6c94930.js","manifest.webmanifest","icon-192.png"], PAGE = './';
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll([PAGE, ...FILES].map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('planner-') && k !== SHELL && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (/\/fonts\//.test(u.pathname)) { e.respondWith(caches.open(FONTS).then(async c => (await c.match(u.pathname)) || fetch(e.request).then(r => { if (r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(c.put(u.pathname, k).catch(() => {})); } return r; }))); return; }
  // With internet the newest page comes first; a slow line waits four seconds at most.
  if (e.request.mode === 'navigate' && !/p\.html$/.test(u.pathname)) {
    const kept = () => caches.match(PAGE, { cacheName: SHELL }), net = fetch(new Request(PAGE, { cache: 'no-cache' })).then(r => r.ok ? r : Promise.reject(r));
    e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(async () => (await kept()) || net)); return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
// A reminder: what to show comes sealed inside the notification itself.
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch (x) { /* shown without words */ } e.waitUntil(self.registration.showNotification(d.title || 'سالانہ پلانر', { body: d.body || '', tag: d.tag || 'planner', icon: 'icon-192.png', badge: 'icon-192.png', lang: 'ur', dir: 'rtl', data: {} })); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => { const c = l.find(x => x.url.startsWith(self.registration.scope) && !/p\.html/.test(x.url)); return c ? c.focus() : self.clients.openWindow('./#day'); })); });
