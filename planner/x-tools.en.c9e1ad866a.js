/* Extras, part two: WhatsApp text, report, record of changes, central calendar, calendar address, reminders, the reading password. */
(globalThis.PlannerX = globalThis.PlannerX || []).push(function (A) {
'use strict';
const { X, S, $, all, esc, L, R, M, N, F, toast, ask, pref, say, sayDay, when, count, n2, hex, today, plans, id, win, show, on, set, keep, DO, C, slot, ST, between, line, sub } = A;
const copyText = A.copyText = async (t, done) => { try { await navigator.clipboard.writeText(t); toast(done || 'Copied'); return true; } catch (e) { toast('Could not copy. Select the text yourself and copy it.'); return false; } };
const wait = '<p class="note">Opening…</p>';

// ---------- a page on paper: schedules and reports ----------
A.page = async (name, title, lead, body, kind) => {
  const t = document.createElement('div'); t.style.cssText = 'position:fixed;left:-9999px;top:0'; const inner = `<div class="hd"><h1>${esc(title)}</h1>${lead ? `<p>${lead}</p>` : ''}</div>${body}`; t.innerHTML = `<div class="pg" style="width:794px">${A.join(inner)}</div>`; document.body.appendChild(t); await loadFaces(); const h = Math.max(1123, Math.ceil(t.firstElementChild.getBoundingClientRect().height)); t.remove();
  const o = { html: `<div class="pg" style="width:794px;height:${h}px">${A.join(inner)}</div>`, w: 794, h, paper: 'A4P', kind: 'pdf', name: name + '.pdf' };
  try { if (kind === 'print') await F.print(o); else { toast('Being made…'); const f = await F.make(o); toast(`Downloaded: ${f.name}`); } } catch (e) { toast('The file could not be made'); }
};

// ---------- WhatsApp: the page writes, the person sends ----------
DO.wa = () => {
  if (!S.p) return; let k = 'week', who = !!S.prefs.waWho;
  const d = win('dlgWa', 'WhatsApp message', `<div class="seg" id="waK">${[['week', 'Next 7 days'], ['next', 'The 7 days after'], ['month', 'This month']].map(x => `<button type="button" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
    <label class="chk" data-x="resp"><input type="checkbox" id="waWho"${who ? ' checked' : ''}>Include the person in charge</label><textarea class="ur" id="waT" rows="13" aria-label="Message"></textarea><p class="note">Change anything you like in the message. You send it yourself.</p>`, '<button class="btn" type="button" id="waGo">Open WhatsApp</button><button class="btn ghost" type="button" id="waC">Copy</button>');
  const write = () => {
    const [a, b] = A.range(k), l = between(a, b).filter(o => !(o.a.pr && on('prop'))), by = new Map(); l.forEach(o => { const x = o.d < a ? a : o.d; by.set(x, [...(by.get(x) || []), o]); });
    $('waT').value = `*${S.acc.name}*
${k === 'month' ? 'Programmes of this month' : 'Programmes of the week'}: ${say(a)} to ${say(b)}

` + ([...by.keys()].sort().map(x => `*${sayDay(x)}*\n` + by.get(x).map(o => `• ${[line(o.a, o) + (o.d !== o.e ? ` (${say(o.d)} to ${say(o.e)})` : ''), sub(o, !who)].filter(Boolean).join(', ')}`).join('\n')).join('\n\n') || 'No programme in these days.');
    all('#waK button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === k));
  }; write();
  $('waK').onclick = e => { const b = e.target.closest('button'); if (b) { k = b.dataset.v; write(); } }; $('waWho').onchange = e => { who = e.target.checked; pref({ waWho: who }); write(); };
  $('waC').onclick = () => copyText($('waT').value, 'Message copied'); $('waGo').onclick = () => { window.open('https://wa.me/?text=' + encodeURIComponent($('waT').value), '_blank', 'noopener'); };
};

// ---------- planned and done ----------
DO.report = () => {
  if (!S.p) return; const ms = R.monthList(S.p), now = today(), cur = ms.findIndex(m => now.startsWith(R.iso(m.y, m.m, 1).slice(0, 7))); let k = cur >= 0 ? String(cur) : 'all', wk = null;
  const d = win('dlgRep', 'Performance report', '<div id="rBox"></div>', '<button class="btn" type="button" id="rPdf">PDF</button><button class="btn ghost" type="button" id="rCopy">Copy</button>'), [y0, y1] = L.yearSpan(S.p); let text = '', paper = '';
  const draw = () => {
    const m = k === 'all' ? null : ms[+k], a = m ? R.iso(m.y, m.m, 1) : L.str(y0), b = m ? R.iso(m.y, m.m, m.days) : L.str(y1), l = between(a, b, { off: true }).filter(o => !o.c.offTime), past = l.filter(o => o.e < now), g = (x, s) => x.filter(o => (o.s.st || '') === s).length;
    const n = { all: l.length, done: g(l, 'done'), run: g(l, 'run'), off: g(l, 'off'), miss: g(past, '') }; n.left = n.all - n.done - n.run - n.off; const due = past.length - g(past, 'off'), pd = g(past, 'done'), pct = due ? Math.round(pd / due * 100) : 0, title = m ? `${R.MON_UR[m.m]} ${m.y}` : `Year ${R.yearLabel(S.p)}`, cats = S.p.categories.map(c => [c, l.filter(o => o.a.cat === c.id)]).filter(x => x[1].length), heads = on('rev') ? l.reduce((s, o) => s + (+o.s.n || 0), 0) : 0;
    const table = `<table class="t"><tr><th>Category</th><th class="n">Planned</th><th class="n">Done</th><th class="n">Cancelled</th><th class="n">Pending</th></tr>${cats.map(([c, x]) => `<tr><td>${esc(c.name)}</td><td class="n">${x.length}</td><td class="n">${g(x, 'done')}</td><td class="n">${g(x, 'off')}</td><td class="n">${x.length - g(x, 'done') - g(x, 'off')}</td></tr>`).join('')}</table>`;
    const first = C.num(L.str(y0)), w0 = first - C.wday(first), wks = []; for (let w = w0; w <= y1; w += 7) wks.push(w); const load = wks.map(w => between(L.str(w), L.str(w + 6)).filter(o => !o.c.offTime)), top = Math.max(1, ...load.map(x => x.length));
    show($('rBox'), `<select id="rK" aria-label="Period">${ms.map((x, i) => `<option value="${i}"${String(i) === k ? ' selected' : ''}>${R.MON_UR[x.m]} ${x.y}</option>`).join('')}<option value="all"${k === 'all' ? ' selected' : ''}>Whole year</option></select>
      <div class="nums"><div><b>${n.all}</b>Planned</div><div><b>${n.done}</b>Done</div><div><b>${n.run + n.left}</b>Pending or running</div><div><b>${n.off}</b>Cancelled</div></div>
      ${due ? `<div class="meter" role="img" aria-label="${pct} percent done"><i style="width:${pct}%"></i></div><p class="note">Of the ${n2(due)} whose date has passed, ${n2(pd)} were done, that is ${n2(pct + '%')}.${n.miss ? ` The status of ${n2(n.miss)} is not set yet.` : ''}${heads ? ` Participants in all: ${n2(heads)}.` : ''}</p>` : '<p class="note">No programme of this period has passed yet.</p>'}
      ${cats.length ? `<div class="tw">${table}</div>` : ''}
      <h3>Busy weeks of the year</h3><div class="weeks">${wks.map((w, i) => `<button type="button" data-w="${i}" style="--v:${Math.round(load[i].length / top * 85)}" class="${load[i].length / top > 0.55 ? 'hi' : ''}" aria-pressed="${wk === i}" title="${say(L.str(w))}, ${load[i].length}">${load[i].length || ''}</button>`).join('')}</div><p class="note" id="rW">${wk === null ? 'The darker the colour, the more programmes. Click a week.' : `${say(L.str(wks[wk]))} to ${say(L.str(wks[wk] + 6))}: ${esc([...new Set(load[wk].map(o => o.a.title))].slice(0, 8).join(', ')) || 'No programme'}`}</p>${(A.reportMore || []).map(f => f(l, title)).join('')}`);
    $('rK').onchange = e => { k = e.target.value; wk = null; draw(); }; all('.weeks button', d).forEach(x => { x.onclick = () => { wk = +x.dataset.w; draw(); }; });
    text = `*${S.acc.name}: Performance, ${title}*
Planned: ${n.all}
Done: ${n.done}
Pending or running: ${n.run + n.left}
Cancelled: ${n.off}${due ? `
${pct}% of past programmes done` : ''}${heads ? `
Participants: ${heads}` : ''}

` + cats.map(([c, x]) => `• ${c.name}: ${g(x, 'done')} of ${x.length} done`).join('\n');
    paper = { title: `Performance report, ${title}`, lead: `${esc(S.acc.name)}, ${esc(S.p.name)}`, body: `<p>Planned ${n.all}, done ${n.done}, pending or running ${n.run + n.left}, cancelled ${n.off}${due ? `. ${pct} percent of past programmes done` : ''}${heads ? `. Participants ${heads}` : ''}</p>${table.replace('<table class="t">', '<table>')}` };
  }; draw();
  $('rCopy').onclick = () => copyText(text, 'Report copied'); $('rPdf').onclick = () => A.page(`${S.p.name} - ${paper.title}`, paper.title, paper.lead, paper.body);
};

// ---------- who changed what ----------
const WORD = { title: 'Title', name: 'Name', from: 'Start', to: 'End', cat: 'Category', dept: 'Department', resp: 'Person in charge', place: 'Place', tm: 'Time', rem: 'Reminders', repeat: 'Repeat', lane: 'Row', lvl: 'Level', pr: 'Proposed', pub: 'Public', prep: 'Preparation', sess: 'Minute-by-minute plan', sd: 'Status or details', ar: 'Arabic', bg: 'Colours', fg: 'Text colour', color: 'Colours', style: 'Style', offTime: 'Counts as off', markDates: 'Date colour', year: 'Year', motto: 'Motto', logo: 'Logo', departments: 'Departments', offDays: 'Weekly day off', hijriStarts: 'Hijri dates', hijriOffset: 'Hijri difference', headerRight: 'Right text', headerLeft: 'Left text', startMonth: 'First month', bandColor: 'Band colour', titleColor: 'Title colour', offDayColor: 'Day-off colour', barColor: 'Black band', was: 'Earlier date', link: 'Link' };
const KIND = { activities: '', categories: 'Category ', terms: 'Term ' };
const val = (p, k, v) => v === null || v === undefined || v === '' ? 'Empty' : k === 'from' || k === 'to' ? say(v) || v : k === 'cat' ? ((p && p.categories || []).find(c => c.id === v) || {}).name || v : k === 'lvl' ? A.LVL[v] : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : typeof v === 'object' ? '' : String(v).slice(0, 60);
const born = g => !!g.ops.year && g.ops.year.a === null;
function tell(g) {
  const p = S.docs[g.planner], out = []; if (g.ops['*drop']) return ['Deleted the whole planner']; if (born(g)) return ['Made a new planner'];
  for (const [k, o] of Object.entries(g.ops)) {
    const m = /^(\w+)\/(.+)$/.exec(k); if (!/\*$/.test(k) && M.eq(o.a, o.b)) continue; if (/\*$/.test(k)) { if (out.length === 0 && Object.keys(g.ops).length === 1) out.push('Changed the order'); continue; }
    if (!m) { const a = val(p, k, o.a), b = val(p, k, o.b); out.push(`${WORD[k] || 'Order'}${a && b && k !== 'logo' && !/Color|hijriS|depart|offD/.test(k) ? `: ${a} → ${b}` : ' changed'}`); continue; }
    const t = `${KIND[m[1]] ?? ''}“${(o.b || o.a).title || (o.b || o.a).name || ''}”`; if (!o.a) out.push(`${t} added${m[1] === 'activities' ? `, ${when(o.b)}` : ''}`); else if (!o.b) out.push(`${t} deleted${m[1] === 'activities' ? `, ${when(o.a)}` : ''}`);
    else { const same = M.eq(o.a.from, o.b.from) && M.eq(o.a.to, o.b.to) && M.eq(o.a.repeat, o.b.repeat), f = [...new Set([...Object.keys(o.a), ...Object.keys(o.b)])].filter(x => !M.eq(o.a[x], o.b[x]) && !(m[1] === 'activities' && ['from', 'to', 'repeat'].includes(x))); const l = f.map(x => { const a = val(p, x, o.a[x]), b = val(p, x, o.b[x]); return `${WORD[x] || 'Details'}${a && b ? `: ${a} → ${b}` : ''}`; }); if (!same && m[1] === 'activities') l.unshift(`Date: ${when(o.a)} → ${when(o.b)}`); out.push(`${t} ${l.slice(0, 4).join(', ')}`); }
  }
  return out.length > 5 ? [...out.slice(0, 4), `and ${out.length - 4} more changes`] : out;
}
function back(g) {                                                          // takes one entry back and leaves what came after it in other places
  const p = S.docs[g.planner]; if (!p) { toast('This planner no longer exists'); return false; } let n = 0;
  for (const [k, o] of Object.entries(g.ops)) {
    const m = /^(\w+)\/(.+)$/.exec(k); if (/\*$/.test(k) || M.eq(o.a, o.b)) continue;
    if (!m) { if (o.a === '(logo)' || o.b === '(logo)') continue; if (o.a === null) delete p[k]; else p[k] = M.copy(o.a); n++; continue; }
    const l = p[m[1]] = p[m[1]] || [], i = l.findIndex(x => x.id === m[2]);
    if (!o.b) { if (i < 0) { l.push(M.copy(o.a)); n++; } } else if (!o.a) { if (i >= 0) { l.splice(i, 1); n++; } }
    else if (i >= 0) { for (const f of new Set([...Object.keys(o.a), ...Object.keys(o.b)])) if (!M.eq(o.a[f], o.b[f])) { const v = M.DEEP.has(f) ? M.deep(o.b[f], o.a[f], l[i][f], () => {}) : o.a[f]; if (v === undefined || v === null) delete l[i][f]; else l[i][f] = M.copy(v); n++; } } else { l.push(M.copy(o.a)); n++; }
  }
  if (!n) { toast('Nothing is left to undo in this'); return false; }
  if (g.planner === S.cur) { A.closeAct(); A.fillAll(); A.changed(); } else A.touch(g.planner); return true;
}
DO.log = async () => {
  win('dlgLog', 'Record of changes', `<p class="note">${S.prefs.who ? `Changes from this device come under the name “${esc(S.prefs.who)}”.` : 'Write your name in “Account” and it will show here who made each change.'}</p><div id="lgB">${wait}</div>`, '<button class="btn ghost" type="button" id="lgBk">Daily backups</button>');
  $('lgBk').onclick = () => { $('dlgLog').close(); A.side(false); A.tab('tData'); $('kBox').open = true; $('kBox').scrollIntoView(); };
  let rows = [], end = false, low = 0; const box = $('lgB');
  const more = async () => { const r = await N.rpc('planner_log', low ? { p_before: low } : {}); if (r.length) low = r[r.length - 1].n; rows.push(...r.filter(g => g.planner[0] !== '_' && Object.values(g.ops).some(o => !M.eq(o.a, o.b)) || g.ops['*drop'])); end = r.length < 40; if (!end && r.length && !rows.length) return more(); };
  const draw = () => {
    let day = ''; show(box, rows.map((g, i) => { const t = new Date(g.at), d = R.iso(t.getFullYear(), t.getMonth(), t.getDate()), h = d !== day ? `<h3>${d === today() ? 'Today' : sayDay(d)}</h3>` : ''; day = d; return `${h}<div class="lg"><div>${tell(g).map(x => `<b>${esc(x)}</b>`).join('<br>')}<small>${esc(g.who || 'No name given')}, ${A.clockUr(t.getHours() * 60 + t.getMinutes())}${plans().length > 1 || g.planner !== S.cur ? `, ${esc(g.name)}` : ''}</small></div>${born(g) ? '' : `<button type="button" class="btn ghost" data-i="${i}">${g.ops['*drop'] ? 'Bring back' : 'Undo'}</button>`}</div>`; }).join('') + (end ? '' : '<button type="button" class="btn ghost wide" id="lgM">Older</button>') || '<p class="note">No change yet.</p>');
    if ($('lgM')) $('lgM').onclick = async () => { await more(); draw(); };
  };
  box.onclick = async e => {
    const b = e.target.closest('[data-i]'); if (!b) return; const g = rows[+b.dataset.i];
    if (g.ops['*drop']) { if (S.docs[g.planner]) return toast('This planner is already there'); try { const l = await N.rpc('planner_backups'), at = Date.parse(g.at), k = l.filter(x => x.kind === 'safe' && Math.abs(Date.parse(x.at) - at) < 15000)[0], f = k && (await N.rpc('planner_backup', { p_n: k.n })).planners[g.planner]; if (!f) return toast('Restore this planner from the daily backups'); $('dlgLog').close(); A.add(L.clean(f), g.planner); toast(`“${f.name}” is back`); } catch (x) { toast(A.errOf(x)); } return; }
    if (!(await ask(`Undo this change? ${tell(g)[0]}`, 'Undo', 'Cancel', false))) return; if (back(g)) { toast('The change was undone', g.planner === S.cur ? 'Put it back' : '', g.planner === S.cur ? A.undo : null); await A.sync.flush(); rows = []; low = 0; try { await more(); draw(); } catch (x) { /* the list stays as it was */ } }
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
  const c = (x.c.categories || []).find(y => y.id === x.a.cat) || { name: 'Central programme', bg: '#7030a0', fg: '#ffffff', style: 'bar' }; let mine = S.p.categories.find(y => y.name.trim() === String(c.name).trim()); if (!mine) { mine = Object.assign({}, M.copy(c), { id: id('c') }); S.p.categories.push(mine); }
  const o = { title: x.a.title, from: x.a.from, to: x.a.to || x.a.from, cat: mine.id, src: { p: x.c.p, i: x.a.id, h: mark(x.a) }, lvl: +x.a.lvl || 1 }; ['repeat', 'ar', 'tm', 'place'].forEach(f => { if (x.a[f] !== undefined) o[f] = M.copy(x.a[f]); });
  if (x.h) { const cat = x.h.cat; ['repeat', 'ar', 'tm', 'place'].forEach(f => delete x.h[f]); Object.assign(x.h, o, { cat }); } else S.p.activities.push(Object.assign({ id: id('a'), lane: null }, o));
}
DO.central = async () => {
  if (S.acc.kind === 'central') {
    const d = win('dlgCen', 'Central calendar', `<p class="note">Every campus can see the dates of a planner that you open here and take them into its own planner. You cannot see the campuses' planners.</p>${plans().map(k => `<label class="sw"><input type="checkbox" data-p="${esc(k)}"${(S.pub || {})[k] ? ' checked' : ''}><span>${esc(S.docs[k].name)}<small>${count(S.docs[k].activities.length)}</small></span></label>`).join('') || '<p class="note">Make a planner first.</p>'}<p class="note">The person in charge, preparation and status are not shown to the campuses, and “Proposed” programmes do not go out until they are approved.</p>`);
    d.onchange = async e => { const k = e.target.dataset.p, v = e.target.checked; try { await A.sync.flush(); await N.rpc('planner_publish', { p_id: k, p_on: v }); S.pub = Object.assign({}, S.pub, { [k]: v }); toast(v ? 'All campuses will see it' : 'Hidden from the campuses'); } catch (x) { e.target.checked = !v; toast(A.errOf(x)); } }; return;
  }
  const d = win('dlgCen', 'Central calendar', `<div id="cB">${wait}</div>`, '<button class="btn" type="button" id="cGo" hidden>Add the chosen dates</button>');
  try { await fetchC(); } catch (e) { $('cB').innerHTML = `<p class="hot">${A.errOf(e)}</p>`; return; }
  if (!S.p) { $('cB').innerHTML = '<p class="note">Make your own planner first, then bring the central dates into it.</p>'; return; }
  const l = news(), W = { new: '', moved: 'changed by the centre', gone: 'removed by the centre, remove it here too' }; $('cGo').hidden = !l.length;
  const item = (x, i) => `<label class="sw"><input type="checkbox" data-i="${i}"${x.no ? '' : ' checked'}><span>${esc(x.a.title)}<small>${x.kind === 'moved' ? `${esc(when(x.h))} → ` : ''}${esc(when(x.a))}${W[x.kind] ? `, <span class="hot">${W[x.kind]}</span>` : ''}</small></span></label>`;
  show($('cB'), !central.length ? '<p class="note">The centre has not opened any calendar yet. When it does, its dates will come here.</p>' : `<p class="note">Which dates do you want in “${esc(S.p.name)}”? You will not be reminded again of those you leave out.</p>${central.map(c => { const r = l.map((x, i) => [x, i]).filter(([x]) => x.c === c); return r.length ? `<h3>${esc(c.from)}<small>${esc(c.name)}</small></h3>${r.map(([x, i]) => item(x, i)).join('')}` : ''; }).join('')}${l.map((x, i) => x.kind === 'gone' ? item(x, i) : '').join('')}${l.length ? '' : '<p class="note">All the central dates are in your planner.</p>'}`);
  $('cGo').onclick = () => {
    const pick = new Set(all('[data-i]:checked', d).map(x => +x.dataset.i)); let n = 0; l.forEach((x, i) => { if (!pick.has(i)) return; n++; if (x.kind === 'gone') S.p.activities = S.p.activities.filter(a => a !== x.h); else takeIn(x); });
    keep(s => { const cx = Object.assign({}, s.cx); l.forEach((x, i) => { if (x.kind === 'new' && !pick.has(i)) cx[x.k] = 1; else delete cx[x.k]; }); s.cx = cx; }); d.close(); if (n) { A.closeAct(); A.fillAll(); A.changed(); toast(`${n === 1 ? '1 date' : n + ' dates'} added`, 'Undo', A.undo); } badge();
  };
};

// ---------- an address for Google Calendar ----------
const addr = { ics: t => `${N.url}/functions/v1/planner-feed/ics/${t}.ics`, page: t => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}p.html#${t}` };
const share = A.share = async (kind, title, lead, caution, steps, after) => {
  if (!S.p) return; const k = S.cur, d = win('dlgShare', title, `<p class="note">${lead}</p><p class="caution">${caution}</p><div id="shB">${wait}</div>`); let t = null;
  const draw = () => {
    show($('shB'), t ? `<div class="addr"><input id="shA" readonly aria-label="Address" value="${esc(addr[kind](t))}"><button class="btn" type="button" data-a="copy">Copy</button></div>${steps}<div class="acts"><button class="btn ghost" type="button" data-a="new">Change the address</button><button class="btn bad" type="button" data-a="off">Switch off</button></div>` : `<button class="btn" type="button" data-a="on">Make an address for “${esc(S.docs[k].name)}”</button>`); if (t && after) after($('shB'), addr[kind](t));
  };
  const turn = async v => { try { await A.sync.flush(); t = await N.rpc('planner_feed', { p_id: k, p_kind: kind, p_on: v }); draw(); } catch (e) { toast(A.errOf(e)); } };
  d.onclick = async e => { const a = (e.target.closest('[data-a]') || { dataset: {} }).dataset.a; if (a === 'copy') copyText($('shA').value, 'Address copied'); if (a === 'on') turn(true); if (a === 'new' && await ask('A new address will be made and the old one stops at once. Wherever the old one is in use, put the new one.', 'Change the address', 'Cancel', false)) { await turn(true); toast('The address has changed, the old one is off'); } if (a === 'off' && await ask('Switch the address off? Those who have it will stop seeing the dates.', 'Switch off', 'Cancel')) { await turn(false); toast('The address is off'); } };
  try { t = (await N.rpc('planner_feeds', { p_id: k }))[kind] || null; draw(); } catch (e) { $('shB').innerHTML = `<p class="hot">${A.errOf(e)}</p>`; }
};
DO.share = () => share('ics', 'Google Calendar', 'The dates of this planner will keep coming into Google Calendar or your phone\'s calendar by themselves. This stays off until you make an address yourself.', 'Anyone who has this address can see this planner\'s dates, titles, times and places without a password. Give it only to your colleagues.',
  '<ol class="note"><li>On a computer, open <a href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl" target="_blank" rel="noopener noreferrer">this Google Calendar page</a> .</li><li>Paste the address there and press <span class="la">Add calendar</span> .</li></ol><p class="note">A new change reaches Google after several hours, sometimes a day. Google itself sets this pace.</p>');

// ---------- reminders ----------
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
DO.bell = async () => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), home = matchMedia('(display-mode:standalone)').matches, can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, HOURS = [[7, '7 am'], [9, '9 am'], [14, '2 pm'], [18, '6 pm'], [20, '8 pm'], [21, '9 pm']];
  win('dlgBell', 'Reminders', `<p class="note">Notifications will come on this device even when the planner is closed. Besides the daily list, a programme with “Reminder before it” set gets its own notification too.</p><div id="blB">${can ? wait : ios && !home ? '<p class="caution">On an iPhone, first put the planner on the home screen: the share button in Safari, then <span class="la">Add to Home Screen</span>. Then open it from there and come back here.</p>' : '<p class="caution">Reminders do not work in this browser. Open the planner in Chrome, Edge or Firefox.</p>'}</div>`); if (!can || !S.p) return;
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 4000))]), box = $('blB'); if (!reg) { box.innerHTML = '<p class="hot">Not ready yet. Open the page again and retry.</p>'; return; }
  let sub = await reg.pushManager.getSubscription(), cur = null; const ask0 = async () => { cur = sub ? (await N.rpc('planner_push', { p_endpoint: sub.endpoint })).on : null; };
  const draw = () => { const o = cur || { ahead: 1, hour: 20, planner: S.cur }; show(box, `<div class="two"><label>When the daily list comes<select id="blA">${[[0, 'On the same day'], [1, 'One day earlier'], [2, '2 days before'], [3, '3 days before'], [7, 'A week before']].map(x => `<option value="${x[0]}"${x[0] === o.ahead ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label><label>Time (Pakistan)<select id="blH">${HOURS.map(x => `<option value="${x[0]}"${x[0] === o.hour ? ' selected' : ''}>${x[1]}</option>`).join('')}<option value=""${o.hour === null ? ' selected' : ''}>Not daily, only before programmes</option></select></label></div>${plans().length > 1 ? `<label>Planner<select id="blP">${plans().map(k => `<option value="${esc(k)}"${k === o.planner ? ' selected' : ''}>${esc(S.docs[k].name)}</option>`).join('')}</select></label>` : ''}
    <div class="acts">${cur ? '<button class="btn" type="button" data-b="on">Save</button><button class="btn ghost" type="button" data-b="try">Try it</button><button class="btn bad" type="button" data-b="off">Switch off</button>' : '<button class="btn" type="button" data-b="on">Start reminders</button>'}</div>${cur ? '<p class="note">Reminders are on. They stop if the account\'s password changes or you sign out.</p>' : '<p class="note">If the browser asks for permission, press <span class="la">Allow</span> .</p>'}`); };
  const go = async () => {
    if (await Notification.requestPermission() !== 'granted') { toast('The browser did not allow notifications. Allow them from the sign beside the address.'); return; }
    if (!sub) { const r = await N.fn('planner-remind', { do: 'key' }); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: un64(r.key) }); }
    await N.rpc('planner_push', { p_sub: sub.toJSON(), p_planner: $('blP') ? $('blP').value : S.cur, p_hour: $('blH').value === '' ? null : +$('blH').value, p_ahead: +$('blA').value }); await ask0(); draw(); toast('Reminder set');
  };
  box.onclick = async e => { const b = e.target.closest('[data-b]'); if (!b || b.disabled) return; b.disabled = true; try { if (b.dataset.b === 'on') await go(); if (b.dataset.b === 'try') { const r = await N.fn('planner-remind', { do: 'test', endpoint: sub.endpoint }); toast(r.sent ? 'Notification sent, it should come now' : 'The notification could not be sent'); } if (b.dataset.b === 'off') { await N.rpc('planner_push_off', { p_endpoint: sub.endpoint }); await sub.unsubscribe().catch(() => {}); sub = null; cur = null; draw(); toast('Reminders are off'); } } catch (x) { if (!x.kind) console.warn(x); toast(x.kind ? A.errOf(x) : 'This browser did not provide notifications'); } b.disabled = false; };
  try { await ask0(); draw(); } catch (e) { if (!e.kind) console.error(e); box.innerHTML = `<p class="hot">${A.errOf(e)}</p>`; }
};

// ---------- the account window: a name for the record, the reading password ----------
const view = () => { const v = S.acc && S.acc.view; $('vNote').textContent = v ? 'It is set. Everyone who signs in with this password can look but cannot change anything. The username stays the same.' : 'For those who only need to look, give this same username and this second password. They will not be able to change anything.'; $('vSet').textContent = v ? 'Set new password' : 'Set'; $('vOff').hidden = !v; };
$('bMe').addEventListener('click', () => { $('meWho').value = S.prefs.who || ''; $('fView').reset(); view(); });
$('meWho').addEventListener('change', () => pref({ who: $('meWho').value.trim() }));
const turn = pw => A.me(async () => { const r = await N.account({ do: 'view', password: pw }, true); if (r.error) { $('meMsg').textContent = r.error === 'password' ? 'The password must have at least 8 characters and must not be easy to guess.' : 'This could not be done. Sign in again and retry.'; return; } S.acc = Object.assign({}, S.acc, { view: r.view }); A.store.put('acc', S.acc); $('fView').reset(); view(); N.rpc('planner_kick').catch(() => {}); toast(r.view ? 'Viewing password set' : 'Viewing password is off'); });
$('fView').onsubmit = e => { e.preventDefault(); turn($('vPass').value); }; $('vOff').onclick = async () => { if (await ask('Switch the viewing password off? Everyone signed in with it will be signed out at once.', 'Switch off', 'Cancel')) turn(null); };

// ---------- at the start ----------
X.began = () => {
  central = A.store.get('central') || []; badge(); fetchC().catch(() => {}); if (location.hash === '#day' && S.p) { history.replaceState(null, '', location.pathname); A.week(); }
  if (!S.ro && S.prefs.who === undefined) setTimeout(() => { if (document.querySelector('dialog[open]')) return; const d = win('dlgWho', 'Your name?', '<p class="note">Several people can work in this account. If you write your name, colleagues can see who made a change.</p><input type="text" id="whoI" maxlength="60" aria-label="Your name">', '<button class="btn" type="button" id="whoOk">OK</button>'); d.querySelector('[data-close]').textContent = 'Not now'; const ok = () => { pref({ who: $('whoI').value.trim() }); d.close(); }; $('whoOk').onclick = ok; $('whoI').onkeydown = e => { if (e.key === 'Enter') ok(); }; d.onclose = () => { if (S.prefs.who === undefined) pref({ who: '' }); }; $('whoI').focus(); }, PLANNER_CLOUD.test ? 1e9 : 1500);
};
setInterval(() => { if (S.acc && !document.hidden) fetchC().catch(() => {}); }, 36e5);
});
