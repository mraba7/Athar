// Links, the WhatsApp message and the story-image model for one seed. No DOM here.
import { isEn } from './i18n.js';
import { ar } from './util.js';
import { isQ, srcLabel, ayahRef } from './seeds.js';

/** Site host. Change it here only: build_pages.py reads it too. */
export const SITE = 'dailyathar.com';

// A verse card holds whole verses only; a new card starts when the next verse would pass this length.
const CARD_CHARS = 380;

// My share code, once the server has given one; every link built after that carries it.
let shareCode = '';
export function setShareCode(code) { shareCode = code || ''; }

/** Share link of a seed: its static page, plus the sender's code when there is one. */
export function linkOf(seedIndex, code = shareCode) {
  // English readers share the English page: its link preview is in English.
  const page = `https://${SITE}/s/${String(seedIndex + 1).padStart(2, '0')}/${isEn() ? 'en/' : ''}`;
  return code ? `${page}?c=${encodeURIComponent(code)}` : page;
}

/** The message sent by WhatsApp: the whole text, its source, then the link. */
export function waText(seed, link) {
  const body = isQ(seed)
    ? `﴿${seed.text}﴾ ${ayahRef(seed)}`
    : `${seed.text}\n${seed.nar} · ${srcLabel(seed)}`;
  if (isEn()) {
    const t = seed.en?.tr ? `\n\n“${seed.en.tr}” (${seed.en.trBy})` : '';
    // A hidden deed (charity, fasting…) is not reported back, so there is nothing to confirm.
    const end = seed.hidden ? 'Act on it quietly; the intention is for Allah. More seeds here:' : 'Once you have acted on it, tap here: a leaf grows on the tree of whoever sent it to you 🌿';
    return `A seed from Daily Athar 🌱\n\n${seed.title}\n${seed.pre ? seed.pre + '\n' : ''}${body}${t}\n\n${end}\n${link}`;
  }
  const end = seed.hidden ? 'اعمل بها في السر، والنية لله. وبذور غيرها هنا:' : 'إذا عملت بها اضغط هنا، تنبت ورقة في شجرة من أرسلها لك 🌿';
  return `بذرة من «سلسلة الأثر» 🌱\n\n${seed.title}\n${seed.pre ? seed.pre + '\n' : ''}${body}\n\n${end}\n${link}`;
}

/** Telegram and X carry the title and the link (X is too short for a whole hadith). */
export const tgHref = (seed, link) => `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(`${seed.title} 🌱`)}`;
export const xHref = (seed, link) => `https://x.com/intent/post?text=${encodeURIComponent(`${seed.title} 🌱`)}&url=${encodeURIComponent(link)}`;
export const waHref = (seed, link) => `https://wa.me/?text=${encodeURIComponent(waText(seed, link))}`;

// Greeting cards: in these Hijri days, a seed of the season can be sent as a greeting.
// [season of the seed, Hijri month, first day, last day, greeting]
const GREETS = [
  ['رمضان', 9, 1, 30, 'رمضان مبارك'],
  ['شوال', 10, 1, 7, 'عيدكم مبارك'],
  ['٩ ذي الحجة', 12, 1, 8, 'عشر ذي الحجة'],
  ['٩ ذي الحجة', 12, 9, 9, 'يوم عرفة'],
  ['١٠ محرم', 1, 1, 10, 'يوم عاشوراء'],
];

/** The greeting this seed carries today ({m, d} Hijri), or ''. */
export function greetFor(seed, hijri) {
  const g = hijri && GREETS.find(x => x[0] === seed.season && hijri.m === x[1] && hijri.d >= x[2] && hijri.d <= x[3]);
  return g ? g[4] : '';
}

/** The greeting card: the greeting as its heading, then the seed's whole text. */
export const greetCard = (seed, greet) => ({ label: greet, greet: true, text: seed.text, bsm: '', q: isQ(seed), foot: isQ(seed) ? ayahRef(seed) : seed.src });

/**
 * Story images (9:16) for a seed: the seed itself, then its verses if it has any.
 * Verse cards carry `items` so the view can mark each verse number; no verse is ever split.
 */
export function storyCards(seed) {
  const cards = [{ label: seed.title, text: seed.text, bsm: '', q: isQ(seed), foot: isQ(seed) ? ayahRef(seed) : seed.src }];
  if (!seed.verses) return cards;

  const { sura, items, basmala } = seed.verses;
  let group = [], len = 0, first = true;
  const flush = () => {
    if (!group.length) return;
    const a = group[0].n, b = group.at(-1).n;
    cards.push({
      label: `سورة ${sura}`, q: true, items: group,
      text: group.map(v => v.text).join(' '),
      bsm: first && basmala ? basmala : '',
      foot: `[${sura}: ${ar(a)}${b !== a ? '–' + ar(b) : ''}]`,
    });
    group = []; len = 0; first = false;
  };
  for (const v of items) {
    if (len && len + v.text.length > CARD_CHARS) flush();
    group.push(v); len += v.text.length;
  }
  flush();
  return cards;
}

/**
 * Open the phone's share sheet for a link; copy the link instead when there is no share
 * sheet or the browser refuses it (in-app browsers often do). A share the person cancels
 * is left alone. Resolves to 'shared', 'cancelled' or 'copied'.
 */
export async function shareLink(data, nav, copy) {
  if (nav.share) {
    try { await nav.share(data); return 'shared'; }
    catch (err) { if (err?.name === 'AbortError') return 'cancelled'; }
  }
  copy(data.url);
  return 'copied';
}
