/* Jameel Noori Nastaleeq is a large font. A small copy with the common words comes with the page, and the whole font follows once and stays on the device. */
(function (root) {
  'use strict';
  const whole = new FontFace('JNN', 'url("fonts/jnn-full.woff2") format("woff2")');
  let go; root.fullFont = new Promise((res, rej) => { go = () => { go = () => {}; whole.load().then(f => { document.fonts.add(f); res(); }, rej); }; });
  root.fullFont.catch(() => {});
  const near = ['16px JNN', '16px ALM', '600 16px Poppins', '700 16px Poppins'];
  let first = true;
  // The first call, when the page opens, takes the small copy. Later calls (picture, PDF, paper) wait for the whole font.
  root.loadFaces = async () => {
    await Promise.all(near.map(f => document.fonts.load(f, 'اردو بَ 12 Ab').catch(() => [])));
    if (first) { first = false; setTimeout(() => go(), 300); return; }
    go(); await Promise.race([root.fullFont.catch(() => {}), new Promise(r => setTimeout(r, 90000))]);
  };
})(globalThis);
