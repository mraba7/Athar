import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adhkarNow, createAdhkarStore, tapStep, ADHKAR_KEYS } from '../web/src/adhkar.js';
import { placeOf } from '../web/src/place.js';

const A = JSON.parse(readFileSync(new URL('../web/data/adhkar.json', import.meta.url)));
const QPC = JSON.parse(readFileSync(new URL('../tools/qpc_hafs.json', import.meta.url)));
const GRADES = ['صحيح', 'حسن', 'صحيح لغيره', 'حسن لغيره', 'صحيح بشواهده', 'حسن بشواهده'];

test('four lists; every dhikr has a count, a source and an accepted grade', () => {
  assert.deepEqual(A.map(c => c.k), ADHKAR_KEYS);
  for (const c of A) {
    assert.ok(c.items.length >= 5, c.k);
    c.items.forEach((it, i) => {
      const at = `${c.k} ${i + 1}`;
      assert.ok(Number.isInteger(it.n) && it.n >= 1, `${at}: count`);
      assert.ok(it.src && GRADES.includes(it.grade), `${at}: ${it.src} ${it.grade}`);
      assert.ok(it.enc || it.bukhari || it.muslim, `${at}: where it comes from`);
      if (it.t === 'q') it.verses.filter(v => v.k).forEach(v => assert.equal(v.text, QPC[v.k], `${at}: ${v.k} is the Mushaf text`));
      else assert.ok(it.text.length >= 8 && !/[«»]/.test(it.text), `${at}: text`);
    });
  }
});

test('the list for the moment follows the prayer times of the place', () => {
  const place = placeOf('Asia/Riyadh', null);
  const at = h => { const d = new Date('2026-12-05T00:00:00+03:00'); d.setTime(d.getTime() + h * 36e5); return adhkarNow(place, d).k; };
  assert.equal(at(7), 'morning');
  assert.equal(at(13), 'prayer');
  assert.equal(at(16.5), 'evening');
  assert.equal(at(23), 'sleep');
  assert.equal(at(2), 'sleep');
  const noPlace = h => adhkarNow(null, new Date(2026, 11, 5, h)).k;
  assert.deepEqual([6, 13, 17, 22].map(noPlace), ['morning', 'prayer', 'evening', 'sleep']);
});

test('the counter: count up to the number, then the next dhikr, then done', () => {
  const list = [{ n: 3 }, { n: 1 }];
  assert.deepEqual(tapStep(list, 0, 0), { i: 0, n: 1, step: 'count' });
  assert.deepEqual(tapStep(list, 0, 2), { i: 1, n: 0, step: 'next' });
  assert.deepEqual(tapStep(list, 1, 0), { i: 2, n: 0, step: 'done' });
  assert.equal(tapStep(list, 2, 0).step, 'done');
});

test('progress is kept for the day, and after-prayer starts over with each prayer', () => {
  const mem = new Map(), storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = createAdhkarStore(storage), place = placeOf('Asia/Riyadh', null);
  const morning = new Date('2026-12-05T07:00:00+03:00');
  s.set('morning', 3, 1, place, morning);
  assert.deepEqual(createAdhkarStore(storage).get('morning', place, new Date('2026-12-05T09:00:00+03:00')), { i: 3, n: 1 });
  assert.deepEqual(s.get('morning', place, new Date('2026-12-06T07:00:00+03:00')), { i: 0, n: 0 });
  s.set('prayer', 2, 0, place, new Date('2026-12-05T12:00:00+03:00'));
  assert.deepEqual(s.get('prayer', place, new Date('2026-12-05T12:20:00+03:00')), { i: 2, n: 0 });
  assert.deepEqual(s.get('prayer', place, new Date('2026-12-05T15:40:00+03:00')), { i: 0, n: 0 });
  // after midnight still the same night
  s.set('sleep', 4, 0, place, new Date('2026-12-05T23:30:00+03:00'));
  assert.deepEqual(s.get('sleep', place, new Date('2026-12-06T00:40:00+03:00')), { i: 4, n: 0 });
});

test('a dhikr that is also a library seed points to it', () => {
  const S = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
  const linked = A.flatMap(c => c.items).filter(it => it.seed);
  assert.ok(linked.length >= 8);
  for (const it of linked) assert.ok(S[it.seed - 1], `seed ${it.seed}`);
  const t = n => S[n - 1].title;
  assert.equal(t(A.find(c => c.k === 'sleep').items.find(it => it.verses?.[0]?.k === '2:285').seed), 'خواتيم سورة البقرة');
});
