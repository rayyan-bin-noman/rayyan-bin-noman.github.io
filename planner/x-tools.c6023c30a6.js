/* Extras, part two: WhatsApp text, report, record of changes, central calendar, calendar address, reminders, the reading password. */
(globalThis.PlannerX = globalThis.PlannerX || []).push(function (A) {
'use strict';
const { X, S, $, all, esc, L, R, M, N, F, toast, ask, pref, say, sayDay, when, count, n2, hex, today, plans, id, win, show, on, set, keep, DO, C, slot, ST, between, line, sub } = A;
const copyText = A.copyText = async (t, done) => { try { await navigator.clipboard.writeText(t); toast(done || 'کاپی ہو گیا'); return true; } catch (e) { toast('کاپی نہیں ہو سکا۔ تحریر کو خود منتخب کر کے کاپی کریں۔'); return false; } };
const wait = '<p class="note">کھل رہا ہے…</p>';

// ---------- a page on paper: schedules and reports ----------
A.page = async (name, title, lead, body, kind) => {
  const t = document.createElement('div'); t.style.cssText = 'position:fixed;left:-9999px;top:0'; const inner = `<div class="hd"><h1>${esc(title)}</h1>${lead ? `<p>${lead}</p>` : ''}</div>${body}`; t.innerHTML = `<div class="pg" style="width:794px">${A.join(inner)}</div>`; document.body.appendChild(t); await loadFaces(); const h = Math.max(1123, Math.ceil(t.firstElementChild.getBoundingClientRect().height)); t.remove();
  const o = { html: `<div class="pg" style="width:794px;height:${h}px">${A.join(inner)}</div>`, w: 794, h, paper: 'A4P', kind: 'pdf', name: name + '.pdf' };
  try { if (kind === 'print') await F.print(o); else { toast('بن رہی ہے…'); const f = await F.make(o); toast(`ڈاؤن لوڈ ہو گئی: ${f.name}`); } } catch (e) { toast('فائل نہیں بن سکی'); }
};

// ---------- WhatsApp: the page writes, the person sends ----------
DO.wa = () => {
  if (!S.p) return; let k = 'week', who = !!S.prefs.waWho;
  const d = win('dlgWa', 'واٹس ایپ کا پیغام', `<div class="seg" id="waK">${[['week', 'اگلے 7 دن'], ['next', 'اس کے بعد 7 دن'], ['month', 'یہ مہینہ']].map(x => `<button type="button" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
    <label class="chk" data-x="resp"><input type="checkbox" id="waWho"${who ? ' checked' : ''}>ذمہ دار کا نام بھی آئے</label><textarea class="ur" id="waT" rows="13" aria-label="پیغام"></textarea><p class="note">پیغام میں جو چاہیں بدل لیں۔ بھیجتے آپ خود ہیں۔</p>`, '<button class="btn" type="button" id="waGo">واٹس ایپ کھولیں</button><button class="btn ghost" type="button" id="waC">کاپی کریں</button>');
  const write = () => {
    const [a, b] = A.range(k), l = between(a, b).filter(o => !(o.a.pr && on('prop'))), by = new Map(); l.forEach(o => { const x = o.d < a ? a : o.d; by.set(x, [...(by.get(x) || []), o]); });
    $('waT').value = `*${S.acc.name}*\n${k === 'month' ? 'اس مہینے کے پروگرام' : 'ہفتہ وار پروگرام'}: ${say(a)} تا ${say(b)}\n\n` + ([...by.keys()].sort().map(x => `*${sayDay(x)}*\n` + by.get(x).map(o => `• ${[line(o.a, o) + (o.d !== o.e ? ` (${say(o.d)} تا ${say(o.e)})` : ''), sub(o, !who)].filter(Boolean).join('، ')}`).join('\n')).join('\n\n') || 'ان دنوں میں کوئی پروگرام نہیں۔');
    all('#waK button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === k));
  }; write();
  $('waK').onclick = e => { const b = e.target.closest('button'); if (b) { k = b.dataset.v; write(); } }; $('waWho').onchange = e => { who = e.target.checked; pref({ waWho: who }); write(); };
  $('waC').onclick = () => copyText($('waT').value, 'پیغام کاپی ہو گیا'); $('waGo').onclick = () => { window.open('https://wa.me/?text=' + encodeURIComponent($('waT').value), '_blank', 'noopener'); };
};

// ---------- planned and done ----------
DO.report = () => {
  if (!S.p) return; const ms = R.monthList(S.p), now = today(), cur = ms.findIndex(m => now.startsWith(R.iso(m.y, m.m, 1).slice(0, 7))); let k = cur >= 0 ? String(cur) : 'all', wk = null;
  const d = win('dlgRep', 'کارکردگی رپورٹ', '<div id="rBox"></div>', '<button class="btn" type="button" id="rPdf">PDF</button><button class="btn ghost" type="button" id="rCopy">کاپی کریں</button>'), [y0, y1] = L.yearSpan(S.p); let text = '', paper = '';
  const draw = () => {
    const m = k === 'all' ? null : ms[+k], a = m ? R.iso(m.y, m.m, 1) : L.str(y0), b = m ? R.iso(m.y, m.m, m.days) : L.str(y1), l = between(a, b, { off: true }).filter(o => !o.c.offTime), past = l.filter(o => o.e < now), g = (x, s) => x.filter(o => (o.s.st || '') === s).length;
    const n = { all: l.length, done: g(l, 'done'), run: g(l, 'run'), off: g(l, 'off'), miss: g(past, '') }; n.left = n.all - n.done - n.run - n.off; const due = past.length - g(past, 'off'), pd = g(past, 'done'), pct = due ? Math.round(pd / due * 100) : 0, title = m ? `${R.MON_UR[m.m]} ${m.y}` : `سال ${R.yearLabel(S.p)}`, cats = S.p.categories.map(c => [c, l.filter(o => o.a.cat === c.id)]).filter(x => x[1].length), heads = on('rev') ? l.reduce((s, o) => s + (+o.s.n || 0), 0) : 0;
    const table = `<table class="t"><tr><th>زمرہ</th><th class="n">طے شدہ</th><th class="n">مکمل</th><th class="n">رخصت</th><th class="n">باقی</th></tr>${cats.map(([c, x]) => `<tr><td>${esc(c.name)}</td><td class="n">${x.length}</td><td class="n">${g(x, 'done')}</td><td class="n">${g(x, 'off')}</td><td class="n">${x.length - g(x, 'done') - g(x, 'off')}</td></tr>`).join('')}</table>`;
    const first = C.num(L.str(y0)), w0 = first - C.wday(first), wks = []; for (let w = w0; w <= y1; w += 7) wks.push(w); const load = wks.map(w => between(L.str(w), L.str(w + 6)).filter(o => !o.c.offTime)), top = Math.max(1, ...load.map(x => x.length));
    show($('rBox'), `<select id="rK" aria-label="مدت">${ms.map((x, i) => `<option value="${i}"${String(i) === k ? ' selected' : ''}>${R.MON_UR[x.m]} ${x.y}</option>`).join('')}<option value="all"${k === 'all' ? ' selected' : ''}>پورا سال</option></select>
      <div class="nums"><div><b>${n.all}</b>طے شدہ</div><div><b>${n.done}</b>مکمل</div><div><b>${n.run + n.left}</b>باقی یا جاری</div><div><b>${n.off}</b>رخصت</div></div>
      ${due ? `<div class="meter" role="img" aria-label="${pct} فیصد مکمل"><i style="width:${pct}%"></i></div><p class="note">جن ${n2(due)} کی تاریخ گزر چکی ان میں سے ${n2(pd)} مکمل ہوئے، یعنی ${n2(pct + '%')}۔${n.miss ? ` ${n2(n.miss)} کی حالت ابھی نہیں لگی۔` : ''}${heads ? ` شرکاء کی کل تعداد ${n2(heads)}۔` : ''}</p>` : '<p class="note">اس مدت کے کسی پروگرام کی تاریخ ابھی نہیں گزری۔</p>'}
      ${cats.length ? `<div class="tw">${table}</div>` : ''}
      <h3>سال کے مصروف ہفتے</h3><div class="weeks">${wks.map((w, i) => `<button type="button" data-w="${i}" style="--v:${Math.round(load[i].length / top * 85)}" class="${load[i].length / top > 0.55 ? 'hi' : ''}" aria-pressed="${wk === i}" title="${say(L.str(w))}، ${load[i].length}">${load[i].length || ''}</button>`).join('')}</div><p class="note" id="rW">${wk === null ? 'جتنا گہرا رنگ، اتنے زیادہ پروگرام۔ کسی ہفتے پر دبائیں۔' : `${say(L.str(wks[wk]))} تا ${say(L.str(wks[wk] + 6))}: ${esc([...new Set(load[wk].map(o => o.a.title))].slice(0, 8).join('، ')) || 'کوئی پروگرام نہیں'}`}</p>${(A.reportMore || []).map(f => f(l, title)).join('')}`);
    $('rK').onchange = e => { k = e.target.value; wk = null; draw(); }; all('.weeks button', d).forEach(x => { x.onclick = () => { wk = +x.dataset.w; draw(); }; });
    text = `*${S.acc.name}: کارکردگی، ${title}*\nطے شدہ: ${n.all}\nمکمل: ${n.done}\nباقی یا جاری: ${n.run + n.left}\nرخصت: ${n.off}${due ? `\nگزر چکے پروگراموں میں سے ${pct}% مکمل` : ''}${heads ? `\nشرکاء: ${heads}` : ''}\n\n` + cats.map(([c, x]) => `• ${c.name}: ${x.length} میں سے ${g(x, 'done')} مکمل`).join('\n');
    paper = { title: `کارکردگی رپورٹ، ${title}`, lead: `${esc(S.acc.name)}، ${esc(S.p.name)}`, body: `<p>طے شدہ ${n.all}، مکمل ${n.done}، باقی یا جاری ${n.run + n.left}، رخصت ${n.off}${due ? `۔ گزر چکے پروگراموں میں سے ${pct} فیصد مکمل` : ''}${heads ? `۔ شرکاء ${heads}` : ''}</p>${table.replace('<table class="t">', '<table>')}` };
  }; draw();
  $('rCopy').onclick = () => copyText(text, 'رپورٹ کاپی ہو گئی'); $('rPdf').onclick = () => A.page(`${S.p.name} - ${paper.title}`, paper.title, paper.lead, paper.body);
};

// ---------- who changed what ----------
const WORD = { title: 'عنوان', name: 'نام', from: 'شروع', to: 'ختم', cat: 'زمرہ', dept: 'شعبہ', resp: 'ذمہ دار', place: 'جگہ', tm: 'وقت', rem: 'یاد دہانی', repeat: 'دہرائی', lane: 'قطار', lvl: 'سطح', pr: 'مجوزہ', pub: 'عوامی', prep: 'تیاری', sess: 'منٹ وار نظام', sd: 'حالت یا تفصیل', ar: 'عربی', bg: 'رنگ', fg: 'تحریر کا رنگ', color: 'رنگ', style: 'انداز', offTime: 'چھٹی شمار', markDates: 'تاریخ کا رنگ', year: 'سال', motto: 'شعار', logo: 'لوگو', departments: 'شعبے', offDays: 'ہفتہ وار چھٹی', hijriStarts: 'ہجری تاریخیں', hijriOffset: 'ہجری فرق', headerRight: 'دائیں تحریر', headerLeft: 'بائیں تحریر', startMonth: 'پہلا مہینہ', bandColor: 'پٹی کا رنگ', titleColor: 'عنوان کا رنگ', offDayColor: 'چھٹی کا رنگ', barColor: 'سیاہ پٹی', was: 'پرانی تاریخ', link: 'لنک' };
const KIND = { activities: '', categories: 'زمرہ ', terms: 'ٹرم ' };
const val = (p, k, v) => v === null || v === undefined || v === '' ? 'خالی' : k === 'from' || k === 'to' ? say(v) || v : k === 'cat' ? ((p && p.categories || []).find(c => c.id === v) || {}).name || v : k === 'lvl' ? A.LVL[v] : typeof v === 'boolean' ? (v ? 'ہاں' : 'نہیں') : typeof v === 'object' ? '' : String(v).slice(0, 60);
const born = g => !!g.ops.year && g.ops.year.a === null;
function tell(g) {
  const p = S.docs[g.planner], out = []; if (g.ops['*drop']) return ['پورا پلانر حذف کیا']; if (born(g)) return ['نیا پلانر بنا'];
  for (const [k, o] of Object.entries(g.ops)) {
    const m = /^(\w+)\/(.+)$/.exec(k); if (!/\*$/.test(k) && M.eq(o.a, o.b)) continue; if (/\*$/.test(k)) { if (out.length === 0 && Object.keys(g.ops).length === 1) out.push('ترتیب بدلی'); continue; }
    if (!m) { const a = val(p, k, o.a), b = val(p, k, o.b); out.push(`${WORD[k] || 'ترتیب'}${a && b && k !== 'logo' && !/Color|hijriS|depart|offD/.test(k) ? `: ${a} ← ${b}` : ' بدلا'}`); continue; }
    const t = `${KIND[m[1]] ?? ''}«${(o.b || o.a).title || (o.b || o.a).name || ''}»`; if (!o.a) out.push(`${t} شامل${m[1] === 'activities' ? `، ${when(o.b)}` : ''}`); else if (!o.b) out.push(`${t} حذف${m[1] === 'activities' ? `، ${when(o.a)}` : ''}`);
    else { const same = M.eq(o.a.from, o.b.from) && M.eq(o.a.to, o.b.to) && M.eq(o.a.repeat, o.b.repeat), f = [...new Set([...Object.keys(o.a), ...Object.keys(o.b)])].filter(x => !M.eq(o.a[x], o.b[x]) && !(m[1] === 'activities' && ['from', 'to', 'repeat'].includes(x))); const l = f.map(x => { const a = val(p, x, o.a[x]), b = val(p, x, o.b[x]); return `${WORD[x] || 'تفصیل'}${a && b ? `: ${a} ← ${b}` : ''}`; }); if (!same && m[1] === 'activities') l.unshift(`تاریخ: ${when(o.a)} ← ${when(o.b)}`); out.push(`${t} ${l.slice(0, 4).join('، ')}`); }
  }
  return out.length > 5 ? [...out.slice(0, 4), `اور ${out.length - 4} مزید تبدیلیاں`] : out;
}
function back(g) {                                                          // takes one entry back and leaves what came after it in other places
  const p = S.docs[g.planner]; if (!p) { toast('یہ پلانر اب موجود نہیں'); return false; } let n = 0;
  for (const [k, o] of Object.entries(g.ops)) {
    const m = /^(\w+)\/(.+)$/.exec(k); if (/\*$/.test(k) || M.eq(o.a, o.b)) continue;
    if (!m) { if (o.a === '(logo)' || o.b === '(logo)') continue; if (o.a === null) delete p[k]; else p[k] = M.copy(o.a); n++; continue; }
    const l = p[m[1]] = p[m[1]] || [], i = l.findIndex(x => x.id === m[2]);
    if (!o.b) { if (i < 0) { l.push(M.copy(o.a)); n++; } } else if (!o.a) { if (i >= 0) { l.splice(i, 1); n++; } }
    else if (i >= 0) { for (const f of new Set([...Object.keys(o.a), ...Object.keys(o.b)])) if (!M.eq(o.a[f], o.b[f])) { const v = M.DEEP.has(f) ? M.deep(o.b[f], o.a[f], l[i][f], () => {}) : o.a[f]; if (v === undefined || v === null) delete l[i][f]; else l[i][f] = M.copy(v); n++; } } else { l.push(M.copy(o.a)); n++; }
  }
  if (!n) { toast('اس میں واپس کرنے کو کچھ نہیں رہا'); return false; }
  if (g.planner === S.cur) { A.closeAct(); A.fillAll(); A.changed(); } else A.touch(g.planner); return true;
}
DO.log = async () => {
  win('dlgLog', 'تبدیلیوں کا ریکارڈ', `<p class="note">${S.prefs.who ? `اس آلے کی تبدیلیاں «${esc(S.prefs.who)}» کے نام سے آتی ہیں۔` : 'اپنا نام «اکاؤنٹ» میں لکھ لیں تو یہاں نظر آئے گا کہ تبدیلی کس نے کی۔'}</p><div id="lgB">${wait}</div>`, '<button class="btn ghost" type="button" id="lgBk">روزانہ کے بیک اپ</button>');
  $('lgBk').onclick = () => { $('dlgLog').close(); A.side(false); A.tab('tData'); $('kBox').open = true; $('kBox').scrollIntoView(); };
  let rows = [], end = false, low = 0; const box = $('lgB');
  const more = async () => { const r = await N.rpc('planner_log', low ? { p_before: low } : {}); if (r.length) low = r[r.length - 1].n; rows.push(...r.filter(g => g.planner[0] !== '_' && Object.values(g.ops).some(o => !M.eq(o.a, o.b)) || g.ops['*drop'])); end = r.length < 40; if (!end && r.length && !rows.length) return more(); };
  const draw = () => {
    let day = ''; show(box, rows.map((g, i) => { const t = new Date(g.at), d = R.iso(t.getFullYear(), t.getMonth(), t.getDate()), h = d !== day ? `<h3>${d === today() ? 'آج' : sayDay(d)}</h3>` : ''; day = d; return `${h}<div class="lg"><div>${tell(g).map(x => `<b>${esc(x)}</b>`).join('<br>')}<small>${esc(g.who || 'نام نہیں لکھا')}، ${A.clockUr(t.getHours() * 60 + t.getMinutes())}${plans().length > 1 || g.planner !== S.cur ? `، ${esc(g.name)}` : ''}</small></div>${born(g) ? '' : `<button type="button" class="btn ghost" data-i="${i}">${g.ops['*drop'] ? 'واپس لائیں' : 'واپس کریں'}</button>`}</div>`; }).join('') + (end ? '' : '<button type="button" class="btn ghost wide" id="lgM">اور پرانی</button>') || '<p class="note">ابھی کوئی تبدیلی نہیں۔</p>');
    if ($('lgM')) $('lgM').onclick = async () => { await more(); draw(); };
  };
  box.onclick = async e => {
    const b = e.target.closest('[data-i]'); if (!b) return; const g = rows[+b.dataset.i];
    if (g.ops['*drop']) { if (S.docs[g.planner]) return toast('یہ پلانر پہلے سے موجود ہے'); try { const l = await N.rpc('planner_backups'), at = Date.parse(g.at), k = l.filter(x => x.kind === 'safe' && Math.abs(Date.parse(x.at) - at) < 15000)[0], f = k && (await N.rpc('planner_backup', { p_n: k.n })).planners[g.planner]; if (!f) return toast('یہ پلانر روزانہ کے بیک اپ سے واپس لائیں'); $('dlgLog').close(); A.add(L.clean(f), g.planner); toast(`«${f.name}» واپس آ گیا`); } catch (x) { toast(A.errOf(x)); } return; }
    if (!(await ask(`یہ تبدیلی واپس کریں؟ ${tell(g)[0]}`, 'واپس کریں', 'رہنے دیں', false))) return; if (back(g)) { toast('تبدیلی واپس ہو گئی', g.planner === S.cur ? 'پھر لگائیں' : '', g.planner === S.cur ? A.undo : null); await A.sync.flush(); rows = []; low = 0; try { await more(); draw(); } catch (x) { /* the list stays as it was */ } }
  };
  try { await A.sync.flush(); await more(); draw(); } catch (e) { if (!e.kind) console.error(e); box.innerHTML = `<p class="hot">${A.errOf(e)}</p>`; }
};

// ---------- central calendar ----------
const mark = a => M.key([a.title, a.from, a.to, a.repeat, a.tm && { p: a.tm.p, h: a.tm.h }, a.place]);
let central = [];
function news() {                                                          // what the centre has that this planner has not, or has otherwise
  if (!S.p) return []; const [y0, y1] = L.yearSpan(S.p), have = new Map(S.p.activities.filter(a => a.src).map(a => [a.src.p + '/' + a.src.i, a])), no = set().cx || {}, out = [], seen = new Set();
  for (const c of central) for (const a of c.activities) { const k = c.p + '/' + a.id, h = have.get(k), z = a.repeat && a.repeat.kind ? a.to || L.str(y1) : a.to || a.from; seen.add(k); if (L.num(a.from) > y1 || L.num(z) < y0) continue; if (!h) { if (z >= today()) out.push({ k, a, c, kind: 'new', no: !!no[k] }); } else if (h.src.h !== mark(a)) out.push({ k, a, c, h, kind: 'moved' }); }
  for (const [k, h] of have) if (!seen.has(k) && central.some(c => k.startsWith(c.p + '/')) && (h.to || h.from) >= today()) out.push({ k, h, a: h, c: {}, kind: 'gone' });
  return out;
}
const badge = () => { const n = S.ro || (S.acc && S.acc.kind === 'central') ? 0 : news().filter(x => !x.no).length; if (A.badge.central !== n) { A.badge.central = n; A.drawMenu(); } }; A.after.push(badge);
async function fetchC() { central = await N.rpc('planner_central'); A.store.put('central', central); badge(); }
function takeIn(x) {
  const c = (x.c.categories || []).find(y => y.id === x.a.cat) || { name: 'مرکزی پروگرام', bg: '#7030a0', fg: '#ffffff', style: 'bar' }; let mine = S.p.categories.find(y => y.name.trim() === String(c.name).trim()); if (!mine) { mine = Object.assign({}, M.copy(c), { id: id('c') }); S.p.categories.push(mine); }
  const o = { title: x.a.title, from: x.a.from, to: x.a.to || x.a.from, cat: mine.id, src: { p: x.c.p, i: x.a.id, h: mark(x.a) }, lvl: +x.a.lvl || 1 }; ['repeat', 'ar', 'tm', 'place'].forEach(f => { if (x.a[f] !== undefined) o[f] = M.copy(x.a[f]); });
  if (x.h) { const cat = x.h.cat; ['repeat', 'ar', 'tm', 'place'].forEach(f => delete x.h[f]); Object.assign(x.h, o, { cat }); } else S.p.activities.push(Object.assign({ id: id('a'), lane: null }, o));
}
DO.central = async () => {
  if (S.acc.kind === 'central') {
    const d = win('dlgCen', 'مرکزی کیلنڈر', `<p class="note">جو پلانر آپ یہاں کھولیں گے اس کی تاریخیں ہر کیمپس دیکھ سکے گا اور اپنے پلانر میں لے سکے گا۔ کیمپسز کے پلانر آپ نہیں دیکھ سکتے۔</p>${plans().map(k => `<label class="sw"><input type="checkbox" data-p="${esc(k)}"${(S.pub || {})[k] ? ' checked' : ''}><span>${esc(S.docs[k].name)}<small>${count(S.docs[k].activities.length)}</small></span></label>`).join('') || '<p class="note">پہلے ایک پلانر بنائیں۔</p>'}<p class="note">ذمہ دار، تیاری اور حالت کیمپسز کو نہیں دکھتی، اور «مجوزہ» پروگرام منظوری تک نہیں جاتے۔</p>`);
    d.onchange = async e => { const k = e.target.dataset.p, v = e.target.checked; try { await A.sync.flush(); await N.rpc('planner_publish', { p_id: k, p_on: v }); S.pub = Object.assign({}, S.pub, { [k]: v }); toast(v ? 'سب کیمپسز کو نظر آئے گا' : 'کیمپسز سے چھپ گیا'); } catch (x) { e.target.checked = !v; toast(A.errOf(x)); } }; return;
  }
  const d = win('dlgCen', 'مرکزی کیلنڈر', `<div id="cB">${wait}</div>`, '<button class="btn" type="button" id="cGo" hidden>منتخب تاریخیں لگائیں</button>');
  try { await fetchC(); } catch (e) { $('cB').innerHTML = `<p class="hot">${A.errOf(e)}</p>`; return; }
  if (!S.p) { $('cB').innerHTML = '<p class="note">پہلے اپنا پلانر بنائیں، پھر مرکزی تاریخیں اس میں لائیں۔</p>'; return; }
  const l = news(), W = { new: '', moved: 'مرکز نے بدل دی', gone: 'مرکز نے ہٹا دی، یہاں سے بھی ہٹائیں' }; $('cGo').hidden = !l.length;
  const item = (x, i) => `<label class="sw"><input type="checkbox" data-i="${i}"${x.no ? '' : ' checked'}><span>${esc(x.a.title)}<small>${x.kind === 'moved' ? `${esc(when(x.h))} ← ` : ''}${esc(when(x.a))}${W[x.kind] ? `، <span class="hot">${W[x.kind]}</span>` : ''}</small></span></label>`;
  show($('cB'), !central.length ? '<p class="note">ابھی مرکز نے کوئی کیلنڈر نہیں کھولا۔ جب کھولے گا تو اس کی تاریخیں یہاں آئیں گی۔</p>' : `<p class="note">«${esc(S.p.name)}» میں کون سی تاریخیں چاہییں؟ جو نہ چنیں وہ دوبارہ یاد نہیں دلائی جائیں گی۔</p>${central.map(c => { const r = l.map((x, i) => [x, i]).filter(([x]) => x.c === c); return r.length ? `<h3>${esc(c.from)}<small>${esc(c.name)}</small></h3>${r.map(([x, i]) => item(x, i)).join('')}` : ''; }).join('')}${l.map((x, i) => x.kind === 'gone' ? item(x, i) : '').join('')}${l.length ? '' : '<p class="note">سب مرکزی تاریخیں آپ کے پلانر میں ہیں۔</p>'}`);
  $('cGo').onclick = () => {
    const pick = new Set(all('[data-i]:checked', d).map(x => +x.dataset.i)); let n = 0; l.forEach((x, i) => { if (!pick.has(i)) return; n++; if (x.kind === 'gone') S.p.activities = S.p.activities.filter(a => a !== x.h); else takeIn(x); });
    keep(s => { const cx = Object.assign({}, s.cx); l.forEach((x, i) => { if (x.kind === 'new' && !pick.has(i)) cx[x.k] = 1; else delete cx[x.k]; }); s.cx = cx; }); d.close(); if (n) { A.closeAct(); A.fillAll(); A.changed(); toast(`${n === 1 ? 'ایک تاریخ' : n + ' تاریخیں'} لگ گئیں`, 'واپس کریں', A.undo); } badge();
  };
};

// ---------- an address for Google Calendar ----------
const addr = { ics: t => `${N.url}/functions/v1/planner-feed/ics/${t}.ics`, page: t => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}p.html#${t}` };
const share = A.share = async (kind, title, lead, caution, steps, after) => {
  if (!S.p) return; const k = S.cur, d = win('dlgShare', title, `<p class="note">${lead}</p><p class="caution">${caution}</p><div id="shB">${wait}</div>`); let t = null;
  const draw = () => {
    show($('shB'), t ? `<div class="addr"><input id="shA" readonly aria-label="پتا" value="${esc(addr[kind](t))}"><button class="btn" type="button" data-a="copy">کاپی کریں</button></div>${steps}<div class="acts"><button class="btn ghost" type="button" data-a="new">پتا بدلیں</button><button class="btn bad" type="button" data-a="off">بند کریں</button></div>` : `<button class="btn" type="button" data-a="on">«${esc(S.docs[k].name)}» کے لیے پتا بنائیں</button>`); if (t && after) after($('shB'), addr[kind](t));
  };
  const turn = async v => { try { await A.sync.flush(); t = await N.rpc('planner_feed', { p_id: k, p_kind: kind, p_on: v }); draw(); } catch (e) { toast(A.errOf(e)); } };
  d.onclick = async e => { const a = (e.target.closest('[data-a]') || { dataset: {} }).dataset.a; if (a === 'copy') copyText($('shA').value, 'پتا کاپی ہو گیا'); if (a === 'on') turn(true); if (a === 'new' && await ask('نیا پتا بنے گا اور پرانا اسی وقت بند ہو جائے گا۔ جہاں پرانا لگا ہے وہاں نیا لگانا ہوگا۔', 'پتا بدلیں', 'رہنے دیں', false)) { await turn(true); toast('پتا بدل گیا، پرانا بند ہے'); } if (a === 'off' && await ask('پتا بند کریں؟ جن کے پاس ہے انہیں تاریخیں نظر آنا بند ہو جائیں گی۔', 'بند کریں', 'رہنے دیں')) { await turn(false); toast('پتا بند ہو گیا'); } };
  try { t = (await N.rpc('planner_feeds', { p_id: k }))[kind] || null; draw(); } catch (e) { $('shB').innerHTML = `<p class="hot">${A.errOf(e)}</p>`; }
};
DO.share = () => share('ics', 'Google Calendar', 'اس پلانر کی تاریخیں Google Calendar یا موبائل کے کیلنڈر میں خود آتی رہیں گی۔ یہ سہولت بند رہتی ہے جب تک آپ خود پتا نہ بنائیں۔', 'جس کے پاس یہ پتا ہوگا وہ پاسورڈ کے بغیر اس پلانر کی تاریخیں، عنوان، وقت اور جگہ دیکھ سکے گا۔ اسے صرف اپنے ساتھیوں کو دیں۔',
  '<ol class="note"><li>کمپیوٹر پر <a href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl" target="_blank" rel="noopener noreferrer">Google Calendar کا یہ صفحہ</a> کھولیں۔</li><li>پتا وہاں چسپاں کر کے <span class="la">Add calendar</span> دبائیں۔</li></ol><p class="note">نئی تبدیلی Google میں کئی گھنٹے، کبھی ایک دن بعد پہنچتی ہے۔ یہ رفتار Google خود طے کرتا ہے۔</p>');

// ---------- reminders ----------
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
DO.bell = async () => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), home = matchMedia('(display-mode:standalone)').matches, can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, HOURS = [[7, 'صبح 7 بجے'], [9, 'صبح 9 بجے'], [14, 'دوپہر 2 بجے'], [18, 'شام 6 بجے'], [20, 'رات 8 بجے'], [21, 'رات 9 بجے']];
  win('dlgBell', 'یاد دہانی', `<p class="note">اس آلے پر اطلاع آئے گی، چاہے پلانر بند ہو۔ روز کی فہرست کے علاوہ، جس پروگرام میں «اس سے پہلے یاد دہانی» چنی ہو اس کی الگ اطلاع بھی آئے گی۔</p><div id="blB">${can ? wait : ios && !home ? '<p class="caution">آئی فون پر پہلے پلانر کو ہوم اسکرین پر رکھیں: Safari میں شیئر کا بٹن، پھر <span class="la">Add to Home Screen</span>۔ پھر وہیں سے کھول کر یہاں آئیں۔</p>' : '<p class="caution">اس براؤزر میں یاد دہانی نہیں چلتی۔ Chrome، Edge یا Firefox میں کھولیں۔</p>'}</div>`); if (!can || !S.p) return;
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 4000))]), box = $('blB'); if (!reg) { box.innerHTML = '<p class="hot">ابھی تیار نہیں۔ صفحہ دوبارہ کھول کر کوشش کریں۔</p>'; return; }
  let sub = await reg.pushManager.getSubscription(), cur = null; const ask0 = async () => { cur = sub ? (await N.rpc('planner_push', { p_endpoint: sub.endpoint })).on : null; };
  const draw = () => { const o = cur || { ahead: 1, hour: 20, planner: S.cur }; show(box, `<div class="two"><label>روز کی فہرست کب<select id="blA">${[[0, 'اسی دن'], [1, 'ایک دن پہلے'], [2, 'دو دن پہلے'], [3, 'تین دن پہلے'], [7, 'ایک ہفتہ پہلے']].map(x => `<option value="${x[0]}"${x[0] === o.ahead ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label><label>وقت (پاکستان)<select id="blH">${HOURS.map(x => `<option value="${x[0]}"${x[0] === o.hour ? ' selected' : ''}>${x[1]}</option>`).join('')}<option value=""${o.hour === null ? ' selected' : ''}>روزانہ نہیں، صرف پروگرام والی</option></select></label></div>${plans().length > 1 ? `<label>پلانر<select id="blP">${plans().map(k => `<option value="${esc(k)}"${k === o.planner ? ' selected' : ''}>${esc(S.docs[k].name)}</option>`).join('')}</select></label>` : ''}
    <div class="acts">${cur ? '<button class="btn" type="button" data-b="on">محفوظ کریں</button><button class="btn ghost" type="button" data-b="try">آزما کر دیکھیں</button><button class="btn bad" type="button" data-b="off">بند کریں</button>' : '<button class="btn" type="button" data-b="on">یاد دہانی شروع کریں</button>'}</div>${cur ? '<p class="note">یاد دہانی چل رہی ہے۔ اکاؤنٹ کا پاسورڈ بدلے یا آپ باہر نکلیں تو یہ بند ہو جاتی ہے۔</p>' : '<p class="note">براؤزر اجازت پوچھے تو <span class="la">Allow</span> دبائیں۔</p>'}`); };
  const go = async () => {
    if (await Notification.requestPermission() !== 'granted') { toast('براؤزر نے اطلاع کی اجازت نہیں دی۔ پتے کے ساتھ والے نشان سے اجازت کھولیں۔'); return; }
    if (!sub) { const r = await N.fn('planner-remind', { do: 'key' }); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: un64(r.key) }); }
    await N.rpc('planner_push', { p_sub: sub.toJSON(), p_planner: $('blP') ? $('blP').value : S.cur, p_hour: $('blH').value === '' ? null : +$('blH').value, p_ahead: +$('blA').value }); await ask0(); draw(); toast('یاد دہانی لگ گئی');
  };
  box.onclick = async e => { const b = e.target.closest('[data-b]'); if (!b || b.disabled) return; b.disabled = true; try { if (b.dataset.b === 'on') await go(); if (b.dataset.b === 'try') { const r = await N.fn('planner-remind', { do: 'test', endpoint: sub.endpoint }); toast(r.sent ? 'اطلاع بھیج دی، ابھی آنی چاہیے' : 'اطلاع نہیں جا سکی'); } if (b.dataset.b === 'off') { await N.rpc('planner_push_off', { p_endpoint: sub.endpoint }); await sub.unsubscribe().catch(() => {}); sub = null; cur = null; draw(); toast('یاد دہانی بند ہو گئی'); } } catch (x) { if (!x.kind) console.warn(x); toast(x.kind ? A.errOf(x) : 'اس براؤزر نے اطلاع کی سہولت نہیں دی'); } b.disabled = false; };
  try { await ask0(); draw(); } catch (e) { if (!e.kind) console.error(e); box.innerHTML = `<p class="hot">${A.errOf(e)}</p>`; }
};

// ---------- the account window: a name for the record, the reading password ----------
const view = () => { const v = S.acc && S.acc.view; $('vNote').textContent = v ? 'لگا ہوا ہے۔ اس پاسورڈ سے کھولنے والے سب دیکھ سکتے ہیں، بدل کچھ نہیں سکتے۔ یوزر نیم وہی رہتا ہے۔' : 'جنہیں صرف دیکھنا ہو انہیں یہی یوزر نیم اور یہ دوسرا پاسورڈ دیں۔ وہ بدل کچھ نہیں سکیں گے۔'; $('vSet').textContent = v ? 'نیا پاسورڈ لگائیں' : 'لگائیں'; $('vOff').hidden = !v; };
$('bMe').addEventListener('click', () => { $('meWho').value = S.prefs.who || ''; $('fView').reset(); view(); });
$('meWho').addEventListener('change', () => pref({ who: $('meWho').value.trim() }));
const turn = pw => A.me(async () => { const r = await N.account({ do: 'view', password: pw }, true); if (r.error) { $('meMsg').textContent = r.error === 'password' ? 'پاسورڈ کم از کم 8 حروف کا ہو، اور آسان اندازے والا نہ ہو۔' : 'یہ کام نہیں ہو سکا۔ دوبارہ داخل ہو کر کوشش کریں۔'; return; } S.acc = Object.assign({}, S.acc, { view: r.view }); A.store.put('acc', S.acc); $('fView').reset(); view(); N.rpc('planner_kick').catch(() => {}); toast(r.view ? 'دیکھنے کا پاسورڈ لگ گیا' : 'دیکھنے کا پاسورڈ بند ہو گیا'); });
$('fView').onsubmit = e => { e.preventDefault(); turn($('vPass').value); }; $('vOff').onclick = async () => { if (await ask('دیکھنے والا پاسورڈ بند کریں؟ اس سے کھولنے والے سب اسی وقت باہر ہو جائیں گے۔', 'بند کریں', 'رہنے دیں')) turn(null); };

// ---------- at the start ----------
X.began = () => {
  central = A.store.get('central') || []; badge(); fetchC().catch(() => {}); if (location.hash === '#day' && S.p) { history.replaceState(null, '', location.pathname); A.week(); }
  if (!S.ro && S.prefs.who === undefined) setTimeout(() => { if (document.querySelector('dialog[open]')) return; const d = win('dlgWho', 'آپ کا نام؟', '<p class="note">اس اکاؤنٹ میں کئی لوگ کام کر سکتے ہیں۔ نام لکھ دیں تو ساتھی دیکھ سکیں گے کہ تبدیلی کس نے کی۔</p><input type="text" id="whoI" maxlength="60" aria-label="آپ کا نام">', '<button class="btn" type="button" id="whoOk">ٹھیک ہے</button>'); d.querySelector('[data-close]').textContent = 'ابھی نہیں'; const ok = () => { pref({ who: $('whoI').value.trim() }); d.close(); }; $('whoOk').onclick = ok; $('whoI').onkeydown = e => { if (e.key === 'Enter') ok(); }; d.onclose = () => { if (S.prefs.who === undefined) pref({ who: '' }); }; $('whoI').focus(); }, PLANNER_CLOUD.test ? 1e9 : 1500);
};
setInterval(() => { if (S.acc && !document.hidden) fetchC().catch(() => {}); }, 36e5);
});
