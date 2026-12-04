// Adhkar: which list fits this moment, and how far I got in each (kept on this phone only,
// back to zero each day; the after-prayer list starts over with each prayer). No DOM here.
import { prayerTimes, currentPrayer } from './prayer.js';

export const ADHKAR_KEYS = ['morning', 'evening', 'sleep', 'prayer'];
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
  };
}

/** One step of the counter: a tap on item i of `list` at count n → the next { i, n, step }. */
export function tapStep(list, i, n) {
  if (i >= list.length) return { i, n, step: 'done' };
  const want = list[i].n, next = n + 1;
  if (next < want) return { i, n: next, step: 'count' };
  return { i: i + 1, n: 0, step: i + 1 >= list.length ? 'done' : 'next' };
}
