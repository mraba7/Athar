// Boot: load the seeds, wire the three pages and the sheet, route on the hash.
import { translatePage, tr, isEn, switchLang } from './i18n.js';
import { createStore } from './store.js';
import { renderHome, bindHome } from './views/home.js';
import { renderLibrary, bindLibrary } from './views/library.js';
import { openSheet, bindSheet, setSender, refreshLinks, openReview } from './views/sheet.js';
import { renderTree, bindTree, drawMini, growNew } from './views/tree.js';
import { renderAdhkar, renderAdhkarStrip, bindAdhkar, setAdhkar, closeAdhkar } from './views/adhkar.js';
import { ADHKAR_KEYS, ADHKAR_SEED, adhkarItems } from './adhkar.js';
import { st as adhkarStore } from './views/adhkar.js';
import { setMeanings, meaningOf, gHintDone, setExplain } from './views/parts.js';
import { canRecord } from './views/voice.js';
import { placeOf, zoneOf, cityLabel } from './place.js';
import { dailyItems } from './daily.js';
import { canPush } from './push.js';
import { esc, ar } from './util.js';
import { createBackend, visiblePeople } from './backend.js';
import { setShareCode } from './share.js';
import { SUPABASE_URL, SUPABASE_KEY, TURNSTILE_KEY } from './config.js';

translatePage();
// Everything the first screen needs is asked for at once, not one file after another.
const getJson = f => fetch(new URL(`../data/${f}`, import.meta.url)).then(r => r.json()).catch(() => null);
const seedsP = fetch(new URL('../data/seeds.json', import.meta.url)).then(r => r.json());
const enP = isEn() ? getJson('seeds.en.json') : Promise.resolve(null);
const meaningsP = getJson('meanings.json');
const seeds = await seedsP;
// In English each seed also carries its English title, hint, quiz and published translation.
if (isEn()) {
  try {
    const en = await enP; if (!en) throw new Error('no English layer');
    seeds.forEach((s, i) => {
      const e = en[i]; if (!e) return;
      // Shown fields switch to English; the Arabic text itself stays, with its translation in s.en.tr.
      Object.assign(s, { en: e, arTitle: s.title, title: e.title, hint: e.hint, q: e.q, opts: e.opts, pre: e.pre, nar: e.nar, src: e.src, lafz: e.lafz }, e.sura ? { sura: e.sura } : {});
    });
  } catch { /* English extras missing: Arabic content stays */ }
}
// Word meanings, each from a named commentary. Missing or broken: texts show without them.
// Word meanings and short explanations load together, before anything opens.
// The explanations (larger) are awaited only on a seed's own page, which opens it at once.
const explainP = getJson('explain.json').then(x => { if (x) setExplain(x); });
const adhkarP = getJson('adhkar.json').then(x => { setAdhkar(x); });
const meanings = await meaningsP;
if (meanings) setMeanings(meanings);
if (document.querySelector('meta[name="athar-seed"]')) await explainP;

// The server library is large, so it is fetched only when first needed.
const loadSupabase = () => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = new URL('../vendor/supabase.js', import.meta.url);
  s.onload = () => resolve(globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }));
  s.onerror = () => reject(new Error('could not load the server library'));
  document.head.append(s);
});

// A silent bot check (Cloudflare Turnstile) before the anonymous sign-in, when a key is set.
// It shows nothing unless Cloudflare needs the visitor to tick a box.
const captcha = () => !TURNSTILE_KEY ? Promise.resolve('') : new Promise(resolve => {
  const run = () => {
    const box = document.createElement('div');
    box.className = 'captcha'; document.body.append(box);
    const done = t => { box.remove(); resolve(t || ''); };
    try {
      globalThis.turnstile.render(box, { sitekey: TURNSTILE_KEY, appearance: 'interaction-only', language: isEn() ? 'en' : 'ar', callback: done, 'error-callback': () => done(''), 'timeout-callback': () => done('') });
    } catch { done(''); }
  };
  if (globalThis.turnstile) return run();
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.onload = run; s.onerror = () => resolve('');
  document.head.append(s);
});

const store = createStore();
const backend = createBackend({ url: SUPABASE_URL, key: SUPABASE_KEY, load: loadSupabase, store, captcha });
setShareCode(store.code());
const deps = {
  seeds, store, backend, now: () => new Date(), codeReady, visits: store.visit(),
  place: placeOf(zoneOf(), store.city()),
  canVoice: canRecord(),
  setCity(c) { store.setCity(c); deps.place = placeOf(zoneOf(), c); renderAll(); if (store.code()) backend.place(deps.place); resendReminders(); },
};
const $ = id => document.getElementById(id);

