import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { storyTokens, wrapWords, fitSize, shareImage } from '../web/src/storyimage.js';
import { storyCards } from '../web/src/share.js';

const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const by = t => seeds.find(s => s.title === t);
const width = s => s.length * 10;                       // every character 10 units wide
const words = (...w) => w.map(t => ({ t }));

test('lines never pass the width, never split a word, and keep every word in order', () => {
  const tokens = words('aaaa', 'bb', 'cccccc', 'd', 'eeee', 'ff');
  const lines = wrapWords(tokens, width, 100);
  lines.forEach(l => assert.ok(width(l.map(x => x.t).join(' ')) <= 100));
  assert.deepEqual(lines.flat(), tokens);
  assert.equal(lines.length, 3);
});

test('a word wider than the line gets a line of its own instead of being cut', () => {
  const lines = wrapWords(words('aa', 'xxxxxxxxxxxxxxxx', 'bb'), width, 100);
  assert.deepEqual(lines.map(l => l.map(x => x.t).join(' ')), ['aa', 'xxxxxxxxxxxxxxxx', 'bb']);
});

test('the text gets the largest size that fits, and says so when even the smallest does not', () => {
  assert.deepEqual(fitSize(96, 38, 2, size => size <= 96), { size: 96, fits: true });
  assert.deepEqual(fitSize(96, 38, 2, size => size <= 61), { size: 60, fits: true });
  assert.deepEqual(fitSize(96, 38, 2, () => false), { size: 38, fits: false });
});

test('a verse card keeps every verse whole with its number marked after it', () => {
  const card = storyCards(by('سورة الإخلاص'))[1];
  const tokens = storyTokens(card);
  const marks = tokens.filter(x => x.gold).map(x => x.t);
  assert.deepEqual(marks, ['﴿١﴾', '﴿٢﴾', '﴿٣﴾', '﴿٤﴾']);
  assert.equal(tokens.filter(x => !x.gold).map(x => x.t).join(' '), card.items.map(v => v.text).join(' '));
});

test('a single ayah is wrapped in ornate brackets; a hadith is left exactly as written', () => {
  const ayah = storyCards(seeds.find(s => s.sura && !s.verses))[0];
  const a = storyTokens(ayah).map(x => x.t).join(' ');
  assert.ok(a.startsWith('﴿') && a.endsWith('﴾') && a.includes(ayah.text));
  const hadith = storyCards(by('لا تغضب'))[0];
  assert.equal(storyTokens(hadith).map(x => x.t).join(' '), hadith.text);
});

test('the image goes to the share sheet when the phone accepts files', async () => {
  const sent = [], saved = [];
  const nav = { canShare: d => d.files?.length === 1, share: d => { sent.push(d); return Promise.resolve(); } };
  assert.equal(await shareImage('FILE', 'النص والرابط', nav, f => saved.push(f)), 'shared');
  assert.deepEqual(sent, [{ files: ['FILE'], text: 'النص والرابط' }]);
  assert.deepEqual(saved, []);
});

test('the image is saved instead when files cannot be shared or the share is refused', async () => {
  const saved = [];
  const save = f => saved.push(f);
  assert.equal(await shareImage('A', 't', {}, save), 'saved');
  assert.equal(await shareImage('B', 't', { canShare: () => false, share: () => Promise.resolve() }, save), 'saved');
  assert.equal(await shareImage('C', 't', { canShare: () => true, share: () => Promise.reject(new DOMException('no', 'NotAllowedError')) }, save), 'saved');
  assert.deepEqual(saved, ['A', 'B', 'C']);
});

test('a cancelled image share saves nothing', async () => {
  const saved = [];
  const nav = { canShare: () => true, share: () => Promise.reject(new DOMException('x', 'AbortError')) };
  assert.equal(await shareImage('A', 't', nav, f => saved.push(f)), 'cancelled');
  assert.deepEqual(saved, []);
});

test('a verse number stays on the line of the word before it, never alone at a line start', () => {
  const card = storyCards(by('سورة الإخلاص'))[1];
  for (const max of [120, 200, 300, 450, 700]) {
    const lines = wrapWords(storyTokens(card), width, max);
    lines.forEach(l => assert.ok(!l[0].gold, `width ${max}: line starts with ${l[0].t}`));
    assert.equal(lines.flat().length, storyTokens(card).length);
  }
});
