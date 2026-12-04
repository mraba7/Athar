// Boot: load the seeds, wire the three pages and the sheet, route on the hash.
import { createStore } from './store.js';
import { renderHome, bindHome } from './views/home.js';
import { renderLibrary, bindLibrary } from './views/library.js';
import { openSheet, bindSheet, setSender, refreshLinks } from './views/sheet.js';
import { renderTree, bindTree, drawMini } from './views/tree.js';
import { createBackend } from './backend.js';
import { setShareCode } from './share.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const seeds = await (await fetch(new URL('../data/seeds.json', import.meta.url))).json();

// The server library is large, so it is fetched only when first needed.
const loadSupabase = () => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = new URL('../vendor/supabase.js', import.meta.url);
  s.onload = () => resolve(globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }));
  s.onerror = () => reject(new Error('could not load the server library'));
  document.head.append(s);
});

const store = createStore();
const backend = createBackend({ url: SUPABASE_URL, key: SUPABASE_KEY, load: loadSupabase, store });
setShareCode(store.code());
const deps = { seeds, store, backend, now: () => new Date(), codeReady };
const $ = id => document.getElementById(id);

const mini = () => drawMini($('mini'), deps.store);
const renderAll = () => { renderHome(document, deps); renderLibrary(document, deps); mini(); };

function route() {
  const page = location.hash === '#my-tree' ? 'my-tree' : location.hash === '#library' ? 'library' : 'seeds';
  $('v-now').hidden = page !== 'seeds'; $('v-lib').hidden = page !== 'library'; $('v-tree').hidden = page !== 'my-tree';
  document.querySelectorAll('[data-tab]').forEach(b => {
    if (b.dataset.tab === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
  if (page === 'my-tree') { renderTree(); refreshTree(); } else requestAnimationFrame(mini);
}

/** My share code is known (or just arrived): use it in every link from now on. */
function codeReady() {
  if (!store.code()) return;
  setShareCode(store.code());
  renderHome(document, deps);
  refreshLinks();
}
// Asked for when someone first shows interest in a seed, so plain visits create no account.
const wantCode = () => { if (backend.enabled && !store.code()) backend.code().then(codeReady); };

/** Fetch my tree (at most every half minute) and redraw only if it changed. */
let treeAt = 0;
async function refreshTree() {
  if (!backend.enabled || Date.now() - treeAt < 30000) return;
  treeAt = Date.now();
  const before = JSON.stringify(store.people());
  const people = await backend.tree(seeds.length);
  if (!people) { treeAt = 0; return; }
  if (JSON.stringify(people) === before) return;
  renderHome(document, deps); mini();
  if (!$('v-tree').hidden) renderTree();
}
const go = name => { if (location.hash !== '#' + name) location.hash = name; else route(); };

bindHome(document, deps, () => renderHome(document, deps));
bindLibrary(document, () => renderLibrary(document, deps));
bindSheet(deps, renderAll);
bindTree($('v-tree'), deps);
// Theme changes repaint the canvases, which read their colours from CSS.
const repaint = () => { mini(); if (!$('v-tree').hidden) renderTree(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

document.addEventListener('click', e => {
  const nav = e.target.closest('[data-go]'); if (nav) return go(nav.dataset.go);
  const start = e.target.closest('[data-start]'); if (start) { wantCode(); return openSheet(Number(start.dataset.start), 'act'); }
  const seed = e.target.closest('[data-seed]'); if (seed) { wantCode(); return openSheet(Number(seed.dataset.seed), 'detail'); }
});
$('replay').addEventListener('click', () => openSheet(null, 'intro'));
window.addEventListener('hashchange', route);

renderAll(); route();

// A shared link (/s/07/) opens straight on its seed. Otherwise, first visit: the intro;
// later visits: ask once about yesterday's pledge.
const shared = Number(document.querySelector('meta[name="athar-seed"]')?.content) - 1;
const due = deps.store.duePledges();
if (seeds[shared]) {
  openSheet(shared, 'detail');
  // Arrived by someone's link (?c=code): tell the server, and say who sent it.
  const from = new URLSearchParams(location.search).get('c');
  backend.arrive(from, shared + 1).then(r => { if (r.linked) setSender(shared, r.from); wantCode(); });
}
else if (!deps.store.introSeen()) openSheet(null, 'intro');
else if (due.length) openSheet(due[0], 'ask');

// Someone who has shared before: bring their tree up to date.
if (store.code()) refreshTree();

// Offline use and home-screen install. Skipped where service workers are unavailable.
try { navigator.serviceWorker?.register(new URL('../sw.js', import.meta.url)).catch(() => {}); } catch { /* refused in some embedded browsers */ }
