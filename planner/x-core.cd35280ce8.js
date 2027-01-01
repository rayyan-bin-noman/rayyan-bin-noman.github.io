/* Extras, part one: the account's settings, the «مزید» menu, extra lines in the activity form, the programme's own sheet, today and this week. */
(globalThis.PlannerX = globalThis.PlannerX || []).push(function (A) {
'use strict';
const { X, S, $, all, esc, R, L, M, N, F, toast, ask, pref, say, sayDay, sayHij, when, count, n2, join, isAr, hex, today, plans, id } = A, C = PlannerCalc;
A.C = C;
// A small window made when it is first needed.
const win = A.win = (i, title, html, acts) => {
  let d = $(i); if (!d) { d = document.createElement('dialog'); d.id = i; document.body.appendChild(d); }
  d.innerHTML = `<h2>${title}</h2>${html}<div class="acts">${acts || ''}<span class="gap"></span><button class="btn ghost" type="button" data-close>بند کریں</button></div>`;
  d.querySelector('[data-close]').onclick = () => d.close(); if (!d.open) d.showModal(); return d;
};
const show = A.show = (e, html) => { e.innerHTML = join(html); };

// ---------- what the account has switched on ----------
const FEAT = A.FEAT = [
  ['resp', 'ذمہ دار اور حالت', 'ہر پروگرام کس کے ذمے ہے، اور باقی، جاری یا مکمل ہے', 1],
  ['time', 'وقت اور جگہ', '«بعد نمازِ عشاء» جیسا وقت، مقام کے ساتھ', 1],
  ['prep', 'تیاری کی فہرست', 'پروگرام سے پہلے کے کام، ایک ایک کر کے نشان لگائیں', 1],
  ['topic', 'سلسلے کے موضوعات', 'ہفتہ وار درس کی ہر تاریخ کا اپنا موضوع، آیات اور مدرس', 0],
  ['level', 'پروگرام کی سطح اور رخصت', 'اوپر کا پروگرام آئے تو نیچے کی نشست پر رخصت کی تجویز', 0],
  ['prop', 'مجوزہ اور منظور', 'جو تاریخ ابھی طے نہیں، وہ ہلکی نظر آئے', 0],
  ['sess', 'منٹ وار نظام', 'نشست کے حصے اور اوقات، ایک صفحے کی PDF', 0],
  ['rev', 'پروگرام کے بعد کا جائزہ', 'کیا اچھا رہا، کیا بدلنا ہے، کل شرکاء', 0],
  ['team', 'مدرسین کی دستیابی', 'کون کس دن دستیاب نہیں، اور کس کے کتنے درس ہیں', 0],
  ['hall', 'ہال کی بکنگ', 'ایک جگہ ایک وقت میں دو پروگرام نہ ہوں', 0],
  ['pub', 'عوامی صفحہ', 'صرف نشان زد پروگرام ایک کھلے صفحے پر', 0]];
const set = A.set = () => S.docs._account || {};
const on = A.on = k => { const o = set().on || {}; return k in o ? !!o[k] : !!(FEAT.find(f => f[0] === k) || [])[3]; };
const keep = A.keep = fn => { if (S.ro) return; const d = S.docs._account = S.docs._account || {}; fn(d); A.touch('_account'); X.settings(); };
document.head.appendChild(document.createElement('style')).id = 'xcss';
X.settings = () => {
  if (!S.acc) return; $('xcss').textContent = FEAT.filter(f => !on(f[0])).map(f => `[data-x~="${f[0]}"]`).join(',') + (FEAT.every(f => on(f[0])) ? '' : '{display:none!important}');
  lists(); if (S.p) A.draw(); drawMenu();
};

// ---------- the menu ----------
const MENU = A.MENU = [
  ['روز کا کام', [['wa', 'واٹس ایپ کا ہفتہ وار پیغام'], ['report', 'کارکردگی رپورٹ'], ['bell', 'یاد دہانی']]],
  ['تاریخیں', [['central', 'مرکزی کیلنڈر'], ['share', 'Google Calendar'], ['excel', 'ایکسل سے لانا اور نکالنا'], ['page', 'عوامی صفحہ', 'pub'], ['team', 'مدرسین', 'team'], ['hall', 'ہال', 'hall']]],
  ['اکاؤنٹ', [['new', 'نیا پلانر'], ['log', 'تبدیلیوں کا ریکارڈ'], ['lists', 'تیاری کی فہرستیں', 'prep'], ['dup', 'پلانر کی نقل بنائیں'], ['feat', 'فیچرز چنیں'], ['help', 'مدد']]]];
const DO = A.DO = { new: A.newOne, dup: () => $('bDup').click(), help: A.help, feat: features };
const VIEW = new Set(['wa', 'report', 'bell', 'help']);                        // what a reading password also gets
A.badge = {};
function drawMenu() {
  show($('menu'), MENU.map(([h, l]) => { const r = l.filter(x => DO[x[0]] && (!x[2] || on(x[2])) && (!S.ro || VIEW.has(x[0]))); return r.length ? `<div><b>${h}</b>${r.map(x => `<button type="button" data-d="${x[0]}">${x[1]}${A.badge[x[0]] ? `<i>${A.badge[x[0]]}</i>` : ''}</button>`).join('')}</div>` : ''; }).join(''));
  const n = Object.values(A.badge).reduce((a, b) => a + (+b || 0), 0); $('bMore').classList.toggle('dot', n > 0);
}
A.drawMenu = drawMenu;
const shutMenu = () => { $('menu').hidden = true; $('bMore').setAttribute('aria-expanded', 'false'); };
$('bMore').onclick = e => { e.stopPropagation(); const s = $('menu').hidden; $('menu').hidden = !s; $('bMore').setAttribute('aria-expanded', String(s)); if (s) $('menu').querySelector('button').focus(); };
$('menu').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { shutMenu(); DO[b.dataset.d](); } };
document.addEventListener('pointerdown', e => { if (!$('menu').hidden && !e.target.closest('#menu,#bMore')) shutMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) { shutMenu(); $('bMore').focus(); } });
function features() {
  const d = win('dlgFeat', 'فیچرز چنیں', `<p class="note">جو چیز کام کی نہ ہو اسے بند رکھیں، وہ کہیں نظر نہیں آئے گی۔ بند کرنے سے لکھا ہوا ڈیٹا حذف نہیں ہوتا۔</p>${FEAT.map(f => `<label class="sw"><input type="checkbox" data-f="${f[0]}"${on(f[0]) ? ' checked' : ''}><span>${f[1]}<small>${f[2]}</small></span></label>`).join('')}`);
  d.onchange = e => { const f = e.target.dataset.f; if (f) keep(s => { s.on = Object.assign({}, s.on, { [f]: e.target.checked }); }); };
}

