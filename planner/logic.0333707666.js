/* Rules of the planner that need no screen: cleaning, moving to another year, Hijri month starts, reading pasted data. */
(function (root) {
  'use strict';
  const R = root.PlannerRender || require('./render.js'), PR = root.PlannerPresets || require('./presets.js');
  const DAY = 864e5;
  const num = s => { const d = R.ymd(s); return d ? Math.round(Date.UTC(d[0], d[1], d[2]) / DAY) : null; };
  const str = n => { const t = new Date(n * DAY); return R.iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
  const copy = o => JSON.parse(JSON.stringify(o));

  // Same cleaning as the online page, so data goes both ways unchanged.
  function clean(d) {
    const b = PR.blank('blank'), p = Object.assign({}, b, d || {});
    const objs = a => a.filter(x => x && typeof x === 'object').map(x => Object.assign({}, x));
    p.categories = Array.isArray(p.categories) ? objs(p.categories) : b.categories;
    p.activities = Array.isArray(p.activities) ? objs(p.activities) : [];
    p.offDays = Array.isArray(p.offDays) ? p.offDays.map(Number) : [0];
    p.terms = Array.isArray(p.terms) ? objs(p.terms) : [];
    p.departments = Array.isArray(p.departments) ? p.departments.map(String) : [];
    delete p.updatedAt;
    return p;
  }

  // ---------- Hijri ----------
  function hijriAt(p, n) { const d = R.ymd(str(n)); return R.hijriOf(p, d[0], d[1], d[2]); }
  function yearSpan(p) { const ms = R.monthList(p), a = ms[0], e = ms[11]; return [num(R.iso(a.y, a.m, 1)), num(R.iso(e.y, e.m, e.days))]; }
  // First days of the Hijri months around the planner's year, as they are drawn now. The first in the list lies wholly before the year.
  function hijriStarts(p) {
    const [a, z] = yearSpan(p), out = [];
    let last = null;
    for (let n = a - 62; n <= z + 31; n++) {
      const h = hijriAt(p, n); if (!h) return [];
      const k = h.y * 12 + h.m;
      if (last !== null && k !== last) out.push({ from: str(n), m: h.m, y: h.y });
      last = k;
    }
    return out;
  }
  // Moves the start of month i by one day. A month has 29 or 30 days: the month before must allow it, the months after follow.
  function shiftHijri(p, i, by) {
    const s = hijriStarts(p), n = s.map(x => num(x.from)), ok = k => { const l = n[k + 1] - n[k]; return l === 29 || l === 30; };
    if (!s[i] || !i) return { error: 'missing' };
    n[i] += by;
    if (!ok(i - 1)) return { error: 'length', month: s[i - 1].m, days: n[i] - n[i - 1] };
    for (let k = i; k < n.length - 1 && !ok(k); k++) n[k + 1] += by;
    return { starts: s.map((x, k) => ({ from: str(n[k]), m: x.m, y: x.y })) };
  }
  function shiftAll(p, by) { return (p.hijriStarts || []).map(x => Object.assign({}, x, { from: R.ymd(x.from) ? str(num(x.from) + by) : x.from })); }

  // ---------- another year ----------
  const HIJ = /رمضان|عید|محرم|عاشور|ربیع|میلاد|رجب|معراج|شعبان|شبِ|شب برا|لیلۃ|شوال|اعتکاف|ذوالحج|ذی الحج|ذیقعد|ذوالقعد|قربانی|عرفہ|ramad[ah]?[ao]?n|\beid\b|muharram|ashura|rabi|milad|mawlid|rajab|mi.?raj|sha.?ban|laylat|lailat|shaww?al|i.?tikaf|hij+a|zul.?haj|qa.?da|qurbani|arafa/i;
  function isHijri(p, a) {
    if (a.repeat && a.repeat.kind) return false;
    const c = p.categories.find(x => x.id === a.cat);
    return HIJ.test(String(a.title)) || !!(c && c.style === 'dates' && HIJ.test(String(c.name)));
  }
  function addYears(s, k) {
    const d = R.ymd(s); if (!d) return s;
    const y = d[0] + k, dim = new Date(y, d[1] + 1, 0).getDate();
    return R.iso(y, d[1], Math.min(d[2], dim));
  }
  function toYear(src, year, opt) {
    opt = opt || {};
    const p = clean(copy(src)), k = year - (+src.year || year);
    p.year = year;
    if (opt.empty) p.activities = [];
    if (!k) return { p, moved: 0 };
    p.hijriStarts = (src.hijriStarts || []).filter(() => false);        // the new year's moon dates are calculated afresh
    if (!p.hijriStarts.length) delete p.hijriStarts;
    p.terms.forEach(t => { t.from = addYears(t.from, k); t.to = addYears(t.to, k); });
    const [a0, z0] = yearSpan(p), index = {};
    for (let n = a0 - 40; n <= z0 + 40; n++) { const h = hijriAt(p, n); if (h) (index[h.m + '-' + h.d] = index[h.m + '-' + h.d] || []).push(n); }
    let moved = 0;
    p.activities.forEach(a => {
      const f = num(a.from), t = num(a.to || a.from), h = opt.hijri && f !== null && isHijri(src, a) && hijriAt(src, f);
      const spot = h && (index[h.m + '-' + h.d] || index[h.m + '-29'] || []);
      if (spot && spot.length) {
        const to = spot.find(n => n >= a0 && n <= z0) ?? spot[0];
        let len = t - f;
        const e = hijriAt(src, t);
        if (h.d === 1 && len >= 27 && e && e.m === h.m) { len = 0; while (hijriAt(p, to + len + 1).m === h.m) len++; }   // a whole Hijri month stays whole
        a.from = str(to); a.to = str(to + len); moved++;
        return;
      }
      a.from = addYears(a.from, k); if (a.to) a.to = addYears(a.to, k);
    });
    return { p, moved };
  }

  // ---------- pasted text and files ----------
  // Takes one planner (from the online page) or a backup file with several. Returns [{id, p}] or null.
  function readText(text) {
    let d; try { d = JSON.parse(String(text).replace(/^\uFEFF/, '').trim()); } catch (e) { return null; }
    if (!d || typeof d !== 'object') return null;
    const good = x => x && typeof x === 'object' && Array.isArray(x.activities);
    if (good(d)) return [{ id: '', p: clean(d) }];
    const src = d.planners && typeof d.planners === 'object' ? d.planners : d;
    const out = Object.entries(src).filter(([, v]) => good(v)).map(([k, v]) => ({ id: /^[\w-]{1,80}$/.test(k) && !Array.isArray(src) ? k : '', p: clean(v) }));
    return out.length ? out : null;
  }

  const same = (a, b) => JSON.stringify(sorted(clean(a))) === JSON.stringify(sorted(clean(b)));
  function sorted(v) { return Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v; }

  const api = { num, str, copy, clean, hijriAt, hijriStarts, shiftHijri, shiftAll, isHijri, addYears, toYear, readText, same, yearSpan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PlannerLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
