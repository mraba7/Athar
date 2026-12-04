// The adhkar: four buttons on the home page, and «وضع التركيز» — a quiet full screen with one
// dhikr at a time, its source and grade. A tap anywhere counts: the words fill with colour, the
// edge of the screen fills like a ring, and a swipe moves between adhkar.
import { tr, isEn } from '../i18n.js';
import { ar, esc } from '../util.js';
import { ADHKAR_KEYS, ADHKAR_SEED, adhkarNow, createAdhkarStore, tapStep, nextAdhkar } from '../adhkar.js';
import { trBlock, copyText, ICON_WA } from './parts.js';
import { shareLink, SITE, waHref, linkOf } from '../share.js';

let LISTS = null;                         // web/data/adhkar.json, once loaded
export const setAdhkar = x => { LISTS = Array.isArray(x) ? x : null; };
export const adhkarReady = () => !!LISTS;
const listOf = k => LISTS?.find(c => c.k === k);
let store = null;
export const st = () => (store ??= createAdhkarStore());

const times = n => (isEn() ? (n === 1 ? 'Once' : `${n} times`)
  : n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : n <= 10 ? `${ar(n)} مرات` : `${ar(n)} مرة`);
const AYAH = n => `﴿${ar(n)}﴾`;

/** The four buttons under the prayer times; the one for this moment is marked «الآن». */
export function renderAdhkarStrip(root, deps) {
  const box = root.querySelector('#adhkar'); if (!box) return;
  if (!LISTS) { box.innerHTML = ''; return; }
  const date = deps.now(), now = adhkarNow(deps.place, date).k;
  box.innerHTML = `<section class="adh-strip" aria-labelledby="adh-h"><h2 class="next-h" id="adh-h">${tr('الأذكار', 'Adhkar')}</h2><div class="adh-row">${ADHKAR_KEYS.map(k => {
    const c = listOf(k), p = st().get(k, deps.place, date), all = c.items.length, did = Math.min(p.i, all);
    // Only what helps: «الآن» on this moment's list, a tick on a finished one.
    const sub = did >= all ? '✓' : k === now ? tr('الآن', 'Now') : did ? `${ar(did)}/${ar(all)}` : '';
    return `<a class="adh-b ${k === now ? 'now' : ''} ${did >= all ? 'done' : ''}" href="#adhkar/${k}"${k === now ? ' aria-current="time"' : ''}>${esc(isEn() ? c.shortEn : c.short)}${sub ? `<i>${sub}</i>` : ''}</a>`;
  }).join('')}</div></section>`;
}

const words = t => String(t).split(/\s+/).filter(Boolean);
const wordSpans = t => words(t).map(w => `<span class="w">${esc(w)}</span>`).join(' ');

function itemHtml(it, seeds) {
  const how = it.how ? `<p class="fx-how">${esc(isEn() ? it.howEn : it.how)}</p>` : '';
  const arAttr = isEn() ? ' lang="ar" dir="rtl"' : '';
  let body;
  if (it.t === 'q') {
    body = `<p class="fx-tx q"${arAttr}>${it.verses.map(v => v.basmala
      ? `<span class="fx-sura">${esc(isEn() ? 'Surah ' + v.suraEn : 'سورة ' + v.sura)}</span><span class="fx-bsm">${wordSpans(v.basmala)}</span>`
      : `${wordSpans(v.text)} <span class="ay">${AYAH(v.n)}</span> `).join('')}</p>`;
    if (isEn() && it.verses.some(v => v.tr)) body += `<div class="tr" lang="en" dir="ltr">${it.verses.filter(v => v.tr).map(v => `<p><b>${v.n}</b> ${esc(v.tr)}</p>`).join('')}<span class="tr-by">— Saheeh International, QuranEnc.com</span></div>`;
  } else {
    body = `<p class="fx-tx"${arAttr}>${wordSpans(it.text)}</p>`;
    if (isEn()) body += it.en ? `<details class="adh-en"><summary>The hadith in English</summary>${trBlock(it.en, 'HadeethEnc.com')}</details>`
      : '<p class="tr none" lang="en" dir="ltr">An English translation of this exact wording is not available yet.</p>';
  }
  const src = isEn() ? (it.srcEn || it.src) : it.src, grade = isEn() ? (it.gradeEn || it.grade) : it.grade;
  const link = it.enc ? ` · <a class="src-link" href="https://hadeethenc.com/${isEn() ? 'en' : 'ar'}/browse/hadith/${it.enc}" target="_blank" rel="noopener">${tr('المصدر', 'Source')}</a>` : '';
  // The same words are a seed in the library: send that seed, and whoever acts on it grows a leaf.
  const sd = it.seed && seeds?.[it.seed - 1];
  const seedLink = sd ? `<a class="fx-seed" data-wa="${it.seed - 1}" href="${waHref(sd, linkOf(it.seed - 1))}" target="_blank" rel="noopener">${ICON_WA}<span>${tr('بذرة', 'Seed')} · <b>${tr('أرسلها', 'Send')}</b></span></a>` : '';
  return { html: how + body + `<p class="fx-src">${esc(src)} · <b>${esc(grade)}</b>${link}</p>`, seedLink };
}

