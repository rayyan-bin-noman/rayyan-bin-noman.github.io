/* Keeps the page, its scripts and its fonts on the device. Planners are not kept here. */
const V = 'd6e886162b', SHELL = 'planner-' + V, FONTS = 'planner-fonts-1', FILES = ["fonts.8188d5103c.css","app.9126598cf5.css","lang.d28db30be7.js","calc.1d3583ad0c.js","cloud.5ea3e0090a.js","merge.dad3b35a80.js","sync.57325a3a34.js","net.f76dabd95e.js","fonts.12ee1f16ca.js","disk.065ef5201a.js","xlsx.2d4d2df67a.js","qr.beb23b81a8.js","app.fa99149646.js","x-core.cd35280ce8.js","x-more.f523fb6f71.js","x-tools.c6023c30a6.js","render.bd6f69cd46.js","presets.2d34700361.js","sheet.04d969a217.js","logic.0333707666.js","presets.en.00c139f531.js","render.en.fa8fb53a10.js","calc.en.d893049fb2.js","app.en.19b37a95c1.js","x-core.en.ea9edbc8af.js","x-more.en.cb42138f5d.js","x-tools.en.c9e1ad866a.js","xlsx.en.2e9db7cb88.js","manifest.webmanifest","icon-192.png"], PAGE = './', EN = 'en.html';
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll([PAGE, EN, ...FILES].map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('planner-') && k !== SHELL && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (/\/fonts\//.test(u.pathname)) { e.respondWith(caches.open(FONTS).then(async c => (await c.match(u.pathname)) || fetch(e.request).then(r => { if (r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(c.put(u.pathname, k).catch(() => {})); } return r; }))); return; }
  // With internet the newest page comes first; a slow line waits four seconds at most.
  if (e.request.mode === 'navigate' && !/\/p(-en)?\.html$/.test(u.pathname)) {
    const page = /\/en\.html$/.test(u.pathname) ? EN : PAGE, kept = () => caches.match(page, { cacheName: SHELL }), net = fetch(new Request(page, { cache: 'no-cache' })).then(r => r.ok ? r : Promise.reject(r));
    e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(async () => (await kept()) || net)); return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
// A reminder: what to show comes sealed inside the notification itself, in Urdu. Where this device reads English, its fixed words are put into English here.
const WORDS = [[/^آج: /, 'Today: '], [/^کل: /, 'Tomorrow: '], [/^پرسوں: /, 'The day after tomorrow: '], [/^(\d+) دن بعد: /, 'In $1 days: '], [/: ایک پروگرام$/, ': 1 programme'], [/: (\d+) پروگرام$/, ': $1 programmes'], [/: کوئی پروگرام نہیں$/, ': no programme'], [/^یاد دہانی چل رہی ہے۔$/, 'Reminders are on.'], [/(^|، )تقریباً (?=\d+:\d\d )/gm, '$1about '], [/(\d+:\d\d) صبح(?=،|$)/gm, '$1 am'], [/(\d+:\d\d) (?:دوپہر|شام|رات)(?=،|$)/gm, '$1 pm'],
  [/^ایک دن باقی/, 'One day left'], [/^1 گھنٹہ(?: (\d+) منٹ)? باقی/, (m, n) => '1 hour' + (n ? ` ${n} minutes` : '') + ' left'], [/^(\d+) گھنٹے(?: (\d+) منٹ)? باقی/, (m, h, n) => h + ' hours' + (n ? ` ${n} minutes` : '') + ' left'], [/^(\d+) منٹ باقی/, '$1 minutes left'], [/، /g, ', ']];
const english = s => WORDS.reduce((t, [a, b]) => t.replace(a, b), s);
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { /* shown without words */ }
  e.waitUntil(caches.match('lang', { cacheName: 'plang' }).then(r => r ? r.text() : 'ur', () => 'ur').then(l => {
    const en = l === 'en', title = d.title || 'سالانہ پلانر', body = d.body || '';
    return self.registration.showNotification(en ? (d.title ? english(title) : 'Yearly Planner') : title, { body: en ? english(body) : body, tag: d.tag || 'planner', icon: 'icon-192.png', badge: 'icon-192.png', lang: l, dir: en ? 'auto' : 'rtl', data: {} });
  }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => { const c = l.find(x => x.url.startsWith(self.registration.scope) && !/\/p(-en)?\.html/.test(x.url)); return c ? c.focus() : self.clients.openWindow('./#day'); })); });
