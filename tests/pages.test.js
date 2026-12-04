import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const web = new URL('../web/', import.meta.url);
const seeds = JSON.parse(readFileSync(new URL('data/seeds.json', web), 'utf8'));

test('every seed page shows its own preview image, and the image exists', () => {
  seeds.forEach((s, i) => {
    const nn = String(i + 1).padStart(2, '0');
    const html = readFileSync(new URL(`s/${nn}/index.html`, web), 'utf8');
    const img = html.match(/<meta property="og:image" content="https:\/\/[^/]+(?:\/[^/"]+)?\/(og\/\d+\.jpg)">/);
    assert.ok(img, `page ${nn} has no seed image`);
    assert.equal(img[1], `og/${nn}.jpg`);
    assert.ok(existsSync(new URL(img[1], web)), `${img[1]} missing`);
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
  });
});
