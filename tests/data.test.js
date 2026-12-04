import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const SLOTS = ['lastnight','fajr','morning','duha','day','evening','night','sleep'];

test('82 seeds, first is the founding hadith; earlier seeds keep their numbers (shared links)', () => {
  assert.equal(seeds.length, 82);
  assert.equal(seeds[0].title, 'الدلالة على الخير');
  assert.equal(seeds[38].title, 'قريبٌ يجيب الدعاء');
  assert.equal(seeds[41].title, 'لا تقنطوا من رحمة الله');
  assert.equal(seeds.filter(s => s.rare).length, 20);
  assert.ok(seeds.slice(42, 59).every(s => s.rare), 'the forgotten sunnahs come after the first 42');
  assert.equal(seeds[58].title, 'ذكر الله عند دخول البيت');
  assert.equal(seeds[81].title, 'مع العسر يسراً');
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

test('every seed has its own share page with its title and full text for link previews', () => {
  const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  seeds.forEach((s, i) => {
    const nn = String(i + 1).padStart(2, '0');
    const html = readFileSync(new URL(`../web/s/${nn}/index.html`, import.meta.url), 'utf8');
    assert.ok(html.includes(`<meta property="og:title" content="${attr(s.title)} · سلسلة الأثر">`), `${nn} og:title`);
    assert.ok(html.includes(attr(s.text)), `${nn} full text in og:description`);
    assert.ok(html.includes(`<meta name="athar-seed" content="${i + 1}">`), `${nn} seed marker`);
    assert.ok(html.includes('../../src/main.js') && html.includes('../../styles/app.css'), `${nn} asset paths`);
  });
});

test('seed pages were rebuilt after the last change to the home page', () => {
  const body = html => html.slice(html.indexOf('<body>')).replace('../../src/main.js', 'src/main.js');
  const home = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../web/s/01/index.html', import.meta.url), 'utf8');
  assert.equal(body(page), body(home), 'run: python3 -I tools/build_pages.py');
});
