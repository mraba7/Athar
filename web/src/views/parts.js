// HTML snippets shared by the views. Every string that came from data goes through esc().
import { ar, pad, esc } from '../util.js';
import { isQ, srcLabel, ayahRef, timeBadge } from '../seeds.js';
import { linkOf, waHref } from '../share.js';

export const CATS = [
  { k: 'دعاء', label: 'أدعية', c: '--c-dua' },
  { k: 'ذكر', label: 'أذكار', c: '--c-dhikr' },
  { k: 'سنة', label: 'سنن', c: '--c-sunnah' },
  { k: 'خلق', label: 'أخلاق', c: '--c-khuluq' },
  { k: 'آية', label: 'آيات', c: '--c-ayah' },
];
export const catOf = k => CATS.find(c => c.k === k);

export const ICON_MARK = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 30V15" stroke="var(--bark)" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M16 17C7 17 4 11 4 5c8 0 12 4 12 12z" fill="var(--leaf)"/><path d="M16 21c7 0 11-4 11-10-7 0-11 4-11 10z" fill="var(--leaf-2)"/></svg>';
export const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.300l2.700 2.700 5.300-5.600"/></svg>';
export const ICON_DONE = '<svg viewBox="0 0 80 80" fill="none" aria-hidden="true"><circle cx="40" cy="40" r="32" stroke="var(--leaf)" stroke-width="4"/><path d="M26 41l10 10 19-21" stroke="var(--leaf)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ICON_SPROUT = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 74V40" stroke="var(--bark)" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M40 44C20 44 12 30 12 16c20 0 28 10 28 28z" fill="var(--leaf)"/><path d="M40 54c16 0 24-10 24-24-16 0-24 10-24 24z" fill="var(--gold)"/><path d="M22 74h36" stroke="var(--bark)" stroke-width="4" stroke-linecap="round"/></svg>';

export const stamp = s => `<span class="stamp ${isQ(s) ? 'q' : ''}">${isQ(s) ? esc(s.sura) + ' ' + ar(s.ayah) : esc(s.src)}</span>`;

/** The seed's text as shown on a page: ayah in ornate brackets, hadith as is. */
export const matn = (s, cls = '') => `<p class="matn ${isQ(s) ? 'q' : ''} ${cls}">${isQ(s) ? '﴿' + esc(s.text) + '﴾' : esc(s.text)}</p>`;

export const sourceLine = s => (isQ(s) ? ayahRef(s) : `${esc(s.nar)} · ${esc(srcLabel(s))}`);

export function textBlock(s, small = false) {
  return (s.pre ? `<p class="pre">${esc(s.pre)}</p>` : '') + matn(s, small ? 'sm' : '') + `<p class="nar">${sourceLine(s)}</p>`;
}

/** One library card. `badge` overrides the seed's own time label. */
export function packet(seeds, i, did, badge) {
  const s = seeds[i], c = catOf(s.cat), b = badge ?? timeBadge(s);
  return `<button type="button" class="packet ${did ? 'did' : ''}" data-seed="${i}" style="--c:var(${c.c})">
    <span class="meta"><span class="cat">${c.k}</span>${did ? '<span class="did-mark">عملت بها اليوم</span>' : `<span>${pad(i + 1)}</span>`}</span>
    <h3>${esc(s.title)}</h3>
    <span class="foot">${stamp(s)}${b ? `<span class="badge">${esc(b)}</span>` : ''}</span>
  </button>`;
}

/** The always-visible sending row. */
export function sendRow(seeds, i) {
  return `<div class="send"><span>أرسلها:</span>
    <a class="pill" data-wa="${i}" href="${waHref(seeds[i], linkOf(i))}" target="_blank" rel="noopener">واتساب</a>
    <button type="button" class="pill" data-send="snap" data-i="${i}">سناب</button>
    <button type="button" class="pill" data-send="copy" data-i="${i}">نسخ الرابط</button>
    <button type="button" class="pill more" data-send="more" data-i="${i}">المزيد</button></div>`;
}

/** Copy text and flash the button's label; says so plainly when the browser refuses. */
export function copyText(text, btn, done = 'تم النسخ') {
  const flash = label => { const t = btn.textContent; btn.textContent = label; setTimeout(() => { btn.textContent = t; }, 1600); };
  try { navigator.clipboard.writeText(text).then(() => flash(done), () => flash('انسخه يدوياً')); } catch { flash('انسخه يدوياً'); }
}
