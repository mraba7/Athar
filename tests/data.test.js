import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const SLOTS = ['lastnight','fajr','morning','duha','day','evening','night','sleep'];

test('42 seeds, first is the founding hadith', () => {
  assert.equal(seeds.length, 42);
  assert.equal(seeds[0].title, 'الدلالة على الخير');
});
test('only the four allowed source labels', () => {
  const ok = new Set(['متفق عليه', 'رواه البخاري', 'رواه مسلم', 'القرآن الكريم']);
  for (const s of seeds) assert.ok(ok.has(s.src), s.title);
});
test('every seed carries a source reference', () => {
  for (const s of seeds) assert.match(s.ref, /^(B\d+|M\d+|Q\d+:\d+)$/, s.title);
});
test('time tags use known slot keys and weekdays', () => {
  for (const s of seeds) {
    for (const k of s.when ?? []) assert.ok(SLOTS.includes(k), s.title);
    for (const d of s.days ?? []) assert.ok(d >= 0 && d <= 6, s.title);
    if (s.days) assert.ok(s.when?.length, `${s.title}: weekday seed needs slots`);
  }
});
test('quiz answer index is valid; act is well formed', () => {
  for (const s of seeds) {
    assert.equal(s.opts.length, 3); assert.ok(s.ans >= 0 && s.ans < 3);
    assert.ok(['say', 'read', 'do'].includes(s.act.t), s.title);
    if (s.act.ph) assert.equal(s.act.ph.at(-1)[0], s.act.n, s.title);
  }
});
test('no rub-el-hizb mark or stray quote characters in texts', () => {
  for (const s of seeds) assert.doesNotMatch(s.text, /[۞"]/, s.title);
});
