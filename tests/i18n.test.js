import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tr, setLang, plural } from '../web/src/i18n.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const en = JSON.parse(readFileSync(new URL('../web/data/seeds.en.json', import.meta.url)));

test('every seed has its English layer; a translation only from a published source', () => {
  assert.equal(en.length, seeds.length);
  en.forEach((e, i) => {
    for (const k of ['title', 'hint', 'q', 'src', 'srcShort']) assert.ok(e[k], `${i + 1}: ${k}`);
    if (e.tr) assert.ok(['HadeethEnc.com', 'Saheeh International, QuranEnc.com'].includes(e.trBy), `${i + 1}: source`);
    assert.equal(e.opts.length, seeds[i].opts.length, `${i + 1}: options`);
    assert.equal(!!e.pre, !!seeds[i].pre, `${i + 1}: pre`);
    if (seeds[i].ref.startsWith('Q')) assert.ok(e.tr && e.trBy.startsWith('Saheeh International'), `${i + 1}: verse translation`);
    if (seeds[i].verses) assert.equal(e.verses.length, seeds[i].verses.items.length);
  });
});
test('tr picks the language; plural in English', () => {
  setLang('ar'); assert.equal(tr('نعم', 'Yes'), 'نعم');
  setLang('en'); assert.equal(tr('نعم', 'Yes'), 'Yes');
  assert.equal(plural(1, 'leaf', 'leaves'), '1 leaf'); assert.equal(plural(3, 'leaf', 'leaves'), '3 leaves');
  setLang('ar');
});
