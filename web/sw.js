// Offline support. Our own files: the network first, the saved copy when offline, so a new
// version reaches visitors on their next visit. Fonts never change: saved copy first.
const CACHE = 'athar-v1';
const SHELL = [
  './',
  'index.html',
  'styles/app.css',
  'data/seeds.json',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'src/backend.js',
  'src/config.js',
  'src/draw/common.js',
  'src/draw/og.js',
  'src/draw/palm.js',
  'src/draw/story.js',
  'src/draw/tree.js',
  'src/draw/wheat.js',
  'src/main.js',
  'src/seeds.js',
  'src/share.js',
  'src/store.js',
  'src/storyimage.js',
  'src/time.js',
  'src/util.js',
  'src/views/home.js',
  'src/views/library.js',
  'src/views/parts.js',
  'src/views/sheet.js',
  'src/views/tree.js',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));

// Saved under the address without its query, so /s/07/?c=… and /s/07/ share one copy.
const keyOf = url => url.origin + url.pathname;

// The page that installed this worker loaded before it was listening, so it was not saved
// on the way in. Save it now: a shared seed page opened once must reopen offline.
async function saveOpenPages() {
  const cache = await caches.open(CACHE);
  const pages = await self.clients.matchAll({ type: 'window' });
  await Promise.all(pages.map(p => cache.add(keyOf(new URL(p.url))).catch(() => {})));
}

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(saveOpenPages)));

async function networkFirst(req, url) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(keyOf(url), res.clone());
    return res;
  } catch (err) {
    const saved = await cache.match(keyOf(url));
    if (saved) return saved;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req);
  if (saved) return saved;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONT_HOSTS.includes(url.hostname)) e.respondWith(cacheFirst(req));
  else if (url.origin === self.location.origin) e.respondWith(networkFirst(req, url));
});
