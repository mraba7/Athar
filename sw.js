// Offline support. Our own files: the network first, the saved copy when offline, so a new
// version reaches visitors on their next visit. Fonts never change: saved copy first.
const CACHE = 'athar-v12';
const SHELL = [
  './',
  'index.html',
  'styles/app.css',
  'styles/fonts.css',
  'fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
  'fonts/amiri-arabic-400-normal.woff2',
  'data/seeds.json',
  'data/meanings.json',
  'data/explain.json',
  'data/adhkar.json',
  'data/seeds.en.json',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'src/adhkar.js',
  'src/backend.js',
  'src/config.js',
  'src/daily.js',
  'src/draw/common.js',
  'src/draw/og.js',
  'src/draw/palm.js',
  'src/draw/story.js',
  'src/draw/tree.js',
  'src/draw/wheat.js',
  'src/i18n.js',
  'src/install.js',
  'src/main.js',
  'src/place.js',
  'src/print.js',
  'src/prayer.js',
  'src/push.js',
  'src/seeds.js',
  'src/share.js',
  'src/store.js',
  'src/storyimage.js',
  'src/time.js',
  'src/util.js',
  'src/views/act.js',
  'src/views/adhkar.js',
  'src/views/home.js',
  'src/views/library.js',
  'src/views/parts.js',
  'src/views/sheet.js',
  'src/views/tree.js',
  'src/views/voice.js',
];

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

// The network first, but a weak network gets three seconds: then the saved copy answers (and the
// fresh one still lands in the cache for next time). A page never seen offline falls back to home.
async function networkFirst(req, url, e) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then(res => {
    if (res.ok) e.waitUntil(cache.put(keyOf(url), res.clone()));
    return res;
  });
  const saved = await cache.match(keyOf(url));
  if (saved) {
    const slow = new Promise(r => setTimeout(() => r(saved), 3000));
    return Promise.race([net.catch(() => saved), slow]);
  }
  try { return await net; } catch (err) {
    if (req.mode === 'navigate') { const home = await cache.match(new URL('./', self.registration.scope).href); if (home) return home; }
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
  // Fonts never change under the same name: from the cache first.
  if (url.origin === self.location.origin && url.pathname.includes('/fonts/')) e.respondWith(cacheFirst(req));
  else if (url.origin === self.location.origin) e.respondWith(networkFirst(req, url, e));
});

// ---------- notifications ----------
// The server sends only { kind, seed, leaves }; the words are written here, from the seeds file.
async function seedTitle(n, en = false) {
  const file = en ? 'data/seeds.en.json' : 'data/seeds.json';
  try {
    const res = (await caches.match(new URL(file, self.registration.scope).href)) || await fetch(file);
    return (await res.json())[n - 1]?.title || '';
  } catch { return ''; }
}
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
// Words of each notification, in the language the person reads the site in.
const W = {
  ar: { app: 'سلسلة الأثر', ask: t => t ? `«${t}»: هل عملت بها؟` : 'هل عملت بالبذرة التي نويتها؟', yes: 'نعم، الحمد لله', later: 'ليس بعد',
    grow: n => n === 1 ? 'نبتت ورقة جديدة في شجرتك 🌱' : `نبتت ${AR(n)} أوراق جديدة في شجرتك 🌱`,
    slot: { fajr: 'بذرة الصباح', asr: 'بذرة العصر', maghrib: 'بذرة المساء', sleep: 'قبل النوم' }, daily: (s, t) => `🌱 ${s}: «${t}». افتحها واعمل بها.`,
    adhkar: { morning: '☀️ حان وقت أذكار الصباح. اضغط وابدأ.', evening: '🌙 حان وقت أذكار المساء. اضغط وابدأ.', bed: '🌙 أذكار النوم جاهزة. اضغط وابدأ.', prayer: '🌱 الأذكار بعد الصلاة. اضغط وابدأ.' } },
  en: { app: 'Daily Athar', ask: t => t ? `“${t}”: did you do it?` : 'Did you do the seed you intended?', yes: 'Yes, alhamdulillah', later: 'Not yet',
    grow: n => n === 1 ? 'A new leaf grew on your tree 🌱' : `${n} new leaves grew on your tree 🌱`,
    slot: { fajr: 'Morning seed', asr: 'Afternoon seed', maghrib: 'Evening seed', sleep: 'Before sleep' }, daily: (s, t) => `🌱 ${s}: “${t}”. Open it and act on it.`,
    adhkar: { morning: '☀️ Time for the morning adhkar. Tap to begin.', evening: '🌙 Time for the evening adhkar. Tap to begin.', bed: '🌙 Your bedtime adhkar are ready. Tap to begin.', prayer: '🌱 The adhkar after the prayer. Tap to begin.' } },
};

self.addEventListener('push', e => {
  let msg = {};
  try { msg = e.data ? e.data.json() : {}; } catch { /* empty push: show nothing special */ }
  e.waitUntil((async () => {
    const icon = 'icons/icon-192.png', en = msg.lang === 'en', w = en ? W.en : W.ar;
    const base = { icon, badge: icon, dir: en ? 'ltr' : 'rtl', lang: en ? 'en' : 'ar' };
    if (msg.kind === 'remind' && msg.seed) {
      const title = await seedTitle(msg.seed, en);
      return self.registration.showNotification(w.app, {
        ...base, body: w.ask(title), tag: `remind-${msg.seed}`, data: { kind: 'remind', seed: msg.seed },
        actions: [{ action: 'yes', title: w.yes }, { action: 'later', title: w.later }],
      });
    }
    // An adhkar reminder opens that list straight away.
    if (msg.kind === 'adhkar' && w.adhkar[msg.slot]) {
      return self.registration.showNotification(w.app, { ...base, body: w.adhkar[msg.slot], tag: `adhkar-${msg.slot}`, data: { kind: 'adhkar', slot: msg.slot } });
    }
    if (msg.kind === 'daily' && msg.seed) {
      const title = await seedTitle(msg.seed, en);
      return self.registration.showNotification(w.app, {
        ...base, body: w.daily(w.slot[msg.slot] || w.slot.fajr, title), tag: 'daily', data: { kind: 'daily', seed: msg.seed },
      });
    }
    const n = Number(msg.leaves) || 1;
    return self.registration.showNotification(w.app, { ...base, body: w.grow(n), tag: 'grow', data: { kind: 'grow' } });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  if (e.action === 'later') return;
  const path = d.kind === 'remind' ? (e.action === 'yes' ? `./?did=${d.seed}` : `./?ask=${d.seed}`)
    : d.kind === 'daily' ? `./?seed=${d.seed}`
    : d.kind === 'adhkar' ? `./#adhkar/${{ morning: 'morning', evening: 'evening', bed: 'sleep', prayer: 'prayer' }[d.slot] || 'morning'}` : './#my-tree';
  const url = new URL(path, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.navigate(url).then(c => c?.focus()) : self.clients.openWindow(url);
  }));
});