/** Colour the first part of the words, the ring, the dots and the number for count n of want. */
function paint(el, n, want) {
  const p = want === 1 ? 0 : n / want;
  const ws = el.querySelectorAll('.fx-text .w'), on = Math.round(p * ws.length);
  ws.forEach((w, k) => w.classList.toggle('on', k < on));
  el.querySelector('.fx-ring .fg')?.style.setProperty('stroke-dasharray', `${(p * 100).toFixed(2)} 100`);
  const seg = el.querySelector('.fx-segs .cur b'); if (seg) seg.style.width = `${p * 100}%`;
  el.querySelectorAll('.fx-dots i').forEach((d, k) => d.classList.toggle('on', k < n));
  const num = el.querySelector('#adh-n');
  if (num && want > 1 && n > 0) { num.textContent = ar(n); num.classList.remove('start', 'pop'); void num.offsetWidth; num.classList.add('pop'); }
  el.querySelector('#adh-tap')?.setAttribute('aria-label', want === 1 ? tr('قلتها، التالي', 'Said it, next') : `${ar(n)} ${tr('من', 'of')} ${ar(want)}`);
}

/** The ring around the screen follows the screen's own size. */
function sizeRing(el) {
  const svg = el.querySelector('.fx-ring'); if (!svg) return;
  const r = svg.getBoundingClientRect();
  svg.querySelectorAll('rect').forEach(x => { x.setAttribute('width', Math.max(0, r.width - 4)); x.setAttribute('height', Math.max(0, r.height - 4)); });
}

