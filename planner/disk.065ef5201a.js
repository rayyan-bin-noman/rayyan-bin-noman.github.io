/* Files, pictures, PDF and paper in a browser. The Windows program does the same things through its own shell. */
(function (root) {
  'use strict';
  const R = root.PlannerRender, $ = i => document.getElementById(i);
  const fileName = n => String(n).replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').trim().slice(0, 120) || 'planner';
  function give(blob, name) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = fileName(name); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return { name: a.download }; }
  const open = () => new Promise((res, rej) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,.txt,application/json,text/plain'; i.style.display = 'none'; document.body.appendChild(i);
    i.onchange = () => { const f = i.files[0]; i.remove(); if (!f) return res(null); if (f.size > 50e6) return rej(new Error('too large')); f.text().then(res, rej); };
    i.oncancel = () => { i.remove(); res(null); }; i.click();
  });

  // ---------- the sheet, drawn again on a canvas ----------
  // Border widths as written in the style: a screen shows 0.5px as a whole pixel, a picture at three times the size can show it as it is.
  let rules = null;
  function wide(el) {
    if (!rules) { rules = []; const add = l => { for (const r of l) if (r.selectorText && /border/.test(r.cssText)) rules.push(r); }; add($('plcss').sheet.cssRules); rules = rules.map((r, i) => [r, (r.selectorText.match(/\./g) || []).length * 1000 + i]).sort((a, b) => a[1] - b[1]).map(x => x[0]); }
    const o = { Top: null, Right: null, Bottom: null, Left: null };
    for (const st of [...rules.filter(r => el.matches(r.selectorText)).map(r => r.style), el.style]) for (const s in o) { const v = st['border' + s + 'Width']; if (v) o[s] = parseFloat(v) || 0; }
    return o;
  }
  const seen = c => c && c !== 'transparent' && !/^rgba\([^)]*,\s*0\)$/.test(c);
  function paint(box, w, h, k) {
    const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const g = cv.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.scale(k, k);
    const at = box.getBoundingClientRect(), snap = v => Math.round(v * k) / k, cache = new Map();
    const round = (x, y, a, b, r) => { g.beginPath(); if (r > 0.01) g.roundRect(x, y, a, b, Math.min(r, a / 2, b / 2)); else g.rect(x, y, a, b); };
    const range = document.createRange();
    function text(node, cs, alpha) {
      const s = node.data; if (!s.trim()) return;
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.font = font; g.fillStyle = cs.color; g.globalAlpha = alpha; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = cs.direction;
      if (!cache.has(font)) { const m = g.measureText('ا'); cache.set(font, [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent]); }
      const [up, down] = cache.get(font), re = /\S+/g; let m;
      while ((m = re.exec(s))) {                                            // word by word, each where the page put it
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length); const rs = range.getClientRects(); if (!rs.length) continue;
        let l = Infinity, t = Infinity, b = -Infinity; for (const r of rs) { l = Math.min(l, r.left); t = Math.min(t, r.top); b = Math.max(b, r.bottom); }
        g.fillText(m[0], l - at.left, (t + b) / 2 - at.top + (up - down) / 2);
      }
    }
    function walk(el, alpha) {
      const cs = getComputedStyle(el); if (cs.display === 'none') return; alpha *= +cs.opacity;
      const r = el.getBoundingClientRect(), x = r.left - at.left, y = r.top - at.top, rad = parseFloat(cs.borderTopLeftRadius) * (cs.borderTopLeftRadius.endsWith('%') ? r.width / 100 : 1) || 0;
      g.globalAlpha = alpha;
      const X = snap(x), Y = snap(y), W = snap(x + r.width) - X, H = snap(y + r.height) - Y, clip = cs.overflow === 'hidden' && el !== box;
      if (r.width && r.height) {
        const ring = /^(rgba?\([^)]*\)|#\w+) 0px 0px 0px ([\d.]+)px$/.exec(cs.boxShadow); if (ring) { g.fillStyle = ring[1]; const n = +ring[2]; round(x - n, y - n, r.width + 2 * n, r.height + 2 * n, rad + n); g.fill(); }
        if (seen(cs.backgroundColor)) { g.fillStyle = cs.backgroundColor; if (rad) round(x, y, r.width, r.height, rad); else round(X, Y, W, H, 0); g.fill(); }
        if (el.classList.contains('pl-x')) { g.strokeStyle = '#555'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.width, y + r.height); g.moveTo(x + r.width, y); g.lineTo(x, y + r.height); g.stroke(); }
        if (el.tagName === 'IMG' && el.naturalWidth) { const q = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight), a = el.naturalWidth * q, b = el.naturalHeight * q; g.imageSmoothingQuality = 'high'; g.drawImage(el, x + (r.width - a) / 2, y + (r.height - b) / 2, a, b); }
      }
      const edge = () => {
        g.globalAlpha = alpha; const bw = ['Top', 'Right', 'Bottom', 'Left'].filter(s => cs['border' + s + 'Style'] !== 'none'); if (!bw.length) return;
        const o = wide(el), px = s => bw.includes(s) ? Math.max(1, Math.floor(o[s] * k + 0.001)) / k : 0, T = px('Top'), Rt = px('Right'), B = px('Bottom'), L = px('Left');
        if (rad && bw.length === 4) { const n = Math.min(T, Rt, B, L) || T; g.strokeStyle = cs.borderRightColor; g.lineWidth = n; round(x + n / 2, y + n / 2, r.width - n, r.height - n, rad - n / 2); g.stroke(); const top = o.Top || 0; if (top > n * 1.5 || cs.borderTopColor !== cs.borderRightColor) { g.save(); round(x, y, r.width, r.height, rad); g.clip(); g.fillStyle = cs.borderTopColor; g.fillRect(x, y, r.width, Math.max(n, top)); g.restore(); } return; }
        if (T) { g.fillStyle = cs.borderTopColor; g.fillRect(X, Y, W || 0, T); } if (B) { g.fillStyle = cs.borderBottomColor; g.fillRect(X, Y + H - B, W, B); }
        if (L) { g.fillStyle = cs.borderLeftColor; g.fillRect(X, Y, L, H); } if (Rt) { g.fillStyle = cs.borderRightColor; g.fillRect(X + W - Rt, Y, Rt, H); }
      };
      if (!clip) edge(); else { edge(); g.save(); round(x, y, r.width, r.height, rad); g.clip(); }
      const kids = [...el.childNodes].map((n, i) => [n, n.nodeType === 1 ? +getComputedStyle(n).zIndex || 0 : 0, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]);
      for (const [n] of kids) { if (n.nodeType === 3) text(n, cs, alpha); else if (n.nodeType === 1) walk(n, alpha); }
      if (clip) g.restore();
      if (cs.outlineStyle === 'dashed') { g.globalAlpha = alpha; g.strokeStyle = cs.outlineColor; const n = parseFloat(cs.outlineWidth), f = parseFloat(cs.outlineOffset) + n / 2; g.lineWidth = n; g.setLineDash([n * 3, n * 2]); round(x - f, y - f, r.width + 2 * f, r.height + 2 * f, rad); g.stroke(); g.setLineDash([]); }
    }
    walk(box, 1); return cv;
  }
  async function sheet(o, k) {                                                // drawn out of sight at its true size, then painted
    await root.loadFaces();
    const s = document.createElement('div'); s.style.cssText = `position:fixed;left:0;top:0;width:${o.w}px;height:${o.h}px;visibility:visible;opacity:0;pointer-events:none;z-index:-1;word-spacing:normal;line-height:normal;font-size:16px`; s.setAttribute('aria-hidden', 'true'); s.innerHTML = o.html; document.body.appendChild(s);
    try {
      root.fitLabels(s); await Promise.all([...s.querySelectorAll('img')].map(i => i.decode().catch(() => {}))); await new Promise(r => setTimeout(r, 30));
      return paint(s.firstElementChild, o.w, o.h, k);
    } finally { s.remove(); }
  }
  const png = cv => new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/png'));

  // ---------- one page of PDF with the picture inside, without loss ----------
  async function pdf(cv, w, h) {
    const u8 = new Uint8Array(await (await png(cv)).arrayBuffer()), v = new DataView(u8.buffer), idat = []; let p = 8, type = -1, inter = 0;
    while (p < u8.length) { const n = v.getUint32(p), t = String.fromCharCode(...u8.subarray(p + 4, p + 8)); if (t === 'IHDR') { type = u8[p + 17]; inter = u8[p + 20]; } if (t === 'IDAT') idat.push(u8.subarray(p + 8, p + 8 + n)); p += 12 + n; }
    let img, filter;
    if (type === 2 && !inter) { img = idat; filter = `/FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${cv.width} >>`; }
    else { img = [new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.95))).arrayBuffer())]; filter = '/DCTDecode'; }
    const size = img.reduce((a, b) => a + b.length, 0), W = (w * 0.75).toFixed(2), H = (h * 0.75).toFixed(2), draw = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`, parts = [], off = []; let len = 0;
    const put = x => { const b = typeof x === 'string' ? new TextEncoder().encode(x) : x; parts.push(b); len += b.length; }, obj = s => { off.push(len); put(`${off.length} 0 obj\n${s}`); };
    put('%PDF-1.5\n'); obj('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'); obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
    obj(`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter ${filter} /Length ${size} >>\nstream\n`); img.forEach(put); put('\nendstream\nendobj\n');
    obj(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`);
    const x = len; put(`xref\n0 6\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  const scale = (o, most) => Math.min(most, Math.sqrt(16.5e6 / (o.w * o.h)));       // phones cannot hold a larger picture
  async function make(o) {
    if (o.kind === 'copy') {
      if (!navigator.clipboard || !root.ClipboardItem) throw new Error('clipboard');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': sheet(o, 2).then(png) })]); return { copied: true };
    }
    if (o.kind === 'png') return give(await png(await sheet(o, scale(o, 3))), o.name);
    return give(await pdf(await sheet(o, scale(o, 4)), o.w, o.h), o.name);
  }
  // ---------- paper ----------
  const PAPER = { A4P: [210, 297], A4: [297, 210], A3: [420, 297], Letter: [279.4, 215.9], Legal: [355.6, 215.9] };
  async function print(o) {
    await root.loadFaces(); const [mw, mh] = PAPER[o.paper] || PAPER.A4, pw = mw / 25.4 * 96, ph = mh / 25.4 * 96, k = Math.min(pw / o.w, ph / o.h, 1) * 0.997;
    let box = $('paper'), css = $('paperCss'); if (box) box.remove(); if (css) css.remove();
    box = document.createElement('div'); box.id = 'paper'; box.innerHTML = `<div style="width:${o.w}px;height:${o.h}px">${o.html}</div>`; document.body.appendChild(box); root.fitLabels(box); box.firstElementChild.style.zoom = k;
    css = document.createElement('style'); css.id = 'paperCss'; css.textContent = `@page{size:${mw}mm ${mh}mm;margin:0}`; document.head.appendChild(css);
    await Promise.all([...box.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    window.print(); return { ok: true };
  }
  root.PlannerDisk = { give, open, make, print, paint: sheet, fileName };
})(globalThis);
