/* Year planner renderer: turns a planner object into one absolutely positioned poster.
   The drawing is the online planner's own, line for line; only data-id / data-date marks were added so
   that key-date lines and empty cells can be clicked, the web font addresses
   were taken out, and in the style, Urdu words stand a little further apart and the title a little lower, so that nothing touches. */
(function (root) {
  'use strict';
  const DAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAY_UR = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAY_OWN = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ']; const MON_OWN = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
  const MON_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const MON_UR = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const HIJ_SHORT = ['Muh', 'Saf', 'Rab1', 'Rab2', 'Jum1', 'Jum2', 'Raj', 'Sha', 'Ram', 'Shw', 'Qad', 'Hij'];
  const HIJ_UR = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Thaniya', 'Rajab', 'Sha\'ban', 'Ramadan', 'Shawwal', 'Dhu al-Qa\'da', 'Dhu al-Hijja'];
  const PAGES = { A4: [1123, 794], Letter: [1056, 816], Legal: [1344, 816], A3: [1587, 1123] };
  const COLS = 37;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex = (c, d) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d);
  const ymd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? [+m[1], +m[2] - 1, +m[3]] : null; };
  const key = (y, m, d) => y * 10000 + (m + 1) * 100 + d;
  const iso = (y, m, d) => y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const px = n => Math.round(n * 100) / 100 + 'px';
  const on = v => v !== false;

  // Hijri (Umm al-Qura calculation; shown as expected). offset shifts by whole days.
  let HF = null;
  function hijri(y, m, d, off) {
    try {
      HF = HF || new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
      const parts = {};
      HF.formatToParts(new Date(y, m, d - (+off || 0), 12)).forEach(p => { parts[p.type] = p.value; });
      const hd = parseInt(parts.day, 10), hm = parseInt(parts.month, 10), hy = parseInt(parts.year || parts.relatedYear, 10);
      return isNaN(hd) || isNaN(hm) ? null : { d: hd, m: hm, y: hy };
    } catch (e) { return null; }
  }

  // Month starts saved in the planner (hijriStarts: [{from, m, y}]) take priority over the calculation.
  function fromStarts(p, y, m, d) {
    const day = Date.UTC(y, m, d);
    let best = null;
    (p.hijriStarts || []).forEach(x => {
      const f = ymd(x.from);
      if (!f) return;
      const n = Math.round((day - Date.UTC(f[0], f[1], f[2])) / 864e5);
      if (n >= 0 && n < 30 && (!best || n < best.d - 1)) best = { d: n + 1, m: +x.m, y: +x.y };
    });
    return best;
  }

  // A light tint of a colour, for alternating month tiles.
  function tint(c, k) {
    const n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0');
    return '#' + f(r) + f(g) + f(b);
  }

  function monthList(p) {
    const start = Math.min(12, Math.max(1, +p.startMonth || 1)) - 1;
    const year = +p.year || new Date().getFullYear();
    const out = [];
    for (let i = 0; i < 12; i++) {
      const m = (start + i) % 12, y = year + Math.floor((start + i) / 12);
      const days = new Date(y, m + 1, 0).getDate();
      const off = (new Date(y, m, 1).getDay() - (+p.weekStart || 0) + 7) % 7;
      out.push({ y, m, days, off });
    }
    return out;
  }

  function yearLabel(p) {
    const y = +p.year || new Date().getFullYear();
    return (+p.startMonth || 1) > 1 ? y + '–' + String(y + 1).slice(2) : String(y);
  }

  const DAYS_ADD = (y, m, d, k) => { const t = new Date(y, m, d + k); return [t.getFullYear(), t.getMonth(), t.getDate()]; };

  // Expand activities (department filter, repeats) into spans [{a,c,f,t,fk,tk,rep,weekly}]
  function spans(p, cats) {
    const out = [];
    const ms = monthList(p);
    const yEnd = ms[11], winEnd = [yEnd.y, yEnd.m, yEnd.days], winStart = [ms[0].y, ms[0].m, 1];
    const dept = String(p.viewDept || '');
    (p.activities || []).forEach(a => {
      if (dept && a.dept && a.dept !== dept) return;
      const c = cats[a.cat] || { id: '', name: '', bg: '#9e9e9e', fg: '#000000', style: 'bar' };
      let f = ymd(a.from), t = ymd(a.to || a.from);
      if (!f) return;
      const r = a.repeat;
      if (r && r.kind) {
        f = f || winStart; t = ymd(a.to) || winEnd;
        let cur = f.slice(), guard = 0;
        while (key(...cur) <= key(...t) && guard++ < 800) {
          const [y, m, d] = cur, wd = new Date(y, m, d).getDay(), dim = new Date(y, m + 1, 0).getDate();
          let hit = false;
          if (r.kind === 'weekly') hit = wd === +r.wd;
          else if (r.kind === 'nth') { const nth = Math.ceil(d / 7), last = d + 7 > dim; hit = wd === +r.wd && (+r.n === -1 ? last : nth === +r.n); }
          else if (r.kind === 'date') hit = d === Math.min(+r.day || 1, dim);
          if (hit && !(a.skip && a.skip.includes(iso(y, m, d)))) { const k = key(y, m, d); out.push({ a, c, f: cur.slice(), t: cur.slice(), fk: k, tk: k, rep: true, weekly: r.kind === 'weekly' }); }
          cur = DAYS_ADD(y, m, d, 1);
        }
        return;
      }
      if (!t) t = f;
      let fk = key(...f), tk = key(...t);
      if (fk > tk) { [fk, tk] = [tk, fk]; [f, t] = [t, f]; }
      out.push({ a, c, f, t, fk, tk });
    });
    return out;
  }

  // Activities that fall on a weekly off day or on a day another "off time" category covers.
  function clashes(p) {
    const cats = {};
    (p.categories || []).forEach(c => { cats[c.id] = c; });
    const sp = spans(p, cats), offDays = new Set((p.offDays || []).map(Number)), offK = new Set();
    sp.forEach(x => { if (x.c.offTime) { let cur = x.f.slice(); while (key(...cur) <= x.tk) { offK.add(key(...cur)); cur = DAYS_ADD(...cur, 1); } } });
    const res = {};
    sp.forEach(x => {
      if (x.c.offTime || x.c.style === 'dates' || x.c.allowOff) return;
      let cur = x.f.slice(), n = 0;
      while (key(...cur) <= x.tk && n++ < 400) {
        const k = key(...cur);
        if (offK.has(k) || (offDays.has(new Date(cur[0], cur[1], cur[2]).getDay()) && x.fk === x.tk)) (res[x.a.id] = res[x.a.id] || []).push(iso(...cur));
        cur = DAYS_ADD(...cur, 1);
      }
    });
    return res;
  }

  function layout(p, opt) {
    opt = opt || {};
    const cats = {};
    (p.categories || []).forEach(c => { cats[c.id] = c; });
    let ms = monthList(p);
    const minL = Math.max(1, Math.min(8, +p.minLanes || 1));
    const offDays = new Set((p.offDays || []).map(Number));
    const compact = on(p.compactSingles);
    const sp = spans(p, cats);
    const counts = {};
    let yearWork = 0;
    ms.forEach(mo => {
      mo.items = []; mo.marks = {}; mo.singles = []; mo.dots = {}; mo.weekly = []; mo.terms = {};
      const offSet = new Set();
      for (let d = 1; d <= mo.days; d++) if (offDays.has(new Date(mo.y, mo.m, d).getDay())) offSet.add(d);
      const first = key(mo.y, mo.m, 1), last = key(mo.y, mo.m, mo.days);
      sp.forEach(x => {
        const { a, c, fk, tk, f, t } = x;
        if (tk < first || fk > last) return;
        const d0 = fk < first ? 1 : f[2], d1 = tk > last ? mo.days : t[2];
        if (fk >= first && !x.rep) counts[c.id] = (counts[c.id] || 0) + 1;
        if (x.rep && fk >= first) counts[c.id] = (counts[c.id] || 0) + 1;
        if (c.offTime) for (let d = d0; d <= d1; d++) offSet.add(d);
        if (c.markDates || c.style === 'dates') for (let d = d0; d <= d1; d++) mo.marks[d] = c;
        if (c.style === 'dates') return;
        const addDot = (d, cc) => { const l = mo.dots[d] = mo.dots[d] || []; if (l.length < 3 && !l.includes(cc)) l.push(cc); };
        if (x.weekly) {
          addDot(d0, c);
          if (!mo.weekly.some(w => w.a === a)) mo.weekly.push({ a, c, wd: +a.repeat.wd });
          return;
        }
        if ((compact || x.rep) && fk === tk) {
          mo.singles.push({ a, c, d: d0 });
          addDot(d0, c);
          return;
        }
        mo.items.push({ a, c, c0: mo.off + d0 - 1, c1: mo.off + d1 - 1, lane: -1 });
      });
      (p.terms || []).forEach(tm => {
        const f = ymd(tm.from), t = ymd(tm.to);
        if (!f || !t) return;
        for (let d = 1; d <= mo.days; d++) { const k = key(mo.y, mo.m, d); if (k >= key(...f) && k <= key(...t)) mo.terms[d] = tm; }
      });
      mo.work = mo.days - offSet.size;
      yearWork += mo.work;
      mo.singles.sort((x, y) => x.d - y.d);
      mo.items.sort((x, y) => x.c0 - y.c0 || (y.c1 - y.c0) - (x.c1 - x.c0));
      const lanes = [];
      const free = (l, it) => !(lanes[l] || []).some(o => !(it.c1 < o.c0 || it.c0 > o.c1));
      const take = (l, it) => { (lanes[l] = lanes[l] || []).push(it); it.lane = l; };
      mo.items.filter(it => +it.a.lane >= 1).forEach(it => { const l = +it.a.lane - 1; if (free(l, it)) take(l, it); });
      mo.items.filter(it => it.lane < 0).forEach(it => { let l = 0; while (!free(l, it)) l++; take(l, it); });
      mo.lanes = Math.max(minL, lanes.length);
      if (on(p.showHijri)) {
        mo.hijri = []; mo.hd = {}; mo.hyears = new Set();
        for (let d = 1; d <= mo.days; d++) { const h = fromStarts(p, mo.y, mo.m, d) || hijri(mo.y, mo.m, d, p.hijriOffset); if (!h) continue; mo.hd[d] = h; mo.hyears.add(h.y); if (h.d === 1) mo.hijri.push({ d, h }); }
      }
    });
    if (Array.isArray(opt.only)) ms = ms.filter((_, i) => opt.only.includes(i));
    return { ms, cats, counts, yearWork };
  }

  function render(p, opt) {
    opt = opt || {};
    const only = Array.isArray(opt.only) ? opt.only : null;
    const [W, H0] = PAGES[p.pageSize] || PAGES.A4;
    const s = H0 / 794, M = 14 * s;
    const { ms, counts, yearWork } = layout(p, opt);
    const clash = opt.clash || {};
    const band = hex(p.bandColor, '#0b6b3a'), title = hex(p.titleColor, '#0b6b3a');
    const offBg = hex(p.offDayColor, '#e6b8b7');
    const offDays = new Set((p.offDays || []).map(Number));
    const dayNames = p.dayLang === 'ur' ? DAY_OWN : DAY_EN;
    const monNames = p.monthLang === 'ur' ? MON_OWN : MON_EN;
    const cats = (p.categories || []).filter(c => c.legend !== false);
    const terms = (p.terms || []).filter(t => ymd(t.from) && ymd(t.to));
    const showNotes = on(p.compactSingles), showWork = on(p.showWorkDays), showHij = on(p.showHijri);
    const L = [];
    const box = (cls, x, y, w, h, extra, inner, attr) =>
      L.push(`<div class="${cls}" style="left:${px(x)};top:${px(y)};width:${px(w)};height:${px(h)};${extra || ''}"${attr || ''}>${inner || ''}</div>`);

    const motto = String(p.motto || '').trim();
    const bandH = 8 * s, hdrH = (motto ? 66 : 56) * s, blackH = 6 * s, dayH = 17 * s;
    const n = cats.length + terms.length + (showWork && !only ? 1 : 0);
    const perRow = n <= 13 ? Math.max(n, 1) : Math.ceil(n / Math.ceil(n / 13));
    const legRows = n ? Math.ceil(n / perRow) : 0;
    const legRowH = 32 * s, legH = legRows ? legRows * legRowH + (legRows - 1) * 3 * s : 0;
    const dateW = showHij ? 1.6 : 1.3;
    const weight = ms.reduce((t, mo) => t + dateW + mo.lanes, 0);
    const fixedH = M * 2 + bandH + hdrH + blackH + 3 * s + dayH * 2 + (legH ? legH + 5 * s : 0) + 5 * s;
    const H = only ? Math.round(fixedH + weight * 24 * s) : H0;

    // Header
    let y = M;
    box('pl-band', M, y, W - 2 * M, bandH, `background:${band}`);
    y += bandH;
    const third = (W - 2 * M) / 4;
    const logo = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.logo || '') ? p.logo : '';
    const rightInner = (logo ? `<img src="${logo}" alt="" style="height:${px(hdrH * 0.78)}">` : '') + `<span>${esc(p.headerRight)}</span>`;
    box('pl-ur pl-side', W - M - third, y, third, hdrH, `font-size:${px(13 * s)};justify-content:flex-start;gap:${px(8 * s)}`, rightInner);
    let tt = String(p.title || '').replace(/\{year\}/g, yearLabel(p));
    if (only && ms.length === 1) tt += ' — ' + MON_UR[ms[0].m];
    tt = esc(tt);
    // A department name in Arabic (ة ي ك are Arabic-only letters) is set in the Arabic font.
    if (p.viewDept) tt += ' — ' + (/[\u0629\u064A\u0643]/.test(p.viewDept) ? `<span class="pl-ar">${esc(p.viewDept)}</span>` : esc(p.viewDept));
    if (motto) {
      box('pl-ur pl-title', M + third, y, 2 * third, hdrH * 0.6, `font-size:${px(25 * s)};color:${title};align-items:flex-end`, tt);
      box((p.mottoArabic ? 'pl-ar' : 'pl-ur') + ' pl-motto', M + third, y + hdrH * 0.58, 2 * third, hdrH * 0.42, `font-size:${px((p.mottoArabic ? 13 : 12) * s)};color:${title}`, esc(motto));
    } else {
      box('pl-ur pl-title', M + third, y, 2 * third, hdrH, `font-size:${px(26 * s)};color:${title}`, tt);
    }
    box('pl-ur pl-side', M, y, third, hdrH, `font-size:${px(13 * s)};justify-content:flex-end`, esc(p.headerLeft));
    y += hdrH;
    box('pl-black', M, y, W - 2 * M, blackH, `background:${hex(p.barColor, '#000000')}`);
    y += blackH + 3 * s;

    const labW = 50 * s, notesW = showNotes ? 160 * s : labW;
    const gridX = M + labW, colW = (W - 2 * M - labW - notesW) / COLS;
    const cx = c => gridX + c * colW;
    const notesX = gridX + COLS * colW;

    const daysRow = (yy) => {
      box('pl-lab pl-days', M, yy, labW, dayH, `font-size:${px(10 * s)};background:#000;color:#fff`, p.dayLang === 'ur' ? 'Days' : 'Days');
      box('pl-ur pl-nhead', notesX, yy, notesW, dayH, `font-size:${px(9.5 * s)}`, showNotes ? 'Key dates' : '');
      for (let c = 0; c < COLS; c++) {
        const wd = ((+p.weekStart || 0) + c) % 7;
        box('pl-dh' + (p.dayLang === 'ur' ? ' pl-ur' : ''), cx(c), yy, colW, dayH,
          `font-size:${px((p.dayLang === 'ur' ? 8 : 9) * s)};${offDays.has(wd) ? 'background:' + offBg : ''}`, esc(dayNames[wd]));
      }
    };
    daysRow(y);
    y += dayH;
    const bottomY = H - M - legH - (legH ? 5 * s : 0) - dayH;
    const u = (bottomY - y) / weight;
    const xBg = 'linear-gradient(to top right,transparent calc(50% - 0.5px),#555 50%,transparent calc(50% + 0.5px)),linear-gradient(to bottom right,transparent calc(50% - 0.5px),#555 50%,transparent calc(50% + 0.5px))';

    ms.forEach((mo, mi) => {
      const h = (dateW + mo.lanes) * u, dh = dateW * u, numH = showHij ? dh * 0.7 : dh;
      const tileBg = (only ? only[mi] : mi) % 2 ? tint(band, 0.2) : band;
      const nm = esc(monNames[mo.m]) + (mo.y !== +p.year ? `<small>${mo.y}</small>` : '');
      const wk = (showWork ? `<em class="pl-ur">${mo.work} days</em>` : '') +
        (showHij && mo.hyears && mo.hyears.size ? `<em class="pl-hy">${[...mo.hyears].join('–')} AH</em>` : '');
      box('pl-lab pl-mon' + (p.monthLang === 'ur' ? ' pl-ur' : ''), M, y, labW, h,
        `font-size:${px((p.monthLang === 'ur' ? 11.5 : 12) * s)};background:${tileBg};color:#fff`, `<span>${nm}</span>${wk}`);
      if (showNotes) {
        const rows = mo.weekly.map(w => ({ id: w.a.id, txt: 'Every ' + (DAY_UR[w.wd] || '') + ': ' + w.a.title, html: `<i style="background:${hex(w.c.bg, '#999999')}"></i>Every ${esc(DAY_UR[w.wd] || '')}: ${esc(w.a.title)}`, bad: (clash[w.a.id] || []).some(x => x.startsWith(iso(mo.y, mo.m, 1).slice(0, 8))) }))
          .concat(mo.singles.map(it => ({ id: it.a.id, txt: it.d + ' ' + it.a.title, html: `<i style="background:${hex(it.c.bg, '#999999')}"></i><b>${it.d}</b> ${esc(it.a.title)}`, bad: (clash[it.a.id] || []).includes(iso(mo.y, mo.m, it.d)) })));
        box('pl-notes', notesX, y, notesW, h, '');
        const k = rows.length;
        const base = Math.max(4.6, Math.min(9 * s, (h - 3) / (Math.max(1, k) * 1.62)));
        box('pl-nl pl-ur', notesX, y, notesW, h, `font-size:${px(base)};line-height:${px(base * 1.62)}`,
          rows.map(r => { const len = [...r.txt].length + 3, fit = Math.min(base, (notesW - 10) / (len * 0.34));
            return `<div data-id="${esc(r.id)}" style="font-size:${px(Math.max(4.4, fit))}">${r.html}${r.bad ? '<em class="pl-badge">!</em>' : ''}</div>`; }).join(''));
      } else {
        box('pl-lab pl-mon' + (p.monthLang === 'ur' ? ' pl-ur' : ''), notesX, y, notesW, h, `font-size:${px(12 * s)};background:${tileBg};color:#fff`, `<span>${nm}</span>`);
      }
      for (let c = 0; c < COLS; c++) {
        const d = c - mo.off + 1, inMonth = d >= 1 && d <= mo.days;
        const wd = ((+p.weekStart || 0) + c) % 7;
        const off = offDays.has(wd);
        if (inMonth) {
          const mk = mo.marks[d], dot = mo.dots[d], tm = mo.terms[d], dIso = iso(mo.y, mo.m, d);
          const st = mk ? `background:${hex(mk.bg, '#ff0000')};color:${hex(mk.fg, '#ffffff')}` : (off ? 'background:' + offBg : '');
          const hasH = showHij && mo.hd && mo.hd[d];
          const inner = (tm ? `<i class="pl-term" style="background:${hex(tm.color, '#7f7f7f')};height:${px(1.8 * s)}"></i>` : '') +
            `<span class="pl-gd" style="height:${px(hasH ? numH : dh)};font-size:${px(Math.min(10.5 * s, (hasH ? numH : dh) * 0.8))}">${d}</span>` +
            (hasH ? (() => { const hh = mo.hd[d], first = hh.d === 1;
              return `<span class="pl-hd${first ? ' pl-ur pl-h1' : ''}" style="height:${px(dh - numH)};font-size:${px(first ? 6 * s : 5.6 * s)}${mk ? ';color:inherit;opacity:.8' : ''}">${first ? esc(HIJ_SHORT[hh.m - 1]) : hh.d}</span>`; })() : '') +
            (dot ? `<b class="pl-dots" style="top:${px(2.4 * s)};left:${px(1.6 * s)}">${dot.map(dc => `<i style="background:${hex(dc.bg, '#999999')};width:${px(3.6 * s)};height:${px(3.6 * s)}${mk ? ';box-shadow:0 0 0 0.8px #fff' : ''}"></i>`).join('')}</b>` : '');
          L.push(`<div class="pl-date${opt.today === dIso ? ' pl-today' : ''}" data-date="${dIso}" style="left:${px(cx(c))};top:${px(y)};width:${px(colW)};height:${px(dh)};${st}">${inner}</div>`);
        } else {
          box('pl-date pl-x', cx(c), y, colW, dh, `background-image:${xBg}`);
        }
        box('pl-lane', cx(c), y + dh, colW, h - dh, off ? 'background:' + offBg : '', '', inMonth ? ` data-day="${iso(mo.y, mo.m, d)}"` : '');
      }
      for (let l = 1; l < mo.lanes; l++) box('pl-hline', gridX, y + dh + l * u, colW * COLS, 0);
      box('pl-mline', M, y, W - 2 * M, 0);
      mo.items.forEach(it => {
        const bx = cx(it.c0) + 1.2, bw = (it.c1 - it.c0 + 1) * colW - 2.4, by = y + dh + it.lane * u + 1, bh = u - 2;
        const bg = hex(it.c.bg, '#9e9e9e'), fg = hex(it.c.fg, '#000000');
        const txt = String(it.a.title || '');
        const est = Math.max(1, [...txt].length) * (it.a.ar ? 0.42 : 0.3);
        const fs = Math.max(4.5, Math.min(u * 0.72, (u - 2) * 0.66, 12 * s, (bw - 6) / est));
        const st = it.c.style === 'outline'
          ? `background:#ffffff;border:${px(1.4 * s)} solid ${bg};color:${bg}`
          : `background:${bg};color:${fg}`;
        L.push(`<div class="pl-bar ${it.a.ar ? 'pl-ar' : 'pl-ur'}${clash[it.a.id] ? ' pl-clash' : ''}" data-id="${esc(it.a.id)}" title="${esc(txt)}" style="left:${px(bx)};top:${px(by)};width:${px(bw)};height:${px(bh)};font-size:${px(fs)};line-height:${px(bh)};border-radius:${px(Math.min(4 * s, bh / 2.5))};${st}"><span>${esc(txt)}</span></div>`);
      });
      y += h;
    });
    box('pl-mline', M, y, W - 2 * M, 0);
    daysRow(y);
    y += dayH + 5 * s;

    if (n) {
      const lw = (W - 2 * M) / perRow;
      const tiles = cats.map(c => ({ bg: hex(c.bg, '#9e9e9e'), fg: hex(c.fg, '#000000'), t: esc(c.name), k: counts[c.id] || 0 }))
        .concat(terms.map(t => ({ bg: '#ffffff', fg: '#000000', t: esc(t.name), term: hex(t.color, '#7f7f7f') })));
      if (showWork && !only) tiles.push({ bg: '#ffffff', fg: '#000000', t: 'Teaching days of the year', k: yearWork, total: true });
      tiles.forEach((c, i) => {
        const r = Math.floor(i / perRow), k = i % perRow;
        const x = W - M - (k + 1) * lw;
        const extra = c.term ? `;border-top:${px(5 * s)} solid ${c.term}` : '';
        box('pl-leg pl-ur' + (c.total ? ' pl-total' : ''), x + 1.5 * s, y + r * (legRowH + 3 * s), lw - 3 * s, legRowH,
          `background:${c.bg};color:${c.fg};font-size:${px(10 * s)}${extra}`, `<span>${c.t}</span>${c.k || c.total ? `<b class="lat">${c.k}</b>` : ''}`);
      });
    }
    return { html: `<div class="pl" dir="ltr" style="width:${W}px;height:${H}px">${L.map(latin).join('')}</div>`, w: W, h: H };
  }

  const CSS = `.pl{position:relative;background:#fff;color:#000;overflow:hidden;font-family:"Century Gothic","Poppins",Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pl>div{position:absolute;box-sizing:border-box}
.pl .pl-ur{font-family:"JNN","Jameel Noori Nastaleeq","Noto Nastaliq Urdu",serif;direction:rtl;word-spacing:.14em}
.pl .pl-ar{font-family:"ALM","Al_Mushaf","Amiri",serif;direction:rtl;word-spacing:0}
.pl .lat{font-family:"Century Gothic","Poppins",Arial,sans-serif;direction:ltr}
.pl-side,.pl-title,.pl-motto{display:flex;align-items:center;padding:0 8px;white-space:nowrap;overflow:hidden;line-height:1.9}
.pl-side img{display:block;object-fit:contain;max-width:45%}
.pl-title{justify-content:center;font-weight:700;overflow:visible;transform:translateY(.17em)}
.pl-motto{justify-content:center;line-height:1.6;opacity:.9}
.pl-lab{display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:700;border:0.6px solid #000;line-height:1.15;text-align:center;overflow:hidden}
.pl-lab small{font-size:70%;font-weight:600}
.pl-lab em.pl-hy{font-family:"Century Gothic","Poppins","JNN",Arial,sans-serif;line-height:1.3;font-size:62%}
.pl-hd{display:flex;align-items:flex-start;justify-content:center;color:#7d9e8b;font-weight:400;line-height:1;font-family:"Poppins",Arial,sans-serif}
.pl-hd.pl-h1{color:#2f6b4a;font-weight:700;white-space:nowrap;overflow:visible;line-height:1.1;font-family:"JNN","Jameel Noori Nastaleeq","Noto Nastaliq Urdu",serif}
.pl-lab em{font-style:normal;font-weight:400;font-size:68%;line-height:1.7;opacity:.95}
.pl-mon.pl-ur span{line-height:1.8}
.pl-nhead{display:flex;align-items:center;justify-content:center;border:0.5px solid #000;border-bottom-width:1.2px;font-weight:700;line-height:1.6;background:#f2f2f2}
.pl-notes{border:0.5px solid #555;border-left:1px solid #000}
.pl-nl{padding:1px 4px;overflow:hidden;text-align:right}
.pl-nl div{white-space:nowrap;overflow:hidden;text-overflow:clip;max-width:100%}
.pl-nl i{display:inline-block;width:0.7em;height:0.7em;border-radius:2px;margin-left:3px;vertical-align:middle}
.pl-nl b{font-family:"Century Gothic","Poppins",Arial,sans-serif;font-weight:700}
.pl-badge{display:inline-block;font-style:normal;font-family:Arial,sans-serif;font-weight:700;color:#fff;background:#d4202b;border-radius:50%;width:1.25em;height:1.25em;line-height:1.25em;text-align:center;font-size:80%;margin-right:3px;vertical-align:middle}
.pl-dh{display:flex;align-items:center;justify-content:center;font-weight:700;border:0.5px solid #000;border-bottom-width:1.2px;white-space:nowrap;overflow:hidden}
.pl-dh.pl-ur{line-height:1.6}
.pl-date{border:0.5px solid #555;background-repeat:no-repeat;background-size:100% 100%;font-weight:700}
.pl-date span{display:flex;align-items:center;justify-content:center}
.pl-term{position:absolute;left:0;right:0;display:block}
.pl-dots{position:absolute;display:flex;gap:1px;line-height:0}
.pl-dots i{display:block;border-radius:50%}
.pl-date{position:absolute}
.pl-term{top:0;opacity:.85}
.pl-today{outline:2px solid #d4202b;outline-offset:-2px;z-index:4}
.pl-clash{outline:2px dashed #d4202b;outline-offset:1px}
.pl-hij{z-index:2;display:flex;align-items:center;justify-content:flex-start;color:#0b5a32;white-space:nowrap;overflow:visible;line-height:1.5;border-left:1.5px solid #0b6b3a;padding-left:2px;direction:ltr}
.pl-hij span{direction:rtl}
.pl-lane{border-left:0.5px solid #666;border-right:0.5px solid #666}
.pl-hline{border-top:0.4px solid #9a9a9a}
.pl-mline{border-top:1.4px solid #000;z-index:2}
.pl-bar{z-index:3;display:flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden;text-align:center;padding:0 3px;box-shadow:0 0.5px 1px rgba(0,0,0,.25)}
.pl-bar span{display:block;flex:none;white-space:nowrap;line-height:1.8;overflow:visible}
.pl-leg{display:flex;align-items:center;justify-content:center;gap:4px;text-align:center;border:0.6px solid #000;font-weight:700;line-height:1.7;padding:0 3px;overflow:hidden;border-radius:4px}
.pl-leg b{font-size:85%;background:rgba(255,255,255,.85);color:#000;border-radius:8px;padding:0 5px;line-height:1.4}
.pl-total{border:1.4px solid #000}
.pl-band,.pl-black{border:0}
.pl .pl-en{font-family:"Century Gothic","Poppins",Arial,sans-serif!important;direction:ltr;word-spacing:0;font-weight:600}
.pl-title.pl-en{transform:scale(.84);font-weight:700}.pl-motto.pl-en,.pl-side.pl-en{font-size:12px}.pl-leg.pl-en{line-height:1.2}.pl-leg.pl-en span{font-size:82%}
.pl-nl .pl-en{text-align:left}.pl-nl .pl-en i{margin-left:0;margin-right:3px}.pl-lab em.pl-en{line-height:1.2}`;

  const LAT = s => { const t = s.replace(/<[^>]*>/g, ''); return /[A-Za-z]/.test(t) && !/[\u0600-\u06FF]/.test(t); };
  const latin = s => /pl-nl /.test(s) ? s.replace(/<div data-id=/g, '\n$&').split('\n').map((x, i) => i && LAT(x) ? x.replace('<div ', '<div class="pl-en" ') : x).join('') : /pl-ur/.test(s) ? (LAT(s) ? s.replace(/pl-ur/g, 'pl-en') : s.replace(/<em class="pl-ur">([^<]*)</g, (m, t) => LAT(t) ? '<em class="pl-en">' + t + '<' : m)) : s;
  const api = { HIJ_SHORT, render, layout, clashes, spans, monthList, yearLabel, hijri, hijriOf: (p, y, m, d) => fromStarts(p, y, m, d) || hijri(y, m, d, p.hijriOffset), CSS, PAGES, esc, hex, ymd, iso, DAY_UR, DAY_EN, MON_UR, MON_EN, HIJ_UR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PlannerRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
