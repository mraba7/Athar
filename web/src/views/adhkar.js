// The adhkar: four buttons on the home page, and their page — one dhikr at a time with its
// source and grade, said with a counter (tap the circle or anywhere on the page).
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
const LONG = 100;                           // letters (diacritics aside): longer texts get the small counter at the bottom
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

function itemHtml(it) {
  const how = it.how ? `<p class="adh-how">${esc(isEn() ? it.howEn : it.how)}</p>` : '';
  const arAttr = isEn() ? ' lang="ar" dir="rtl"' : '';
  let body;
  if (it.t === 'q') {
    body = `<div class="matn q adh-q"${arAttr}>${it.verses.map(v => v.basmala
      ? `<span class="adh-sura">${esc(isEn() ? 'Surah ' + v.suraEn : 'سورة ' + v.sura)}</span><span class="adh-bsm">${esc(v.basmala)}</span>`
      : `${esc(v.text)} <span class="ay">${AYAH(v.n)}</span> `).join('')}</div>`;
    if (isEn() && it.verses.some(v => v.tr)) body += `<div class="tr" lang="en" dir="ltr">${it.verses.filter(v => v.tr).map(v => `<p><b>${v.n}</b> ${esc(v.tr)}</p>`).join('')}<span class="tr-by">— Saheeh International, QuranEnc.com</span></div>`;
  } else {
    body = `<p class="matn adh-t"${arAttr}>${esc(it.text)}</p>`;
    if (isEn()) body += it.en ? `<details class="adh-en"><summary>The hadith in English</summary>${trBlock(it.en, 'HadeethEnc.com')}</details>`
      : '<p class="tr none" lang="en" dir="ltr">An English translation of this exact wording is not available yet.</p>';
  }
  const src = isEn() ? (it.srcEn || it.src) : it.src, grade = isEn() ? (it.gradeEn || it.grade) : it.grade;
  const link = it.enc ? ` · <a class="src-link" href="https://hadeethenc.com/${isEn() ? 'en' : 'ar'}/browse/hadith/${it.enc}" target="_blank" rel="noopener">${tr('المصدر', 'Source')}</a>` : '';
  return how + body + `<p class="nar adh-src">${esc(src)} · <b>${esc(grade)}</b>${link}</p>`;
}

