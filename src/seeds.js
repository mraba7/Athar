// Pure helpers over one seed (see tools/README.md for the seed shape). No DOM here.
import { ar, norm } from './util.js';

export const SLOT_LABELS = {
  lastnight: 'آخر الليل', fajr: 'الفجر', morning: 'الصباح', duha: 'الضحى',
  day: 'النهار', evening: 'المساء', night: 'الليل', sleep: 'وقت النوم',
};
export const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const isQ = seed => seed.cat === 'آية';
export const srcLabel = seed => (seed.lafz ? `${seed.src}، ${seed.lafz}` : seed.src);
export const ayahRef = seed => `[${seed.sura}: ${ar(seed.ayah)}]`;

/** Label of the main button: say, read, or pledge. */
export const actLabel = seed =>
  seed.act.t === 'do' ? 'سأعمل بها اليوم' : seed.act.t === 'read' ? 'اقرأها الآن' : 'قلها الآن';

/** A tap counter is shown for every dhikr and istighfar; plain duas are said once. */
export const counted = seed =>
  seed.act.t === 'say' && (seed.act.n > 1 || seed.cat === 'ذكر' || /استغفار/.test(seed.title));

/** The phrase to say at count k (0-based): phased (tasbih after prayer) or a fixed label. */
export function phraseAt(act, k) {
  if (act.ph) return (act.ph.find(p => k < p[0]) ?? act.ph.at(-1))[1];
  return act.lb ?? '';
}

/** Short time label shown on a seed: weekday, season, or its slots. */
export function timeBadge(seed) {
  if (seed.days) return seed.days.map(d => DAY_NAMES[d]).join(' و');
  if (seed.season) return seed.season;
  if (seed.when) return seed.when.map(k => SLOT_LABELS[k]).join(' و');
  return '';
}

/** Indices of seeds in category `cat` ('all' for any) matching `query`, tashkeel-insensitive. */
export function searchSeeds(seeds, query, cat) {
  const q = norm(query.trim());
  return seeds.map((s, i) => i).filter(i => {
    const s = seeds[i];
    if (cat !== 'all' && s.cat !== cat) return false;
    return !q || norm([s.title, s.text, s.hint, s.pre ?? '', timeBadge(s)].join(' ')).includes(q);
  });
}
