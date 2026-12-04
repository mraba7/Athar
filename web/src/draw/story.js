// Draws one story card as a 1080×1920 image: title, the whole text, its source, the mark and
// the link. The top and bottom strips are left clear because story apps draw over them.
import { storyTokens, wrapWords, fitSize } from '../storyimage.js';

export const STORY_W = 1080, STORY_H = 1920;

const BG = '#123A2A', TEXT = '#F4EFE2', GOLD = '#D9B35C';
const LEAF = '#8FD3A8', LEAF_2 = '#5FAE7C', BARK = '#C9A46A';
const F_TEXT = "'Amiri', 'Traditional Arabic', serif";
const F_QURAN = "'Amiri Quran', 'Amiri', serif";
const F_UI = "'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif";
const F_MARK = "'Aref Ruqaa', 'Amiri', serif";
const F_MONO = 'ui-monospace, Menlo, Consolas, monospace';

const SIDE = 84, INNER = STORY_W - SIDE * 2, CX = STORY_W / 2;
const LABEL_Y = 250, TEXT_TOP = 330, TEXT_BOTTOM = 1400, FOOT_Y = 1486, BRAND_Y = 1600, LINK_Y = 1672;
const SIZE_MAX = 92, SIZE_MIN = 34, SIZE_STEP = 2;

/** Wait for the faces a card uses (only the glyph ranges its text needs), at most three seconds. */
export function storyFonts(sample) {
  if (!document.fonts?.load) return Promise.resolve();
  const faces = [`40px ${F_TEXT}`, `40px ${F_QURAN}`, `600 40px ${F_UI}`, `700 40px ${F_MARK}`];
  const all = Promise.all(faces.map(f => document.fonts.load(f, sample).catch(() => {})));
  return Promise.race([all, new Promise(done => setTimeout(done, 3000))]);
}

function doubleRule(g, y) {
  g.fillStyle = GOLD;
  g.fillRect(SIDE, y, INNER, 3);
  g.fillRect(SIDE, y + 9, INNER, 3);
}

/** One right-to-left line, centred, with verse numbers in gold. */
function drawLine(g, line, y) {
  const whole = line.map(x => x.t).join(' ');
  if (!line.some(x => x.gold)) { g.textAlign = 'center'; g.fillStyle = TEXT; g.fillText(whole, CX, y); return; }
  // Mixed colours: draw run by run from the right edge of the centred line.
  const space = g.measureText(' ').width;
  let x = CX + g.measureText(whole).width / 2;
  g.textAlign = 'right';
  let i = 0;
  while (i < line.length) {
    let j = i;
    while (j < line.length && !!line[j].gold === !!line[i].gold) j++;
    const run = line.slice(i, j).map(t => t.t).join(' ');
    g.fillStyle = line[i].gold ? GOLD : TEXT;
    g.fillText(run, x, y);
    x -= g.measureText(run).width + space;
    i = j;
  }
}

function drawMark(g, x, y, size) {
  g.save();
  g.translate(x, y); g.scale(size / 32, size / 32);
  g.strokeStyle = BARK; g.lineWidth = 2.4; g.lineCap = 'round';
  g.stroke(new Path2D('M16 30V15'));
  g.fillStyle = LEAF; g.fill(new Path2D('M16 17C7 17 4 11 4 5c8 0 12 4 12 12z'));
  g.fillStyle = LEAF_2; g.fill(new Path2D('M16 21c7 0 11-4 11-10-7 0-11 4-11 10z'));
  g.restore();
}

/**
 * Draw `card` (from storyCards) on `canvas`. `link` is printed without its scheme.
 * Returns { size, fits }: the text size used, and whether the whole text fitted.
 */
export function drawStory(canvas, card, link) {
  canvas.width = STORY_W; canvas.height = STORY_H;
  const g = canvas.getContext('2d');
  g.fillStyle = BG; g.fillRect(0, 0, STORY_W, STORY_H);
  g.direction = 'rtl'; g.textBaseline = 'alphabetic';

  g.textAlign = 'center';
  if (card.greet) {
    // A greeting card: the greeting large, in the wordmark's hand.
    g.font = `700 104px ${F_MARK}`; g.fillStyle = '#F2D58A';
    g.fillText(card.label, CX, LABEL_Y - 10, INNER);
  } else {
    g.font = `600 44px ${F_UI}`; g.fillStyle = GOLD;
    g.fillText(card.label, CX, LABEL_Y, INNER);
  }
  doubleRule(g, LABEL_Y + 28);

  // The text: as large as fits between the two rules, centred in the space it leaves.
  const family = card.q ? F_QURAN : F_TEXT, leading = card.q ? 2.35 : 2;
  const tokens = storyTokens(card);
  const box = TEXT_BOTTOM - TEXT_TOP;
  const layout = size => {
    g.font = `${size}px ${family}`;
    const lines = wrapWords(tokens, s => g.measureText(s).width, INNER);
    if (card.bsm) lines.unshift([{ t: card.bsm }]);
    return lines;
  };
  const wide = lines => lines.some(l => g.measureText(l.map(x => x.t).join(' ')).width > INNER);
  const fit = fitSize(SIZE_MAX, SIZE_MIN, SIZE_STEP, size => {
    const lines = layout(size);
    return lines.length * size * leading <= box && !wide(lines);
  });
  const lines = layout(fit.size), step = fit.size * leading;
  let y = TEXT_TOP + (box - lines.length * step) / 2 + step * 0.62;
  for (const line of lines) { drawLine(g, line, y); y += step; }

  doubleRule(g, TEXT_BOTTOM + 14);
  g.font = `40px ${F_UI}`; g.fillStyle = GOLD; g.textAlign = 'center';
  g.fillText(card.foot, CX, FOOT_Y, INNER);

  // Mark and name, centred as one group: the mark sits to the right of the name.
  g.font = `700 60px ${F_MARK}`; g.fillStyle = TEXT;
  const name = 'سلسلة الأثر', nameW = g.measureText(name).width, mark = 54, gap = 16;
  const right = CX + (nameW + gap + mark) / 2;
  drawMark(g, right - mark, BRAND_Y - 46, mark);
  g.textAlign = 'right'; g.fillText(name, right - mark - gap, BRAND_Y);

  g.direction = 'ltr'; g.textAlign = 'center';
  g.font = `30px ${F_MONO}`; g.fillStyle = TEXT; g.globalAlpha = 0.8;
  g.fillText(link.replace('https://', ''), CX, LINK_Y, INNER);
  g.globalAlpha = 1;
  return fit;
}

/** The card as a PNG blob. */
export function storyBlob(card, link) {
  const canvas = document.createElement('canvas');
  const fit = drawStory(canvas, card, link);
  return new Promise(done => canvas.toBlob(blob => done({ blob, ...fit }), 'image/png'));
}
