import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nowCtx, timely, inSeason, timeBadge, slotLabel } from '../web/src/time.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const titles = xs => xs.map(x => seeds[x.i].title);
const at = (y, m, d, h, min = 0) => nowCtx(new Date(y, m - 1, d, h, min));   // local time

test('slot boundaries', () => {
  assert.equal(at(2026, 12, 3, 4, 29).slot, 'lastnight'); assert.equal(at(2026, 12, 3, 4, 30).slot, 'fajr');
  assert.equal(at(2026, 12, 3, 21, 59).slot, 'night');    assert.equal(at(2026, 12, 3, 22, 0).slot, 'sleep');
});
test('after midnight is still the previous weekday, slot sleep', () => {
  const c = at(2026, 12, 4, 0, 30);            // Friday 00:30
  assert.deepEqual(c, { day: 4, slot: 'sleep' });   // Thursday
});
test('Thursday night offers Friday seeds as tomorrow, not as now', () => {
  const t = timely(seeds, { day: 4, slot: 'night' }, 0, null);
  assert.ok(!titles(t.main).includes('ساعة في يوم الجمعة'));
  assert.deepEqual(titles(t.tomorrow).sort(), ['الإنصات للخطبة', 'الغسل والتبكير للجمعة', 'ساعة في يوم الجمعة'].sort());
  assert.equal(t.tomorrow[0].why, 'غداً الجمعة');
});
test('Friday morning features Friday seeds first; Friday night has none', () => {
  assert.equal(titles(timely(seeds, { day: 5, slot: 'morning' }, 0, null).main)[0], 'الغسل والتبكير للجمعة');
  assert.ok(!titles(timely(seeds, { day: 5, slot: 'night' }, 0, null).main).some(x => /الجمعة|الخطبة/.test(x)));
});
test('Monday daytime features fasting; Sunday evening lists it for tomorrow', () => {
  assert.equal(titles(timely(seeds, { day: 1, slot: 'duha' }, 0, null).main)[0], 'صيام الاثنين');
  assert.deepEqual(titles(timely(seeds, { day: 0, slot: 'evening' }, 0, null).tomorrow), ['صيام الاثنين']);
});
test('slots map to their seeds', () => {
  assert.deepEqual(titles(timely(seeds, { day: 2, slot: 'lastnight' }, 0, null).main), ['الثلث الأخير من الليل']);
  assert.ok(titles(timely(seeds, { day: 2, slot: 'sleep' }, 0, null).main).includes('ذكر النوم والاستيقاظ'));
});
test('a slot with no seed falls back to one general seed, never the founding hadith', () => {
  const noWhen = seeds.map(s => ({ ...s, when: null, days: null }));
  const t = timely(noWhen, { day: 2, slot: 'day' }, 5, null);
  assert.equal(t.main.length, 1); assert.ok(t.main[0].fb); assert.notEqual(t.main[0].i, 0);
});
test('seasons: only in their Hijri window, never without a calendar, never in sim mode', () => {
  const ram = seeds.find(s => s.title === 'صيام رمضان'), ash = seeds.find(s => s.title === 'صيام يوم عاشوراء');
  assert.ok(inSeason(ram, { m: 9, d: 12 })); assert.ok(!inSeason(ram, { m: 8, d: 30 })); assert.ok(!inSeason(ram, null));
  assert.ok(inSeason(ash, { m: 1, d: 9 }));  assert.ok(!inSeason(ash, { m: 1, d: 11 }));
  const i = seeds.indexOf(ram);
  assert.equal(timely(seeds, { day: 2, slot: 'day' }, 0, { m: 9, d: 3 }).main[0].i, i);
  assert.ok(!timely(seeds, { day: 2, slot: 'day', sim: true }, 0, { m: 9, d: 3 }).main.some(x => x.i === i));
});
test('badges', () => {
  assert.equal(timeBadge(seeds.find(s => s.title === 'صيام الاثنين')), 'الاثنين');
  assert.equal(timeBadge(seeds.find(s => s.title === 'مئة تسبيحة صباحاً ومساءً')), 'الصباح والمساء');
  assert.equal(slotLabel('sleep'), 'وقت النوم');
});

import { reminderChoices } from '../web/src/time.js';
test('reminders: in an hour, then after the prayers still ahead today', () => {
  const now = new Date(2026, 11, 4, 13, 0), at = (h, m) => new Date(2026, 11, 4, h, m);
  const T = { dhuhr: at(12, 11), asr: at(15, 12), maghrib: at(17, 32), isha: at(19, 2) };
  const c = reminderChoices(now, T, { dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' });
  assert.deepEqual(c.map(x => x.label), ['بعد ساعة', 'بعد العصر', 'بعد المغرب']);
  assert.equal(c[1].at.getHours() * 60 + c[1].at.getMinutes(), 15 * 60 + 32);
  assert.equal(reminderChoices(new Date(2026, 11, 4, 20, 30), null, {}).length, 2);
});
