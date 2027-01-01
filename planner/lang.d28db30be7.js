/* Urdu or English: each language has its own page, and this device remembers which one it wants. */
(function (root) {
  'use strict';
  const here = document.documentElement.lang, pub = /(^|\/)p(-en)?\.html$/.test(location.pathname), page = { ur: pub ? 'p.html' : './', en: pub ? 'p-en.html' : 'en.html' };
  const read = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } }, keep = (s, k, v) => { try { s.setItem(k, v); } catch (e) { /* for this visit only */ } };
  // The reminder that arrives while the page is closed reads the language from here.
  const tell = () => { if (root.caches && !pub) caches.open('plang').then(c => c.put('lang', new Response(here))).catch(() => {}); };
  const want = read(localStorage, 'sp-lang'), there = (want === 'en') === /en\.html$/.test(location.pathname);
  if (page[want] && want !== here && !there) { location.replace(page[want] + location.hash); return; }
  // The right address with the other language on it: an older kept copy answered. The newer one takes over in a moment.
  if (page[want] && want !== here && 'serviceWorker' in navigator) {
    let done = false; const again = () => { if (!done) { done = true; location.reload(); } }; navigator.serviceWorker.addEventListener('controllerchange', again); navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
    if (Date.now() - (+read(sessionStorage, 'sp-hop') || 0) > 20000) { keep(sessionStorage, 'sp-hop', Date.now()); setTimeout(again, 4000); } return void (root.plannerLang = () => { keep(localStorage, 'sp-lang', here); });
  }
  tell();
  root.plannerLang = () => { const to = here === 'en' ? 'ur' : 'en'; keep(localStorage, 'sp-lang', to); location.replace(page[to] + location.hash); };
})(globalThis);