/** The page of one list. */
export function renderAdhkar(el, deps, k) {
  const c = listOf(k);
  if (!c) { el.innerHTML = `<div class="col adh-page"><p class="nar">${tr('جارٍ التحميل…', 'Loading…')}</p></div>`; return; }
  const date = deps.now(), p = st().get(k, deps.place, date), all = c.items.length;
  const cats = `<nav class="chips adh-cats" aria-label="${tr('الأذكار', 'Adhkar')}">${ADHKAR_KEYS.map(x =>
    `<a class="chip" href="#adhkar/${x}"${x === k ? ' aria-current="page"' : ''}>${esc(isEn() ? listOf(x).shortEn : listOf(x).short)}</a>`).join('')}</nav>`;
  const head = `<div class="adh-top"><a class="aa adh-back" href="#" data-go="seeds" aria-label="${tr('رجوع', 'Back')}">${isEn() ? '←' : '→'}</a><h1>${esc(isEn() ? c.titleEn : c.title)}</h1></div>` + cats;
  if (p.i >= all) {
    el.innerHTML = `<div class="col adh-page">${head}<div class="adh-done"><span class="adh-tick" aria-hidden="true">✓</span>
      <h2>${isEn() ? `${esc(c.titleEn)}: done` : `تمّت ${esc(c.title)}`}</h2><p>${tr('تقبّل الله منك.', 'May Allah accept it from you.')}</p>
      <button type="button" class="btn" data-adh-share>${tr('أرسلها لغيرك', 'Send it to someone')}</button>
      <button type="button" class="linkish" data-adh-again>${tr('ابدأ من جديد', 'Start again')}</button></div></div>`;
    return;
  }
  const it = c.items[p.i], want = it.n, pct = (p.n / want * 100).toFixed(1);
  // A long dhikr would push the circle off the screen: then a small counter stays at the bottom.
  const long = it.t === 'q' || (it.text || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').length > LONG;
  const label = want === 1 ? tr('قلتها، التالي', 'Said it, next') : tr('اضغط مع كل مرة', 'Tap each time');
  const links = `${p.i ? `<button type="button" class="linkish" data-adh-prev>${tr('السابق', 'Back')}</button>` : ''}<button type="button" class="linkish" data-adh-skip>${tr('التالي', 'Skip')}</button>${p.n ? `<button type="button" class="linkish" data-adh-zero>${tr('تصفير', 'Reset')}</button>` : ''}`;
  const big = `<button type="button" class="tapper ${want === 1 ? 'one' : ''}" id="adh-tap" style="--p:${pct}" aria-label="${label}">
      <span><b>${want === 1 ? '✓' : ar(p.n)}</b><i>${want === 1 ? tr('اضغط إذا قلتها', 'Tap when said') : `${tr('من', 'of')} ${ar(want)}`}</i></span></button>
    <p class="adh-tip">${tr('اضغط الدائرة أو أي مكان في الصفحة', 'Tap the circle or anywhere on the page')}</p>
    <div class="tap-row">${links}</div>`;
  const dock = `<div class="adh-dock"><button type="button" class="tapper sm ${want === 1 ? 'one' : ''}" id="adh-tap" style="--p:${pct}" aria-label="${label}">
      <span><b>${want === 1 ? '✓' : ar(p.n)}</b>${want > 1 ? `<i>${tr('من', 'of')} ${ar(want)}</i>` : ''}</span></button>
    <div class="adh-dock-t"><b>${want === 1 ? tr('اضغط إذا قلتها', 'Tap when said') : tr('اضغط في أي مكان', 'Tap anywhere')}</b><div class="tap-row">${links}</div></div></div>`;
  el.innerHTML = `<div class="col adh-page">${head}
    <div class="adh-prog" role="progressbar" aria-label="${tr('التقدّم', 'Progress')}" aria-valuemin="0" aria-valuemax="${all}" aria-valuenow="${p.i}"><i style="width:${(p.i / all * 100).toFixed(1)}%"></i></div>
    <p class="adh-pn" aria-live="polite"><span>${tr('الذكر', 'Dhikr')} ${ar(p.i + 1)} ${tr('من', 'of')} ${ar(all)}</span><b>${want > 1 ? `${ar(p.n)} ${tr('من', 'of')} ` : ''}${times(want)}</b></p>
    <article class="adh-card">${itemHtml(it)}</article>
    ${long ? dock : big}</div>`;
}

/** Taps anywhere on the page count, except on its links and buttons. */
export function bindAdhkar(el, deps, current, rerender) {
  let busy = false;
  const go = (k, i, n) => {
    const was = st().get(k, deps.place, deps.now()).i;
    st().set(k, i, n, deps.place, deps.now()); rerender();
    if (i !== was) window.scrollTo({ top: 0, behavior: 'smooth' });   // a new dhikr starts at the top
  };
  el.addEventListener('click', e => {
    const k = current(), c = listOf(k); if (!c) return;
    const p = st().get(k, deps.place, deps.now());
    if (e.target.closest('[data-adh-again]')) return go(k, 0, 0);
    if (e.target.closest('[data-adh-zero]')) return go(k, p.i, 0);
    if (e.target.closest('[data-adh-skip]')) return go(k, p.i + 1, 0);
    if (e.target.closest('[data-adh-prev]')) return go(k, Math.max(0, p.i - 1), 0);
    const sh = e.target.closest('[data-adh-share]');
    if (sh) {
      const url = `https://${SITE}/#adhkar/${k}`;
      return void shareLink({ title: isEn() ? c.titleEn : c.title, text: tr(`${c.title} مع عدّاد 🌱`, `${c.titleEn} with a counter 🌱`), url }, navigator, u => copyText(u, sh, tr('نُسخ الرابط', 'Link copied')));
    }
    if (e.target.closest('a, button:not(#adh-tap), summary, details, select, input')) return;
    if (busy || p.i >= c.items.length) return;
    if (getSelection?.()?.toString()) return;          // selecting text is not a tap
    const s = tapStep(c.items, p.i, p.n);
    if (s.step === 'count') return go(k, s.i, s.n);
    try { navigator.vibrate?.(35); } catch { /* not on this phone */ }
    // Show the full circle for a moment, then move on.
    busy = true;
    const tap = el.querySelector('#adh-tap');
    if (tap) { tap.style.setProperty('--p', 100); const b = tap.querySelector('b'); if (b && c.items[p.i].n > 1) b.textContent = ar(c.items[p.i].n); }
    setTimeout(() => { busy = false; go(k, s.i, s.n); }, 320);
  });
}
