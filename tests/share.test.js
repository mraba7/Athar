import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linkOf, waText, waHref, storyCards } from '../web/src/share.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const by = t => seeds.find(s => s.title === t);

test('links', () => {
  assert.match(linkOf(6), /\/s\/07\/$/);
  assert.match(linkOf(6, 'm7k'), /\/s\/07\/\?c=m7k$/);
});
test('WhatsApp text carries the whole hadith, narrator, source and link', () => {
  const s = by('دعاء الكرب'), t = waText(s, 'https://x.example/s/04/');
  assert.ok(t.includes(s.text)); assert.ok(t.includes(s.nar)); assert.ok(t.includes('متفق عليه'));
  assert.ok(t.endsWith('https://x.example/s/04/'));
  assert.ok(waHref(s, 'https://x.example/s/04/').startsWith('https://wa.me/?text='));
});
test('ayah seeds are wrapped in ornate brackets with their reference', () => {
  const s = by('فاذكروني أذكركم');
  assert.ok(waText(s, 'L').includes('﴿' + s.text + '﴾ [البقرة: ١٥٢]'));
});
test('story cards: one for a plain seed', () => {
  const c = storyCards(by('لا تغضب')); assert.equal(c.length, 1); assert.equal(c[0].foot, 'رواه البخاري');
});
test('story cards: Baqarah endings give hadith + one card per verse, each verse whole', () => {
  const s = by('خواتيم سورة البقرة'), c = storyCards(s);
  assert.equal(c.length, 3);
  assert.ok(c[1].text.includes(s.verses.items[0].text)); assert.ok(c[2].text.includes(s.verses.items[1].text));
  assert.equal(c[1].foot, '[البقرة: ٢٨٥]'); assert.equal(c[2].foot, '[البقرة: ٢٨٦]');
});
test('story cards: Ikhlas is one verse card with the basmala', () => {
  const c = storyCards(by('سورة الإخلاص')); assert.equal(c.length, 2);
  assert.ok(c[1].bsm.length > 0); assert.equal(c[1].foot, '[الإخلاص: ١–٤]');
});
