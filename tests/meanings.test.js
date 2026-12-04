import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const web = new URL('../web/', import.meta.url);
const seeds = JSON.parse(readFileSync(new URL('data/seeds.json', web), 'utf8'));
const meanings = JSON.parse(readFileSync(new URL('data/meanings.json', web), 'utf8'));

test('every word meaning names its source and points at a word the seed really has', () => {
  for (const [ref, list] of Object.entries(meanings)) {
    const seed = seeds.find(s => s.ref === ref);
    assert.ok(seed, `no seed ${ref}`);
    for (const m of list) {
      assert.ok(m.w && m.m && m.src, `${ref}: word, meaning and source are all required`);
      assert.ok(seed.text.includes(m.w), `${ref}: «${m.w}» is not in the text`);
    }
  }
});
