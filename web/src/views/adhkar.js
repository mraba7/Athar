// The adhkar: four buttons on the home page, and «وضع التركيز» — a quiet full screen with one
// dhikr at a time, its source and grade. A tap anywhere counts: the words fill with colour, the
// edge of the screen fills like a ring, and a swipe moves between adhkar.
import { tr, isEn } from '../i18n.js';
import { ar, esc } from '../util.js';
import { ADHKAR_KEYS, adhkarNow, createAdhkarStore, tapStep } from '../adhkar.js';
import { trBlock, copyText } from './parts.js';
import { shareLink, SITE } from '../share.js';

let LISTS = null;                         // web/data/adhkar.json, once loaded
export const setAdhkar = x => { LISTS = Array.isArray(x) ? x : null; };
export const adhkarReady = () => !!LISTS;
const listOf = k => LISTS?.find(c => c.k === k);
let store = null;
const st = () => (store ??= createAdhkarStore());

const times = n => (isEn() ? (n === 1 ? 'Once' : `${n} times`)
  : n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : n <= 10 ? `${ar(n)} مرات` : `${ar(n)} مرة`);
const AYAH = n => `﴿${ar(n)}﴾`;

/** The four buttons under the prayer times; the one for this moment is marked «الآن». */
export function renderAdhkarStrip(root, deps) {
  const box = root.querySelector('#adhkar'); if (!box) return;
  if (!LISTS) { box.innerHTML = ''; return; }
  const date = deps.now(), now = adhkarNow(deps.place, date).k;
  box.innerHTML = `<section class="adh-strip" aria-labelledby="adh-h"><h2 class="lbl" id="adh-h">${tr('الأذكار', 'Adhkar')}</h2><div class="adh-row">${ADHKAR_KEYS.map(k => {
    const c = listOf(k), p = st().get(k, deps.place, date), all = c.items.length, did = Math.min(p.i, all);
    const sub = did >= all ? tr('تمّت ✓', 'Done ✓') : k === now && !did ? tr('الآن', 'Now') : `${ar(did)} ${tr('من', 'of')} ${ar(all)}`;
    return `<a class="adh-b ${k === now ? 'now' : ''} ${did >= all ? 'done' : ''}" href="#adhkar/${k}"${k === now ? ' aria-current="time"' : ''}>${esc(isEn() ? c.shortEn : c.short)}<i>${sub}</i></a>`;
  }).join('')}</div></section>`;
}

const words = t => String(t).split(/\s+/).filter(Boolean);
const wordSpans = t => words(t).map(w => `<span class="w">${esc(w)}</span>`).join(' ');

