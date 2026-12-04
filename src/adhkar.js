// Adhkar: which list fits this moment, and how far I got in each (kept on this phone only,
// back to zero each day; the after-prayer list starts over with each prayer). No DOM here.
import { prayerTimes, currentPrayer } from './prayer.js';
import { dailyAt } from './daily.js';

export const ADHKAR_KEYS = ['morning', 'evening', 'sleep', 'prayer'];
// Each list shared by a link counts on the tree like a seed, under these numbers.
export const ADHKAR_SEED = { morning: 901, evening: 902, sleep: 903, prayer: 904 };
const NAMES = { morning: ['أذكار الصباح', 'Morning adhkar'], evening: ['أذكار المساء', 'Evening adhkar'], sleep: ['أذكار النوم', 'Before sleep'], prayer: ['الأذكار بعد الصلاة', 'After the prayer'] };
/** The seed list with the four adhkar lists added at their numbers (index = number − 1), for the tree. */
export function withAdhkar(seeds, en = false) {
  const all = seeds.slice();
  for (const [k, n] of Object.entries(ADHKAR_SEED)) all[n - 1] = { title: NAMES[k][en ? 1 : 0], cat: 'ذكر', src: en ? 'Adhkar with a counter' : 'الأذكار مع العدّاد', adhkar: k };
  return all;
}
const KEY = 'athar.adhkar';
const AFTER = 30 * 6e4;          // the half hour after a prayer belongs to the after-prayer list
const NIGHT = 3 * 36e5;          // a night's adhkar said after midnight still count for that day

const pad = n => String(n).padStart(2, '0');
const dayOf = date => { const d = new Date(date.getTime() - NIGHT); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const timesOf = (place, date) => { try { return place ? prayerTimes(place, date) : null; } catch { return null; } };

/**
 * The list for this moment → { k, prayer }. With prayer times: the half hour after Dhuhr, Asr,
 * Maghrib or Isha → after prayer; Fajr to Dhuhr → morning; Dhuhr to Asr → after prayer;
 * Asr to Isha → evening; the rest of the night → sleep. Without them: fixed hours.
 */
export function adhkarNow(place, date) {
  const T = timesOf(place, date), t = date.getTime();
  if (T) {
    const at = k => T[k].getTime();
    for (const k of ['dhuhr', 'asr', 'maghrib', 'isha']) if (t >= at(k) && t < at(k) + AFTER) return { k: 'prayer', prayer: k };
    if (t >= at('fajr') && t < at('dhuhr')) return { k: 'morning', prayer: 'fajr' };
    if (t >= at('dhuhr') && t < at('asr')) return { k: 'prayer', prayer: 'dhuhr' };
    if (t >= at('asr') && t < at('isha')) return { k: 'evening', prayer: t >= at('maghrib') ? 'maghrib' : 'asr' };
    return { k: 'sleep', prayer: 'isha' };
  }
  const h = date.getHours();
  if (h >= 4 && h < 12) return { k: 'morning', prayer: 'fajr' };
  if (h >= 12 && h < 15) return { k: 'prayer', prayer: 'dhuhr' };
  if (h >= 15 && h < 20) return { k: 'evening', prayer: 'asr' };
  return { k: 'sleep', prayer: 'isha' };
}

/** The prayer the after-prayer list is for right now (its progress starts over with each). */
function prayerKey(place, date) {
  const T = timesOf(place, date);
  if (T) { try { return currentPrayer(T, date) || 'isha'; } catch { /* below */ } }
  return adhkarNow(null, date).prayer;
}

function read(storage) {
  try { return JSON.parse(storage?.getItem(KEY) || 'null') || {}; } catch { return {}; }
}

/** Progress in each list: get(k) → { i, n } (item reached, count in it); set(k, i, n). */
export function createAdhkarStore(storage = (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })()) {
  let mem = read(storage);
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(mem)); } catch { /* memory only */ } };
  const tagOf = (k, place, date) => dayOf(date) + (k === 'prayer' ? ':' + prayerKey(place, date) : '');
  return {
    get(k, place, date) {
      const p = mem[k];
      return p && p.tag === tagOf(k, place, date) ? { i: p.i, n: p.n } : { i: 0, n: 0 };
    },
    set(k, i, n, place, date) { mem = { ...mem, [k]: { tag: tagOf(k, place, date), i, n } }; save(); },
    /** I finished list k today (kept for the week row and the run of days; 60 days at most). */
    markDone(k, date) {
      const days = { ...(mem.days || {}) }, d = dayOf(date), first = !(days[k] || []).includes(d);
      days[k] = [...new Set([...(days[k] || []), d])].sort().slice(-60);
      mem = { ...mem, days }; save();
      return first;   // the first time today
    },
    /** The last seven days ending today → [{ date, on }], and how many days in a row up to today. */
    week(k, date) {
      const done = new Set(mem.days?.[k] || []), out = [];
      for (let j = 6; j >= 0; j--) { const d = new Date(date.getTime() - j * 864e5); out.push({ date: d, on: done.has(dayOf(d)) }); }
      let run = 0;
      for (let j = 0; j < 60 && done.has(dayOf(new Date(date.getTime() - j * 864e5))); j++) run++;
      return { days: out, run };
    },
    /** Reminder choices: { morning: { on, at: 'auto' | 'HH:MM' }, evening, sleep, prayer: { on } }. */
    rem() { return { morning: { on: false, at: 'auto' }, evening: { on: false, at: 'auto' }, sleep: { on: false, at: 'auto' }, prayer: { on: false, at: 'auto' }, ...(mem.rem || {}) }; },
    setRem(r) { mem = { ...mem, rem: r }; save(); },
  };
}

