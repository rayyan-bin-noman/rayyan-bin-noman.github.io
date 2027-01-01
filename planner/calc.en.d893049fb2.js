/* Dates on which a programme falls, and its hour on each of them. Used by the page and by the functions that answer calendars, phones and the public page. */
(function (root) {
  'use strict';
  const ymd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? [+m[1], +m[2], +m[3]] : null; }, DAY = 864e5;
  const num = s => { const d = ymd(s); return d ? Math.round(Date.UTC(d[0], d[1] - 1, d[2]) / DAY) : null; }, str = n => new Date(n * DAY).toISOString().slice(0, 10), wday = n => (n + 4) % 7;
  const ONE = '0';                                                         // where a programme that comes once keeps what belongs to its day

  // Every time it falls between two dates: d first day, e last day, k the name of its slot, s what is written for that time.
  function days(a, from, to, all) {
    const f = num(a.from), t = num(a.to || a.from), lo = num(from), hi = num(to), r = a.repeat, sd = a.sd || {}, out = []; if (f === null) return out;
    const put = (d, e, k) => { const s = sd[k] || {}; if (all || s.st !== 'off') out.push({ d: str(d), e: str(e), k, s, a }); };
    if (!r || !r.kind) { const x = Math.min(f, t ?? f), y = Math.max(f, t ?? f); if (y >= lo && x <= hi) put(x, y, ONE); return out; }
    for (let n = Math.max(f, lo), z = Math.min(a.to && t !== null ? t : hi, hi); n <= z; n++) {
      const dt = new Date(n * DAY), d = dt.getUTCDate(), last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
      if (r.kind === 'weekly' ? wday(n) === +r.wd : r.kind === 'nth' ? wday(n) === +r.wd && (+r.n === -1 ? d + 7 > last : Math.ceil(d / 7) === +r.n) : r.kind === 'date' && d === Math.min(+r.day || 1, last)) put(n, n, str(n));
    }
    return out;
  }

  // ---------- prayer times: sun's place, Karachi method (18° and 18°), Hanafi asr ----------
  const sin = x => Math.sin(x * Math.PI / 180), cos = x => Math.cos(x * Math.PI / 180), acos = x => Math.acos(x) * 180 / Math.PI, atan2 = (y, x) => Math.atan2(y, x) * 180 / Math.PI, mod = (a, b) => ((a % b) + b) % b;
  function sun(jd) {
    const D = jd - 2451545, g = mod(357.529 + 0.98560028 * D, 360), q = mod(280.459 + 0.98564736 * D, 360), L = mod(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
    return { dec: Math.asin(sin(e) * sin(L)) * 180 / Math.PI, eqt: q / 15 - mod(atan2(cos(e) * sin(L), cos(L)) / 15, 24) };
  }
  function pray(city, iso) {                                                  // minutes after midnight, on the clock of the city
    const c = city && isFinite(city.lat) ? city : CITIES[0], jd = num(iso) + 2440587.5 - c.lng / 360, tz = c.tz ?? 5, shaf = c.asr === 1 ? 1 : 2;
    const noon = h => 12 - sun(jd + h / 24).eqt, arc = (ang, h, sign) => { const s = sun(jd + h / 24), v = (-sin(ang) - sin(s.dec) * sin(c.lat)) / (cos(s.dec) * cos(c.lat)); return noon(h) + sign * acos(Math.max(-1, Math.min(1, v))) / 15; };
    const asr = () => { const s = sun(jd + 13 / 24), ang = -Math.atan(1 / (shaf + Math.tan(Math.abs(c.lat - s.dec) * Math.PI / 180))) * 180 / Math.PI; return arc(ang, 13, 1); };
    const fix = (h, up) => (up ? Math.ceil : Math.round)(mod(h + tz - c.lng / 15, 24) * 60);
    return { fajr: fix(arc(18, 5, -1)), sunrise: fix(arc(0.833, 6, -1)), zuhr: fix(noon(12), 1), asr: fix(asr(), 1), maghrib: fix(arc(0.833, 18, 1), 1), isha: fix(arc(18, 18, 1), 1) };
  }
  const CITIES = [['Karachi', 24.8607, 67.0011], ['Hyderabad', 25.396, 68.3578], ['Sukkur', 27.7052, 68.8574], ['Mirpur Khas', 25.5276, 69.0111], ['Larkana', 27.559, 68.212], ['Quetta', 30.1798, 66.975], ['Lahore', 31.5204, 74.3587], ['Faisalabad', 31.4504, 73.135], ['Multan', 30.1575, 71.5249], ['Gujranwala', 32.1877, 74.1945], ['Sialkot', 32.4945, 74.5229], ['Bahawalpur', 29.3956, 71.6836], ['Sargodha', 32.0836, 72.6711], ['Jhang', 31.2781, 72.3317], ['Islamabad', 33.6844, 73.0479], ['Rawalpindi', 33.5651, 73.0169], ['Peshawar', 34.0151, 71.5249], ['Muzaffarabad', 34.37, 73.4711]].map(c => ({ name: c[0], lat: c[1], lng: c[2], tz: 5 }));
  const SALAT = { fajr: 'Fajr', zuhr: 'Zuhr', juma: 'Jumuah', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, GAP = { fajr: 30, zuhr: 20, asr: 15, maghrib: 3, isha: 15 }, AFTER = 15;
  const mins = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; }, hhmm = n => String(Math.floor(mod(n, 1440) / 60)).padStart(2, '0') + ':' + String(mod(n, 1440) % 60).padStart(2, '0');
  const jamaat = (k, iso, set) => { const own = mins(((set || {}).jam || {})[k]); return own !== null ? own : k === 'juma' ? 14 * 60 : pray((set || {}).city, iso)[k] + GAP[k]; };
  // tm: {p: a prayer, h: an hour typed by hand, m: how long in minutes}. An hour typed by hand always wins.
  function clock(a, iso, set) {
    const t = a.tm; if (!t || (!t.h && !t.p)) return null; const own = mins(t.h), s = own !== null ? own : SALAT[t.p] ? jamaat(t.p, iso, set) + AFTER : null; if (s === null) return null;
    return { s, e: s + (+t.m || 60), long: !!+t.m, near: own === null };
  }
  const api = { ONE, days, num, str, wday, pray, jamaat, clock, mins, hhmm, CITIES, SALAT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PlannerCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
