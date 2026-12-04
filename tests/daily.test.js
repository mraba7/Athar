import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailyItems, dailyAt } from '../web/src/daily.js';
import { placeOf } from '../web/src/place.js';
import { createStore } from '../web/src/store.js';
import { wantCard } from '../web/src/install.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('daily reminders: only the chosen times, in the coming week, soonest first, each with a seed', () => {
  const place = placeOf('Asia/Riyadh', 'المدينة المنورة'), now = new Date('2026-12-04T12:00:00+03:00');
  const items = dailyItems(seeds, place, now, ['fajr', 'maghrib']);
  assert.ok(items.length >= 12 && items.length <= 14);
  assert.deepEqual([...new Set(items.map(x => x.slot))].sort(), ['fajr', 'maghrib']);
  for (const x of items) {
    const at = new Date(x.at);
    assert.ok(at > now && at - now < 8 * 864e5);
    assert.ok(seeds[x.seed - 1], 'a real seed');
  }
  assert.deepEqual(items.map(x => x.at), [...items.map(x => x.at)].sort());
  // after Maghrib, about twenty minutes past the adhan; before sleep never before ten at night
  const sleep = dailyAt('sleep', new Date('2026-12-04T12:00:00+03:00'), place);
  assert.ok(sleep.getHours() >= 22 || sleep.getHours() < 2);
  assert.deepEqual(dailyItems(seeds, place, now, []), []);
});
test('saved seeds, a tasbih left half way, and the install card', () => {
  let day = '2026-12-04';
  const s = createStore(mem(), () => day);
  assert.equal(s.toggleFav(4), true); s.toggleFav(9);
  assert.deepEqual(s.favs(), [9, 4]);
  assert.equal(s.toggleFav(4), false); assert.deepEqual(s.favs(), [9]);
  s.setCount(10, 47); assert.deepEqual(s.count(), { i: 10, k: 47, day });
  day = '2026-12-05'; assert.equal(s.count(), null, 'kept for the same day only');
  assert.equal(wantCard(s, 1), false, 'not on the first day');
  assert.equal(wantCard(s, 2), true);
  s.setInstall('later:' + s.laterDay(14)); assert.equal(wantCard(s, 3), false);
  s.setInstall('done'); assert.equal(wantCard(s, 9), false);
});