/** One step of the counter: a tap on item i of `list` at count n → the next { i, n, step }. */
export function tapStep(list, i, n) {
  if (i >= list.length) return { i, n, step: 'done' };
  const want = list[i].n, next = n + 1;
  if (next < want) return { i, n: next, step: 'count' };
  return { i: i + 1, n: 0, step: i + 1 >= list.length ? 'done' : 'next' };
}

/* ---------- reminders ---------- */
// The server's names for the four lists (it already has a «sleep» for seed reminders).
export const REM_SLOT = { morning: 'morning', evening: 'evening', sleep: 'bed', prayer: 'prayer' };
const AUTO_SLOT = { morning: 'fajr', evening: 'asr', sleep: 'sleep' };

/** When list k is due on the day of `day` (local noon): the chosen 'HH:MM', or by the prayer times. */
export function adhkarAt(k, day, place, at = 'auto') {
  const m = /^(\d{1,2}):(\d{2})$/.exec(at || '');
  if (m) { const d = new Date(day); d.setHours(Number(m[1]), Number(m[2]), 0, 0); return d; }
  return dailyAt(AUTO_SLOT[k], day, place);
}

/** After each of the five prayers, once the prayer itself is likely over. [] without prayer times. */
function afterPrayers(day, place) {
  const T = timesOf(place, day); if (!T) return [];
  return ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => new Date(T[k].getTime() + (k === 'fajr' ? 35 : 30) * 6e4));
}

/** The reminders of the next few days for the server → [{ at: ISO, slot }], soonest first. */
export function adhkarItems(place, now, rem, days = 5) {
  const out = [];
  for (let j = 0; j < days; j++) {
    const day = new Date(now); day.setDate(day.getDate() + j); day.setHours(12, 0, 0, 0);
    for (const k of ['morning', 'evening', 'sleep']) {
      if (!rem[k]?.on) continue;
      const at = adhkarAt(k, day, place, rem[k].at);
      if (at > now) out.push({ at: at.toISOString(), slot: REM_SLOT[k] });
    }
    if (rem.prayer?.on) for (const at of afterPrayers(day, place)) if (at > now) out.push({ at: at.toISOString(), slot: REM_SLOT.prayer });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 48);
}

/** The next of morning / evening / sleep after `now` (not k itself) → { k, at }. */
export function nextAdhkar(k, place, now, rem = {}) {
  let best = null;
  for (let j = 0; j < 2; j++) {
    const day = new Date(now); day.setDate(day.getDate() + j); day.setHours(12, 0, 0, 0);
    for (const x of ['morning', 'evening', 'sleep']) {
      if (x === k) continue;
      const at = adhkarAt(x, day, place, rem[x]?.on ? rem[x].at : 'auto');
      if (at > now && (!best || at < best.at)) best = { k: x, at };
    }
  }
  return best;
}
