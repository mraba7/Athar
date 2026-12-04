// The site's language: Arabic (default) or English. Chosen once per visit, before anything
// renders: ?lang=en|ar in the address wins, then the saved choice, then the phone's language.
// Every visible string is written as tr('عربي', 'English') at the place it is used.
const KEY = 'athar.lang';
const ARAB_TZ = /^(Asia\/(Riyadh|Kuwait|Bahrain|Qatar|Dubai|Muscat|Aden|Baghdad|Amman|Damascus|Beirut|Gaza|Hebron|Jerusalem)|Africa\/(Cairo|Khartoum|Tripoli|Tunis|Algiers|Casablanca|Nouakchott|Mogadishu|Djibouti))$/;
function pick() {
  if (typeof document === 'undefined') return 'ar';   // tests and tools: Arabic
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'ar' || q === 'en') { localStorage.setItem(KEY, q); return q; }
    const saved = localStorage.getItem(KEY);
    if (saved === 'ar' || saved === 'en') return saved;
    // An English share page (/s/07/en/) opens in English, unless the phone itself is in Arabic.
    const navAr = /(^|,)ar/.test((navigator.languages || [navigator.language || '']).join(','));
    if (!navAr && document.querySelector('meta[name="athar-lang"]')?.content === 'en') return 'en';
  } catch { /* no storage or no location (tests) */ }
  const nav = (globalThis.navigator?.languages || [globalThis.navigator?.language || 'ar']).join(',');
  // Many Arabic speakers keep their phone in English, so a phone in the Arab world stays Arabic.
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* unknown */ }
  return /(^|,)ar/.test(nav) || ARAB_TZ.test(tz) ? 'ar' : 'en';
}
export let lang = pick();
export const isEn = () => lang === 'en';
/** For tests. */
export const setLang = l => { lang = l; };
/** The Arabic or the English of a string. */
export const tr = (arText, enText) => (lang === 'en' ? enText : arText);
/** Save a new language and reload in it. */
export function switchLang(l) {
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u);
}
/** English plural: 1 leaf, 2 leaves. */
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Static page text: elements carry data-en (text), data-en-aria, data-en-ph, data-en-title. */
export function translatePage(doc = document) {
  const root = doc.documentElement;
  root.lang = lang; root.dir = lang === 'en' ? 'ltr' : 'rtl';
  if (lang !== 'en') return;
  for (const el of doc.querySelectorAll('[data-en]')) el.textContent = el.dataset.en;
  for (const el of doc.querySelectorAll('[data-en-aria]')) el.setAttribute('aria-label', el.dataset.enAria);
  for (const el of doc.querySelectorAll('[data-en-ph]')) el.setAttribute('placeholder', el.dataset.enPh);
  for (const el of doc.querySelectorAll('[data-en-title]')) el.setAttribute('title', el.dataset.enTitle);
  const t = doc.querySelector('meta[name="description"]');
  if (t) t.content = 'A seed for this moment from the Quran and the two Sahihs. Act on it, then send it to someone you love.';
  doc.title = 'Athar Chain';
}
