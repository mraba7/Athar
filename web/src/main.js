// Boot: load the seeds, wire the three pages and the sheet, route on the hash.
import { createStore } from './store.js';
import { renderHome, bindHome } from './views/home.js';
import { renderLibrary, bindLibrary } from './views/library.js';
import { openSheet, bindSheet } from './views/sheet.js';
import { renderTree, bindTree, drawMini } from './views/tree.js';

const seeds = await (await fetch(new URL('../data/seeds.json', import.meta.url))).json();
const deps = { seeds, store: createStore(), now: () => new Date() };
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
  if (page === 'my-tree') renderTree(); else requestAnimationFrame(mini);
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
  const start = e.target.closest('[data-start]'); if (start) return openSheet(Number(start.dataset.start), 'act');
  const seed = e.target.closest('[data-seed]'); if (seed) return openSheet(Number(seed.dataset.seed), 'detail');
});
$('replay').addEventListener('click', () => openSheet(null, 'intro'));
window.addEventListener('hashchange', route);

renderAll(); route();

// A shared link (/s/07/) opens straight on its seed. Otherwise, first visit: the intro;
// later visits: ask once about yesterday's pledge.
const shared = Number(document.querySelector('meta[name="athar-seed"]')?.content) - 1;
const due = deps.store.duePledges();
if (seeds[shared]) openSheet(shared, 'detail');
else if (!deps.store.introSeen()) openSheet(null, 'intro');
else if (due.length) openSheet(due[0], 'ask');

// Offline use and home-screen install. Skipped where service workers are unavailable.
try { navigator.serviceWorker?.register(new URL('../sw.js', import.meta.url)).catch(() => {}); } catch { /* refused in some embedded browsers */ }