// ---------- lines added to the activity form, all under «مزید» ----------
const LVL = A.LVL = ['', 'مرکز / انجمن', 'حلقہ / کیمپس', 'مقامی / شعبہ', 'اسرہ / کلاس'];
const REM = [[15, '15 منٹ پہلے'], [30, 'آدھا گھنٹہ پہلے'], [60, 'ایک گھنٹہ پہلے'], [120, 'دو گھنٹے پہلے'], [180, 'تین گھنٹے پہلے'], [1440, 'ایک دن پہلے']];
$('aMore').querySelector('summary').insertAdjacentHTML('afterend', `
  <div data-x="time"><div class="two"><label>وقت<select id="xP"><option value="">نہیں لکھنا</option><option value="h">مقررہ وقت</option>${Object.entries(C.SALAT).map(([k, v]) => `<option value="${k}">بعد نمازِ ${v}</option>`).join('')}</select></label>
    <label id="lxH">گھڑی کا وقت<input type="time" id="xH"></label></div>
    <div class="two" id="xTwo"><label>دورانیہ (منٹ)<input type="number" id="xM" min="5" max="1440" step="5" placeholder="60"></label><p class="note" id="xNear"></p></div>
    <label id="lxRem">اس سے پہلے یاد دہانی<select id="xRem"><option value="">نہیں</option>${REM.map(x => `<option value="${x[0]}">${x[1]}</option>`).join('')}</select></label><p class="note" id="xRemN" hidden>یہ ان آلوں پر آئے گی جن پر یاد دہانی چل رہی ہو۔ <button type="button" class="link" id="xRemB">اس آلے پر چلائیں</button></p>
    <label>جگہ<input type="text" id="xPlace" maxlength="120" list="dlPlace" placeholder="مثلاً مرکزی ہال"></label></div>
  <label data-x="resp">ذمہ دار<input type="text" id="xResp" maxlength="80" list="dlWho"></label>
  <label data-x="level">پروگرام کی سطح<select id="xLvl">${LVL.map((v, i) => `<option value="${i || ''}">${v || 'نہیں لکھنی'}</option>`).join('')}</select></label>
  <label class="chk" data-x="prop"><input type="checkbox" id="xPr">ابھی مجوزہ ہے، منظوری باقی</label>
  <p class="note" id="xWas" hidden></p>
  <div data-x="pub"><label class="chk"><input type="checkbox" id="xPub">عوام کے لیے (عوامی صفحے پر آئے)</label><label id="lxLink" hidden>فارم یا معلومات کا لنک<input class="lt" type="url" id="xLink" maxlength="400" placeholder="https://"></label></div>`);
