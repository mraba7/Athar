import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const qpc = JSON.parse(readFileSync(new URL('../tools/qpc_hafs.json', import.meta.url)));
const SURA_NO = { 'البقرة': 2, 'الإخلاص': 112 };

test('every verse is the King Fahd Complex Hafs text, letter for letter', () => {
  let n = 0;
  for (const s of seeds) {
    if (s.ref.startsWith('Q')) { assert.equal(s.text, qpc[s.ref.slice(1)], s.title); n++; }
    if (s.verses) {
      for (const v of s.verses.items) { assert.equal(v.text, qpc[`${SURA_NO[s.verses.sura]}:${v.n}`], s.title); n++; }
      if (s.verses.basmala) assert.equal(s.verses.basmala, qpc['1:1']);
    }
  }
  assert.ok(n >= 15);
});