const mini = () => drawMini($('mini'), deps.store);
const renderAll = () => { renderHome(document, deps); renderAdhkarStrip(document, deps); renderLibrary(document, deps); mini(); };
// #adhkar/morning … → that list's page.
const adhkarOf = () => { const m = /^#adhkar\/(\w+)$/.exec(location.hash); return m && ADHKAR_KEYS.includes(m[1]) ? m[1] : null; };
const paintAdhkar = (enter = false) => { const k = adhkarOf(); if (k) renderAdhkar($('v-adhkar'), deps, k, enter === true); };

function route() {
  const page = location.hash === '#my-tree' ? 'my-tree' : location.hash === '#library' ? 'library' : adhkarOf() ? 'adhkar' : 'seeds';
  $('v-now').hidden = page !== 'seeds'; $('v-lib').hidden = page !== 'library'; $('v-tree').hidden = page !== 'my-tree'; $('v-adhkar').hidden = page !== 'adhkar';
  document.querySelectorAll('[data-tab]').forEach(b => {
    if (b.dataset.tab === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
  if (page === 'my-tree') { renderTree(); growNew(); refreshTree(); }
  else if (page === 'adhkar') paintAdhkar(true);
  if (page !== 'adhkar') closeAdhkar();
  if (page === 'seeds') { renderAdhkarStrip(document, deps); requestAnimationFrame(mini); }
}

/** My share code is known (or just arrived): use it in every link from now on. */
function codeReady() {
  if (!store.code()) return;
  setShareCode(store.code());
  renderHome(document, deps);
  refreshLinks();
}
// Asked for when someone first shows interest in a seed, so plain visits create no account.
// With the code comes my rough place (from the time zone), for «شخص من جدة» in other trees.
const wantCode = () => {
  if (!backend.enabled) return;
  if (!store.code()) backend.code().then(c => { codeReady(); if (c) backend.place(deps.place); });
  else backend.place(deps.place);
};

/** A short message at the bottom of the screen; `go` adds a button that opens a page. */
let toastTimer = 0;
function toast(text, go = '', label = '') {
  const t = $('toast');
  t.innerHTML = `<span>${esc(text)}</span>${go ? `<button type="button" class="linkish" data-go="${go}">${esc(label)}</button>` : ''}`;
  t.classList.add('on'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 4000);
}

/** New leaves since I last looked: say so, and let them grow on the tree page. */
function announceLeaves() {
  const seen = new Set(store.seenLeaves());
  const n = visiblePeople(store.people()).filter(p => p.stage !== 'bud' && !seen.has(p.key)).length;
  if (!n) return;
  if ($('v-tree').hidden) toast(n === 1 ? tr('نبتت ورقة جديدة في شجرتك 🌱', 'A new leaf grew on your tree 🌱') : tr(`نبتت ${ar(n)} أوراق جديدة في شجرتك 🌱`, `${n} new leaves grew on your tree 🌱`), 'my-tree', tr('شاهدها', 'See it'));
  else growNew();
}

/** Fetch my tree (at most every half minute) and redraw only if it changed. */
let treeAt = 0;
async function refreshTree() {
  if (!backend.enabled || Date.now() - treeAt < 30000) return;
  treeAt = Date.now();
  const before = JSON.stringify(store.people());
  const people = await backend.tree(seeds.length);
  if (!people) { treeAt = 0; return; }
  if (JSON.stringify(people) !== before) {
    renderHome(document, deps); mini();
    if (!$('v-tree').hidden) renderTree();
  }
  announceLeaves();
}
const go = name => { if (location.hash !== '#' + name) location.hash = name; else route(); };

bindHome(document, deps, () => renderHome(document, deps));
bindLibrary(document, () => renderLibrary(document, deps));
bindSheet(deps, () => { renderAll(); if (adhkarOf()) paintAdhkar(); });
bindTree($('v-tree'), deps);
bindAdhkar($('v-adhkar'), deps, adhkarOf, paintAdhkar, () => openSheet(null, 'adhkar-rem'));
adhkarP.then(() => { renderAll(); paintAdhkar(); });
// Theme changes repaint the canvases, which read their colours from CSS.
const repaint = () => { mini(); if (!$('v-tree').hidden) renderTree(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// Large text for those who need it, remembered on this phone.
// One settings button: text size, language, city.
const applyBig = () => document.documentElement.classList.toggle('big', store.big());
const applyTheme = () => { const t = store.theme(); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
applyTheme();
const setBtn = $('set'), menu = $('menu');
const seg = (k, opts, cur) => `<span class="mseg">${opts.map(([v, label]) => `<button type="button" data-${k}="${v}" aria-pressed="${v === cur}">${label}</button>`).join('')}</span>`;
function renderMenu() {
  menu.innerHTML = `<div class="mrow"><span>${tr('حجم الخط', 'Text size')}</span>${seg('size', [['n', tr('عادي', 'Normal')], ['b', tr('كبير', 'Large')]], store.big() ? 'b' : 'n')}</div>
    <div class="mrow"><span>${tr('المظهر', 'Theme')}</span>${seg('theme', [['', tr('تلقائي', 'Auto')], ['light', tr('فاتح', 'Light')], ['dark', tr('داكن', 'Dark')]], store.theme())}</div>
    <div class="mrow"><span>${tr('اللغة', 'Language')}</span>${seg('lang', [['ar', 'عربي'], ['en', 'English']], isEn() ? 'en' : 'ar')}</div>
    <div class="mrow"><span>${tr('تذكير يومي', 'Daily reminder')}</span><button type="button" class="linkish" data-daily>${store.daily().length ? tr('مفعّل · تعديل', 'On · edit') : tr('اختر الأوقات', 'Choose times')}</button></div>
    <div class="mrow"><span>${tr('تذكير الأذكار', 'Adhkar reminders')}</span><button type="button" class="linkish" data-adhkar-rem>${Object.values(adhkarStore().rem()).some(x => x.on) ? tr('مفعّل · تعديل', 'On · edit') : tr('اختر الأوقات', 'Choose times')}</button></div>
    <div class="mrow"><span>${tr('رمز الاسترجاع', 'Recovery key')}</span><button type="button" class="linkish" data-recover>${tr('احفظ شجرتك', 'Keep your tree')}</button></div>
    <div class="mrow"><button type="button" class="linkish" data-about>${tr('عن الموقع', 'About')}</button><button type="button" class="linkish" data-privacy>${tr('الخصوصية', 'Privacy')}</button></div>
    ${deps.place?.pick ? `<div class="mrow"><span>${tr('المدينة', 'City')}</span><button type="button" class="linkish" data-city>${esc(cityLabel(deps.place.city))}</button></div>` : ''}`;
}
const openMenu = on => { renderMenu(); menu.hidden = !on; setBtn.setAttribute('aria-expanded', on); };
setBtn.addEventListener('click', () => openMenu(menu.hidden));
menu.addEventListener('click', e => {
  const s = e.target.closest('[data-size]'), l = e.target.closest('[data-lang]'), th = e.target.closest('[data-theme]');
  if (th) { store.setTheme(th.dataset.theme); applyTheme(); renderMenu(); }
  if (s) { store.setBig(s.dataset.size === 'b'); applyBig(); renderMenu(); repaint(); }
  if (l && l.dataset.lang !== (isEn() ? 'en' : 'ar')) switchLang(l.dataset.lang);
  if (e.target.closest('[data-city]')) openMenu(false);
  if (e.target.closest('[data-daily]')) { openMenu(false); openSheet(null, 'daily'); }
  if (e.target.closest('[data-adhkar-rem]')) { openMenu(false); openSheet(null, 'adhkar-rem'); }
  if (e.target.closest('[data-recover]')) { openMenu(false); openSheet(null, 'recover'); }
  if (e.target.closest('[data-about]')) { openMenu(false); openSheet(null, 'about'); }
  if (e.target.closest('[data-privacy]')) { openMenu(false); openSheet(null, 'privacy'); }
});
document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('.set-wrap')) openMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); setBtn.focus(); } });
applyBig();

document.addEventListener('click', e => {
  const nav = e.target.closest('[data-go]'); if (nav) { $('toast').classList.remove('on'); return go(nav.dataset.go); }
  const word = e.target.closest('button.g');
  if (word) {
    gHintDone();
    // A word's meaning opens under its text; tapping it again closes it.
    const m = meaningOf(word.dataset.ref, Number(word.dataset.g)), p = word.closest('.matn'), open = p.nextElementSibling?.classList.contains('tip') && p.nextElementSibling.dataset.k === word.dataset.g;
    p.parentElement.querySelectorAll('.tip').forEach(t => t.remove());
    p.querySelectorAll('.g.on').forEach(g => g.classList.remove('on'));
    if (m && !open) {
      word.classList.add('on');
      p.insertAdjacentHTML('afterend', `<p class="tip" data-k="${word.dataset.g}"><b>${esc(m.w)}</b>: ${esc(m.m)}<span>${esc(m.src)}</span></p>`);
    }
    return;
  }
  if (e.target.closest('[data-review]')) return openReview();
  if (e.target.closest('[data-recover]') && !e.target.closest('#menu')) return openSheet(null, 'recover');
  const pc = e.target.closest('[data-pick-city]'); if (pc) return deps.setCity(pc.dataset.pickCity);
  if (e.target.closest('[data-city]')) return openSheet(null, 'city');
  const start = e.target.closest('[data-start]'); if (start) { wantCode(); return openSheet(Number(start.dataset.start), 'act'); }
  const seed = e.target.closest('[data-seed]'); if (seed) { wantCode(); return openSheet(Number(seed.dataset.seed), 'detail'); }
});
$('replay').addEventListener('click', () => openSheet(null, 'intro'));
$('about-btn').addEventListener('click', () => openSheet(null, 'about'));
$('privacy-btn').addEventListener('click', () => openSheet(null, 'privacy'));
window.addEventListener('hashchange', route);

renderAll(); route();
document.documentElement.classList.add('ready');   // the page is drawn: the footer may show
// Ask the browser to keep this site's storage (Safari otherwise clears it after a week away).
if (store.code() || store.deeds()) { try { navigator.storage?.persist?.(); } catch { /* not offered here */ } }

// A shared link (/s/07/) opens straight on its seed. Otherwise, first visit: the intro;
// later visits: ask once about yesterday's pledge.
// From a daily reminder: open its seed (?seed=7).
const fromDaily = Number(new URLSearchParams(location.search).get('seed')) - 1;
const shared = Number(document.querySelector('meta[name="athar-seed"]')?.content) - 1;
const due = deps.store.duePledges();
// From a notification: «نعم» on a reminder (?did=7), or the reminder itself tapped (?ask=7).
const q = new URLSearchParams(location.search), did = Number(q.get('did')) - 1, ask = Number(q.get('ask')) - 1;
if (seeds[fromDaily]) { history.replaceState(null, '', location.pathname + location.hash); openSheet(fromDaily, 'detail'); }
else if (seeds[did] || seeds[ask]) history.replaceState(null, '', location.pathname + location.hash);
if (seeds[did]) { store.answerPledge(did, true); backend.mark(did + 1, 1); backend.act(did + 1, 1); renderAll(); openSheet(did, 'medone'); }
else if (seeds[ask]) openSheet(ask, 'ask');
else if (seeds[shared]) {
  openSheet(shared, 'detail');
  // Arrived by someone's link (?c=code): tell the server, and say who sent it.
  const from = new URLSearchParams(location.search).get('c');
  backend.arrive(from, shared + 1).then(r => { if (r.linked) setSender(shared, r.from); wantCode(); });
}
// A link to a list of adhkar opens straight on it: no welcome over it.
else if (!deps.store.introSeen() && !adhkarOf()) openSheet(null, 'intro');
else if (due.length) openSheet(due[0], 'ask');

// A list of adhkar shared by a link (?c=code#adhkar/evening): link me under the sender, so my
// finishing it grows a leaf on their tree.
{
  const k = adhkarOf(), from = new URLSearchParams(location.search).get('c');
  if (k && from) {
    history.replaceState(null, '', location.pathname + location.hash);
    backend.arrive(from, ADHKAR_SEED[k]).then(r => { if (r.linked) wantCode(); });
  }
}
// Reminders: the next days again, so times follow the prayer times (and my city) and my choices.
function resendReminders() {
  const rem = adhkarStore().rem();
  if (Object.values(rem).some(x => x.on) && store.push() === 'on' && canPush(backend)) backend.setAdhkar(adhkarItems(deps.place, new Date(), rem), isEn() ? 'en' : 'ar');
  if (store.daily().length && store.push() === 'on' && canPush(backend)) backend.setDaily(dailyItems(seeds, deps.place, new Date(), store.daily()), isEn() ? 'en' : 'ar');
  else if (store.push() === 'on' && store.code()) backend.setLang(isEn() ? 'en' : 'ar');
}
resendReminders();
addEventListener('appinstalled', () => { store.setInstall('done'); renderAll(); });

// Saved seeds also live with my account: join the two lists, and keep both the same.
if (store.code()) backend.mySaved().then(srv => {
  if (!Array.isArray(srv)) return;
  const local = store.favs(), all = [...local, ...srv.map(n => n - 1).filter(i => seeds[i] && !local.includes(i))];
  if (all.length !== local.length) { store.setFavs(all); renderAll(); }
  if (all.length !== srv.length) backend.setSaved(all.map(i => i + 1));
});

// Someone who has shared before: bring their tree up to date, and say if it grew.
if (store.code()) refreshTree(); else announceLeaves();

// Offline use and home-screen install. Skipped where service workers are unavailable.
try { navigator.serviceWorker?.register(new URL('../sw.js', import.meta.url)).catch(() => {}); } catch { /* refused in some embedded browsers */ }
