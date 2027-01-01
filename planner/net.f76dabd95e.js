/* Sign-in, calls to the database, and the line over which a colleague's change is announced. */
(function (root) {
  'use strict';
  const C = root.PLANNER_CLOUD, KEY = 'sp-login', wait = ms => new Promise(r => setTimeout(r, ms));
  const mail = { edit: u => u + '@planner.invalid', view: u => u + '@view.planner.invalid' };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
  let ses = read();
  const keep = s => { ses = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (e) { /* this window only */ } };
  class NetError extends Error { constructor(kind, d, status) { super(kind); this.kind = kind; this.d = d; this.status = status; } }   // kind: offline, login, view, server, wrong, wait
  async function raw(path, body, token, method) {
    let r; const stop = AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined;
    try { r = await fetch(C.url + path, { method: method || 'POST', cache: 'no-store', signal: stop, headers: Object.assign({ apikey: C.key, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}), body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch (e) { throw new NetError('offline'); }
    const t = await r.text().catch(() => { throw new NetError('offline'); }); let d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { /* not JSON */ }
    return { ok: r.ok, status: r.status, d };
  }
  const take = (d, extra) => keep(Object.assign({ token: d.access_token, refresh: d.refresh_token, until: Date.now() + d.expires_in * 1000, uid: d.user.id }, extra));
  // Several windows share one sign-in; only one of them renews it, the others pick up the result.
  const lock = fn => navigator.locks ? navigator.locks.request('sp-renew', fn) : fn();
  let renewing = null;
  const renew = force => renewing = renewing || lock(async () => {
    const now = read(); if (now && ses && now.uid === ses.uid && now.token !== ses.token) ses = now;
    if (!ses) throw new NetError('login');
    if (!force && ses.until > Date.now() + 60000) return;
    if (force && force !== ses.token) return;
    const r = await raw('/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.refresh });
    if (r.ok) return take(r.d, { username: ses.username });
    if (r.status === 429 || r.status >= 500) throw new NetError('offline');
    throw new NetError('login');
  }).finally(() => { renewing = null; });
  async function authed(path, body) {
    if (!ses) throw new NetError('login');
    if (ses.until < Date.now() + 60000) await renew();
    let used = ses.token, r = await raw(path, body, used);
    if (r.status === 401 && !(r.d && r.d.code === 'PT401')) { await renew(used); r = await raw(path, body, ses.token); }
    if (r.ok) return r.d;
    const code = r.d && r.d.code;
    if (r.status === 401) throw new NetError('login');
    if (code === 'PT403') throw new NetError('view');
    if (r.status === 429 || r.status >= 500) throw new NetError('offline', r.d, r.status);
    throw new NetError('server', r.d, r.status);
  }
  const rpc = (name, args) => authed('/rest/v1/rpc/' + name, args || {});
  async function login(username, password) {
    username = username.trim().toLowerCase();
    for (const role of ['edit', 'view']) {
      const r = await raw('/auth/v1/token?grant_type=password', { email: mail[role](username), password });
      if (r.ok) { take(r.d, { username }); return; }
      if (r.status === 429) throw new NetError('wait');
      if (r.status >= 500) throw new NetError('offline');
    }
    throw new NetError('wrong');
  }
  async function fn(name, body) { if (ses && ses.until < Date.now() + 60000) await renew(); const r = await raw('/functions/v1/' + name, body, ses ? ses.token : undefined); if (!r.ok || !r.d) throw new NetError(r.status === 401 ? 'login' : 'server', r.d, r.status); return r.d; }
  async function account(body, signed) {                                   // the function that makes accounts and resets passwords
    if (signed && ses && ses.until < Date.now() + 60000) await renew();
    const r = await raw('/functions/v1/planner-accounts', body, signed && ses ? ses.token : undefined);
    if (!r.ok || !r.d) throw new NetError(r.status === 429 ? 'wait' : 'server', r.d, r.status);
    return r.d;
  }
  async function password(old, fresh) {
    const r0 = await raw('/auth/v1/token?grant_type=password', { email: mail.edit(ses.username), password: old });
    if (!r0.ok) throw new NetError(r0.status === 429 ? 'wait' : 'wrong');
    const r = await raw('/auth/v1/user', { password: fresh }, r0.d.access_token, 'PUT');            // ends every other sign-in of this account
    if (!r.ok) throw new NetError('server', r.d, r.status);
    take(r0.d, { username: ses.username });
  }
  async function logout() { const s = ses; keep(null); hang(); if (s) await raw('/auth/v1/logout?scope=local', undefined, s.token).catch(() => {}); }

  // ---------- the live line ----------
  let ws = null, line = null, beat = 0, tries = 0, ref = 0;
  const live = () => !!(line && line.joined);
  function hang() { const w = ws; ws = null; line = null; clearInterval(beat); if (w) w.close(); }
  async function listen(topic, onNews, onState) {
    hang(); const me = line = { topic, joined: false };
    const again = async () => { if (line !== me) return; me.joined = false; onState(false); clearInterval(beat); await wait(Math.min(60000, 1500 * 2 ** tries++) * (0.7 + Math.random() * 0.6)); if (line === me) open(); };
    const open = async () => {
      try { if (ses.until < Date.now() + 120000) await renew(); } catch (e) { return again(); }
      if (line !== me) return;
      let w; try { w = ws = new WebSocket(C.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(C.key) + '&vsn=1.0.0'); } catch (e) { return again(); }
      const send = (t, event, payload) => { if (w.readyState === 1) w.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref), join_ref: '1' })); }, name = 'realtime:' + topic;
      let token = ses.token, heard = Date.now();
      w.onopen = () => {
        send(name, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: true }, access_token: token });
        clearInterval(beat); beat = setInterval(async () => {
          if (Date.now() - heard > 70000) return w.close();
          send('phoenix', 'heartbeat', {});
          try { if (ses && ses.until < Date.now() + 120000) await renew(); } catch (e) { /* the next call tells */ }
          if (ses && ses.token !== token) { token = ses.token; send(name, 'access_token', { access_token: token }); }
        }, 25000);
      };
      w.onmessage = e => {
        heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.topic !== name) return;
        if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok' && !me.joined) { me.joined = true; tries = 0; onState(true); }
        else if (m.event === 'phx_reply' && m.payload && m.payload.status === 'error' && !me.joined) w.close();
        else if (m.event === 'broadcast' && m.payload && m.payload.event === 'news') onNews(m.payload.payload || {});
        else if (m.event === 'phx_close' || m.event === 'phx_error') w.close();
      };
      w.onclose = () => { if (ws === w) again(); };
    };
    open();
  }
  root.PlannerNet = { rpc, fn, login, logout, account, password, listen, hang, live, NetError, get known() { return !!ses; }, get uid() { return ses && ses.uid; }, get username() { return ses && ses.username; }, forget: () => keep(null), url: C.url };
  addEventListener('storage', e => { if (e.key === KEY) { const n = read(); if (n && ses && n.uid === ses.uid) ses = n; else if (!n || !ses || n.uid !== ses.uid) location.reload(); } });
})(globalThis);
