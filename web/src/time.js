// Which seeds fit a moment: slot of the day, weekday, Hijri season. Pure: callers pass the clock in.
import { SLOT_LABELS, DAY_NAMES, timeBadge, seasonLabel } from './seeds.js';
import { tr } from './i18n.js';

export { timeBadge };
export const DAYS = DAY_NAMES;

// Clock-hour slots (v1). `sleep` runs past midnight, so its end is 26 = 02:00 next day.
const HOURS = { lastnight: [2, 4.5], fajr: [4.5, 6.5], morning: [6.5, 9], duha: [9, 11.5], day: [11.5, 15.5], evening: [15.5, 19], night: [19, 22], sleep: [22, 26] };
export const SLOTS = Object.keys(HOURS).map(k => ({ k, label: SLOT_LABELS[k], from: HOURS[k][0], to: HOURS[k][1] }));
export const slotLabel = k => SLOT_LABELS[k];

const EVENING = ['evening', 'night', 'sleep'];
// season label -> [Hijri month, first day, last day] during which the seed is featured
const SEASON_RANGE = { 'رمضان': [9, 1, 30], 'شوال': [10, 2, 30], '٩ ذي الحجة': [12, 7, 9], '١٠ محرم': [1, 8, 10] };

/** Weekday (0 = Sunday) and slot for a local Date. 00:00–01:59 still belongs to the previous day. */
export function nowCtx(date) {
  const h = date.getHours() + date.getMinutes() / 60;
  const hh = h < 2 ? h + 24 : h;
  const slot = SLOTS.find(s => hh >= s.from && hh < s.to).k;
  return { day: h < 2 ? (date.getDay() + 6) % 7 : date.getDay(), slot };
}

/** Hijri month and day (Umm al-Qura), or null where the calendar is not available. */
export function hijriParts(date) {
  try {
    const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' }).formatToParts(date);
    const m = Number(p.find(x => x.type === 'month').value), d = Number(p.find(x => x.type === 'day').value);
    return Number.isFinite(m) && Number.isFinite(d) ? { m, d } : null;
  } catch {
    return null;
  }
}

export function inSeason(seed, hijri) {
  const r = SEASON_RANGE[seed.season];
  return Boolean(hijri && r && hijri.m === r[0] && hijri.d >= r[1] && hijri.d <= r[2]);
}

/**
 * Seeds for a moment. `main[0]` is the featured seed; `tomorrow` lists the next day's weekday
 * seeds in the evening. `ctx.sim` (browsing another time) hides season seeds. `dayNum` rotates
 * which slot seed comes first. `fb` marks the general fallback used when a slot has no seed.
 */
export function timely(seeds, ctx, dayNum, hijri) {
  const main = [], seen = new Set();
  const add = (i, why, fb = false) => { if (!seen.has(i)) { seen.add(i); main.push({ i, why, fb }); } };
  const idx = seeds.map((s, i) => i);

  if (!ctx.sim) idx.forEach(i => { if (seeds[i].season && inSeason(seeds[i], hijri)) add(i, seasonLabel(seeds[i].season)); });
  idx.forEach(i => { const s = seeds[i]; if (s.days?.includes(ctx.day) && s.when.includes(ctx.slot)) add(i, tr(`يوم ${DAYS[ctx.day]}`, DAYS[ctx.day])); });

  const inSlot = idx.filter(i => { const s = seeds[i]; return !s.days && !s.season && s.when?.includes(ctx.slot); });
  const r = inSlot.length ? dayNum % inSlot.length : 0;
  inSlot.slice(r).concat(inSlot.slice(0, r)).forEach(i => add(i, slotLabel(ctx.slot)));

  if (!main.length) {
    const general = idx.filter(i => i > 0 && !seeds[i].when && !seeds[i].days && !seeds[i].season);
    add(general[dayNum % general.length], tr('في أي وقت', 'Any time'), true);
  }

  const next = (ctx.day + 1) % 7;
  const tomorrow = EVENING.includes(ctx.slot)
    ? idx.filter(i => seeds[i].days?.includes(next)).map(i => ({ i, why: tr(`غداً ${DAYS[next]}`, `Tomorrow, ${DAYS[next]}`) }))
    : [];
  return { main, tomorrow };
}

/**
 * The moment's weekday and slot: from the prayer times of my place when it is known,
 * otherwise from the clock (nowCtx). Before Fajr the night still belongs to the day before.
 * → { day, slot, T } where T is the day's prayer times (or null).
 */
export function ctxAt(date, place, prayerTimes, prayerSlot) {
  if (!place) return { ...nowCtx(date), T: null };
  const hijri = hijriParts(date), T = prayerTimes(place, date, hijri?.m === 9);
  const { slot, prevDay } = prayerSlot(T, date);
  return { day: prevDay ? (date.getDay() + 6) % 7 : date.getDay(), slot, T };
}

/**
 * When to remind me of a pledge, up to three choices: in an hour, then after the next prayers
 * of the day (20 minutes after each), or evening hours when prayer times are unknown.
 * → [{ label, at }] with `at` a Date.
 */
export function reminderChoices(now, T, names) {
  const out = [{ label: tr('بعد ساعة', 'In an hour'), at: new Date(now.getTime() + 36e5) }];
  if (T) {
    for (const k of ['dhuhr', 'asr', 'maghrib', 'isha']) {
      const at = new Date(T[k].getTime() + 20 * 6e4);
      if (at - now > 90 * 6e4 && out.length < 3) out.push({ label: tr(`بعد ${names[k]}`, `After ${names[k]}`), at });
    }
  } else {
    const at3 = new Date(now.getTime() + 3 * 36e5), nine = new Date(now); nine.setHours(21, 0, 0, 0);
    out.push({ label: tr('بعد ٣ ساعات', 'In 3 hours'), at: at3 });
    if (nine - at3 > 36e5) out.push({ label: tr('الساعة ٩ مساءً', 'At 9 pm'), at: nine });
  }
  return out;
}
