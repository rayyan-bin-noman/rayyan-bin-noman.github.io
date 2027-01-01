/* Keeps every open device and the account's database the same.
   Each planner has: `base`, as the database last had it at revision `rev`; and the planner on the screen.
   Only what differs is sent. If a colleague was quicker, their change is joined in first and then sent again. */
(function (root) {
  'use strict';
  const M = root.PlannerMerge || require('./merge.js'), copy = M.copy;
  function makeSync(o) {                                                   // o: rpc, docs (live object), client, who(), busy(), on{arrive,gone,state,login,view,trouble,account}, store
    const srv = {}, line = {}, dirty = new Set(), retry = new Map(); let state = 'ok', timer = 0, closed = false;
    const mine = k => o.docs[k] && M.shared(o.docs[k]);
    const tell = () => { const s = state === 'offline' ? 'offline' : dirty.size ? 'saving' : 'ok'; o.on.state(s, dirty.size); };
    const queue = (k, fn) => line[k] = (line[k] || Promise.resolve()).then(fn).catch(e => fail(k, e));
    function fail(k, e) {
      if (closed) return; if (!e || !e.kind) { console.error(e); return; }
      if (e.kind === 'login') { closed = true; return o.on.login(); }
      if (e.kind === 'view') { dirty.clear(); tell(); return o.on.view(); }
      if (e.kind === 'offline') { state = 'offline'; tell(); clearTimeout(timer); timer = setTimeout(all, 6000); return; }
      const why = e.d && e.d.message; retry.set(k, (retry.get(k) || 0) + 1);
      if (retry.get(k) < 3 && !/planner_(too|bad)/.test(why || '')) { clearTimeout(timer); timer = setTimeout(all, 4000); } else { dirty.delete(k); o.on.trouble(k, why); }
      tell();
    }
    const calm = async () => { for (let n = 0; n < 40 && o.busy(); n++) await new Promise(r => setTimeout(r, 200)); };   // never pull the page from under a hand that is typing
    function take(k, r) {                                                    // r: {rev, set}; `set` holds what changed since our base
      const s = srv[k] || { rev: 0, base: {} }, theirs = M.ids(M.apply(s.base, r.set)), m = mine(k);
      const out = m ? M.merge3(s.sent ? M.since(s.base, s.sent, theirs) : s.base, m, theirs) : { doc: copy(theirs), hits: [] }, seen = m ? M.ops(m, out.doc) : {};
      srv[k] = { rev: r.rev, base: theirs };
      const now = M.shared(out.doc); if (M.eq(now, theirs)) dirty.delete(k); else dirty.add(k);
      o.on.arrive(k, out.doc, out.hits, seen, !m); save();
    }
    function gone(k) { const had = o.docs[k], lost = dirty.has(k); delete srv[k]; dirty.delete(k); delete o.docs[k]; save(); if (had) o.on.gone(k, had, lost); tell(); }
    async function push(k) {
      for (let n = 0; n < 8; n++) {
        const m = mine(k); if (!m) { dirty.delete(k); break; }
        const s = srv[k] = srv[k] || { rev: 0, base: {} }, set = M.changes(s.base, m);
        if (!Object.keys(set).length && s.rev) { dirty.delete(k); break; }
        s.sent = m;
        const r = await o.rpc('planner_save', { p_id: k, p_base: s.rev, p_set: set, p_client: o.client, p_who: o.who(), p_ops: M.ops(s.base, m) });
        if (state === 'offline') state = 'ok'; retry.delete(k);
        if (r.gone) { gone(k); return; }
        if (r.stale) { await calm(); take(k, r); continue; }
        srv[k] = { rev: r.rev, base: m };
        if (M.eq(mine(k), m)) { dirty.delete(k); break; }
      }
      save(); tell();
    }
    async function pull(k) {
      const s = srv[k]; if (!s && o.docs[k]) return;                          // ours, not sent yet
      const r = await o.rpc('planner_get', { p_id: k, p_since: s ? s.rev : 0 });
      if (r.gone) { if (srv[k]) gone(k); return; }
      if (srv[k] && r.rev === srv[k].rev) return;
      await calm(); take(k, r); tell();
      if (dirty.has(k)) await push(k);
    }
    async function load() {                                                  // everything at once: at the start, after a break, and now and then
      const known = Object.fromEntries(Object.entries(srv).map(([k, s]) => [k, s.rev])), r = await o.rpc('planner_load', { p_known: known });
      state = 'ok'; o.on.account(r.account);
      const there = new Set(r.planners.map(p => p.id));
      for (const k of Object.keys(srv)) if (!there.has(k) && known[k]) await queue(k, () => srv[k] && srv[k].rev === known[k] && gone(k));
      const news = r.planners.filter(p => !srv[p.id] || p.rev > srv[p.id].rev);
      if (news.length) await calm();
      await Promise.all(news.map(p => queue(p.id, () => { const s = srv[p.id]; if (!s ? known[p.id] : s.rev !== (known[p.id] || 0)) return pull(p.id); take(p.id, p); })));
      o.on.pub && o.on.pub(Object.fromEntries(r.planners.map(p => [p.id, p.pub]))); save(); tell(); return r;
    }
    async function all() { if (closed) return; try { if (state === 'offline') await load(); } catch (e) { return fail('', e); } [...dirty].forEach(k => queue(k, () => push(k))); }
    function touch(k) { dirty.add(k); pend(); tell(); clearTimeout(timer); timer = setTimeout(all, 500); }
    async function flush() { clearTimeout(timer); await Promise.all([...dirty].map(k => queue(k, () => push(k)))); return !dirty.size; }
    async function drop(k) { await queue(k, () => 0); if (srv[k]) await o.rpc('planner_drop', { p_id: k, p_client: o.client, p_who: o.who() }); delete srv[k]; dirty.delete(k); delete o.docs[k]; save(); }
    function news(n) { if (n.c === o.client || !n.id) return; if (n.rev && srv[n.id] && n.rev <= srv[n.id].rev) return; queue(n.id, () => pull(n.id)); }

    // ---------- kept on this device, so the page opens at once and nothing unsent is lost ----------
    const save = () => { if (o.store) { o.store.base(srv); pend(); } };
    const pend = () => { if (o.store) o.store.pend(Object.fromEntries([...dirty].filter(k => o.docs[k]).map(k => [k, { rev: (srv[k] || {}).rev || 0, base: (srv[k] || { base: {} }).base, mine: mine(k) }]))); };
    function wake() {
      const kept = o.store ? o.store.read() : { base: {}, pend: [] };
      Object.entries(kept.base).forEach(([k, s]) => { srv[k] = s; o.docs[k] = copy(s.base); });
      for (const p of kept.pend) for (const [k, x] of Object.entries(p)) {
        if (!srv[k] && x.rev) srv[k] = { rev: x.rev, base: x.base };
        o.docs[k] = srv[k] && srv[k].rev !== x.rev ? M.merge3(x.base, x.mine, o.docs[k] ? M.shared(o.docs[k]) : srv[k].base).doc : x.mine; dirty.add(k);
      }
      return Object.keys(o.docs).length;
    }
    return { touch, flush, drop, news, load, wake, all, take, srv, dirty, get offline() { return state === 'offline'; }, set offline(v) { state = v ? 'offline' : 'ok'; }, close() { closed = true; clearTimeout(timer); }, push: k => queue(k, () => push(k)) };
  }

  /* localStorage, with every logo kept once */
  function makeStore(uid, ls, tab) {
    const at = 'sp:' + uid + ':', hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); };
    let bad = false; const logos = new Set();
    const set = (k, v) => { try { ls.setItem(at + k, v); return true; } catch (e) { bad = true; return false; } };
    const slim = d => { if (!d || typeof d.logo !== 'string' || d.logo.length < 300) return d; const h = hash(d.logo); if (!logos.has(h)) { if (!set('logo:' + h, d.logo)) return d; logos.add(h); } return Object.assign({}, d, { logo: '@' + h }); };
    const full = d => d && typeof d.logo === 'string' && d.logo[0] === '@' ? Object.assign({}, d, { logo: ls.getItem(at + 'logo:' + d.logo.slice(1)) || '' }) : d;
    const list = p => Object.keys(ls).filter(k => k.startsWith(at + p));
    const parse = k => { try { return JSON.parse(ls.getItem(k)); } catch (e) { return null; } };
    return {
      get bad() { return bad; },
      base(srv) { set('base', JSON.stringify(Object.fromEntries(Object.entries(srv).filter(([, s]) => s.rev).map(([k, s]) => [k, { rev: s.rev, base: slim(s.base) }])))); },
      pend(p) { const k = at + 'pend:' + tab; if (!Object.keys(p).length) { ls.removeItem(k); return; } set('pend:' + tab, JSON.stringify(Object.fromEntries(Object.entries(p).map(([i, x]) => [i, { rev: x.rev, base: slim(x.base), mine: slim(x.mine) }])))); },
      dead: [],                                                              // windows that are closed: what they left unsent is taken over
      read() {
        const b = parse(at + 'base') || {}, pend = [];
        for (const k of list('pend:')) if (this.dead.includes(k.slice((at + 'pend:').length))) { const p = parse(k); if (p) pend.push(Object.fromEntries(Object.entries(p).map(([i, x]) => [i, { rev: x.rev, base: full(x.base), mine: full(x.mine) }]))); ls.removeItem(k); }
        return { base: Object.fromEntries(Object.entries(b).map(([k, s]) => [k, { rev: s.rev, base: full(s.base) }])), pend };
      },
      tabs: () => list('pend:').map(k => k.slice((at + 'pend:').length)),
      get(k) { return parse(at + k); }, put(k, v) { set(k, JSON.stringify(v)); },
      clear(all) { list('').forEach(k => { if (all || !k.startsWith(at + 'pend:') && !k.startsWith(at + 'logo:')) ls.removeItem(k); }); },
    };
  }
  const api = { makeSync, makeStore };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PlannerSync = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
