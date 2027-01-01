/* Shared by the screen and by the picture / PDF / paper window. */
(function (root) {
  'use strict';
  const FACES = ['16px JNN', '700 16px JNN', '16px ALM', '600 16px Poppins', '700 16px Poppins', '16px Amiri', '16px "Noto Nastaliq Urdu"'];
  // Text that is wider than its bar or its key-dates line is made smaller, never cut.
  root.fitLabels = function (el) {
    el.querySelectorAll('.pl-bar span').forEach(sp => {
      const bar = sp.parentElement; let f = parseFloat(bar.style.fontSize), n = 0;
      while (sp.scrollWidth > bar.clientWidth - 2 && f > 4 && n++ < 14) { f *= 0.9; bar.style.fontSize = f + 'px'; }
    });
    el.querySelectorAll('.pl-nl div').forEach(ln => {
      let f = parseFloat(ln.style.fontSize) || 9, n = 0;
      while (ln.scrollWidth > ln.clientWidth + 1 && f > 4 && n++ < 14) { f *= 0.92; ln.style.fontSize = f + 'px'; }
    });
    // A month with many key dates: the lines move closer until the last one is whole.
    el.querySelectorAll('.pl-nl').forEach(nl => {
      let h = parseFloat(nl.style.lineHeight), n = 0;
      while (nl.scrollHeight > nl.clientHeight && h > 5 && n++ < 30) {
        h *= 0.96; nl.style.lineHeight = h + 'px';
        nl.querySelectorAll('div').forEach(d => { d.style.fontSize = Math.min(parseFloat(d.style.fontSize) || 9, Math.max(4, h / 1.5)) + 'px'; });
      }
    });
  };
  root.loadFaces = () => Promise.all(FACES.map(f => document.fonts.load(f, 'اردو بَ 12 Ab').catch(() => [])));
  root.sheet = async function (o) {
    const s = document.getElementById('s'), css = document.createElement('style');
    css.textContent = root.PlannerRender.CSS; document.head.appendChild(css);
    await root.loadFaces();
    s.innerHTML = o.html;
    s.style.width = o.w + 'px'; s.style.height = o.h + 'px';
    root.fitLabels(s);
    if (o.zoom !== 1) s.style.zoom = o.zoom;
    await Promise.all([...s.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return true;
  };
})(globalThis);
