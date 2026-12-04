// The link-preview image of a seed (1200×630): what WhatsApp, X and Telegram show above a
// shared link. Same look as the story card. Drawn at build time by tools/build_og.py.
// A text too long to read at this size is not cut: the card then shows the title and asks
// the reader to open the seed, so no hadith or verse is ever shown in part.
import { storyTokens, wrapWords, fitSize } from '../storyimage.js';
import { isQ, srcLabel, ayahRef } from '../seeds.js';

export const OG_W = 1200, OG_H = 630;

const BG = '#123A2A', TEXT = '#F4EFE2', GOLD = '#D9B35C';
const LEAF = '#8FD3A8', LEAF_2 = '#5FAE7C', BARK = '#C9A46A';
const F_TEXT = "'Amiri', 'Traditional Arabic', serif";
const F_QURAN = "'Amiri Quran', 'Amiri', serif";
const F_UI = "'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif";
const F_MARK = "'Aref Ruqaa', 'Amiri', serif";

const PAD = 70, INNER = OG_W - PAD * 2, CX = OG_W / 2;
const TOP = 132, BOTTOM = 520, SIZE_MAX = 64, SIZE_MIN = 34;

function frame(g) {
  g.fillStyle = BG; g.fillRect(0, 0, OG_W, OG_H);
  g.strokeStyle = 'rgba(217,179,92,.55)'; g.lineWidth = 3;
  g.strokeRect(24, 24, OG_W - 48, OG_H - 48);
  g.strokeRect(34, 34, OG_W - 68, OG_H - 68);
}

function mark(g, x, y, size) {
  g.save(); g.translate(x, y); g.scale(size / 32, size / 32);
  g.strokeStyle = BARK; g.lineWidth = 2.4; g.lineCap = 'round'; g.stroke(new Path2D('M16 30V15'));
  g.fillStyle = LEAF; g.fill(new Path2D('M16 17C7 17 4 11 4 5c8 0 12 4 12 12z'));
  g.fillStyle = LEAF_2; g.fill(new Path2D('M16 21c7 0 11-4 11-10-7 0-11 4-11 10z'));
  g.restore();
}

/** Lay out the seed's whole text; null when it cannot be read at the smallest size. */
function textLayout(g, seed) {
  const card = { text: seed.text, q: isQ(seed) };
  const family = card.q ? F_QURAN : F_TEXT, leading = card.q ? 2.1 : 1.85, tokens = storyTokens(card);
  const lay = size => { g.font = `${size}px ${family}`; return wrapWords(tokens, s => g.measureText(s).width, INNER); };
  const fit = fitSize(SIZE_MAX, SIZE_MIN, 2, size => lay(size).length * size * leading <= BOTTOM - TOP);
  return fit.fits ? { lines: lay(fit.size), size: fit.size, leading } : null;
}

/**
 * Draw the preview of `seed` on `canvas`. Returns { whole }: whether the full text is on it.
 * With `en` (the seed's English layer) the title, source and name are English; the text itself
 * stays the Arabic original.
 */
export function drawOg(canvas, seed, en = null) {
  canvas.width = OG_W; canvas.height = OG_H;
  const g = canvas.getContext('2d');
  frame(g); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';

  const top = en ? (en.pre || en.title) : (seed.pre || seed.title);
  g.save(); if (en) g.direction = 'ltr';
  g.font = `600 30px ${F_UI}`; g.fillStyle = GOLD; g.fillText(top, CX, 96, INNER); g.restore();

  const L = textLayout(g, seed);
  if (L) {
    const step = L.size * L.leading;
    let y = TOP + (BOTTOM - TOP - L.lines.length * step) / 2 + step * 0.62;
    g.fillStyle = TEXT;
    for (const line of L.lines) { g.fillText(line.map(x => x.t).join(' '), CX, y); y += step; }
  } else {
    g.save(); if (en) g.direction = 'ltr';
    g.font = `700 ${en ? 64 : 76}px ${F_TEXT}`; g.fillStyle = TEXT; g.fillText(en ? en.title : seed.title, CX, 300, INNER);
    g.font = `34px ${F_UI}`; g.fillStyle = GOLD; g.fillText(en ? 'Open the seed to read it in full' : 'افتح البذرة لتقرأها كاملة', CX, 390, INNER);
    g.restore();
  }
  if (en) {
    // English: the name and mark on the left, the source on the right, read left to right.
    g.direction = 'ltr'; g.font = `26px ${F_UI}`; g.fillStyle = GOLD; g.textAlign = 'right';
    g.fillText(isQ(seed) ? `Quran, ${en.sura} ${seed.ref.slice(1)}` : en.srcShort, OG_W - PAD, 578, INNER / 2);
    g.font = `700 36px ${F_TEXT}`; g.fillStyle = TEXT; g.textAlign = 'left';
    mark(g, PAD, 545, 38); g.fillText('Athar Chain', PAD + 46, 580);
    return { whole: Boolean(L) };
  }

  // Source on the right, the mark and name on the left (reading right to left).
  g.font = `26px ${F_UI}`; g.fillStyle = GOLD; g.textAlign = 'right';
  g.fillText(isQ(seed) ? `القرآن الكريم ${ayahRef(seed)}` : srcLabel(seed), OG_W - PAD, 578, INNER / 2);
  g.font = `700 38px ${F_MARK}`; g.fillStyle = TEXT; g.textAlign = 'left';
  const name = 'سلسلة الأثر', w = g.measureText(name).width;
  g.fillText(name, PAD, 580);
  mark(g, PAD + w + 10, 545, 38);
  return { whole: Boolean(L) };
}
