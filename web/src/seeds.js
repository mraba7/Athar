// Pure helpers over one seed (see tools/README.md for the seed shape). No DOM here.
import { ar, norm } from './util.js';
import { tr, isEn } from './i18n.js';

export const SLOT_LABELS = isEn() ? {
  lastnight: 'Late night', fajr: 'Fajr', morning: 'Morning', duha: 'Duha',
  day: 'Daytime', evening: 'Evening', night: 'Night', sleep: 'Bedtime',
} : {
  lastnight: 'آخر الليل', fajr: 'الفجر', morning: 'الصباح', duha: 'الضحى',
  day: 'النهار', evening: 'المساء', night: 'الليل', sleep: 'وقت النوم',
};
export const DAY_NAMES = isEn() ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  : ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
/** Season names are kept in Arabic in the data; this is how they are shown. */
const SEASON_EN = { 'رمضان': 'Ramadan', 'شوال': 'Shawwal', '٩ ذي الحجة': '9 Dhul-Hijjah', '١٠ محرم': '10 Muharram' };
export const seasonLabel = k => (isEn() ? SEASON_EN[k] ?? k : k);
const AND = tr(' و', ' · ');

export const isQ = seed => seed.cat === 'آية';

// Surah numbers of the surahs the library reads from (for recitation audio).
const SURA_NO = { 'البقرة': 2, 'الرعد': 13, 'الزمر': 39, 'الإخلاص': 112 };

/**
 * The verses a seed asks to read, as [{ sura, n, text }], or [] when it has none: the verses
 * block of a hadith seed, or the ayah itself for a Quran seed.
 */
export function readVerses(seed) {
  if (seed.verses) return seed.verses.items.map((v, k) => ({ sura: SURA_NO[seed.verses.sura] ?? 0, n: v.n, text: v.text, tr: seed.en?.verses?.[k] }));
  if (isQ(seed) && seed.act.t === 'read') return [{ sura: Number(seed.ref.slice(1).split(':')[0]), n: seed.ayah, text: seed.text, tr: seed.en?.tr }];
  return [];
}

/** A dua said once (no counter): it is held while it is said, about this many seconds. */
export const holdSeconds = seed => Math.min(25, Math.max(3, Math.round(norm(seed.text).replace(/[^\u0621-\u064A]/g, '').length * 0.1)));
export const heldOnce = seed => seed.act.t === 'say' && !counted(seed);
export const srcLabel = seed => (seed.lafz ? `${seed.src}${tr('، ', ', ')}${seed.lafz}` : seed.src);
export const ayahRef = seed => `[${seed.sura}: ${ar(seed.ayah)}]`;

/** Label of the main button: say, read, or pledge. */
export const actLabel = seed =>
  seed.act.t === 'do' ? tr('سأعمل بها اليوم', "I'll act on it today") : seed.act.t === 'read' ? tr('اقرأها الآن', 'Read it now') : tr('قلها الآن', 'Say it now');

/** A tap counter is shown for every dhikr and istighfar; plain duas are said once. */
export const counted = seed =>
  seed.act.t === 'say' && (seed.act.n > 1 || seed.cat === 'ذكر' || /استغفار/.test(seed.arTitle ?? seed.title));

/** The phrase to say at count k (0-based): phased (tasbih after prayer) or a fixed label. */
export function phraseAt(act, k) {
  if (act.ph) return (act.ph.find(p => k < p[0]) ?? act.ph.at(-1))[1];
  return act.lb ?? '';
}

/** Short time label shown on a seed: weekday, season, or its slots. */
export function timeBadge(seed) {
  if (seed.days) return seed.days.map(d => DAY_NAMES[d]).join(AND);
  if (seed.season) return seasonLabel(seed.season);
  if (seed.when) return seed.when.map(k => SLOT_LABELS[k]).join(AND);
  return '';
}

/** Indices of seeds in category `cat` ('all' for any) matching `query`, tashkeel-insensitive. */
export function searchSeeds(seeds, query, cat) {
  const q = norm(query.trim());
  return seeds.map((s, i) => i).filter(i => {
    const s = seeds[i];
    if (cat === 'rare' ? !s.rare : cat !== 'all' && s.cat !== cat) return false;
    return !q || norm([s.title, s.text, s.hint, s.pre ?? '', timeBadge(s), s.arTitle ?? '', s.en?.tr ?? ''].join(' ')).toLowerCase().includes(q.toLowerCase());
  });
}