document.body.insertAdjacentHTML('beforeend', '<datalist id="dlWho"></datalist><datalist id="dlPlace"></datalist><datalist id="dlT"></datalist>');
$('aEcho').insertAdjacentHTML('afterend', '<div class="near" id="aNear" role="status"></div>');
$('aSave').parentElement.insertAdjacentHTML('beforebegin', '<button class="btn ghost wide" id="xSheet" type="button" hidden>حالت اور تفصیل</button>');
X.keys = ['tm', 'rem', 'place', 'resp', 'lvl', 'pr', 'pub', 'link', 'was'];
let was = null;
const val = i => $(i).value.trim();
function timeUI() {
  const p = $('xP').value; $('lxH').hidden = !p; $('xTwo').hidden = !p; $('lxRem').hidden = !p; $('xRemN').hidden = !p || !$('xRem').value; $('lxLink').hidden = !$('xPub').checked; let t = '';
  if (p && p !== 'h' && !$('xH').value && R.ymd($('aFrom').value)) { const c = C.clock({ tm: { p } }, $('aFrom').value, set()); if (c) t = `خالی چھوڑیں تو حساب سے تقریباً ${A.clockUr(c.s)}`; }
  $('xNear').textContent = t;
}
A.clockUr = n => { const h = Math.floor(n / 60) % 24, m = String(n % 60).padStart(2, '0'); return `${h % 12 || 12}:${m} ${h < 4 ? 'رات' : h < 12 ? 'صبح' : h < 16 ? 'دوپہر' : h < 19 ? 'شام' : 'رات'}`; };
$('xRem').onchange = timeUI; $('xRemB').onclick = () => DO.bell(); ['xP', 'xH', 'xPub'].forEach(i => $(i).addEventListener('input', () => { timeUI(); X.note(); })); ['xPlace', 'xM', 'xResp'].forEach(i => $(i).addEventListener('change', () => X.note()));
X.fill = a => {
  a = a || {}; const t = a.tm || {}; $('xP').value = t.p || (t.h ? 'h' : ''); $('xH').value = t.h || ''; $('xM').value = t.m || ''; $('xRem').value = a.rem ? String(a.rem) : ''; $('xPlace').value = a.place || ''; $('xResp').value = a.resp || ''; $('xLvl').value = a.lvl ? String(a.lvl) : ''; $('xPr').checked = !!a.pr; $('xPub').checked = !!a.pub; $('xLink').value = a.link || '';
  was = a.was || null; $('xWas').hidden = !was; $('xWas').innerHTML = was ? `پہلے یہ تاریخ تھی: ${esc(when(was))} <button type="button" class="link" id="xWasX">یہ نوٹ ہٹائیں</button>` : ''; if (was) $('xWasX').onclick = () => { was = null; $('xWas').hidden = true; };
  timeUI();
};
X.read = d => {
  const p = $('xP').value, h = $('xH').value, m = parseInt($('xM').value, 10); if (p && (p !== 'h' || h)) { d.tm = {}; if (p !== 'h') d.tm.p = p; if (h) d.tm.h = h; if (m >= 5) d.tm.m = Math.min(1440, m); if (+$('xRem').value) d.rem = +$('xRem').value; }
  if (val('xPlace')) d.place = val('xPlace'); if (val('xResp')) d.resp = val('xResp'); if ($('xLvl').value) d.lvl = +$('xLvl').value; if ($('xPr').checked) d.pr = true; if ($('xPub').checked) d.pub = true; if (/^https?:\/\//i.test(val('xLink')) && $('xPub').checked) d.link = val('xLink'); if (was) d.was = was;
};
X.now = () => { const d = {}; X.read(d); return Object.keys(d).length ? JSON.stringify(d) : ''; };
// An approved date that moves says on the planner what it was.
X.saved = (old, me) => { if (!on('prop') || old.pr || me.pr || me.was || (old.repeat && old.repeat.kind) || M.eq(old.from, me.from)) return; if (old.from >= today()) me.was = { from: old.from, to: old.to }; };

// ---------- what else is on that day ----------
const cat = (p, a) => (p.categories || []).find(c => c.id === a.cat) || {};
const line = A.line = (a, o) => { const t = o && o.s && o.s.topic; return a.title + (t ? ': ' + t : ''); };
function near() {
  const box = $('aNear'); if (!S.p || $('fAct').hidden || !R.ymd($('aFrom').value)) { box.textContent = ''; return; }
  const k = $('aRep').value, f = $('aFrom').value, t = $('aTo').value || f, [y0, y1] = L.yearSpan(S.p), me = { from: f < t ? f : t, to: k && !$('aTo').value ? L.str(y1) : f < t ? t : f }; X.read(me);
  if (k) me.repeat = k === 'weekly' ? { kind: k, wd: +$('aWd').value } : k === 'nth' ? { kind: k, n: +$('aN').value, wd: +$('aWd').value } : { kind: k, day: +$('aDay').value };
  const mine = k ? C.days(me, me.from, me.to).filter(x => x.d >= today()).slice(0, 60).map(x => x.d) : L.num(me.to) - L.num(me.from) < 45 ? Array.from({ length: L.num(me.to) - L.num(me.from) + 1 }, (_, i) => L.str(L.num(me.from) + i)) : [me.from, me.to];
  if (!mine.length) { box.textContent = ''; return; }
  const days = new Set(mine), off = [], hot = [], soft = [], seen = new Set(), last = mine[mine.length - 1], my = d => C.clock(me, d, set());
  for (const pk of plans()) { const p = S.docs[pk], tail = pk === S.cur ? '' : ` (${p.name})`;
    for (const a of p.activities) { if (a.id === S.editId && pk === S.cur) continue; const c = cat(p, a); if (c.style === 'dates') continue;
      for (const o of C.days(a, mine[0], last)) { let d = null; for (let n = C.num(o.d); n <= C.num(o.e); n++) if (days.has(C.str(n))) { d = C.str(n); break; } if (!d || seen.has(a)) continue; seen.add(a);
        if (c.offTime) { off.push(`${a.title}${mine.length > 1 ? '، ' + say(d) : ''}`); continue; }
        const x = on('time') && my(d), y = x && o.d === o.e && C.clock(a, d, set()), same = y && x.s < y.e && y.s < x.e, room = same && me.place && a.place && me.place === a.place, man = same && me.resp && a.resp === me.resp;
        (room || man ? hot : soft).push({ w: !!(a.repeat && a.repeat.kind), t: `«${a.title}»${mine.length > 1 ? ' ' + say(d) : ''}${room ? ' اسی جگہ اسی وقت' : man ? ` اسی وقت ${a.resp} کے ذمے` : ''}${tail}` }); } } }
  const wd = [...new Set(mine.map(d => C.wday(C.num(d))).filter(w => S.p.offDays.includes(w)))]; if (mine.length <= 2 && wd.length && !off.length) off.push('ہفتہ وار چھٹی، ' + R.DAY_UR[wd[0]]);
  const few = l => l.slice(0, 3).map(x => x.t || x).join('، ') + (l.length > 3 ? ` اور ${l.length - 3} مزید` : ''); soft.sort((a, b) => a.w - b.w); const extra = A.nearMore ? A.nearMore(me, mine) : [];
  show(box, [off.length ? `<p class="hot">چھٹی: ${esc(few(off))}</p>` : '', hot.length ? `<p class="hot">ٹکراؤ: ${esc(few(hot))}</p>` : '', ...extra.map(x => `<p class="hot">${esc(x)}</p>`), soft.length ? `<p>${mine.length > 1 ? 'انہی دنوں' : 'اسی دن'}: ${esc(few(soft))}</p>` : ''].join(''));
}
X.note = near; $('aRep').addEventListener('change', near); ['aWd', 'aN', 'aDay'].forEach(i => $(i).addEventListener('change', near));

// ---------- on the planner ----------
X.view = p => {
  let touched = false; const acts = p.activities.flatMap(a => {
    const off = a.sd && Object.entries(a.sd).filter(([, s]) => s && s.st === 'off').map(x => x[0]); if (!(off && off.length) && !(a.was && on('prop'))) return [a];
    touched = true; if (off && off.includes(C.ONE) && !(a.repeat && a.repeat.kind)) return []; const b = Object.assign({}, a); if (off && off.length) b.skip = off; if (a.was && on('prop')) b.title = `${a.title} (پہلے ${say(a.was.from)})`; return [b];
  });
  return touched ? Object.assign({}, p, { activities: acts }) : p;
};
X.mark = (h, p) => { if (on('prop')) p.activities.forEach(a => { if (a.pr) h = h.replaceAll(`data-id="${esc(a.id)}"`, `data-id="${esc(a.id)}" data-pr="1"`); }); return h; };

// ---------- one time of a programme and what is written for it ----------
const act = A.act = (k, pk) => ((S.docs[pk || S.cur] || {}).activities || []).find(a => a.id === k);
const slot = A.slot = (a, k) => (a.sd || {})[k] || {};
const put = A.put = (a, k, o) => { const s = Object.assign({}, slot(a, k), o); Object.keys(s).forEach(x => { const v = s[x]; if (v === '' || v === null || v === undefined || v === false || (typeof v === 'object' && !Object.keys(v).length)) delete s[x]; }); a.sd = Object.assign({}, a.sd); if (Object.keys(s).length) a.sd[k] = s; else delete a.sd[k]; if (!Object.keys(a.sd).length) delete a.sd; };
// Programmes of the open planner between two dates, in the order of the clock.
const between = A.between = (from, to, opt) => {
  const p = S.p; if (!p) return []; opt = opt || {};
  return p.activities.filter(a => (!p.viewDept || !a.dept || a.dept === p.viewDept) && (opt.all || cat(p, a).style !== 'dates')).flatMap(a => C.days(a, from, to, opt.off).map(o => Object.assign(o, { c: cat(p, a), t: o.d === o.e && on('time') ? C.clock(a, o.d, set()) : null }))).sort((x, y) => x.d.localeCompare(y.d) || (x.t ? x.t.s : -1) - (y.t ? y.t.s : -1) || String(x.a.title).localeCompare(y.a.title));
};
const ST = A.ST = { '': 'باقی', run: 'جاری', done: 'مکمل', off: 'رخصت' };
const timeUr = A.timeUr = (a, t) => { if (!t) return ''; const n = A.clockUr(t.s), p = a.tm && a.tm.p; return p && C.SALAT[p] ? `بعد نمازِ ${C.SALAT[p]}، ${t.near ? 'تقریباً ' : ''}${n}` : n + (t.long ? ` تا ${A.clockUr(t.e)}` : ''); };
const sub = A.sub = (o, no) => [timeUr(o.a, o.t), on('time') && o.a.place, o.s.by, on('resp') && !no && o.a.resp ? 'ذمہ دار ' + o.a.resp : '', o.a.pr && on('prop') ? 'مجوزہ' : ''].filter(Boolean).join('، ');

// ---------- the programme's own sheet ----------
let at = null;                                                            // {id, k}
const parts = A.parts = [];                                                 // more parts, from x-more.js: {x, title, html(a,k,s), bind(box,a,k)}
const write = A.write = (fn, what) => { const a = at && act(at.id); if (!a || S.ro) return; fn(a, at.k); A.changed(what); };
function dates(a) { const [y0, y1] = L.yearSpan(S.p); return C.days(a, L.str(y0), L.str(y1), true); }
const sheet = A.sheet = (k, d) => {
  const a = act(k); if (!a) return false; const rep = !!(a.repeat && a.repeat.kind), l = rep ? dates(a) : []; if (rep && !l.length) return false;
  if (rep && !l.some(x => x.k === d)) d = (l.find(x => x.d >= today()) || l[l.length - 1]).k; at = { id: k, k: rep ? d : C.ONE };
  const day = rep ? d : a.from, i = l.findIndex(x => x.k === d), s = slot(a, at.k), o = { a, s, d: day, e: rep ? day : a.to || a.from }; o.t = o.d === o.e && on('time') ? C.clock(a, day, set()) : null;
  const ro = S.ro ? ' disabled' : '', st = s.st || '', box = win('dlgOne', `${esc(a.title)}`, `
    ${rep ? `<div class="step"><button type="button" class="sq" data-go="-1" aria-label="پچھلی"${i ? '' : ' disabled'}>‹</button><select id="oDay" aria-label="تاریخ">${l.map(x => `<option value="${x.k}"${x.k === d ? ' selected' : ''}>${sayDay(x.d)}${x.s.topic ? '، ' + esc(x.s.topic) : ''}</option>`).join('')}</select><button type="button" class="sq" data-go="1" aria-label="اگلی"${i < l.length - 1 ? '' : ' disabled'}>›</button></div>` : `<p class="echo">${esc(when(a))}</p>`}
    ${sub(o) ? `<p class="note">${esc(sub(o))}</p>` : ''}
    <div class="seg" data-x="resp" id="oSt">${Object.entries(ST).filter(x => x[0] !== 'off' || rep || st === 'off').map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${v === st}"${ro}>${n}</button>`).join('')}</div>
    ${parts.filter(p => on(p.x) && (!p.when || p.when(a, rep))).map((p, n) => `<details data-part="${n}"${p.open && p.open(a, at.k, s, n) ? ' open' : ''}><summary>${p.title}${p.sum ? p.sum(a, at.k, s) : ''}</summary><div class="part">${p.html(a, at.k, s, ro, rep)}</div></details>`).join('')}`,
    S.ro ? '' : `<button class="btn ghost" type="button" id="oEdit">تاریخ یا عنوان بدلیں</button>`);
  join && box.querySelectorAll('h2,select,summary').forEach(e => { e.innerHTML = join(e.innerHTML); });
  const again = k2 => sheet(a.id, k2 || at.k), ps = parts.filter(p => on(p.x) && (!p.when || p.when(a, rep)));
  box.onclick = e => { const g = e.target.closest('[data-go]'), v = e.target.closest('#oSt [data-v]'); if (g) again(l[i + +g.dataset.go].k); else if (v && !S.ro) { write((x, q) => put(x, q, { st: v.dataset.v })); again(); } };
  if (rep) $('oDay').onchange = () => again($('oDay').value);
  if (!S.ro) $('oEdit').onclick = async () => { box.close(); if ($('dlgDay') && $('dlgDay').open) $('dlgDay').close(); if (await A.leave()) A.editAct(a.id); };
  all('[data-part]', box).forEach(e => { const p = ps[+e.dataset.part]; p.bind && p.bind(e, a, at.k, again); e.addEventListener('toggle', () => { const o2 = Object.assign({}, S.prefs.parts); o2[p.x] = e.open; pref({ parts: o2 }); }); if ((S.prefs.parts || {})[p.x] !== undefined) e.open = S.prefs.parts[p.x]; });
  box.onclose = () => { if ($('dlgDay') && $('dlgDay').open) week(); if (S.editId === a.id && !$('fAct').hidden) $('fAct').scrollIntoView({ block: 'nearest' }); };
  return true;
};
$('xSheet').onclick = () => S.editId && sheet(S.editId);
X.open = k => sheet(k);
const sheetBtn = () => { $('xSheet').hidden = !S.editId || !(on('resp') || on('prep') || on('topic') || on('sess') || on('rev')); };
new MutationObserver(sheetBtn).observe($('aDel'), { attributes: true, attributeFilter: ['hidden'] });

// ---------- preparation ----------
const left = (a, k) => (a.prep || []).filter(x => !(slot(a, k).pd || {})[x.id]).length;
// Starting lists: suggestions to begin from. The account changes them as it likes.
const LISTS = [['درس یا اجتماع', ['مدرس سے وقت کی تصدیق', 'جگہ اور ساؤنڈ سسٹم', 'دعوت کا پیغام بھیجنا', 'نشستوں اور پانی کا انتظام', 'ایک دن پہلے یاد دہانی']], ['امتحان', ['پرچے بنوانا', 'پرچوں کی چھپائی', 'نگرانوں کی فہرست', 'کمروں میں نشستیں', 'نتیجے کی تاریخ']], ['تربیتی ورکشاپ', ['موضوعات اور مدرسین طے کرنا', 'شرکاء کو اطلاع', 'مواد کی چھپائی', 'پروجیکٹر اور ساؤنڈ', 'کھانا یا چائے']], ['والدین سے ملاقات', ['والدین کو اطلاع نامہ', 'رپورٹ کارڈ تیار', 'اوقات کی تقسیم', 'بیٹھنے کی جگہ']]];
const lists0 = () => LISTS.map((l, i) => ({ id: 'd' + i, name: l[0], items: l[1] }));
const templates = A.templates = () => Array.isArray(set().templates) ? set().templates : lists0();
parts.push({ x: 'prep', title: 'تیاری', sum: (a, k) => a.prep && a.prep.length ? `<small>${left(a, k) ? `${left(a, k)} باقی` : 'سب ہو گئی'}</small>` : '', open: a => !!(a.prep || []).length,
  html: (a, k, s, ro) => `${(a.prep || []).map(x => `<div class="pr"><label class="chk"><input type="checkbox" data-c="${esc(x.id)}"${(s.pd || {})[x.id] ? ' checked' : ''}${ro}>${esc(x.t)}</label>${ro ? '' : `<button type="button" class="sq x" data-rm="${esc(x.id)}" aria-label="ہٹائیں">×</button>`}</div>`).join('') || (ro ? '<p class="note">کوئی فہرست نہیں۔</p>' : '')}
    ${ro ? '' : `<div class="add"><input type="text" id="prNew" maxlength="120" placeholder="نیا کام لکھیں" aria-label="نیا کام"><button class="btn ghost" type="button" id="prAdd">شامل کریں</button></div>${(a.prep || []).length ? '' : `<select id="prT" aria-label="تیار فہرست"><option value="">تیار فہرست سے لیں…</option>${templates().map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select>`}`}`,
  bind(box, a, k, again) {
    if (S.ro) return; const add = () => { const v = $('prNew').value.trim(); if (!v) return; A.write(x => { x.prep = [...(x.prep || []), { id: id('k'), t: v }]; }); again(); $('prNew').focus(); };
    $('prAdd').onclick = add; $('prNew').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    box.addEventListener('change', e => { const c = e.target.dataset.c; if (c) { A.write((x, q) => { const pd = Object.assign({}, slot(x, q).pd); if (e.target.checked) pd[c] = 1; else delete pd[c]; put(x, q, { pd }); }); const sm = box.querySelector('small'); const a2 = act(a.id); if (sm) sm.textContent = left(a2, k) ? `${left(a2, k)} باقی` : 'سب ہو گئی'; } });
    box.addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if (r) { A.write(x => { x.prep = x.prep.filter(y => y.id !== r.dataset.rm); if (!x.prep.length) delete x.prep; }); again(); } });
    if ($('prT')) $('prT').onchange = () => { const t = templates().find(y => y.id === $('prT').value); if (t) { A.write(x => { x.prep = t.items.map(y => ({ id: id('k'), t: y })); }); again(); } };
  } });
DO.lists = () => {
  const d = win('dlgLists', 'تیاری کی فہرستیں', `<p class="note">ہر سطر ایک کام ہے۔ پروگرام کے ورق میں یہی فہرستیں «تیار فہرست سے لیں» میں آتی ہیں۔</p><div id="tpl"></div><button class="btn ghost" type="button" id="tplAdd">نئی فہرست</button>`), own = f => keep(s => { s.templates = M.copy(templates()); f(s.templates); });
  const fill = () => show($('tpl'), templates().map((t, i) => `<div class="cat" data-i="${i}"><div class="l"><input type="text" value="${esc(t.name)}" maxlength="60" aria-label="فہرست کا نام"><button type="button" class="sq x" aria-label="حذف">×</button></div><textarea class="ur" rows="4" aria-label="کام">${esc(t.items.join('\n'))}</textarea></div>`).join('')); fill();
  $('tpl').onchange = e => { const i = +e.target.closest('.cat').dataset.i; own(l => { if (e.target.tagName === 'TEXTAREA') l[i].items = e.target.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 40); else l[i].name = e.target.value.trim() || l[i].name; }); };
  $('tpl').onclick = async e => { const b = e.target.closest('button'); if (b && await ask('یہ فہرست حذف کریں؟ جن پروگراموں میں لگ چکی ہے وہاں رہے گی۔', 'حذف کریں')) { own(l => l.splice(+b.closest('.cat').dataset.i, 1)); fill(); } };
  $('tplAdd').onclick = () => { own(l => l.push({ id: id('l'), name: 'نئی فہرست', items: [] })); fill(); const t = all('#tpl input').pop(); t.focus(); t.select(); };
};

// ---------- today and this week ----------
let span = 'week';
const range = A.range = k => { const n = L.num(today()); if (k === 'next') return [L.str(n + 7), L.str(n + 13)]; if (k === 'month') { const t = R.ymd(today()), e = new Date(t[0], t[1] + 1, 0).getDate(); return [today(), R.iso(t[0], t[1], e)]; } return [today(), L.str(n + 6)]; };
const row = o => { const st = o.s.st || '', pl = on('prep') && (o.a.prep || []).length ? left(o.a, o.k) : 0; return `<div class="dy"><button type="button" class="it" data-o="${esc(o.a.id)}" data-k="${o.k}"><i style="background:${hex(o.c.bg, '#999999')}"></i><span${o.a.ar ? ' class="ar"' : ''}>${esc(line(o.a, o))}<small>${[o.d !== o.e ? `${say(o.d)} تا ${say(o.e)}` : '', esc(sub(o)), pl ? `تیاری کے ${pl} کام باقی` : ''].filter(Boolean).join('، ')}</small></span></button>${on('resp') && !o.c.offTime ? `<button type="button" class="st s-${st || 'new'}" data-st="${st}" data-o="${esc(o.a.id)}" data-k="${o.k}"${S.ro ? ' disabled' : ''} title="حالت بدلیں">${ST[st]}</button>` : ''}</div>`; };
function week() {
  if (!S.p) return; const [a, b] = range(span), now = today(), l = between(a, b), by = new Map(); l.forEach(o => { const d = o.d < a ? a : o.d; if (!by.has(d)) by.set(d, []); by.get(d).push(o); });
  if (span === 'week' && !by.has(now)) by.set(now, []);
  const late = span === 'week' && on('resp') ? between(L.str(L.num(now) - 14), L.str(L.num(now) - 1)).filter(o => o.e < now && !o.c.offTime && !o.s.st) : [], y = $('dlgDay') && $('dlgDay').open ? $('dlgDay').scrollTop : 0;
  const d = win('dlgDay', 'آج اور یہ ہفتہ', `<div class="seg" id="wSpan">${[['week', 'اگلے 7 دن'], ['next', 'اس کے بعد 7 دن'], ['month', 'یہ مہینہ']].map(x => `<button type="button" data-v="${x[0]}" aria-pressed="${x[0] === span}">${x[1]}</button>`).join('')}</div>
    ${[...by.keys()].sort().map(k => `<h3${k === now ? ' class="now"' : ''}>${k === now ? 'آج، ' : k === L.str(L.num(now) + 1) ? 'کل، ' : ''}${sayDay(k)}<small>${S.p.showHijri !== false ? esc(sayHij(k)) : ''}</small></h3>${by.get(k).map(row).join('') || '<p class="note">آج کوئی پروگرام نہیں۔</p>'}`).join('')}${!l.length && span !== 'week' ? '<p class="note">ان دنوں میں کوئی پروگرام نہیں۔</p>' : ''}
    ${late.length ? `<details class="late"><summary>گزر گئے، حالت نہیں لگی <small>${late.length}</small></summary>${late.reverse().map(o => `<h3><small>${sayDay(o.d)}</small></h3>${row(o)}`).join('')}</details>` : ''}`, DO.wa ? '<button class="btn ghost" type="button" id="wWa">واٹس ایپ پیغام</button>' : '');
  d.innerHTML = join(d.innerHTML); d.querySelector('[data-close]').onclick = () => d.close(); d.scrollTop = y;
  const late0 = d.querySelector('.late'); if (late0) { late0.open = !!week.late; late0.ontoggle = () => { week.late = late0.open; }; }
  if ($('wWa')) $('wWa').onclick = () => { d.close(); DO.wa(); };
  d.onclick = e => {
    const v = e.target.closest('#wSpan [data-v]'), s = e.target.closest('.st'), o = e.target.closest('.it'); if (v) { span = v.dataset.v; week(); }
    else if (s) { const a2 = act(s.dataset.o), nx = { '': 'run', run: 'done', done: '', off: '' }[s.dataset.st]; if (a2) { put(a2, s.dataset.k, { st: nx }); A.changed('st' + s.dataset.o + s.dataset.k); week(); } } else if (o) sheet(o.dataset.o, o.dataset.k);
  };
}
A.week = week; $('bDay').onclick = () => { span = 'week'; if (S.p) week(); else toast('ابھی کوئی پلانر نہیں'); };

// ---------- names offered while writing ----------
function lists() {
  const who = new Set(), pl = new Set(), tc = new Set((set().teachers || []).map(t => t.name)); (set().halls || []).forEach(h => pl.add(h.name));
  plans().forEach(k => S.docs[k].activities.forEach(a => { if (a.resp) who.add(a.resp); if (a.place) pl.add(a.place); Object.values(a.sd || {}).forEach(s => s.by && tc.add(s.by)); })); tc.forEach(t => who.add(t));
  const fill = (i, s) => { $(i).innerHTML = [...s].filter(Boolean).slice(0, 200).map(x => `<option value="${esc(x)}">`).join(''); }; fill('dlWho', who); fill('dlPlace', pl); fill('dlT', tc);
}
let lt = 0; X.drawn = () => { $('bDay').disabled = !S.p; clearTimeout(lt); lt = setTimeout(lists, 400); (A.after || []).forEach(f => f()); };
A.after = [];

// ---------- a new year's copy: the past year's lessons come along, its marks do not ----------
X.year = (p, src) => {
  if (+p.year === +src.year) return;
  p.activities.forEach(a => { const l = Object.entries(a.sd || {}).filter(([, s]) => s.good || s.chg || s.n).sort(); if (l.length) a.past = { y: +src.year, good: l.map(x => x[1].good).filter(Boolean).slice(-3).join('؛ '), chg: l.map(x => x[1].chg).filter(Boolean).slice(-3).join('؛ '), n: l[l.length - 1][1].n }; delete a.sd; delete a.was; delete a.src; });
};
});
