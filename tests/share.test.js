import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linkOf, waText, waHref, storyCards, shareLink, setShareCode } from '../web/src/share.js';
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

test('sharing falls back to copying the link when the browser has no share sheet or refuses it', async () => {
  const data = { title: 't', text: 'x', url: 'https://a/s/01/' };
  const copied = [];
  const copy = url => copied.push(url);
  assert.equal(await shareLink(data, {}, copy), 'copied');
  assert.equal(await shareLink(data, { share: () => Promise.reject(new DOMException('no', 'NotAllowedError')) }, copy), 'copied');
  assert.deepEqual(copied, [data.url, data.url]);
});

test('a share the person cancels is left alone, and a completed share copies nothing', async () => {
  const data = { title: 't', text: 'x', url: 'https://a/s/01/' };
  const copied = [];
  const copy = url => copied.push(url);
  assert.equal(await shareLink(data, { share: () => Promise.reject(new DOMException('x', 'AbortError')) }, copy), 'cancelled');
  assert.equal(await shareLink(data, { share: () => Promise.resolve() }, copy), 'shared');
  assert.deepEqual(copied, []);
});

test('once my share code is known, every link I send carries it', () => {
  setShareCode('m7k2pq');
  try {
    assert.match(linkOf(6), /\/s\/07\/\?c=m7k2pq$/);
    assert.ok(waText(by('لا تغضب'), linkOf(22)).endsWith('?c=m7k2pq'));
    assert.match(linkOf(6, 'other1'), /\?c=other1$/);
  } finally { setShareCode(''); }
  assert.match(linkOf(6), /\/s\/07\/$/);
});

import { greetFor, greetCard } from '../web/src/share.js';
test('a season seed carries its greeting only in its days', async () => {
  const seeds = (await import('node:fs')).readFileSync(new URL('../web/data/seeds.json', import.meta.url), 'utf8');
  const S = JSON.parse(seeds), ramadan = S.find(s => s.season === 'رمضان'), shawwal = S.find(s => s.season === 'شوال');
  assert.equal(greetFor(ramadan, { m: 9, d: 14 }), 'رمضان مبارك');
  assert.equal(greetFor(ramadan, { m: 10, d: 1 }), '');
  assert.equal(greetFor(shawwal, { m: 10, d: 1 }), 'عيدكم مبارك');
  assert.equal(greetFor(S[0], { m: 9, d: 1 }), '');
  assert.equal(greetFor(ramadan, null), '');
  const c = greetCard(ramadan, 'رمضان مبارك');
  assert.deepEqual([c.label, c.greet, c.text], ['رمضان مبارك', true, ramadan.text]);
});
