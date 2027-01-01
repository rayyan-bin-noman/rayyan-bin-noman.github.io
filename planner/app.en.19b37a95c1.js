/* The planner's screen, web edition. The same screen as the Windows program (planner/app/app.js); what differs is saving, undo beside colleagues, files and sign-in. */
(function () {
'use strict';
const X = { view: p => p, mark: h => h, fill() {}, read() {}, now: () => '', clear() {}, keys: [], note() {}, settings() {}, drawn() {}, saved() {}, began() {}, alerts() {}, year() {}, stop: () => '', open: () => false };   // filled by x-*.js
const R = PlannerRender, PR = PlannerPresets, L = PlannerLogic, M = PlannerMerge, N = PlannerNet, F = PlannerDisk;
const $ = i => document.getElementById(i), all = (q, e) => [...(e || document).querySelectorAll(q)];
const esc = R.esc, hex = R.hex;
const S = { docs: {}, cur: null, p: null, undo: [], redo: [], last: '', month: 'all', zoom: 'page', k: 1, editId: null, from: null, form: '', show: 'all', prefs: {}, clash: {}, orig: null, ro: false, acc: null };
if (PLANNER_CLOUD.test) window.planner = S;                            // read by the automatic check
$('plcss').textContent = R.CSS;
const id = c => c + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const plans = () => Object.keys(S.docs).filter(k => k[0] !== '_');                 // «_account» holds the account's own settings
const today = () => { const t = new Date(); return R.iso(t.getFullYear(), t.getMonth(), t.getDate()); };
// Arabic text (ة ي ك are Arabic-only letters) takes the Arabic font, like on the sheet.
const isAr = s => /[\u0629\u064A\u0643]/.test(s || ''), arIf = s => isAr(s) ? ' class="ar"' : '', arCls = (e, v) => e.classList.toggle('ar', !!v);
const n2 = n => `<span class="la">${n}</span>`;
const pref = o => { Object.assign(S.prefs, o); try { localStorage.setItem('sp-prefs', JSON.stringify(S.prefs)); } catch (e) { /* this window only */ } };

// ---------- words ----------
const say = s => { const d = R.ymd(s); return d ? `${d[2]} ${R.MON_UR[d[1]]}` : ''; };
const sayDay = s => { const d = R.ymd(s); return d ? R.DAY_UR[new Date(d[0], d[1], d[2]).getDay()] + ' ' + say(s) : ''; };
const sayHij = s => { const d = R.ymd(s), h = d && S.p && R.hijriOf(S.p, d[0], d[1], d[2]); return h ? `${h.d} ${R.HIJ_UR[h.m - 1]} ${h.y} AH` : ''; };
const NTH = { 1: 'First', 2: 'Second', 3: 'Third', 4: 'Fourth', '-1': 'Last' };
function when(a) {
  const r = a.repeat;
  if (r && r.kind) return r.kind === 'weekly' ? 'Every ' + R.DAY_UR[+r.wd] : r.kind === 'nth' ? `${NTH[r.n] || ''} ${R.DAY_UR[+r.wd]} of every month` : `Date ${r.day} of every month`;
  return a.to && a.to !== a.from ? `${say(a.from)} to ${say(a.to)}` : sayDay(a.from);
}
const count = n => n === 1 ? '1 activity' : n + ' Activities';

// ---------- small windows ----------
let tT = null;
function toast(text, label, fn) {
  const b = $('toast').lastElementChild; $('toast').firstElementChild.textContent = text; $('toast').hidden = false;
  b.hidden = !fn; b.textContent = label || ''; b.onclick = () => { $('toast').hidden = true; fn && fn(); };
  clearTimeout(tT); tT = setTimeout(() => { $('toast').hidden = true; }, fn ? 9000 : 4000);
}
function ask(text, yes, no, bad) {
  return new Promise(res => {
    const d = $('dlgAsk'); let v = null;
    $('askText').textContent = text; $('askYes').textContent = yes || 'Yes'; $('askNo').textContent = no || 'No'; $('askYes').className = 'btn' + (bad === false ? '' : ' bad');
    $('askYes').onclick = () => { v = true; d.close(); }; $('askNo').onclick = () => { v = false; d.close(); };
    d.onclose = () => res(v); d.showModal();
  });
}
all('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
function pickOne(box, sel, fn) {                                      // a row of cards or chips where one is chosen
  const set = v => { box.dataset.v = v ?? ''; all('[data-v]', box).forEach(b => b.setAttribute('aria-checked', b.dataset.v === String(v ?? ''))); };
  box.onclick = e => { const b = e.target.closest('[data-v]'); if (b) { set(b.dataset.v); fn && fn(b.dataset.v); } };
  set(sel); return set;
}

// ---------- saving, together with colleagues ----------
const status = (t, bad, more) => { $('status').textContent = t; $('status').style.background = bad ? '#c01d28' : ''; $('status').title = more || ''; };
let sync = null, store = null, typed = 0, quiet = true;
document.addEventListener('input', () => { typed = Date.now(); }, true); document.addEventListener('compositionupdate', () => { typed = Date.now(); }, true);
const busy = () => !!drag || Date.now() - typed < 1200;
function touch(k) { if (!S.ro) sync.touch(k); }
function onState(s, n) {
  if (s === 'offline') status(n ? 'No internet, changes are waiting' : 'No internet', true, 'Your changes are safe on this device. They go to the account by themselves when the internet is back.');
  else status(n ? 'Saving…' : 'Saved');
}
window.addEventListener('beforeunload', e => { if (sync && sync.dirty.size && !shutting) { sync.flush(); if (store.bad) e.preventDefault(); } });

// Re-drawing the side panel must not take the cursor out of the box someone is writing in.
const LISTS = { cList: 'categories', tList: 'terms' };
function keepPlace(fn) {
  const el = document.activeElement, row = el && el.closest && el.closest('[data-i]'), box = row && row.parentElement, from = box && LISTS[box.id], it = from && S.p && S.p[from][+row.dataset.i], f = el && el.dataset && el.dataset.f;
  let a = null, b = null; try { a = el.selectionStart; b = el.selectionEnd; } catch (e) { /* not a text box */ }
  const tops = all('.pane').map(p => p.scrollTop); fn(); all('.pane').forEach((p, i) => { p.scrollTop = tops[i]; });
  if (!it || !f || document.contains(el)) return;
  const i = S.p[from].findIndex(x => x.id === it.id), n = i >= 0 && box.querySelector(`[data-i="${i}"] [data-f="${f}"]`); if (!n) return;
  n.focus({ preventScroll: true }); try { if (a !== null) n.setSelectionRange(a, b); } catch (e) { /* not a text box */ }
}
// What a colleague changed has come in and is already joined with what is on this screen.
function arrive(k, doc, hits, seen, fresh) {
  if (k[0] === '_') { S.docs[k] = doc; X.settings(); return; }
  const was = S.docs[k], d = L.clean(doc); d.viewDept = was ? was.viewDept || '' : ''; S.docs[k] = d;
  if (k === S.cur) {
    const untouched = !$('fAct').hidden && S.editId && formNow() === S.form;
    keepPlace(() => { S.p = d; S.last = JSON.stringify(d); same = null; if (S.month !== 'all' && was && (was.year !== d.year || was.startMonth !== d.startMonth)) S.month = 'all'; fillAll(); draw(); });
    if (S.editId) { const a = d.activities.find(x => x.id === S.editId); if (!a) { if (untouched) closeAct(); } else if (untouched && !M.eq(a, S.orig)) refill(a); }
    buttons();
  } else { fillPick(); if (!S.cur && !quiet) open(k); }
  if (hits.length) clashed(k, hits);
  else if (!quiet && !fresh && $('toast').hidden) { const t = told(seen); if (t) toast((k === S.cur ? 'Colleague\'s change: ' : `A colleague changed “${d.name}”: `) + t); }
}
const PART = { title: 'Title', name: 'Name', year: 'Year', motto: 'Motto', logo: 'Logo', hijriStarts: 'Hijri dates', hijriOffset: 'Hijri difference', offDays: 'Weekly day off', departments: 'Departments', headerRight: 'Right text', headerLeft: 'Left text', cat: 'Category', dept: 'Department', from: 'Date', to: 'Date', repeat: 'Date', lane: 'Row', bg: 'Colours', fg: 'Text colour', color: 'Colours', style: 'Style' };
function told(seen) {
  const l = Object.entries(seen).map(([k, o]) => { const v = o.b || o.a; return /^(activities|categories|terms)\//.test(k) ? (v ? `“${v.title || v.name || ''}”${!o.b ? ' Delete' : ''}` : '') : /\*$/.test(k) ? '' : PART[k] || 'Settings'; }).filter(Boolean), u = [...new Set(l)];
  return u.length ? u.slice(0, 2).join(', ') + (u.length > 2 ? ` and ${u.length - 2} more` : '') : '';
}
// Both changed the same thing: the colleague's stays in place and this person chooses.
let both = [];
function clashed(k, hits) {
  const ask = hits.filter(h => !h.kept), kept = hits.filter(h => h.kept);
  if (kept.length && !ask.length) toast(`One colleague deleted “${((kept[0].mine || kept[0].theirs) || {}).title || ((kept[0].mine || kept[0].theirs) || {}).name || ''}” and another changed it, so it was kept`);
  if (!ask.length) return;
  both.push(...ask.map(h => Object.assign({ k }, h)));
  const val = (h, x, f) => { if (['from', 'to', 'repeat'].includes(f) && h.col === 'activities') return when(x); const v = h.key ? x : x[f]; if (f === 'cat') return ((S.docs[h.k].categories || []).find(c => c.id === v) || {}).name || ''; if (v === true || v === false) return v ? 'Yes' : 'No'; if (typeof v === 'object' && v) return 'Changed'; return f === 'logo' ? 'Logo' : String(v ?? '') || 'Empty'; };
  $('bList').innerHTML = join(both.map(h => {
    const fs = h.key ? [h.key] : [...new Set(h.fields.map(f => f === 'to' || f === 'repeat' ? 'from' : f))];
    return `<div class="mp"><b>${esc(h.key ? PART[h.key] || 'Settings' : h.theirs.title || h.theirs.name || '')}</b>${fs.map(f => `<p class="note">${h.key ? '' : esc(PART[f] || 'Order') + ', '}Colleague: ${esc(val(h, h.theirs, f))}<br>${h.key ? '' : esc(PART[f] || 'Order') + ', '}You: ${esc(val(h, h.mine, f))}</p>`).join('')}</div>`;
  }).join('')); if (!$('dlgBoth').open) $('dlgBoth').showModal();
}
$('dlgBoth').onclose = () => { both = []; };
$('bTheirs').onclick = () => $('dlgBoth').close();
$('bMine').onclick = () => {
  const l = both; $('dlgBoth').close();
  for (const k of new Set(l.map(h => h.k))) {
    const d = S.docs[k]; if (!d) continue;
    l.filter(h => h.k === k).forEach(h => {
      if (h.key) { if (h.mine === undefined) delete d[h.key]; else d[h.key] = h.mine; return; }
      const it = (d[h.col] || []).find(x => x.id === h.id); if (!it) { d[h.col].push(h.mine); return; }
      h.fields.forEach(f => { if (h.mine[f] === undefined) delete it[f]; else it[f] = h.mine[f]; });
    });
    if (k === S.cur) { fillAll(); changed(); } else touch(k);
  }
};
function lost(k, had) {
  if (k[0] === '_') return X.settings();
  const mine = k === S.cur; if (mine) open(plans()[0]); else fillPick();
  toast(`A colleague deleted the planner “${had.name}”`, S.ro ? '' : 'Bring back', S.ro ? null : () => add(had, k));
}

// ---------- change, undo ----------
// A step is kept as «before» and «after», so taking it back leaves alone what a colleague did in between.
let same = null, sameT = 0;
function changed(what) {                                              // what: a name for one field, so typing in it is one step back
  const j = JSON.stringify(S.p); if (j === S.last) return;
  if (S.ro) { S.last = j; draw(); return; }
  const now = Date.now(), joined = what && what === same && now - sameT < 1500 && S.undo.length;
  if (joined) S.undo[S.undo.length - 1][1] = j; else { S.undo.push([S.last, j]); if (S.undo.length > 100) S.undo.shift(); }
  same = what || null; sameT = now; S.redo = []; S.last = j;
  S.docs[S.cur] = S.p; buttons(); draw(); touch(S.cur);
}
function step(from, to, back) {
  if (!from.length || !S.p) return;
  const s = from.pop(), r = M.merge3(JSON.parse(s[back ? 1 : 0]), JSON.parse(s[back ? 0 : 1]), S.p); to.push(s);
  S.p = L.clean(r.doc); S.last = JSON.stringify(S.p); S.docs[S.cur] = S.p; same = null;
  if (r.hits.some(h => !h.kept)) toast('A colleague changed this later too, so it was left alone');
  if (S.editId && !S.p.activities.some(a => a.id === S.editId)) closeAct();
  fillAll(); buttons(); draw(); touch(S.cur);
}
const undo = () => step(S.undo, S.redo, true), redo = () => step(S.redo, S.undo, false);
function buttons() {
  $('bUndo').disabled = !S.undo.length; $('bRedo').disabled = !S.redo.length;
  ['bDup', 'bPrint', 'bExp'].forEach(b => { $(b).disabled = !S.p; });
}
$('bUndo').onclick = undo; $('bRedo').onclick = redo;

function open(k) {
  S.cur = k && S.docs[k] ? k : null; S.p = S.cur ? L.clean(S.docs[S.cur]) : null; if (S.p) { S.docs[S.cur] = S.p; const v = (S.prefs.views || {})[S.cur]; S.p.viewDept = S.p.departments.includes(v) ? v : ''; }
  S.undo = []; S.redo = []; S.last = JSON.stringify(S.p); S.month = 'all'; same = null;
  closeAct(); fillAll(); buttons(); draw(); pref({ cur: S.cur });
}
function add(p, k) { const i = k || id('p'); S.docs[i] = M.ids(p); open(i); touch(i); return i; }
function fillAll() { fillPick(); fillView(); fillCats(); fillTerms(); fillHijri(); fillSettings(); fillDepts(); }
function fillPick() {
  const ids = plans().sort((a, b) => String(S.docs[a].name).localeCompare(String(S.docs[b].name), 'ur'));
  $('pick').innerHTML = ids.map(k => `<option value="${esc(k)}"${k === S.cur ? ' selected' : ''}>${esc(S.docs[k].name || 'Untitled')}</option>`).join('') || '<option>—</option>';
  $('empty').hidden = !!S.p; $('fit').hidden = !S.p; $('side').inert = false;
  all('.pane').forEach(x => { x.inert = !S.p && x.id !== 'tData'; });
}
$('pick').onchange = async () => { if (await leave()) open($('pick').value); else $('pick').value = S.cur; };

// ---------- the poster ----------
const only = () => S.month === 'all' ? null : [+S.month];
// Jameel Noori has no loose hamza above; «یٔ» and «ۂ» are drawn with its own joined letters. The saved text is not touched.
const join = s => s.replace(/\u06CC\u0654/g, '\u0626').replace(/\u06C1\u0654/g, '\u06C2'), joined = r => { r.html = join(r.html); return r; }, marked = (r, p) => { r.html = X.mark(r.html, p); return r; };
const paint = (p, m) => { const o = { clash: R.clashes(p) }; if (m) o.only = m; return marked(joined(R.render(X.view(p), o)), p); };
function draw() {
  const box = $('poster');
  if (!S.p) { box.innerHTML = ''; $('clashMsg').hidden = true; fillList(); return; }
  S.clash = R.clashes(S.p);
  const o = { today: today(), clash: S.clash }; if (only()) o.only = only();
  const r = marked(joined(R.render(X.view(S.p), o)), S.p); S.w = r.w; S.h = r.h;
  box.innerHTML = r.html; box.style.width = r.w + 'px'; box.style.height = r.h + 'px';
  scale(); fitLabels(box); marks(); fillList();
  const bad = Object.keys(S.clash).length;
  $('clashMsg').hidden = !bad; $('clashMsg').textContent = `${count(bad)} on a day off`; X.drawn();
}
function scale() {
  if (!S.p) return;
  const st = $('stage'), w = (st.clientWidth - 30) / S.w, h = (st.clientHeight - 30) / S.h;
  const near = innerWidth < 760 && S.month !== 'all';                     // on a phone one month is shown large enough to touch, and slides sideways
  S.k = near && typeof S.zoom === 'string' ? 1.1 : Math.max(0.2, Math.min(4, S.zoom === 'wide' ? w : S.zoom === 'page' ? Math.min(w, h) : S.zoom));
  $('poster').style.transform = `scale(${S.k})`;
  $('fit').style.width = S.w * S.k + 'px'; $('fit').style.height = S.h * S.k + 'px';
  $('zNow').textContent = Math.round(S.k * 100) + '%';
}
function marks() {
  const a = $('aFrom').value, b = $('aTo').value || a, on = !$('fAct').hidden && !S.editId && a;
  all('#poster .pl-date[data-date]').forEach(d => d.classList.toggle('sel', !!on && d.dataset.date >= (a < b ? a : b) && d.dataset.date <= (a < b ? b : a)));
  all('#poster [data-id]').forEach(d => d.classList.toggle('on', !!S.editId && d.dataset.id === S.editId));
}
new ResizeObserver(() => S.p && typeof S.zoom === 'string' && scale()).observe($('stage'));
const zoom = z => { S.zoom = z; scale(); pref({ zoom: z }); };
$('zIn').onclick = () => zoom(Math.min(4, S.k * 1.2)); $('zOut').onclick = () => zoom(Math.max(0.3, S.k / 1.2));
$('zWide').onclick = () => zoom('wide'); $('zPage').onclick = () => zoom('page');
$('stage').addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); (e.deltaY < 0 ? $('zIn') : $('zOut')).click(); }, { passive: false });
function side(hide) { document.body.classList.toggle('wide', hide); $('bSide').textContent = hide ? 'Show the panel' : 'Hide the panel'; pref({ hide }); }
$('bSide').onclick = () => side(!document.body.classList.contains('wide'));

function fillView() {
  const p = S.p, ds = p ? p.departments : [];
  $('lvDept').hidden = !ds.length;
  $('vDept').innerHTML = '<option value="">All</option>' + ds.map(d => `<option${arIf(d)}${p.viewDept === d ? ' selected' : ''}>${esc(d)}</option>`).join(''); arCls($('vDept'), isAr($('vDept').value));
  $('vMonth').innerHTML = '<option value="all">Whole year</option>' + (p ? R.monthList(p).map((m, i) => `<option value="${i}"${S.month === String(i) ? ' selected' : ''}>${R.MON_UR[m.m]} ${m.y}</option>`).join('') : '');
}
$('vDept').onchange = () => { S.p.viewDept = $('vDept').value; pref({ views: Object.assign({}, S.prefs.views, { [S.cur]: S.p.viewDept }) }); arCls($('vDept'), isAr(S.p.viewDept)); changed('viewDept'); };
$('vMonth').onchange = () => { S.month = $('vMonth').value; draw(); if (innerWidth < 760) $('stage').scrollLeft = -99999; };   // the 1st comes first
$('clashMsg').onclick = () => { side(false); tab('tAct'); setShow('bad'); };

// Dates: press on one, pull to another. A single click gives «از», the next click «تا».
const dateAt = (x, y) => { const e = document.elementFromPoint(x, y), c = e && e.closest('#poster [data-date],#poster [data-day]'); return c ? c.dataset.date || c.dataset.day : null; };
let drag = null;
$('poster').addEventListener('pointerdown', e => {
  if (e.button || S.ro) return;
  if (e.target.closest('[data-id]')) return;
  const d = dateAt(e.clientX, e.clientY); if (!d) return;
  drag = { a: d, b: d, touch: e.pointerType === 'touch' }; hideTip();
});
window.addEventListener('pointercancel', () => { drag = null; });            // a finger that scrolls is not choosing dates
window.addEventListener('pointermove', e => {
  if (!drag || drag.touch) return;
  const d = dateAt(e.clientX, e.clientY); if (!d || d === drag.b) return;
  drag.b = d; const [a, b] = [drag.a, d].sort();
  all('#poster .pl-date[data-date]').forEach(x => x.classList.toggle('sel', x.dataset.date >= a && x.dataset.date <= b));
});
window.addEventListener('pointerup', async () => {
  if (!drag) return; const { a, b } = drag; drag = null;
  if (S.editId && !(await leave())) { marks(); return; }
  if (S.editId || $('fAct').hidden) newAct();
  if (a !== b) { [$('aFrom').value, $('aTo').value] = [a, b].sort(); S.from = null; }
  else if (S.from && !$('aTo').value) { [$('aFrom').value, $('aTo').value] = [S.from, a].sort(); S.from = null; }
  else { $('aFrom').value = a; $('aTo').value = ''; S.from = a; }
  side(false); tab('tAct'); echo(); marks(); if (!matchMedia('(pointer:coarse)').matches) $('aTitle').focus();
});
$('poster').addEventListener('click', async e => { const b = e.target.closest('[data-id]'); if (!b) return; if (S.ro) return tellAct(b.dataset.id); if (await leave()) editAct(b.dataset.id); });

// ---------- hint under the pointer ----------
const tip = $('tip'), hideTip = () => { tip.hidden = true; };
$('poster').addEventListener('pointermove', e => {
  if (drag || !S.p) return hideTip();
  const act = e.target.closest('[data-id]'), cats = Object.fromEntries(S.p.categories.map(c => [c.id, c]));
  const line = a => `<div><i style="background:${hex((cats[a.cat] || {}).bg, '#999999')}"></i>${esc(a.title)}</div>`;
  let h = '';
  if (act) { const a = S.p.activities.find(x => x.id === act.dataset.id); if (a) h = `<b>${esc(when(a))}</b>${line(a)}${a.dept ? esc(a.dept) : ''}`; }
  else {
    const d = dateAt(e.clientX, e.clientY);
    if (d) { const k = +d.replace(/-/g, ''), seen = new Set(); h = `<b>${esc(sayDay(d))}${S.p.showHijri !== false ? ', ' + esc(sayHij(d)) : ''}</b>` + R.spans(S.p, cats).filter(x => x.fk <= k && x.tk >= k && !seen.has(x.a) && seen.add(x.a)).map(x => line(x.a)).join(''); }
  }
  if (!h) return hideTip();
  tip.innerHTML = join(h); tip.hidden = false;
  const w = tip.offsetWidth, t = tip.offsetHeight;
  tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, e.clientX - w / 2)) + 'px';
  tip.style.top = (e.clientY + 22 + t > innerHeight ? e.clientY - t - 14 : e.clientY + 22) + 'px';
});
$('poster').addEventListener('pointerleave', hideTip);