const WEEK_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'], WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const clockOf = (d, tz) => { try { return new Intl.DateTimeFormat(isEn() ? 'en-GB' : 'ar-SA', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(d); } catch { return ''; } };
const SPROUT = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="halo" cx="50" cy="50" r="44"/><circle class="ring" cx="50" cy="50" r="46" pathLength="100"/>
  <path class="stem" d="M50 76V46"/><path class="l1" d="M50 52C35 52 30 42 30 32c13 0 20 7 20 20z"/><path class="l2" d="M50 58c12 0 19-7 19-17-12 0-19 7-19 17z"/></svg>`;

/** The screen once a list is done: a sprout, its virtue from the hadith, my days, what comes next. */
function doneHtml(c, deps, date, close, title) {
  const f = c.fadl, wk = st().week(c.k, date), rem = st().rem();
  const virtue = f ? `<section class="dn-fadl"><p class="lbl">${tr('من فضلها', 'Its virtue')}</p>
    <q lang="ar" dir="rtl">${esc(f.text)}</q>
    <p class="dn-s">${esc(isEn() ? f.aboutEn : f.about)} · ${esc(isEn() ? (f.srcEn || f.src) : f.src)} · <b>${esc(isEn() ? (f.gradeEn || f.grade) : f.grade)}</b></p></section>` : '';
  const run = wk.run, runTxt = run <= 1 ? '' : isEn() ? `${run} days in a row` : run === 2 ? 'يومين متتاليين' : run <= 10 ? `${ar(run)} أيام متتالية` : `${ar(run)} يومًا متتاليًا`;
  const streak = `<section class="dn-streak"><p class="dn-st">${runTxt ? `${tr('أتممت', 'Done')} ${esc(isEn() ? c.titleEn.toLowerCase() : c.title)} <span>${runTxt}</span>` : tr('بداية جميلة، ونلقاك غدًا.', 'A good start. See you tomorrow.')}</p>
    <div class="dn-week" aria-label="${tr('آخر سبعة أيام', 'The last seven days')}">${wk.days.map((d, j) => `<i class="${d.on ? 'on' : ''} ${j === 6 ? 'tdy' : ''}">${(isEn() ? WEEK_EN : WEEK_AR)[d.date.getDay()]}</i>`).join('')}</div>
    <p class="dn-priv">${tr('تُحفظ في جوالك فقط، ولا يراها غيرك.', 'Kept on your phone only. Nobody else sees it.')}</p></section>`;
  const nx = c.k === 'prayer' ? null : nextAdhkar(c.k, deps.place, date, rem);
  const nl = nx && listOf(nx.k);
  const icon = nx?.k === 'morning' ? '☀' : '☾';
  const next = nl ? `<section class="dn-next"><span class="dn-moon ${nx.k}" aria-hidden="true">${icon}</span><div class="dt"><small>${tr('التالي', 'Next')}</small><b>${esc(isEn() ? nl.titleEn : nl.title)}</b><span>${clockOf(nx.at, deps.place?.tz)}${rem[nx.k]?.on && rem[nx.k].at !== 'auto' ? '' : ` ${tr('تقريبًا', 'or so')}`}</span></div>
    <button type="button" class="dn-bell" data-adh-rem aria-pressed="${!!rem[nx.k]?.on}">${rem[nx.k]?.on ? tr('مفعّل ✓', 'On ✓') : tr('ذكّرني', 'Remind me')}</button></section>` : '';
  return `<div class="fx dn" role="dialog" aria-modal="true" aria-label="${title}">${close}
    <div class="dn-hero">${SPROUT}</div>
    <h1>${isEn() ? `${title}: done` : `تمّت ${title}`}</h1><p class="dn-sub">${tr('تقبّل الله منك.', 'May Allah accept it from you.')}</p>
    ${virtue}${streak}${next}
    <section class="dn-share"><div class="send"><a class="pill big wa" data-adh-wa href="https://wa.me/" target="_blank" rel="noopener">${ICON_WA}${tr('أرسلها بالواتساب', 'Send on WhatsApp')}</a>
      <button type="button" class="pill big more" data-adh-share>${tr('طرق أخرى', 'Other ways')}</button></div><p>${tr('إذا أتمّها أحد عن طريقك، نبتت ورقة في شجرتك.', 'If someone finishes it through you, a leaf grows on your tree.')}</p></section>
    <button type="button" class="linkish dn-again" data-adh-again>${tr('ابدأ من جديد', 'Start again')}</button></div>`;
}

/** «وضع التركيز» for one list. `enter` slides the dhikr in. */
export function renderAdhkar(el, deps, k, enter = false) {
  document.body.classList.add('fx-open');
  // A real dialog: the page behind it can be neither tabbed to nor read.
  for (const x of document.querySelectorAll('.bar, footer, nav.bottom, #toast, #v-now, #v-lib, #v-tree')) x.inert = true;
  const c = listOf(k), close = `<button type="button" class="fx-x" data-adh-close aria-label="${tr('إغلاق', 'Close')}">✕</button>`;
  if (!c) { el.innerHTML = `<div class="fx">${close}<p class="fx-src">${tr('جارٍ التحميل…', 'Loading…')}</p></div>`; return; }
  const date = deps.now(), p = st().get(k, deps.place, date), all = c.items.length, title = esc(isEn() ? c.titleEn : c.title);
  if (p.i >= all) { el.innerHTML = doneHtml(c, deps, date, close, title); return; }
  const it = c.items[p.i], want = it.n, ih = itemHtml(it, deps.seeds);
  const segs = c.items.map((_, j) => `<i class="${j === p.i ? 'cur' : ''}"><b style="width:${j < p.i ? 100 : 0}%"></b></i>`).join('');
  const dots = want > 1 && want <= 10 ? `<span class="fx-dots" aria-hidden="true">${Array.from({ length: want }, () => '<i></i>').join('')}</span>` : '';
  el.innerHTML = `<div class="fx" role="dialog" aria-modal="true" aria-label="${title}">
    <svg class="fx-ring" aria-hidden="true"><rect class="bg" x="2" y="2" rx="30" pathLength="100"/><rect class="fg" x="2" y="2" rx="30" pathLength="100"/></svg>
    <div class="fx-segs" aria-hidden="true">${segs}</div>
    <div class="fx-head">${close}<span><b>${title}</b> · ${ar(p.i + 1)} ${tr('من', 'of')} ${ar(all)}</span>${ih.seedLink}</div>
    <div class="fx-text ${enter ? 'in' : ''}">${ih.html}</div>
    <button type="button" class="fx-count" id="adh-tap">
      ${want === 1 ? `<span class="fx-one">${tr('اضغط في أي مكان إذا قلتها', 'Tap anywhere once said')}</span>` : `<b id="adh-n" class="${p.n ? '' : 'start'}">${p.n ? ar(p.n) : tr('ابدأ', 'Start')}</b><span class="fx-of">${tr('من', 'of')} ${times(want)}</span>${dots}`}</button>
    <div class="fx-nav"><button type="button" class="linkish" data-adh-prev ${p.i ? '' : 'hidden'}>${isEn() ? '← Back' : 'السابق →'}</button>
      <span>${want === 1 ? tr('اسحب للتنقّل', 'Swipe to move') : tr('اضغط في أي مكان للعدّ · اسحب للتنقّل', 'Tap anywhere to count · swipe to move')}</span>
      <button type="button" class="linkish" data-adh-skip>${isEn() ? 'Next →' : '← التالي'}</button></div>
  </div><p class="sr-only" id="fx-live" aria-live="polite"></p><div class="fx-flash" aria-hidden="true"></div>`;
  sizeRing(el); paint(el, p.n, want);
  // Keyboards and screen readers stay on the counter, and hear which dhikr this is.
  const live = el.querySelector('#fx-live');
  if (live) live.textContent = `${tr('الذكر', 'Dhikr')} ${p.i + 1} ${tr('من', 'of')} ${all}: ${(it.text || it.verses.filter(v => v.text).map(v => v.text).join(' ')).split(/\s+/).slice(0, 8).join(' ')}…`;
  const tap = el.querySelector('#adh-tap');
  if (tap && (document.activeElement === document.body || el.contains(document.activeElement) || !document.activeElement)) tap.focus({ preventScroll: true });
  el.querySelector('#adh-n')?.classList.remove('pop');
  if (enter) requestAnimationFrame(() => requestAnimationFrame(() => el.querySelector('.fx-text')?.classList.remove('in')));
}

/** Leaving the adhkar: the page behind can scroll again. */
export const closeAdhkar = () => {
  document.body.classList.remove('fx-open');
  for (const x of document.querySelectorAll('[inert]')) x.inert = false;
};

/** Taps anywhere count, except on links and buttons; a swipe moves between adhkar. */
export function bindAdhkar(el, deps, current, rerender, openRem) {
  let busy = false, sx = null, sy = null;
  const now = () => deps.now();
  const go = (k, i, n, enter) => { st().set(k, i, n, deps.place, now()); rerender(enter); };
  const move = d => {
    const k = current(), c = listOf(k); if (!c || busy) return;
    const p = st().get(k, deps.place, now()), i = Math.min(Math.max(0, p.i + d), c.items.length);
    if (i !== p.i) go(k, i, 0, true);
  };
  const tap = () => {
    const k = current(), c = listOf(k); if (!c || busy) return;
    const p = st().get(k, deps.place, now()); if (p.i >= c.items.length) return;
    const s = tapStep(c.items, p.i, p.n), want = c.items[p.i].n;
    if (s.step === 'count') { st().set(k, s.i, s.n, deps.place, now()); return paint(el, s.n, want); }
    // Complete: fill everything, flash, a short buzz, then the next dhikr slides in.
    busy = true;
    paint(el, want, want);
    el.querySelectorAll('.fx-text .w').forEach(w => w.classList.add('on'));
    try { navigator.vibrate?.(40); } catch { /* not on this phone */ }
    const fl = el.querySelector('.fx-flash'); fl?.classList.add('on');
    el.querySelector('.fx-text')?.classList.add('out');
    // Saying a dhikr that is a library seed is acting on that seed: it counts, and shows as done.
    const sd = c.items[p.i].seed;
    if (sd && deps.seeds[sd - 1] && !deps.store.doneToday().has(sd - 1)) {
      deps.store.markDone(sd - 1); deps.backend.mark(sd, 1); deps.backend.act(sd, 1);
    }
    if (s.step === 'done') {
      if (st().markDone(k, now())) deps.store.addDeed();   // a whole list: one more root for my tree
      if (deps.store.received()[ADHKAR_SEED[k]] != null) deps.backend.mark(ADHKAR_SEED[k], 1);   // it reached me by a link
    }
    setTimeout(() => { busy = false; go(k, s.i, s.n, true); }, s.step === 'done' ? 520 : 360);
  };
  el.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  el.addEventListener('click', e => {
    const k = current(), c = listOf(k); if (!c) return;
    if (e.target.closest('[data-adh-close]')) { closeAdhkar(); return void (location.hash = 'seeds'); }
    if (e.target.closest('[data-adh-again]')) return go(k, 0, 0, true);
    if (e.target.closest('[data-adh-skip]')) return move(1);
    if (e.target.closest('[data-adh-prev]')) return move(-1);
    const sh = e.target.closest('[data-adh-share]');
    if (sh) {
      // With my code, so whoever finishes it through me becomes a leaf on my tree.
      sh.disabled = true;
      return void deps.backend.code().then(code => {
        sh.disabled = false;
        const url = `https://${SITE}/${code ? `?c=${encodeURIComponent(code)}` : ''}#adhkar/${k}`;
        return shareLink({ title: isEn() ? c.titleEn : c.title, text: tr(`${c.title} مع عدّاد 🌱`, `${c.titleEn} with a counter 🌱`), url }, navigator, u => copyText(u, sh, tr('نُسخ الرابط', 'Link copied')));
      });
    }
    if (e.target.closest('[data-adh-rem]')) return void openRem?.();
    const wa = e.target.closest('[data-adh-wa]');
    if (wa) {
      // The link carries my code, so whoever finishes it through me becomes a leaf on my tree.
      e.preventDefault();
      return void deps.backend.code().then(code => {
        const url = `https://${SITE}/${code ? `?c=${encodeURIComponent(code)}` : ''}#adhkar/${k}`;
        const text = isEn() ? `${c.titleEn} with a counter 🌱\nTap to begin:\n${url}` : `${c.title} مع عدّاد 🌱\nاضغط وابدأ:\n${url}`;
        const href = `https://wa.me/?text=${encodeURIComponent(text)}`, w = window.open(href, '_blank');
        if (w) w.opener = null; else location.href = href;
      });
    }
    // A swipe is not a tap. In Arabic the next dhikr comes from the left, in English from the right.
    if (sx != null && Math.abs(e.clientX - sx) > 60 && Math.abs(e.clientX - sx) > Math.abs(e.clientY - sy)) {
      const d = e.clientX - sx > 0 ? 1 : -1; sx = null; return move(isEn() ? -d : d);
    }
    if (sy != null && Math.abs(e.clientY - sy) > 12) { sx = sy = null; return; }   // scrolling the text
    sx = sy = null;
    if (e.target.closest('#adh-tap')) return tap();
    if (e.target.closest('a, button, summary, details, input')) return;
    tap();
  });
  document.addEventListener('keydown', e => {
    if (el.hidden || !current()) return;
    if (e.key === 'Escape') { closeAdhkar(); location.hash = 'seeds'; }
    else if (e.key === 'ArrowLeft') move(isEn() ? -1 : 1);
    else if (e.key === 'ArrowRight') move(isEn() ? 1 : -1);
  });
  addEventListener('resize', () => { if (!el.hidden) sizeRing(el); });
}
