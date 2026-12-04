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
export const ICON_WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.600 15.100L2 22l5-1.300A10 10 0 1 0 12 2zm0 18.200a8.200 8.200 0 0 1-4.200-1.150l-.300-.180-3 .800.800-2.900-.200-.300A8.200 8.200 0 1 1 12 20.200zm4.500-6.100c-.250-.120-1.450-.720-1.680-.800-.220-.080-.390-.120-.550.120-.160.250-.630.800-.770.960-.140.170-.280.190-.530.060a6.700 6.700 0 0 1-3.300-2.900c-.250-.430.250-.400.720-1.330.080-.170.040-.300-.020-.430-.060-.120-.550-1.330-.760-1.820-.200-.480-.400-.410-.550-.420h-.470a.900.900 0 0 0-.650.300 2.700 2.700 0 0 0-.850 2c0 1.180.860 2.330.980 2.490.120.160 1.700 2.600 4.120 3.640 1.530.660 2.130.720 2.900.600.470-.070 1.450-.590 1.650-1.170.200-.570.200-1.060.140-1.170-.060-.100-.220-.160-.470-.280z"/></svg>';
export const ICON_SNAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c3 0 5 2.200 5 5v2.500l1.800-.400c.500 0 .700.700.200 1l-2 1c.600 1.800 2 3 3.600 3.400-.300.800-1.500 1-2.600 1.200l-.300 1.300-1.900-.200c-1 .100-2 1.200-3.800 1.200s-2.800-1.100-3.800-1.200l-1.900.200-.300-1.300C4.900 17.300 3.700 17.100 3.400 16.300 5 15.900 6.400 14.700 7 12.900l-2-1c-.500-.300-.300-1 .200-1l1.800.400V8c0-2.800 2-5 5-5z"/></svg>';
export const ICON_IMG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M9 15l2-2 2 2 2-3"/></svg>';
export const ICON_LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/></svg>';
export const ICON_TG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.500 3.600 2.900 10.800c-1.300.500-1.300 1.200-.200 1.500l4.800 1.500 1.800 5.600c.200.600.400.800.800.800.400 0 .600-.200.900-.500l2.300-2.200 4.700 3.500c.900.500 1.500.200 1.700-.800l3.100-14.500c.300-1.300-.500-1.900-1.300-1.500zM9 13.500l9-5.700c.400-.300.800-.100.500.200l-7.700 6.900-.300 3.300z"/></svg>';
export const ICON_X = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.800 3h3.100l-6.800 7.800L22 21h-6.200l-4.900-6.400L5.300 21H2.200l7.300-8.300L1.900 3h6.400l4.400 5.800zm-1.100 16.200h1.700L7.400 4.700H5.600z"/></svg>';
export const ICON_PRINT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="9" rx="2"/><path d="M7 14h10v7H7z"/></svg>';
export const ICON_GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.500v2.200M12 19.300v2.200M4.600 4.600l1.600 1.600M17.800 17.800l1.600 1.600M2.500 12h2.200M19.300 12h2.200M4.600 19.400l1.600-1.600M17.800 6.200l1.600-1.600"/></svg>';
export const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
export const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

const SHORT_AR = { 'رواه البخاري': 'البخاري', 'رواه مسلم': 'مسلم' };
export const stamp = s => `<span class="stamp ${isQ(s) ? 'q' : ''}">${isQ(s) ? esc(s.sura) + ' ' + ar(s.ayah) : esc(s.en?.srcShort ?? SHORT_AR[s.src] ?? s.src)}</span>`;

/**
 * The seed's text as shown on a page: ayah in ornate brackets, hadith as is. Words that have
 * a sourced meaning (meanings.json, keyed by the seed's ref) become buttons that explain them.
 */
let MEANINGS = null;
/** Sourced word meanings, loaded once at start: { ref: [{ w, m, src }] }. */
export const setMeanings = m => { MEANINGS = m; };
export const meaningOf = (ref, k) => MEANINGS?.[ref]?.[k] ?? null;
// Short explanations of hadith from HadeethEnc.com, by seed number (1-based), when the wording is ours.
let EXPLAIN = null;
export const setExplain = x => { EXPLAIN = x; };
export const explainOf = i => EXPLAIN?.[String(i + 1)] ?? null;
const GHINT = 'athar.ghint';
export const gHintSeen = () => { try { return localStorage.getItem(GHINT) === '1'; } catch { return true; } };
export const gHintDone = () => { try { localStorage.setItem(GHINT, '1'); } catch { /* ignore */ } document.querySelectorAll('.ghint').forEach(p => p.remove()); };

