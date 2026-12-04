// The story image, minus the drawing: what words go on a card, how they break into lines,
// how large they can be, and how the finished image leaves the phone. No DOM here.
import { ar } from './util.js';

/**
 * The words of a card in reading order. Verse numbers are marked `gold` so the drawing can
 * colour them; a lone ayah is wrapped in ornate brackets; a hadith is left as written.
 */
export function storyTokens(card) {
  const words = (text, gold) => text.split(/\s+/).filter(Boolean).map(t => (gold ? { t, gold } : { t }));
  if (card.items) return card.items.flatMap(v => [...words(v.text), { t: `﴿${ar(v.n)}﴾`, gold: true }]);
  return words(card.q ? `﴿${card.text}﴾` : card.text);
}

/**
 * Break tokens into lines no wider than `max`. A word is never split, even one wider than
 * the line, and a `gold` token (a verse number) always stays with the word before it.
 */
export function wrapWords(tokens, measure, max) {
  const units = [];
  for (const token of tokens) {
    if (token.gold && units.length) units.at(-1).push(token); else units.push([token]);
  }
  const lines = [];
  let line = [];
  for (const unit of units) {
    const tried = [...line, ...unit];
    if (line.length && measure(tried.map(x => x.t).join(' ')) > max) { lines.push(line); line = unit; }
    else line = tried;
  }
  if (line.length) lines.push(line);
  return lines;
}

/** The largest size from `max` down to `min` (in `step`s) that `fitsAt` accepts. */
export function fitSize(max, min, step, fitsAt) {
  for (let size = max; size >= min; size -= step) if (fitsAt(size)) return { size, fits: true };
  return { size: min, fits: false };
}

/**
 * Hand the image to the phone's share sheet (Snapchat, WhatsApp status, Instagram…) with the
 * text and link beside it; save the image instead where files cannot be shared or the browser
 * refuses. A share the person cancels is left alone. Resolves to 'shared', 'cancelled' or 'saved'.
 */
export async function shareImage(file, text, nav, save) {
  const data = { files: [file], text };
  if (nav.canShare?.(data) && nav.share) {
    try { await nav.share(data); return 'shared'; }
    catch (err) { if (err?.name === 'AbortError') return 'cancelled'; }
  }
  save(file);
  return 'saved';
}
