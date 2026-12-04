// Prayer times computed on the phone, offline, for a place {cc, lat, lng}. Umm al-Qura in Saudi
// Arabia (Fajr 18.5°, Isha 90 minutes after Maghrib, 120 in Ramadan); Muslim World League
// elsewhere (18° / 17°). Asr by the shadow equal to the object. No DOM here.
// The sun position follows the method published by PrayTimes.org.
import { lang } from './i18n.js';

const D2R = Math.PI / 180;
const sin = d => Math.sin(d * D2R), cos = d => Math.cos(d * D2R), tan = d => Math.tan(d * D2R);
const asin = x => Math.asin(x) / D2R, acos = x => Math.acos(x) / D2R;
const atan2 = (y, x) => Math.atan2(y, x) / D2R, acot = x => Math.atan(1 / x) / D2R;
const fix = (a, b) => { a -= b * Math.floor(a / b); return a < 0 ? a + b : a; };
const H = 3600e3;

function sun(jd) {
  const D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
  return { eqt: q / 15 - fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24), decl: asin(sin(e) * sin(L)) };
}

/**
 * Times for the local calendar day of `date` at `place`, as Dates:
 * { fajr, sunrise, dhuhr, asr, maghrib, isha }. `ramadan` lengthens Umm al-Qura's Isha.
 */
export function prayerTimes(place, date, ramadan = false) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  let Y = y, M = m; if (M <= 2) { Y -= 1; M += 12; }
  const A = Math.floor(Y / 100), B = 2 - A + Math.floor(A / 4);
  const jd = Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + B - 1524.5 - place.lng / 360;
  const lat = place.lat;
  const noon = t => fix(12 - sun(jd + t).eqt, 24);
  const at = (angle, t, before) => {
    const s = sun(jd + t), T = acos((-sin(angle) - sin(s.decl) * sin(lat)) / (cos(s.decl) * cos(lat))) / 15;
    return noon(t) + (before ? -T : T);
  };
  const asr = t => { const s = sun(jd + t); return at(-acot(1 + tan(Math.abs(lat - s.decl))), t); };

  const uq = place.cc === 'SA';
  const h = { sunrise: at(0.833, 6 / 24, true), dhuhr: noon(0.5), asr: asr(13 / 24), maghrib: at(0.833, 18 / 24) };
  const night = 24 - (h.maghrib - h.sunrise);
  h.fajr = at(uq ? 18.5 : 18, 5 / 24, true);
  h.isha = uq ? h.maghrib + (ramadan ? 2 : 1.5) : at(17, 18 / 24);
  // Far from the equator the sun may never reach those angles: use a seventh of the night.
  if (!Number.isFinite(h.fajr)) h.fajr = h.sunrise - night / 7;
  if (!Number.isFinite(h.isha)) h.isha = h.maghrib + night / 7;

  // Hours are local mean solar time; turn them into real instants of that calendar day.
  const midnightUtc = Date.UTC(y, m - 1, d), out = {};
  for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) out[k] = new Date(midnightUtc + (h[k] - place.lng / 15) * H);
  return out;
}

const shift = (T, ms) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, new Date(v.getTime() + ms)]));
const third = (maghrib, fajr) => new Date(fajr.getTime() - (fajr - maghrib) / 3);

/**
 * The slot (same keys as the clock slots) that `date` falls in, from the prayer times of its
 * day, and whether the night still belongs to the day before (before Fajr). → { slot, prevDay }
 */
export function prayerSlot(T, date) {
  const P = shift(T, -24 * H), N = shift(T, 24 * H);
  const lastPrev = third(P.maghrib, T.fajr), lastNow = third(T.maghrib, N.fajr);
  const sleepPrev = new Date(Math.min(P.isha.getTime() + 2 * H, lastPrev)), sleepNow = new Date(Math.min(T.isha.getTime() + 2 * H, lastNow));
  const morningEnd = new Date(Math.min(T.sunrise.getTime() + 2.5 * H, T.dhuhr.getTime() - H));
  const edges = [
    ['night', P.isha], ['sleep', sleepPrev], ['lastnight', lastPrev], ['fajr', T.fajr], ['morning', T.sunrise],
    ['duha', morningEnd], ['day', T.dhuhr], ['evening', T.asr], ['night', T.isha], ['sleep', sleepNow], ['lastnight', lastNow], ['end', N.fajr],
  ];
  const t = date.getTime();
  for (let k = edges.length - 2; k >= 0; k--) {
    if (t >= edges[k][1].getTime()) return { slot: edges[k][0], prevDay: t < T.fajr.getTime() };
  }
  return { slot: 'night', prevDay: true };
}

/** The current prayer: the last of the five that has begun (Isha before today's Fajr). */
export function currentPrayer(T, date) {
  let cur = 'isha';
  for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) if (date >= T[k]) cur = k;
  return cur;
}

export const PRAYER_NAMES = lang === 'en' ? { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }
  : { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
