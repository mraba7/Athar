import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const web = new URL('../web/', import.meta.url);
const read = p => readFileSync(new URL(p, web), 'utf8');

function modules(dir = 'src/') {
  return readdirSync(new URL(dir, web), { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? modules(`${dir}${e.name}/`) : e.name.endsWith('.js') ? [`${dir}${e.name}`] : []);
}

test('the manifest names the app in Arabic, right to left, with the brand colours', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'سلسلة الأثر');
  assert.equal(m.dir, 'rtl');
  assert.equal(m.lang, 'ar');
  assert.equal(m.theme_color, '#1F6A45');
  assert.equal(m.background_color, '#FAF8F2');
  assert.equal(m.display, 'standalone');
});

test('every icon the manifest lists is a real file, including 192 and 512 PNGs', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  m.icons.forEach(i => assert.ok(existsSync(new URL(i.src, web)), i.src));
  const sizes = m.icons.filter(i => i.type === 'image/png').map(i => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'), sizes.join(','));
});

test('the service worker keeps every file the app needs to open offline', () => {
  const shell = [...read('sw.js').match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const needed = ['./', 'index.html', 'styles/app.css', 'data/seeds.json', 'manifest.webmanifest', ...modules()];
  needed.forEach(p => assert.ok(shell.includes(p), `${p} missing from SHELL`));
  shell.filter(p => p !== './').forEach(p => assert.ok(existsSync(new URL(p, web)), `${p} listed but absent`));
});

test('the home page links the manifest and a touch icon', () => {
  const html = read('index.html');
  assert.ok(html.includes('<link rel="manifest" href="manifest.webmanifest">'));
  assert.ok(html.includes('<link rel="apple-touch-icon" href="icons/icon-180.png">'));
});