function itemHtml(it) {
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
  return how + body + `<p class="fx-src">${esc(src)} · <b>${esc(grade)}</b>${link}</p>`;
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
  if (num && want > 1) { num.textContent = ar(n); num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop'); }
  el.querySelector('#adh-tap')?.setAttribute('aria-label', want === 1 ? tr('قلتها، التالي', 'Said it, next') : `${ar(n)} ${tr('من', 'of')} ${ar(want)}`);
}

/** The ring around the screen follows the screen's own size. */
function sizeRing(el) {
  const svg = el.querySelector('.fx-ring'); if (!svg) return;
  const r = svg.getBoundingClientRect();
  svg.querySelectorAll('rect').forEach(x => { x.setAttribute('width', Math.max(0, r.width - 4)); x.setAttribute('height', Math.max(0, r.height - 4)); });
}

/** «وضع التركيز» for one list. `enter` slides the dhikr in. */
export function renderAdhkar(el, deps, k, enter = false) {
  document.body.classList.add('fx-open');
  const c = listOf(k), close = `<button type="button" class="fx-x" data-adh-close aria-label="${tr('إغلاق', 'Close')}">✕</button>`;
  if (!c) { el.innerHTML = `<div class="fx">${close}<p class="fx-src">${tr('جارٍ التحميل…', 'Loading…')}</p></div>`; return; }
  const date = deps.now(), p = st().get(k, deps.place, date), all = c.items.length, title = esc(isEn() ? c.titleEn : c.title);
  if (p.i >= all) {
    const others = ADHKAR_KEYS.filter(x => x !== k).map(x => `<a class="chip" href="#adhkar/${x}">${esc(isEn() ? listOf(x).shortEn : listOf(x).short)}</a>`).join('');
    el.innerHTML = `<div class="fx fx-done" role="dialog" aria-modal="true" aria-label="${title}">${close}
      <span class="adh-tick" aria-hidden="true">✓</span><h1>${isEn() ? `${title}: done` : `تمّت ${title}`}</h1><p>${tr('تقبّل الله منك.', 'May Allah accept it from you.')}</p>
      <button type="button" class="btn" data-adh-share>${tr('أرسلها لغيرك', 'Send it to someone')}</button>
      <button type="button" class="linkish" data-adh-again>${tr('ابدأ من جديد', 'Start again')}</button>
      <div class="chips fx-others">${others}</div></div>`;
    return;
  }
  const it = c.items[p.i], want = it.n;
  const segs = c.items.map((_, j) => `<i class="${j === p.i ? 'cur' : ''}"><b style="width:${j < p.i ? 100 : 0}%"></b></i>`).join('');
  const dots = want > 1 && want <= 10 ? `<span class="fx-dots" aria-hidden="true">${Array.from({ length: want }, () => '<i></i>').join('')}</span>` : '';
  el.innerHTML = `<div class="fx" role="dialog" aria-modal="true" aria-label="${title}">
    <svg class="fx-ring" aria-hidden="true"><rect class="bg" x="2" y="2" rx="30" pathLength="100"/><rect class="fg" x="2" y="2" rx="30" pathLength="100"/></svg>
    <div class="fx-segs" aria-hidden="true">${segs}</div>
    <div class="fx-head">${close}<span><b>${title}</b> · ${ar(p.i + 1)} ${tr('من', 'of')} ${ar(all)}</span></div>
    <div class="fx-text ${enter ? 'in' : ''}">${itemHtml(it)}</div>
    <button type="button" class="fx-count" id="adh-tap">
      ${want === 1 ? `<span class="fx-one">${tr('اضغط في أي مكان إذا قلتها', 'Tap anywhere once said')}</span>` : `<b id="adh-n">${ar(p.n)}</b><span class="fx-of">${tr('من', 'of')} ${times(want)}</span>${dots}`}</button>
    <div class="fx-nav"><button type="button" class="linkish" data-adh-prev ${p.i ? '' : 'hidden'}>${isEn() ? '← Back' : 'السابق →'}</button>
      <span>${tr('اضغط في أي مكان · اسحب للتنقّل', 'Tap anywhere · swipe to move')}</span>
      <button type="button" class="linkish" data-adh-skip>${isEn() ? 'Next →' : '← التالي'}</button></div>
  </div><div class="fx-flash" aria-hidden="true"></div>`;
  sizeRing(el); paint(el, p.n, want);
  el.querySelector('#adh-n')?.classList.remove('pop');
  if (enter) requestAnimationFrame(() => requestAnimationFrame(() => el.querySelector('.fx-text')?.classList.remove('in')));
}

/** Leaving the adhkar: the page behind can scroll again. */
export const closeAdhkar = () => document.body.classList.remove('fx-open');

/** Taps anywhere count, except on links and buttons; a swipe moves between adhkar. */
export function bindAdhkar(el, deps, current, rerender) {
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
    setTimeout(() => { busy = false; go(k, s.i, s.n, true); }, 360);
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
      const url = `https://${SITE}/#adhkar/${k}`;
      return void shareLink({ title: isEn() ? c.titleEn : c.title, text: tr(`${c.title} مع عدّاد 🌱`, `${c.titleEn} with a counter 🌱`), url }, navigator, u => copyText(u, sh, tr('نُسخ الرابط', 'Link copied')));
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
