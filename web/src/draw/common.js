// Shared canvas helpers for the three drawings.
export const TAU = Math.PI * 2;
const TOKENS = ['bark', 'leaf', 'leaf-2', 'gold', 'flower', 'line', 'ink', 'muted', 'surface', 'grain', 'date', 'date-2'];

/** Current theme colours, read from the CSS custom properties on <body>. */
export function tokens() {
  const cs = getComputedStyle(document.body), c = {};
  for (const k of TOKENS) c[k] = cs.getPropertyValue('--' + k).trim();
  return c;
}

/** Size the canvas to its box (capped at 2x) and clear it. Null while it has no size. */
export function prep(cv) {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = 'round';
  return { g, w, h };
}

/** Scale and offset that fit the unit box b = {x0, x1, y0, y1} inside w x h. */
export function fit(w, h, b) {
  const sc = Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0));
  return { sc, ox: w / 2 - (b.x0 + b.x1) / 2 * sc, oy: h / 2 - (b.y0 + b.y1) / 2 * sc };
}

/** People grouped by seed, largest group first: [[seedIndex, [personIndex...]], ...]. */
export function groups(people) {
  const by = new Map();
  people.forEach((p, i) => { if (!by.has(p.seed)) by.set(p.seed, []); by.get(p.seed).push(i); });
  return [...by.entries()].sort((a, b) => b[1].length - a[1].length);
}

/** Circle the selected person, then hand back the hit points {i, sx, sy, r}. */
export function ring(g, pts, o) {
  const p = pts.find(p => p.i === o.sel);
  if (p) { g.strokeStyle = tokens().ink; g.lineWidth = 1.6; g.beginPath(); g.arc(p.sx, p.sy, p.r + 4, 0, TAU); g.stroke(); }
  return pts;
}

/** Deterministic pseudo-random numbers, so the tree has the same shape on every visit. */
export function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/** Point and tangent on a quadratic curve at u. */
export function qpt(p0, p1, p2, u) {
  const a = 1 - u;
  return { x: a * a * p0.x + 2 * a * u * p1.x + u * u * p2.x, y: a * a * p0.y + 2 * a * u * p1.y + u * u * p2.y, tx: 2 * a * (p1.x - p0.x) + 2 * u * (p2.x - p1.x), ty: 2 * a * (p1.y - p0.y) + 2 * u * (p2.y - p1.y) };
}
