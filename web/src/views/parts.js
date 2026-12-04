// HTML snippets shared by the views. Every string that came from data goes through esc().
import { ar, pad, esc } from '../util.js';
import { isQ, srcLabel, ayahRef, timeBadge } from '../seeds.js';
import { linkOf, waHref } from '../share.js';
import { tr, isEn } from '../i18n.js';

export const CATS = [
  { k: 'دعاء', label: tr('أدعية', 'Duas'), one: tr('دعاء', 'Dua'), c: '--c-dua' },
  { k: 'ذكر', label: tr('أذكار', 'Dhikr'), one: tr('ذكر', 'Dhikr'), c: '--c-dhikr' },
  { k: 'سنة', label: tr('سنن', 'Sunnahs'), one: tr('سنة', 'Sunnah'), c: '--c-sunnah' },
  { k: 'خلق', label: tr('أخلاق', 'Character'), one: tr('خلق', 'Character'), c: '--c-khuluq' },
  { k: 'آية', label: tr('آيات', 'Verses'), one: tr('آية', 'Verse'), c: '--c-ayah' },
];
export const catOf = k => CATS.find(c => c.k === k);

export const ICON_MARK = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 30V15" stroke="var(--bark)" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M16 17C7 17 4 11 4 5c8 0 12 4 12 12z" fill="var(--leaf)"/><path d="M16 21c7 0 11-4 11-10-7 0-11 4-11 10z" fill="var(--leaf-2)"/></svg>';
export const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.300l2.700 2.700 5.300-5.600"/></svg>';
export const ICON_DONE = '<svg viewBox="0 0 80 80" fill="none" aria-hidden="true"><circle cx="40" cy="40" r="32" stroke="var(--leaf)" stroke-width="4"/><path d="M26 41l10 10 19-21" stroke="var(--leaf)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ICON_SPROUT = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 74V40" stroke="var(--bark)" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M40 44C20 44 12 30 12 16c20 0 28 10 28 28z" fill="var(--leaf)"/><path d="M40 54c16 0 24-10 24-24-16 0-24 10-24 24z" fill="var(--gold)"/><path d="M22 74h36" stroke="var(--bark)" stroke-width="4" stroke-linecap="round"/></svg>';

export const ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/></svg>';
export const ICON_MIC = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.900V21h2v-2.100A7 7 0 0 0 19 12z"/></svg>';
export const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
export const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

export const stamp = s => `<span class="stamp ${isQ(s) ? 'q' : ''}">${isQ(s) ? esc(s.sura) + ' ' + ar(s.ayah) : esc(s.en?.srcShort ?? s.src)}</span>`;

/**
 * The seed's text as shown on a page: ayah in ornate brackets, hadith as is. Words that have
 * a sourced meaning (meanings.json, keyed by the seed's ref) become buttons that explain them.
 */
let MEANINGS = null;
/** Sourced word meanings, loaded once at start: { ref: [{ w, m, src }] }. */
export const setMeanings = m => { MEANINGS = m; };
export const meaningOf = (ref, k) => MEANINGS?.[ref]?.[k] ?? null;

export function matn(s, cls = '', meanings = MEANINGS) {
  let body = isQ(s) ? '﴿' + esc(s.text) + '﴾' : esc(s.text);
  (meanings?.[s.ref] ?? []).forEach((m, k) => {
    const w = esc(m.w), at = body.indexOf(w);
    if (at >= 0) body = body.slice(0, at) + `<button type="button" class="g" data-ref="${esc(s.ref)}" data-g="${k}">${w}</button>` + body.slice(at + w.length);
  });
  const arAttr = isEn() ? ' lang="ar" dir="rtl"' : '';
  return `<p class="matn ${isQ(s) ? 'q' : ''} ${cls}"${arAttr}>${body}</p>` + (isEn() && s.en?.tr ? trBlock(s.en.tr, s.en.trBy) : '');
}
/** A published English translation under the Arabic, with whose translation it is. */
export const trBlock = (text, by) => `<p class="tr" lang="en" dir="ltr">${esc(text)}<span class="tr-by">— ${esc(by)}</span></p>`;

export const sourceLine = s => (isQ(s) ? ayahRef(s) : `${esc(s.nar)} · ${esc(srcLabel(s))}`);

export function textBlock(s, small = false) {
  return (s.pre ? `<p class="pre">${esc(s.pre)}</p>` : '') + matn(s, small ? 'sm' : '') + `<p class="nar">${sourceLine(s)}</p>`;
}

/** One library card. `badge` overrides the seed's own time label. */
export function packet(seeds, i, did, badge) {
  const s = seeds[i], c = catOf(s.cat), b = badge ?? timeBadge(s);
  return `<button type="button" class="packet ${did ? 'did' : ''}" data-seed="${i}" style="--c:var(${c.c})">
    <span class="meta"><span class="cat">${c.one}</span>${did ? `<span class="did-mark">${tr('عملت بها اليوم', 'Done today')}</span>` : `<span>${pad(i + 1)}</span>`}</span>
    <h3>${esc(s.title)}</h3>
    <span class="foot">${stamp(s)}${b ? `<span class="badge">${esc(b)}</span>` : ''}</span>
  </button>`;
}

/** The always-visible sending row. */
export function sendRow(seeds, i, voice = false) {
  return `<div class="send"><span>${tr('أرسلها:', 'Send it:')}</span>
    <a class="pill" data-wa="${i}" href="${waHref(seeds[i], linkOf(i))}" target="_blank" rel="noopener">${tr('واتساب', 'WhatsApp')}</a>
    ${voice ? `<button type="button" class="pill" data-send="voice" data-i="${i}">${ICON_MIC}${tr('صوتية', 'Voice')}</button>` : ''}
    <button type="button" class="pill" data-send="snap" data-i="${i}">${tr('سناب', 'Snapchat')}</button>
    <button type="button" class="pill" data-send="copy" data-i="${i}">${tr('نسخ الرابط', 'Copy link')}</button>
    <button type="button" class="pill more" data-send="more" data-i="${i}">${tr('المزيد', 'More')}</button></div>`;
}

/** Copy text and flash the button's label; says so plainly when the browser refuses. */
export function copyText(text, btn, done = tr('تم النسخ', 'Copied')) {
  const flash = label => { const t = btn.textContent; btn.textContent = label; setTimeout(() => { btn.textContent = t; }, 1600); };
  try { navigator.clipboard.writeText(text).then(() => flash(done), () => flash(tr('انسخه يدوياً', 'Copy it by hand'))); } catch { flash(tr('انسخه يدوياً', 'Copy it by hand')); }
}
