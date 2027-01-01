/* Two people on one planner: what each changed is joined part by part. Nothing here needs a screen or the net. */
(function (root) {
  'use strict';
  const COLS = { activities: [['from', 'to', 'repeat']], categories: [], terms: [['from', 'to']], templates: [], teachers: [], halls: [] };
  const DEEP = new Set(['sd', 'prep', 'sess', 'tm', 'jam']);                       // parts with parts of their own: what each did inside them is joined too
  const LOCAL = new Set(['viewDept', 'updatedAt']);                     // what one person is looking at is not shared
  const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  const key = v => v === undefined || v === null ? '' : JSON.stringify(sorted(v));
  const eq = (a, b) => a === b || key(a) === key(b);
  const copy = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
  const keys = (...o) => [...new Set(o.flatMap(x => Object.keys(x || {})))].filter(k => !LOCAL.has(k));
  const isCol = (k, ...v) => COLS[k] && v.every(x => x == null || Array.isArray(x));
  const byId = a => new Map((a || []).map(x => [x.id, x]));

  // Every activity, category and term needs its own id; pasted data may lack one.
  function ids(doc) {
    for (const c of Object.keys(COLS)) { const seen = new Set(); (doc[c] || []).forEach(x => { if (!x.id || seen.has(x.id)) x.id = c[0] + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); x.id = String(x.id); seen.add(x.id); }); }
    return doc;
  }
  const shared = doc => { const d = copy(doc); LOCAL.forEach(k => delete d[k]); Object.keys(d).forEach(k => { if (d[k] === null) delete d[k]; }); return d; };

  // What has to be sent so that `from` becomes `to`: whole parts of the planner; null takes a part away.
  function changes(from, to) { const o = {}; keys(from, to).forEach(k => { if (!eq(from[k], to[k])) o[k] = to[k] === undefined ? null : to[k]; }); return o; }
  function apply(doc, set) { const d = Object.assign({}, doc); Object.entries(set || {}).forEach(([k, v]) => { if (v === null) delete d[k]; else d[k] = v; }); return d; }

  const isMap = v => v === undefined || v === null || typeof v === 'object' && !Array.isArray(v), isList = v => v === undefined || v === null || Array.isArray(v) && v.every(x => x && typeof x === 'object' && x.id);
  function deep(b, m, t, hit) {
    if (eq(m, b) || eq(m, t)) return t; if (eq(t, b)) return m;
    if (isList(b) && isList(m) && isList(t)) {
      const B = byId(b), A = byId(m), T = byId(t), out = new Map();
      for (const i of new Set([...B.keys(), ...A.keys(), ...T.keys()])) { const v = deep(B.get(i), A.get(i), T.get(i), hit); if (v !== undefined && v !== null) out.set(i, v); }
      return order([...B.keys()], [...A.keys()], [...T.keys()], out).map(i => out.get(i));
    }
    if (isMap(b) && isMap(m) && isMap(t) && m && t) { const o = {}; for (const k of new Set([b, m, t].flatMap(x => Object.keys(x || {})))) { const v = deep((b || {})[k], m[k], t[k], hit); if (v !== undefined && v !== null) o[k] = v; } return o; }
    hit(); return t === undefined || t === null ? m : t;                               // one took it away, the other changed it: it stays
  }
  function mergeItem(base, mine, theirs, groups, hits) {
    const out = Object.assign({}, theirs), all = keys(base, mine, theirs), done = new Set();
    for (const k of all) {
      if (done.has(k)) continue;
      const g = (groups || []).find(x => x.includes(k)) || [k]; g.forEach(x => done.add(x));
      const same = (a, b) => g.every(x => eq(a[x], b[x]));
      if (same(mine, base) || same(mine, theirs)) continue;
      if (DEEP.has(k)) { let n = 0; const v = deep(base[k], mine[k], theirs[k], () => { n++; }); if (v === undefined || v === null) delete out[k]; else out[k] = v; if (n) hits.push(k); continue; }
      if (!same(theirs, base)) { hits.push(...g.filter(x => !eq(mine[x], theirs[x]))); continue; }     // both changed it: theirs stays, the person is asked
      g.forEach(x => { if (mine[x] === undefined) delete out[x]; else out[x] = mine[x]; });
    }
    return out;
  }
  // Order of a list: whoever moved things wins; additions go to the end.
  function order(base, mine, theirs, has) {
    const pos = l => l.filter(x => has.has(x)), inBoth = new Set(base.filter(x => mine.includes(x) && theirs.includes(x)));
    const moved = l => l.filter(x => inBoth.has(x)).join('\n') !== base.filter(x => inBoth.has(x)).join('\n');
    const first = moved(mine) && !moved(theirs) ? mine : theirs, second = first === mine ? theirs : mine;
    return [...new Set([...pos(first), ...pos(second)])];
  }
  function mergeCol(name, base, mine, theirs, hits) {
    const B = byId(base), M = byId(mine), T = byId(theirs), out = new Map();
    for (const id of new Set([...B.keys(), ...M.keys(), ...T.keys()])) {
      const b = B.get(id), m = M.get(id), t = T.get(id);
      if (!b) { if (m && t && !eq(m, t)) { const f = []; out.set(id, mergeItem({}, m, t, COLS[name], f)); if (f.length) hits.push({ col: name, id, fields: f, mine: m, theirs: t }); } else out.set(id, t || m); continue; }
      if (!m && !t) continue;
      if (!m) { if (!eq(t, b)) { out.set(id, t); hits.push({ col: name, id, kept: 'theirs', theirs: t }); } continue; }      // I deleted it, they changed it: it stays
      if (!t) { if (!eq(m, b)) { out.set(id, m); hits.push({ col: name, id, kept: 'mine', mine: m }); } continue; }
      const f = [], r = mergeItem(b, m, t, COLS[name], f); out.set(id, r);
      if (f.length) hits.push({ col: name, id, fields: f, mine: m, theirs: t });
    }
    return order([...B.keys()], [...M.keys()], [...T.keys()], out).map(i => out.get(i));
  }
  function mergeWords(base, mine, theirs) {                               // departments: a list of names
    const b = new Set(base), m = new Set(mine), t = new Set(theirs), has = new Set([...new Set([...m, ...t])].filter(x => b.has(x) ? m.has(x) && t.has(x) : true));
    return order([...b], [...m], [...t], has);
  }
  function merge3(base, mine, theirs) {
    base = base || {}; const doc = {}, hits = [];
    for (const k of keys(base, mine, theirs)) {
      const b = base[k], m = mine[k], t = theirs[k]; let v;
      if (eq(m, b) || eq(m, t)) v = t;
      else if (eq(t, b)) v = m;
      else if (isCol(k, b, m, t)) v = mergeCol(k, b || [], m || [], t || [], hits);
      else if (DEEP.has(k)) { let n = 0; v = deep(b, m, t, () => { n++; }); if (n) hits.push({ key: k, mine: m, theirs: t }); }
      else if (k === 'departments' && Array.isArray(m) && Array.isArray(t)) v = mergeWords(b || [], m, t);
      else { v = t; hits.push({ key: k, mine: m, theirs: t }); }
      if (v !== undefined && v !== null) doc[k] = v;
    }
    // One deleted a category or a department while the other used it: it comes back, so no activity loses its colour or its place.
    const acts = doc.activities || [], cats = new Set((doc.categories || []).map(c => c.id)), old = [theirs, mine, base];
    acts.forEach(a => {
      if (a.cat && !cats.has(a.cat)) { const c = old.map(o => (o.categories || []).find(x => x.id === a.cat)).find(Boolean); if (c) { doc.categories = [...(doc.categories || []), c]; cats.add(a.cat); } }
      if (a.dept && !(doc.departments || []).includes(a.dept) && old.some(o => (o.departments || []).includes(a.dept)) && !eq(mine.departments, theirs.departments)) doc.departments = [...(doc.departments || []), a.dept];
    });
    LOCAL.forEach(k => { if (mine[k] !== undefined) doc[k] = mine[k]; });
    return { doc: copy(doc), hits };
  }

  // An answer may be lost on the way although the change was saved. Where `theirs` equals what I sent, it is mine and not a colleague's.
  function since(base, sent, theirs) {
    const out = Object.assign({}, base);
    keys(base, sent, theirs).forEach(k => {
      if (eq(sent[k], theirs[k])) { out[k] = sent[k]; return; }
      if (!isCol(k, base[k], sent[k], theirs[k])) return;
      const B = byId(base[k]), S = byId(sent[k]), T = byId(theirs[k]);
      T.forEach((t, i) => { const m = S.get(i); if (!m) return; const b = Object.assign({}, B.get(i)); keys(m, t).forEach(f => { if (eq(m[f], t[f])) b[f] = m[f]; }); if (B.has(i) || eq(m, t)) B.set(i, b); });
      [...B.keys()].forEach(i => { if (!S.has(i) && !T.has(i)) B.delete(i); });
      out[k] = [...B.values()];
    });
    return out;
  }

  // The record of changes: old and new of each thing that changed.
  const short = (k, v) => k === 'logo' && v ? '(logo)' : v === undefined ? null : v;
  function ops(from, to) {
    const o = {};
    keys(from, to).forEach(k => {
      const a = from[k], b = to[k]; if (eq(a, b)) return;
      if (isCol(k, a, b)) {
        const A = byId(a), B = byId(b); let n = 0;
        new Set([...A.keys(), ...B.keys()]).forEach(i => { if (!eq(A.get(i), B.get(i))) { o[k + '/' + i] = { a: A.get(i) || null, b: B.get(i) || null }; n++; } });
        const both = [...A.keys()].filter(i => B.has(i)), now = [...B.keys()].filter(i => A.has(i)); if (!n || both.join() !== now.join()) o[k + '*'] = { a: [...A.keys()], b: [...B.keys()] };
      } else o[k] = { a: short(k, a), b: short(k, b) };
    });
    return o;
  }

  const api = { COLS, DEEP, deep, eq, key, copy, ids, shared, changes, apply, merge3, mergeItem, since, ops, byId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PlannerMerge = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
