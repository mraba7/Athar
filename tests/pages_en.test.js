import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
const web = new URL('../web/', import.meta.url);
const seeds = JSON.parse(readFileSync(new URL('data/seeds.json', web)));

test('every seed has an English share page with its English preview image', () => {
  seeds.forEach((s, i) => {
    const nn = String(i + 1).padStart(2, '0'), html = readFileSync(new URL(`s/${nn}/en/index.html`, web), 'utf8');
    assert.match(html, /<meta name="athar-lang" content="en">/);
    assert.match(html, new RegExp(`og:image" content="https://[^"]+/og/en/${nn}\\.jpg"`));
    assert.match(html, /src="\.\.\/\.\.\/\.\.\/src\/main\.js"/);
    assert.ok(existsSync(new URL(`og/en/${nn}.jpg`, web)));
  });
});
test('the home page preloads every module, so they load together', () => {
  const html = readFileSync(new URL('index.html', web), 'utf8');
  const walk = d => readdirSync(d).flatMap(f => statSync(new URL(f, d)).isDirectory() ? walk(new URL(f + '/', d)) : [new URL(f, d)]);
  for (const f of walk(new URL('src/', web)).filter(u => u.pathname.endsWith('.js'))) {
    const rel = f.pathname.slice(new URL('src/', web).pathname.length - 4);
    assert.ok(html.includes(`<link rel="modulepreload" href="${rel}">`), rel);
  }
});