// ---------- tabs ----------
function tab(k) { all('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === k)); all('.pane').forEach(p => { p.hidden = p.id !== k; }); if (k === 'tData') fillBackups(); }
all('.tabs button').forEach(b => { b.onclick = () => tab(b.dataset.t); });

// ---------- one activity ----------
$('aWd').innerHTML = R.DAY_UR.map((d, i) => `<option value="${i}">${d}</option>`).join('');
$('aLane').innerHTML = '<option value="">Automatic</option>' + [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option>${n}</option>`).join('');
let setCat = () => {};
function fillForm(cat, dept) {
  const cs = S.p ? S.p.categories : [], ds = S.p ? S.p.departments : [];
  $('aCat').innerHTML = cs.map(c => `<button type="button" role="radio" data-v="${esc(c.id)}" style="background:${c.style === 'outline' ? '#fff' : hex(c.bg, '#999999')};color:${c.style === 'outline' ? hex(c.bg, '#000000') : hex(c.fg, '#000000')}${c.style === 'outline' ? ';border-color:' + hex(c.bg, '#999999') : ''}">${esc(c.name)}</button>`).join('') || '<span class="note">Make a category in “Categories” first.</span>';
  setCat = pickOne($('aCat'), cs.some(c => c.id === cat) ? cat : cs[0] && cs[0].id);
  $('lDept').hidden = !ds.length;
  $('aDept').innerHTML = '<option value="">For all</option>' + [...new Set([...ds, ...(dept ? [dept] : [])])].map(d => `<option${arIf(d)}${d === dept ? ' selected' : ''}>${esc(d)}</option>`).join('');
}
const arForm = () => { arCls($('aTitle'), $('aAr').checked); arCls($('aDept'), isAr($('aDept').value)); }; $('aAr').onchange = $('aDept').onchange = arForm;
function repUI() { const k = $('aRep').value; $('repBox').hidden = $('repNote').hidden = !k; $('lN').hidden = k !== 'nth'; $('lWd').hidden = k === 'date'; $('lDay').hidden = k !== 'date'; }
$('aRep').onchange = () => { const d = R.ymd($('aFrom').value); if (d && !S.editId) { $('aWd').value = new Date(d[0], d[1], d[2]).getDay(); $('aDay').value = d[2]; $('aN').value = Math.min(4, Math.ceil(d[2] / 7)); } if ($('aRep').value && $('aTo').value === $('aFrom').value) $('aTo').value = ''; repUI(); echo(); };
function echo() {
  let a = $('aFrom').value, b = $('aTo').value || a, t = '';
  if (R.ymd(a) && R.ymd(b)) {
    if (b < a) [a, b] = [b, a];
    const n = L.num(b) - L.num(a) + 1;
    if ($('aRep').value) t = `${say(a)} until ${$('aTo').value ? say(b) : 'the end of the year'}`;
    else { t = n === 1 ? sayDay(a) : `${sayDay(a)} to ${sayDay(b)}, ${n} days`; if (n === 1 && S.p.showHijri !== false) t += `, ${sayHij(a)}`; }
    const [y0, y1] = L.yearSpan(S.p); if (L.num(b) < y0 || L.num(a) > y1) t += '. This date is outside this planner\'s year.';
  }
  $('aEcho').textContent = t; X.note();
}
['aFrom', 'aTo'].forEach(i => { $(i).addEventListener('input', () => { S.from = null; echo(); marks(); }); });
const formNow = () => JSON.stringify([...['aTitle', 'aFrom', 'aTo', 'aDept', 'aRep', 'aN', 'aWd', 'aDay', 'aLane'].map(i => $(i).value), $('aAr').checked, $('aCat').dataset.v, X.now()]);
// Before leaving a half-changed activity: keep the change?
async function leave() {
  if ($('fAct').hidden || !S.editId || formNow() === S.form) return true;
  const v = await ask('The change to this activity is not saved yet.', 'Save', 'Drop the change', false);
  return v === null ? false : v ? saveAct() : true;
}
function showForm(edit) {
  $('fAct').hidden = false; $('aNew').hidden = true; $('aHead').textContent = edit ? 'Edit activity' : 'New activity';
  $('aSave').textContent = edit ? 'Save the change' : 'Add'; $('aDel').hidden = $('aCopy').hidden = !edit; $('aMsg').textContent = '';
  $('aMore').open = !!($('aRep').value || $('aDept').value || $('aLane').value || $('aAr').checked || X.now());
  repUI(); arForm(); echo(); S.form = formNow(); marks(); $('tAct').scrollTop = 0;
}
function newAct() {
  if (!S.p || S.ro) return; const cat = $('aCat').dataset.v;
  S.editId = null; S.orig = null; S.from = null; ['aFrom', 'aTo', 'aTitle', 'aLane', 'aRep'].forEach(i => { $(i).value = ''; }); $('aAr').checked = false;
  fillForm(cat, S.p.viewDept); X.fill(null); showForm(false); fillList();
}
const tellAct = k => { if (X.open(k)) return; const a = S.p.activities.find(x => x.id === k); if (a) toast(`${a.title}: ${when(a)}${a.dept ? ', ' + a.dept : ''}`); };
function editAct(k) {
  const a = S.p.activities.find(x => x.id === k); if (!a) return; if (S.ro) return tellAct(k);
  S.editId = k; S.orig = M.copy(a); S.from = null; const r = a.repeat || {};
  fillForm(a.cat, a.dept); $('aFrom').value = a.from || ''; $('aTo').value = a.to || ''; $('aTitle').value = a.title || ''; $('aLane').value = a.lane ? String(a.lane) : ''; $('aAr').checked = !!a.ar;
  $('aRep').value = r.kind || ''; $('aWd').value = String(r.wd ?? 4); $('aN').value = String(r.n ?? 1); $('aDay').value = r.day || 1;
  X.fill(a); side(false); tab('tAct'); showForm(true); fillList();
}
function closeAct() { S.editId = null; S.orig = null; S.from = null; $('fAct').hidden = true; $('aNew').hidden = false; ['aFrom', 'aTo'].forEach(i => { $(i).value = ''; }); marks(); fillList(); }
function saveAct() {
  let f = $('aFrom').value, t = $('aTo').value || f; const title = $('aTitle').value.trim(), k = $('aRep').value, cat = $('aCat').dataset.v;
  const no = m => { $('aMsg').textContent = m; return false; };
  if (!title) { $('aTitle').focus(); return no('Write a title.'); }
  if (!R.ymd(f)) { $('aFrom').focus(); return no('Choose a date.'); }
  if (!cat) return no('Make a category in “Categories” first.');
  if (t < f) [f, t] = [t, f];
  let repeat;
  if (k === 'weekly') repeat = { kind: 'weekly', wd: +$('aWd').value };
  if (k === 'nth') repeat = { kind: 'nth', n: +$('aN').value, wd: +$('aWd').value };
  if (k === 'date') { const d = parseInt($('aDay').value, 10); if (!(d >= 1 && d <= 31)) return no('The date must be from 1 to 31.'); repeat = { kind: 'date', day: d }; }
  if (repeat && !$('aTo').value) { const e = R.monthList(S.p)[11]; t = R.iso(e.y, e.m, e.days); }
  const data = { from: f, to: t, title, cat, lane: $('aLane').value ? +$('aLane').value : null };
  if ($('aAr').checked) data.ar = true; if ($('aDept').value && !$('lDept').hidden) data.dept = $('aDept').value; if (repeat) data.repeat = repeat; X.read(data);
  const stop = X.stop(data); if (stop) return no(stop);
  const isNew = !S.editId; let a = S.p.activities.find(x => x.id === S.editId);
  const hits = [];
  if (a) {                                                             // only what this person changed is written; a colleague may have changed the rest meanwhile
    const me = Object.assign({}, S.orig || a); delete me.repeat; delete me.dept; delete me.ar; X.keys.forEach(x => delete me[x]); Object.assign(me, data); X.saved(S.orig || a, me);
    const r = M.mergeItem(S.orig || a, me, a, M.COLS.activities, hits); if (hits.length) clashed(S.cur, [{ col: 'activities', id: a.id, fields: hits, mine: me, theirs: M.copy(a) }]);
    Object.keys(a).forEach(x => delete a[x]); Object.assign(a, r);
  } else { a = Object.assign({ id: id('a') }, data); S.p.activities.push(a); }
  closeAct(); changed();
  const c = S.clash[a.id];
  if (!hits.length) toast(c ? `${isNew ? 'Added' : 'Saved'}, but it falls on a day off: ${c.slice(0, 2).map(sayDay).join(', ')}${c.length > 2 ? ' etc.' : ''}` : `“${title}” ${isNew ? 'Added' : 'Saved'}`);
  return true;
}
function delAct(k) {
  const a = S.p.activities.find(x => x.id === k); if (!a) return;
  S.p.activities = S.p.activities.filter(x => x.id !== k); closeAct(); changed(); toast(`“${a.title}” deleted`, 'Bring back', undo);
}
$('fAct').addEventListener('submit', e => { e.preventDefault(); saveAct(); });
$('aNew').onclick = () => { newAct(); $('aTitle').focus(); };
$('aClear').onclick = async () => { if (await leave()) closeAct(); };
$('aDel').onclick = () => delAct(S.editId);
$('aCopy').onclick = () => { S.editId = null; S.orig = null; showForm(false); $('aTitle').focus(); toast('A copy is open: change the date or title and add it'); };

// ---------- list ----------
function setShow(v) { S.show = v; all('#aShow button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === v)); fillList(); }
$('aShow').onclick = e => { const b = e.target.closest('button'); if (b) setShow(b.dataset.s); };
$('aFind').oninput = () => fillList();
function fillList() {
  if (!S.p) { $('aList').innerHTML = ''; return; }
  const cats = Object.fromEntries(S.p.categories.map(c => [c.id, c])), q = $('aFind').value.trim(), now = today();
  const rows = S.p.activities.filter(a => (!S.p.viewDept || !a.dept || a.dept === S.p.viewDept)
    && (S.show !== 'next' || (a.to || a.from) >= now) && (S.show !== 'rep' || (a.repeat && a.repeat.kind)) && (S.show !== 'bad' || S.clash[a.id])
    && (!q || [a.title, (cats[a.cat] || {}).name, a.dept].some(x => String(x || '').includes(q)))).sort((a, b) => String(a.from).localeCompare(String(b.from)));
  $('aList').innerHTML = join(rows.map(a => {
    const c = cats[a.cat] || {}, cl = S.clash[a.id];
    return `<button type="button" class="it${a.id === S.editId ? ' on' : ''}" data-e="${esc(a.id)}"><i style="background:${hex(c.bg, '#999999')}"></i><span${a.ar ? ' class="ar"' : ''}>${esc(a.title)}<small>${esc(when(a))}, ${esc(c.name || 'No category')}${a.dept ? ', ' + esc(a.dept) : ''}</small>${cl ? `<small class="hot">On a day off: ${esc(cl.slice(0, 3).map(say).join(', '))}${cl.length > 3 ? ' etc.' : ''}</small>` : ''}</span></button>`;
  }).join('')) || `<p class="note">${S.p.activities.length ? 'No activity matches this choice.' : 'No activity yet. Drag over dates on the planner to begin.'}</p>`;
}
$('aList').onclick = async e => { const b = e.target.closest('[data-e]'); if (b && await leave()) editAct(b.dataset.e); };

// ---------- categories ----------
const STY = [['bar', 'Bar'], ['outline', 'Outline'], ['dates', 'Dates only']];
function fillCats() {
  $('cMsg').textContent = '';
  $('cList').innerHTML = (S.p ? S.p.categories : []).map((c, i, l) => `<div class="cat" data-i="${i}"><div class="l">
    <input type="color" value="${hex(c.bg, '#999999')}" data-f="bg" title="Background colour" aria-label="Background colour"><input type="color" value="${hex(c.fg, '#000000')}" data-f="fg" title="Text colour" aria-label="Text colour">
    <input type="text" value="${esc(c.name)}" data-f="name" maxlength="60" aria-label="Category name">
    <button class="sq" data-m="-1" type="button" title="Up"${i ? '' : ' disabled'}>↑</button><button class="sq" data-m="1" type="button" title="Down"${i < l.length - 1 ? '' : ' disabled'}>↓</button><button class="sq x" data-x="1" type="button" title="Delete">×</button></div>
    <div class="m"><select data-f="style" aria-label="Style">${STY.map(s => `<option value="${s[0]}"${(c.style || 'bar') === s[0] ? ' selected' : ''}>${s[1]}</option>`).join('')}</select>
    <label class="chk"><input type="checkbox" data-f="markDates"${c.markDates ? ' checked' : ''}>Colour dates too</label><label class="chk"><input type="checkbox" data-f="offTime"${c.offTime ? ' checked' : ''}>Counts as off</label></div></div>`).join('');
  if (!$('fAct').hidden) fillForm($('aCat').dataset.v, $('aDept').value);
}
$('cList').addEventListener('input', e => {
  const f = e.target.dataset.f, i = +e.target.closest('.cat').dataset.i; if (!f) return;
  S.p.categories[i][f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; changed('cat' + i + f);
  if (!$('fAct').hidden) fillForm($('aCat').dataset.v, $('aDept').value);
});
$('cList').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.closest('.cat').dataset.i, cs = S.p.categories;
  if (b.dataset.m) { const j = i + +b.dataset.m; if (!cs[j]) return; [cs[i], cs[j]] = [cs[j], cs[i]]; }
  else {
    const n = S.p.activities.filter(a => a.cat === cs[i].id).length;
    if (n) { $('cMsg').textContent = `“${cs[i].name}” has ${count(n)}. Move them to another category or delete them first.`; return; }
    const nm = cs[i].name; cs.splice(i, 1); toast(`“${nm}” deleted`, 'Bring back', undo);
  }
  fillCats(); changed();
};
$('cAdd').onclick = () => { S.p.categories.push({ id: id('c'), name: 'New category', bg: ['#f7caac', '#b4c7e7', '#c9b8e8', '#a8d8c8', '#e2c97f'][S.p.categories.length % 5], fg: '#000000', style: 'bar', markDates: false, offTime: false }); fillCats(); changed(); const t = all('#cList input[type=text]').pop(); t.focus(); t.select(); };

// ---------- terms ----------
function fillTerms() {
  $('tList').innerHTML = (S.p ? S.p.terms : []).map((t, i) => `<div class="cat" data-i="${i}"><div class="l"><input type="color" value="${hex(t.color, '#2e75b6')}" data-f="color" aria-label="Colours"><input type="text" value="${esc(t.name)}" data-f="name" maxlength="60" aria-label="Term name"><button class="sq x" type="button" title="Delete">×</button></div>
    <div class="two"><label>From<input type="date" value="${esc(t.from)}" data-f="from"></label><label>To<input type="date" value="${esc(t.to)}" data-f="to"></label></div></div>`).join('') || '<p class="note">No term yet.</p>';
}
$('tList').addEventListener('input', e => { const i = +e.target.closest('.cat').dataset.i, f = e.target.dataset.f; S.p.terms[i][f] = e.target.value; changed('term' + i + f); });
$('tList').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.p.terms.splice(+b.closest('.cat').dataset.i, 1); fillTerms(); changed(); toast('Term deleted', 'Bring back', undo); };
$('tAdd').onclick = () => {
  const ms = R.monthList(S.p), n = S.p.terms.length, a = ms[n % 2 ? 6 : 0], e = ms[n % 2 ? 11 : 5];
  S.p.terms.push({ id: id('t'), name: 'Term ' + (n + 1), from: R.iso(a.y, a.m, 1), to: R.iso(e.y, e.m, e.days), color: ['#2e75b6', '#c55a11', '#7030a0'][n % 3] }); fillTerms(); changed();
};

// ---------- Hijri ----------
function fillHijri() {
  $('hMsg').textContent = ''; if (!S.p) { $('hList').innerHTML = ''; return; }
  const s = L.hijriStarts(S.p), [a, z] = L.yearSpan(S.p), fixed = !!(S.p.hijriStarts || []).length;
  $('hList').innerHTML = s.map((x, i) => { const n = L.num(x.from), end = s[i + 1] ? L.num(s[i + 1].from) : n + 30; if (!i || end <= a || n > z) return ''; const w = R.HIJ_UR[x.m - 1];
    return `<div class="hj"><span>${w} ${x.y} AH<small>from ${esc(sayDay(x.from))}, ${end - n} days</small></span><button class="sq" type="button" data-i="${i}" data-b="-1" title="One day earlier" aria-label="${w} one day earlier">−</button><button class="sq" type="button" data-i="${i}" data-b="1" title="One day later" aria-label="${w} one day later">+</button></div>`; }).join('');
  $('hNote').textContent = 'This number is the difference from the Saudi (Umm al-Qura) calculation. In Pakistan it is usually 1.'; $('hReset').hidden = !fixed;
}
$('hList').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const r = L.shiftHijri(S.p, +b.dataset.i, +b.dataset.b);
  if (r.error) { $('hMsg').textContent = r.month ? `That would make ${R.HIJ_UR[r.month - 1]} ${r.days} days long, but a Hijri month has 29 or 30 days.` : 'This month cannot move in that direction.'; return; }
  S.p.hijriStarts = r.starts; const y = $('tHij').scrollTop; fillHijri(); $('tHij').scrollTop = y; changed();
};
$('hReset').onclick = () => { delete S.p.hijriStarts; fillHijri(); changed(); toast('All months now follow the calculation', 'Bring back', undo); };

// ---------- settings ----------
$('sStart').innerHTML = R.MON_UR.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
$('sWeek').innerHTML = R.DAY_UR.map((d, i) => `<option value="${i}">${d}</option>`).join('');
$('sDays').innerHTML = R.DAY_UR.map((d, i) => `<label class="chk"><input type="checkbox" data-day="${i}">${d}</label>`).join('');
const THEMES = [['Green', '#0b6b3a', '#e6b8b7'], ['Turquoise', '#0f6e78', '#cfe4e6'], ['Blue', '#1f4e8c', '#d6dfee'], ['Purple', '#5b3a86', '#e2d8ee'], ['Maroon', '#8c2f39', '#f0d9d2'], ['Grey', '#3f4a50', '#dcdfe1']];
$('sThemes').innerHTML = THEMES.map((t, i) => `<button type="button" data-i="${i}" title="${t[0]}" aria-label="${t[0]}" style="background:linear-gradient(${t[1]} 62%,${t[2]} 62%)"></button>`).join('');
function markTheme() { all('#sThemes button').forEach((b, i) => b.setAttribute('aria-pressed', !!S.p && S.p.bandColor === THEMES[i][1] && S.p.offDayColor === THEMES[i][2])); }
$('sThemes').onclick = e => { const b = e.target.closest('button'); if (!b) return; const t = THEMES[+b.dataset.i]; S.p.bandColor = S.p.titleColor = t[1]; S.p.offDayColor = t[2]; fillSettings(); changed(); };
const BOOL = k => S.p[k] !== false && !!(S.p[k] ?? true);
function fillSettings() {
  if (!S.p) return;
  all('[data-k]').forEach(el => { if (el === document.activeElement && el.type !== 'checkbox') return; if (el.type === 'checkbox') el.checked = BOOL(el.dataset.k); else el.value = S.p[el.dataset.k] ?? ''; });
  arCls(document.querySelector('[data-k=motto]'), S.p.motto && BOOL('mottoArabic'));
  all('#sDays [data-day]').forEach(el => { el.checked = S.p.offDays.includes(+el.dataset.day); });
  $('sLogoImg').hidden = $('sLogoX').hidden = !S.p.logo; if (S.p.logo) $('sLogoImg').src = S.p.logo; markTheme();
}
all('[data-k]').forEach(el => el.addEventListener('input', () => {
  if (!S.p) return; const k = el.dataset.k; let v = el.type === 'checkbox' ? el.checked : el.value;
  if (['year', 'startMonth', 'weekStart', 'minLanes', 'hijriOffset'].includes(k)) {
    v = parseInt(v, 10); if (isNaN(v)) return;
    if (k === 'year' && (v < 1990 || v > 2100)) return;
    if (k === 'hijriOffset') { v = Math.max(-3, Math.min(3, v)); if (S.p.hijriStarts) S.p.hijriStarts = L.shiftAll(S.p, v - (+S.p.hijriOffset || 0)); }
    if (k === 'minLanes') v = Math.max(1, Math.min(8, v));
  }
  S.p[k] = v;
  if (k === 'year' || k === 'startMonth') S.month = 'all';
  changed(k); if (k === 'name') fillPick(); if (['year', 'startMonth'].includes(k)) fillView(); if (['year', 'startMonth', 'hijriOffset', 'showHijri'].includes(k)) fillHijri(); if (/Color$/.test(k)) markTheme(); if (/^motto/.test(k)) arCls(document.querySelector('[data-k=motto]'), S.p.motto && BOOL('mottoArabic'));
}));
$('sDays').onchange = () => { S.p.offDays = all('#sDays [data-day]:checked').map(x => +x.dataset.day); changed(); };
$('sLogo').onchange = async () => {
  const f = $('sLogo').files[0]; $('sLogo').value = ''; if (!f || !S.p) return;
  const u = URL.createObjectURL(f), img = new Image(); img.src = u;
  try { await img.decode(); } catch (e) { URL.revokeObjectURL(u); toast('This picture could not be read. Choose a PNG or JPG.'); return; }
  const k = Math.min(1, 360 / img.height, 720 / img.width), cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
  let d = cv.toDataURL('image/png'); if (d.length > 400000) d = cv.toDataURL('image/webp', 0.9);
  S.p.logo = d; fillSettings(); changed(); toast('Logo added');
};
$('sLogoX').onclick = () => { S.p.logo = ''; fillSettings(); changed(); toast('Logo removed', 'Bring back', undo); };

// ---------- departments ----------
function fillDepts() { $('dList').innerHTML = (S.p ? S.p.departments : []).map((d, i) => `<div class="dp" data-i="${i}"><input type="text"${arIf(d)} value="${esc(d)}" maxlength="80" aria-label="Department name"><button class="sq x" type="button" title="Delete">×</button></div>`).join(''); }
$('dList').addEventListener('change', e => {
  const i = +e.target.closest('.dp').dataset.i, o = S.p.departments[i], v = e.target.value.trim();
  if (!v || (v !== o && S.p.departments.includes(v))) { e.target.value = o; toast(v ? 'This name is already there' : 'The name cannot be empty'); return; }
  S.p.departments[i] = v; S.p.activities.forEach(a => { if (a.dept === o) a.dept = v; }); if (S.p.viewDept === o) S.p.viewDept = v; fillView(); changed();
});
$('dList').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const i = +b.closest('.dp').dataset.i, o = S.p.departments[i], n = S.p.activities.filter(a => a.dept === o).length;
  if (n && !(await ask(`${count(n)} of “${o}” will become “For all”. Delete the department?`, 'Delete'))) return;
  S.p.departments.splice(i, 1); S.p.activities.forEach(a => { if (a.dept === o) delete a.dept; }); if (S.p.viewDept === o) S.p.viewDept = ''; fillDepts(); fillView(); changed(); toast('Department deleted', 'Bring back', undo);
};
const addDept = () => { const v = $('dNew').value.trim(); if (!v || !S.p) return; if (S.p.departments.includes(v)) return toast('This name is already there'); S.p.departments.push(v); $('dNew').value = ''; fillDepts(); fillView(); changed(); };
$('dAdd').onclick = addDept; $('dNew').onkeydown = e => { if (e.key === 'Enter') addDept(); };
function theme(v) { if (v === 'light' || v === 'dark') document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme; all('#theme button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === (v || 'auto'))); }
$('theme').onclick = e => { const b = e.target.closest('button'); if (b) { theme(b.dataset.s); pref({ theme: b.dataset.s }); } };

// ---------- planners ----------
const dots = cs => `<span class="dots">${cs.slice(0, 11).map(c => `<i style="background:${hex(c.bg, '#999999')}"></i>`).join('')}</span>`;
$('nPreset').innerHTML = Object.entries(PR.PRESETS).map(([k, v]) => `<button type="button" role="radio" data-v="${k}">${esc(v.label)}${dots(v.cats)}</button>`).join('');
pickOne($('nPreset'), 'academy');
const newOne = () => { $('nName').value = ''; $('nYear').value = new Date().getFullYear() + (new Date().getMonth() > 8 ? 1 : 0); $('dlgNew').showModal(); $('nName').focus(); };
$('bNew').onclick = $('eNew').onclick = newOne;
$('fNew').onsubmit = () => { const p = PR.blank($('nPreset').dataset.v, +$('nYear').value); p.name = $('nName').value.trim() || 'New planner'; p.hijriOffset = 1; if (S.p) p.logo = S.p.logo || ''; add(p); toast('The planner is ready. Drag over dates to add the first activity.'); };
function dupNote() {
  const y = +$('uYear').value, n = S.p.activities.filter(a => L.isHijri(S.p, a)).length, k = y !== +S.p.year;
  $('uHijL').hidden = !k || !n || !$('uActs').checked;
  $('uNote').textContent = !k ? 'An exact copy of the same year will be made.' : `All dates will move to ${y}. For a new year, do look them over once, because the weekdays change.`;
}
$('bDup').onclick = () => { $('uName').value = S.p.name + ' (copy)'; $('uYear').value = S.p.year; $('uActs').checked = $('uHij').checked = true; dupNote(); $('dlgDup').showModal(); $('uName').select(); };
$('uYear').oninput = $('uActs').onchange = () => { const y = $('uYear').value, o = String(S.p.year); if (/^\d{4}$/.test(y) && y !== o && S.p.name.includes(o) && $('uName').value === S.p.name + ' (copy)') $('uName').value = S.p.name.replaceAll(o, y); dupNote(); };
$('fDup').onsubmit = () => { const r = L.toYear(S.p, +$('uYear').value, { hijri: $('uHij').checked, empty: !$('uActs').checked }); r.p.name = $('uName').value.trim() || S.p.name; X.year(r.p, S.p); add(r.p); toast('Copy made' + (r.moved ? `, ${count(r.moved)} moved by the Hijri calendar` : '')); };
$('bDelP').onclick = async () => {
  const k = S.cur, p = S.p; if (!p || !(await ask(`“${p.name}” and its ${count(p.activities.length)} will be deleted. Are you sure?`, 'Delete', 'Cancel'))) return;
  try { await sync.drop(k); } catch (e) { return toast(e.kind === 'offline' ? 'No internet, so it could not be deleted' : 'Could not be deleted'); }
  open(plans()[0]); toast(`“${p.name}” deleted`, 'Bring back', () => add(p, k));
};

// ---------- backup, bringing in ----------
const size = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
const packed = docs => JSON.stringify({ app: 'saalana-planner', v: 1, at: new Date().toISOString(), planners: docs }, null, 1), jsonFile = (name, text) => F.give(new Blob([text], { type: 'application/json' }), name);
function backupFile() { if (!plans().length) return toast('No planner yet'); jsonFile(`Saalana-Planner-Backup-${today()}.json`, packed(Object.fromEntries(plans().map(k => [k, S.docs[k]])))); toast('Backup file downloaded'); }
$('kSave').onclick = backupFile;
async function fillBackups() {
  if (S.ro) return; const l = (await N.rpc('planner_backups').catch(() => [])).map(b => ({ file: b.n, kind: b.kind, t: b.at, size: b.size }));
  $('kList').innerHTML = l.map(b => { const t = new Date(b.t); return `<div class="bk"><span>${t.getDate()} ${R.MON_UR[t.getMonth()]} ${t.getFullYear()}<small>${b.kind === 'day' ? 'Daily' : 'Before a big change'}, ${n2(`${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`)}, ${n2(size(b.size))}</small></span><button type="button" class="btn ghost" data-g="${esc(b.file)}">File</button><button type="button" class="btn ghost" data-f="${esc(b.file)}">Bring back</button></div>`; }).join('') || '<p class="note">No backup yet.</p>';
}
$('kList').onclick = async e => { const b = e.target.closest('button'); if (b) try { const t = JSON.stringify(await N.rpc('planner_backup', { p_n: +(b.dataset.f || b.dataset.g) }), null, 1); if (b.dataset.f) bring(t); else jsonFile(`Saalana-Planner-Backup-${b.dataset.g}.json`, t); } catch (x) { toast('This backup could not be read'); } };
$('kOpen').onclick = $('eOpen').onclick = async () => { try { const t = await F.open(); if (t !== null) bring(t); } catch (e) { toast('The file could not be read'); } };
let coming = [];
function bring(text) {
  const l = L.readText(text); if (!l) return toast('No planner was found in this file');
  coming = l;
  $('mList').innerHTML = l.map((x, i) => { const old = x.id && S.docs[x.id], eq = old && L.same(old, x.p);
    return `<div class="mp" data-i="${i}"><label class="chk"><input type="checkbox"${eq ? '' : ' checked'}>${esc(x.p.name || 'Untitled')}</label><p class="note">${count(x.p.activities.length)}, year ${n2(+x.p.year)}${eq ? ', this same planner is already there' : ''}</p>${old && !eq ? '<select aria-label="How to bring it"><option value="new">Bring as a separate planner</option><option value="over">Put in place of the present planner</option></select>' : ''}</div>`; }).join('');
  $('mNote').textContent = 'A backup of all present planners is made by itself before they come in.'; $('dlgImp').showModal();
}
$('mGo').onclick = async () => {
  const rows = all('#mList .mp').filter(r => r.querySelector('input').checked); $('dlgImp').close(); if (!rows.length) return;
  await sync.flush(); await N.rpc('planner_safe').catch(() => {}); let k = null;
  rows.forEach(r => { const x = coming[+r.dataset.i], s = r.querySelector('select'), keep = x.id && (!S.docs[x.id] || (s && s.value === 'over')); if (!keep && s) x.p.name += ' (backup)'; k = keep ? x.id : id('p'); S.docs[k] = M.ids(x.p); touch(k); });
  open(k); fillBackups(); toast(rows.length === 1 ? 'The planner is in' : rows.length + ' The planners are in');
};
function pasted() { const l = L.readText($('iText').value); $('iMsg').textContent = l ? '' : 'This does not look like planner data. In the offline program press “Copy data” in “Backup”, then paste it here.'; return l; }
$('iNew').onclick = () => { const l = pasted(); if (!l) return; $('iText').value = ''; l.forEach(x => add(x.p)); tab('tAct'); toast(`“${l[l.length - 1].p.name}” is in`); };
$('iHere').onclick = async () => {
  const l = pasted(); if (!l || !S.p) return; if (l.length > 1) { $('iMsg').textContent = 'There is more than one planner in it. Press “Bring in as a new planner”.'; return; }
  if (!(await ask(`“${l[0].p.name}” will take the place of “${S.p.name}”. Go ahead?`, 'Set'))) return;
  await sync.flush(); await N.rpc('planner_safe').catch(() => {}); l[0].p.viewDept = ''; S.p = M.ids(l[0].p); $('iText').value = ''; closeAct(); S.month = 'all'; fillAll(); changed(); toast('Done', 'Bring back', undo);
};
$('dCopy').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(S.p, null, 1)); toast('Data copied'); } catch (e) { toast('Could not copy'); } };

// ---------- picture, PDF, paper ----------
$('eFmt').innerHTML = '<button type="button" role="radio" data-v="png">Picture<small>For WhatsApp, PNG</small></button><button type="button" role="radio" data-v="pdf">PDF<small>For printing and email</small></button>';
pickOne($('eFmt'), 'png');
function openExp() {
  if (!S.p) return; $('eWhat').innerHTML = $('vMonth').innerHTML; $('eWhat').value = S.month;
  $('leDept').hidden = !S.p.departments.length; $('eDept').innerHTML = $('vDept').innerHTML; $('eDept').value = S.p.viewDept || '';
  $('eMsg').textContent = ''; $('dlgExp').showModal();
}
$('bExp').onclick = openExp;
async function make(kind) {
  const m = $('eWhat').value, p = Object.assign({}, S.p, { viewDept: $('eDept').value }), r = paint(p, m === 'all' ? null : [+m]);
  const name = [p.name || 'Planner', p.viewDept, m === 'all' ? '' : $('eWhat').selectedOptions[0].textContent].filter(Boolean).join(' - ') + '.' + kind;
  const bs = [$('eGo'), $('eCopy')]; bs.forEach(b => { b.disabled = true; }); $('eMsg').textContent = 'Being made…';
  try { const f = await F.make({ kind, name, html: r.html, w: r.w, h: r.h }); $('eMsg').textContent = f.copied ? 'Picture copied. Paste it in WhatsApp.' : `Downloaded: ${f.name}`; }
  catch (e) { $('eMsg').textContent = kind === 'copy' ? 'This browser cannot copy pictures. Press “Save” to get the file.' : 'The file could not be made. Open the page again and retry.'; }
  bs.forEach(b => { b.disabled = false; });
}
$('eGo').onclick = () => make($('eFmt').dataset.v); $('eCopy').onclick = () => make('copy');
let printing = false;
async function print() {
  if (!S.p || printing) return; printing = true; const r = paint(S.p, only()); toast('The print window is opening…');
  try { await F.print({ html: r.html, w: r.w, h: r.h, paper: S.p.pageSize }); } catch (e) { toast('Could not print. Make a PDF and print that.'); }
  printing = false;
}
$('bPrint').onclick = print;

// ---------- keys, help ----------
const help = () => { if (!document.querySelector('dialog[open]')) $('dlgHelp').showModal(); };
$('bHelp').onclick = help;
window.addEventListener('keydown', async e => {
  if (e.key === 'F1') { e.preventDefault(); return help(); }
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && !$('fAct').hidden) { e.preventDefault(); if (await leave()) closeAct(); return; }
  if (e.altKey && !e.ctrlKey && e.code === 'KeyN') { e.preventDefault(); if (S.p && !S.ro && await leave()) { side(false); tab('tAct'); newAct(); $('aTitle').focus(); } return; }
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const typing = e.target.matches('input:not([type=checkbox],[type=color],[type=file]),textarea'), k = e.code;
  const run = { KeyN: async () => { if (S.p && await leave()) { side(false); tab('tAct'); newAct(); $('aTitle').focus(); } }, KeyF: () => { side(false); tab('tAct'); $('aFind').focus(); }, KeyP: print, KeyE: openExp, KeyS: backupFile, Equal: () => $('zIn').click(), NumpadAdd: () => $('zIn').click(), Minus: () => $('zOut').click(), NumpadSubtract: () => $('zOut').click(), Digit0: () => zoom('page') };
  if (!typing) Object.assign(run, { KeyZ: e.shiftKey ? redo : undo, KeyY: redo });
  if (run[k]) { e.preventDefault(); run[k](); }
});
let day = today(); setInterval(() => { if (today() !== day) { day = today(); draw(); } }, 60000);

function refill(a) { const y = $('tAct').scrollTop; editAct(a.id); $('tAct').scrollTop = y; }

// ---------- sign-in ----------
const ERR = { wrong: 'The username or password is not right.', wait: 'Too many tries. Try again after a while.', offline: 'No internet. Check the connection and try again.', server: 'It could not be done just now. Try again in a little while.', code: 'The joining code is not right.', taken: 'Another campus already has this username. Choose another.', username: 'Use only English letters, digits, dots or dashes in the username, at least 3.', name: 'Write the campus name.', password: 'The password must have at least 8 characters and must not be easy to guess.', recovery: 'The username or recovery code is not right.', same: 'The two passwords are not the same.' };
const errOf = e => ERR[e.kind] || ERR.server;
function gate(show, note) { $('gate').hidden = !show; document.body.classList.toggle('out', show); if (show) { gtab('gIn'); $('iErr').textContent = note || ''; if (!matchMedia('(pointer:coarse)').matches) $('iUser').focus(); } }
function gtab(k) { ['gIn', 'gUp', 'gRe'].forEach(f => { $(f).hidden = f !== k; }); $('gTabs').hidden = k === 'gRe'; all('#gTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === k)); all('#gate .msg').forEach(m => { m.textContent = ''; }); }
all('#gTabs button').forEach(b => { b.onclick = () => gtab(b.dataset.g); });
$('gLost').onclick = () => { gtab('gRe'); $('rUser').value = $('iUser').value; }; $('gBack').onclick = () => gtab('gIn');
// One press, one try: the button rests until the answer comes.
const form = (f, err, fn) => { $(f).onsubmit = async e => { e.preventDefault(); const b = $(f).querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; $(err).textContent = ''; try { await fn(); } catch (x) { if (!x.kind) console.error(x); $(err).textContent = errOf(x); } b.disabled = false; }; };
form('gIn', 'iErr', async () => { await N.login($('iUser').value, $('iPass').value); $('iPass').value = ''; await begin(); });
form('gUp', 'uErr', async () => {
  const no = k => { $('uErr').textContent = ERR[k]; }; if ($('uPass').value !== $('uPass2').value) return no('same');
  const r = await N.account({ do: 'join', name: $('uCamp').value, username: $('uUser').value, password: $('uPass').value, code: $('uCode').value }); if (r.error) return no(r.error);
  const u = $('uUser').value; await N.login(u, $('uPass').value); $('gUp').reset(); await begin(); await code(r.recovery);
});
form('gRe', 'rErr', async () => {
  const r = await N.account({ do: 'recover', username: $('rUser').value, recovery: $('rCode').value, password: $('rPass').value }); if (r.error) { $('rErr').textContent = ERR[r.error] || ERR.server; return; }
  await N.login($('rUser').value, $('rPass').value); $('gRe').reset(); await begin(); await code(r.recovery);
});
function code(c) {
  return new Promise(res => {
    const d = $('dlgCode'), u = N.username; $('codeOut').textContent = c;
    $('codeCopy').onclick = async () => { try { await navigator.clipboard.writeText(c); $('codeCopy').textContent = 'Copied'; } catch (e) { toast('Could not copy'); } };
    $('codeFile').onclick = () => F.give(new Blob([`Yearly Planner
Address: ${location.origin}${location.pathname}
Username: ${u}
Recovery code: ${c}\r
`], { type: 'text/plain;charset=utf-8' }), `Planner-Recovery-${u}.txt`);
    d.oncancel = e => e.preventDefault(); $('codeOk').onclick = () => d.close(); d.onclose = () => { $('codeOut').textContent = ''; $('codeCopy').textContent = 'Copy'; res(); }; d.showModal();
  });
}

// ---------- the account ----------
function onAccount(a) {
  S.acc = a; store.put('acc', a); const ro = a.role !== 'edit'; if (ro !== S.ro) { S.ro = ro; if (S.p) buttons(); }
  document.body.classList.toggle('ro', ro); document.body.classList.toggle('central', a.kind === 'central'); X.settings(); $('meName').textContent = a.name; $('meUser').textContent = a.username; $('bMe').title = `Account: ${a.name}`; document.title = `Yearly Planner, ${a.name}`; $('meEdit').hidden = ro;
}
$('gLang').onclick = () => plannerLang(); $('bLang').onclick = async () => { if (!S.p || $('fAct').hidden || await leave()) plannerLang(); };
$('bMe').onclick = () => { $('meMsg').textContent = ''; $('meNew').value = S.acc ? S.acc.name : ''; $('pUser').value = N.username || ''; $('fPass').reset(); all('#dlgMe details').forEach(d => { d.open = false; }); $('dlgMe').showModal(); };
const me = async fn => { $('meMsg').textContent = ''; try { await fn(); } catch (e) { $('meMsg').textContent = errOf(e); } };
$('meSave').onclick = () => me(async () => { const n = $('meNew').value.trim(); if ([...n].length < 2) { $('meMsg').textContent = ERR.name; return; } await N.rpc('planner_rename', { p_name: n }); onAccount(Object.assign({}, S.acc, { name: n })); toast('Name changed'); });
$('fPass').onsubmit = e => { e.preventDefault(); me(async () => { await N.password($('pOld').value, $('pNew').value); $('fPass').reset(); $('dlgMe').close(); live(); N.rpc('planner_kick').catch(() => {}); toast('Password changed'); }); };
$('meCode').onclick = () => me(async () => { const c = await N.rpc('planner_recovery'); $('dlgMe').close(); await code(c); });
$('meOut').onclick = async () => {
  if (sync && !(await sync.flush()) && sync.dirty.size && !(await ask('Some changes have not reached the account yet and will be lost if you sign out.', 'Sign out anyway', 'Wait'))) return;
  sync.close(); store.clear(true); await N.logout(); location.reload();
};

// ---------- start ----------
const live = () => S.acc && N.listen('planner:' + S.acc.id, n => n.id === '*asks' ? X.alerts() : n.id === '*who' ? look() : sync.news(n), on => { if (on) look(); });
const look = () => sync.load().then(after).catch(e => { if (e.kind === 'login') shut(); });
function after() { if (!S.cur && plans().length) open(plans()[0]); fillPick(); X.settings(); }
let shutting = false;
function shut() {                                                        // the password was changed elsewhere, or the sign-in ended
  if (shutting) return; shutting = true; sync.close(); N.hang(); store.clear(false); N.forget(); location.hash = '#again'; location.reload();
}
async function begin() {
  const tab = Math.random().toString(36).slice(2, 10); store = PlannerSync.makeStore(N.uid, localStorage, tab); quiet = true;
  if (navigator.locks) { navigator.locks.request('sp-tab-' + tab, () => new Promise(() => {})); const q = await navigator.locks.query(), alive = new Set(q.held.map(l => l.name)); store.dead = store.tabs().filter(t => !alive.has('sp-tab-' + t)); } else store.dead = store.tabs();
  S.docs = {}; S.cur = null; S.p = null;
  sync = PlannerSync.makeSync({ rpc: N.rpc, docs: S.docs, client: tab, who: () => S.prefs.who || '', busy, store, on: { arrive, gone: lost, state: onState, account: onAccount, pub: x => { S.pub = x; }, login: shut, view: () => toast('This account is for viewing only'), trouble: (k, why) => toast(/too_large/.test(why) ? 'This planner has become too big, the last change was not saved' : /too_many/.test(why) ? 'One account cannot hold more than 60 planners' : 'The last change could not be saved') } });
  sync.wake(); const acc = store.get('acc'); if (acc) onAccount(acc);
  const first = () => { if (!S.cur || !S.docs[S.cur]) open(S.docs[S.prefs.cur] ? S.prefs.cur : plans()[0]); };
  const shown = plans().length > 0; if (shown) { gate(false); first(); status('Refreshing…'); }
  try { await sync.load(); } catch (e) {
    if (e.kind === 'login') return shut();
    if (!acc) { N.forget(); throw e; }
    sync.offline = true; onState('offline', sync.dirty.size); setTimeout(sync.all, 6000);
  }
  gate(false); first(); quiet = false; live(); sync.all(); X.began();
  if (!S.prefs.helped) { pref({ helped: 1 }); if (!document.querySelector('dialog[open]') && shown) help(); }
}
// After a pause (phone in the pocket, lid closed, no net) everything is asked for again.
let asked = Date.now(); const again = () => { if (!sync || document.hidden || !S.acc || Date.now() - asked < 4000) return; asked = Date.now(); sync.load().then(() => { after(); sync.all(); }).catch(e => { if (e.kind === 'login') shut(); }); };
addEventListener('online', again); document.addEventListener('visibilitychange', again); setInterval(() => { if (!N.live()) again(); }, 45000);
globalThis.PlannerApp = { X, S, $, all, esc, R, L, M, N, F, toast, ask, pref, say, sayDay, sayHij, when, count, n2, join, isAr, hex, today, plans, id, changed, touch, draw, open, add, fillAll, fillPick, closeAct, editAct, leave, side, tab, undo, paint, pickOne, newOne, help, me, errOf, busy, jsonFile, get sync() { return sync; }, get store() { return store; } };
(globalThis.PlannerX || []).forEach(f => f(globalThis.PlannerApp));
(async () => {
  try { S.prefs = JSON.parse(localStorage.getItem('sp-prefs')) || {}; } catch (e) { S.prefs = {}; }
  theme(S.prefs.theme); if (S.prefs.zoom) S.zoom = S.prefs.zoom; else if (innerWidth < 760) S.zoom = 'wide'; if (S.prefs.hide) side(true);
  $('hVer').textContent = `Version ${PLANNER_CLOUD.version}. Your planners are kept in your account. Nobody can see them without the username and password.`;
  buttons(); if ('serviceWorker' in navigator && !PLANNER_CLOUD.test) navigator.serviceWorker.register('sw.js').catch(() => {});
  await Promise.race([loadFaces(), new Promise(r => setTimeout(r, 8000))]); fullFont.then(() => draw(), () => {});
  const note = location.hash === '#again' ? 'Sign in again. Perhaps the password of this account has been changed.' : ''; if (note) history.replaceState(null, '', location.pathname);
  if (N.known) { try { await begin(); } catch (e) { gate(true, errOf(e)); } } else gate(true, note);
  document.documentElement.dataset.ready = '1';
})();
})();