export function matn(s, cls = '', meanings = MEANINGS) {
  let body = isQ(s) ? '﴿' + esc(s.text) + '﴾' : esc(s.text);
  (meanings?.[s.ref] ?? []).forEach((m, k) => {
    const w = esc(m.w), at = body.indexOf(w);
    if (at < 0) return;
    // Letters joined to the word before it (وَ، فَ، بِ) stay on its line: no lone «وَ» at a line's end.
    let k0 = at; while (k0 > 0 && !/[\s>«»]/.test(body[k0 - 1])) k0--;
    body = body.slice(0, k0) + `<span class="nw">${body.slice(k0, at)}<button type="button" class="g" data-ref="${esc(s.ref)}" data-g="${k}">${w}</button></span>` + body.slice(at + w.length);
  });
  const arAttr = isEn() ? ' lang="ar" dir="rtl"' : '';
  // Until the first word is opened, say once under the text that shaded words explain themselves.
  const hint = body.includes('class="g"') && !gHintSeen() ? `<p class="ghint">${tr('الكلمات المظلّلة لها شرح، اضغط عليها.', 'Shaded words have a meaning: tap one.')}</p>` : '';
  const noTr = isEn() && !isQ(s) && s.en && !s.en.tr ? '<p class="tr none" lang="en" dir="ltr">An English translation of this exact wording is not available yet.</p>' : '';
  return `<p class="matn ${isQ(s) ? 'q' : ''} ${cls}"${arAttr}>${body}</p>` + hint + (isEn() && s.en?.tr ? trBlock(s.en.tr, s.en.trBy) : noTr);
}
/** A published English translation under the Arabic, with whose translation it is. */
export const trBlock = (text, by) => `<p class="tr" lang="en" dir="ltr">${esc(text)}<span class="tr-by">— ${esc(by)}</span></p>`;

export const sourceLine = s => (isQ(s) ? ayahRef(s) : `${esc(s.nar)} · ${esc(srcLabel(s))}`);

export function textBlock(s, small = false) {
  return (s.pre ? `<p class="pre">${esc(s.pre)}</p>` : '') + matn(s, small ? 'sm' : '') + `<p class="nar">${sourceLine(s)}</p>`;
}

/** The start of a text for a card: whole words only, then «…», so no word of it is cut in half. */
const excerpt = (t, n = 11) => { const w = t.replace(/[«»]/g, '').split(/\s+/).filter(Boolean); return w.length > n ? w.slice(0, n).join(' ') + ' …' : w.join(' '); };

/** One library card. `badge` overrides the seed's own time label. */
export function packet(seeds, i, did, badge) {
  const s = seeds[i], c = catOf(s.cat), b = badge ?? timeBadge(s);
  return `<button type="button" class="packet ${did ? 'did' : ''}" data-seed="${i}" style="--c:var(${c.c})">
    <span class="meta"><span class="cat">${c.one}</span>${did ? `<span class="did-mark">${tr('عملت بها اليوم', 'Done today')}</span>` : `<span>${pad(i + 1)}</span>`}</span>
    <h3>${esc(s.title)}</h3>
    <p class="ex"${isEn() ? ' lang="ar" dir="rtl"' : ''}>${esc(excerpt(s.text))}</p>
    <span class="foot">${stamp(s)}${b ? `<span class="badge">${esc(b)}</span>` : ''}</span>
  </button>`;
}

/** The always-visible sending row. */
export function sendRow(seeds, i, voice = false) {
  return `<div class="send">
    <a class="pill big wa" data-wa="${i}" href="${waHref(seeds[i], linkOf(i))}" target="_blank" rel="noopener">${ICON_WA}${tr('أرسلها بالواتساب', 'Send on WhatsApp')}</a>
    <button type="button" class="pill big more" data-send="more" data-i="${i}">${tr('طرق أخرى', 'Other ways')}</button></div>`;
}

/** Every other way to send, shown in the share sheet. */
export function sendWays(i, voice = false) {
  const b = (k, icon, label) => `<button type="button" class="way" data-send="${k}" data-i="${i}">${icon}<span>${label}</span></button>`;
  return `<div class="ways">${b('tg', ICON_TG, tr('تيليجرام', 'Telegram'))}${b('x', ICON_X, tr('إكس', 'X'))}${b('snap', ICON_SNAP, tr('سناب', 'Snapchat'))}${voice ? b('voice', ICON_MIC, tr('رسالة صوتية', 'Voice message')) : ''}${b('story', ICON_IMG, tr('صورة للستوري', 'Story image'))}${b('print', ICON_PRINT, tr('بطاقة للطباعة', 'Printable card'))}${b('copy', ICON_LINK, tr('نسخ الرابط', 'Copy link'))}</div>`;
}

/** Copy text and flash the button's label; says so plainly when the browser refuses. */
export function copyText(text, btn, done = tr('تم النسخ', 'Copied')) {
  const flash = label => { const t = btn.textContent; btn.textContent = label; setTimeout(() => { btn.textContent = t; }, 1600); };
  try { navigator.clipboard.writeText(text).then(() => flash(done), () => flash(tr('انسخه يدوياً', 'Copy it by hand'))); } catch { flash(tr('انسخه يدوياً', 'Copy it by hand')); }
}
