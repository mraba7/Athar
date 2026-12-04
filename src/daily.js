// Daily reminders the visitor chose: after Fajr, after Asr, after Maghrib, before sleep. The phone
// knows the prayer times and which seed fits each moment, so it works out the next week of
// reminders and hands them to the server, which only sends them. No DOM here.
import { prayerTimes, prayerSlot } from './prayer.js';
import { ctxAt, timely, hijriParts } from './time.js';

export const DAILY = ['fajr', 'asr', 'maghrib', 'sleep'];
const DAYS_AHEAD = 7;
// Where the prayer times are unknown: fixed local hours.
const FIXED = { fajr: [6, 0], asr: [16, 0], maghrib: [18, 30], sleep: [22, 0] };

/** When a reminder for `slot` goes off on the day of `day` (a Date at local noon). */
export function dailyAt(slot, day, place) {
  if (place) {
    const T = prayerTimes(place, day);
    if (slot === 'sleep') {
      const at = new Date(T.isha.getTime() + 90 * 6e4), ten = new Date(day); ten.setHours(22, 0, 0, 0);
      return at > ten ? at : ten;
    }
    return new Date(T[slot].getTime() + (slot === 'fajr' ? 25 : 20) * 6e4);
  }
  const d = new Date(day); d.setHours(FIXED[slot][0], FIXED[slot][1], 0, 0); return d;
}

/** The reminders of the coming week → [{ at: ISO, seed: number (1-based), slot }], soonest first. */
export function dailyItems(seeds, place, now, slots) {
  const out = [];
  for (let k = 0; k < DAYS_AHEAD; k++) {
    const day = new Date(now); day.setDate(day.getDate() + k); day.setHours(12, 0, 0, 0);
    for (const slot of DAILY) {
      if (!slots.includes(slot)) continue;
      const at = dailyAt(slot, day, place);
      if (at <= now) continue;
      const ctx = ctxAt(at, place, prayerTimes, prayerSlot);
      const f = timely(seeds, { day: ctx.day, slot: ctx.slot, sim: false }, Math.floor(at.getTime() / 864e5), hijriParts(at)).main[0];
      if (f) out.push({ at: at.toISOString(), seed: f.i + 1, slot });
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 28);
}
