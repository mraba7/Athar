// A branching tree: every person is a leaf. Bud = small leaf, leaf = full, fruit = leaf with a blossom.
// Options for every drawing: o = {t: animation time (0 = still), k: growth 0..1 of the people in the Set o.fresh, fresh, sel, seeds}.
import { TAU, tokens, prep, fit, ring, rng } from './common.js';

const LEAF = .125;
const TREE = (() => {
  const r = rng(11), segs = [], slots = [];
  (function grow(x, y, a, len, w, d){
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    segs.push({x, y, x2, y2, w, d});
    if (d >= 2) { const n = d >= 4 ? 3 : 2;
      for (let i = 0; i < n; i++) { const t = .4 + .6 * (i + 1) / n;
        slots.push({x: x + (x2 - x) * t + (r() - .5) * len * .55, y: y + (y2 - y) * t + (r() - .5) * len * .55, rot: a + (r() - .5) * 1.8, s: .85 + r() * .45, tone: r()}); } }
    if (d < 4) { const k = d < 1 ? 3 : 2, sp = k === 3 ? [-.62, .04, .66] : [-.44, .48];
      for (let i = 0; i < k; i++) grow(x2, y2, a + sp[i] + (r() - .5) * .28, len * (.66 + r() * .12), w * .6, d + 1); }
  })(0, 0, -Math.PI / 2, 1, 1, 0);
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9;
  for (const p of slots.concat(segs.map(s => ({x: s.x2, y: s.y2})))) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); }
  return {segs, slots, x0, x1, y0};
})();

// Roots: one strand for each of my own deeds (up to 40), below the ground line.
const ROOTS = (() => {
  const r = rng(29), out = [];
  for (let i = 0; i < 40; i++) {
    const a = Math.PI / 2 + (r() - .5) * 2.2, len = .3 + r() * .38, bx = (r() - .5) * .14;
    out.push({ bx, mx: bx + Math.cos(a) * len * .55 + (r() - .5) * .06, my: .03 + Math.sin(a) * len * .55,
      ex: bx + Math.cos(a) * len, ey: .05 + Math.sin(a) * len * .62, w: 1.1 - i * .018 });
  }
  return out;
})();

/** How much of the tree stands with no leaves yet: the trunk, then more branches as deeds grow. */
export const depthFor = deeds => (deeds >= 15 ? 4 : deeds >= 8 ? 3 : deeds >= 4 ? 2 : deeds >= 1 ? 1 : 0);

export function drawTree(cv, people, o) {
  const P = prep(cv); if (!P) return [];
  const C = tokens(), { t = 0, k = 1 } = o; const {g, w, h} = P, T = TREE, pts = [];
  const roots = Math.min(o.roots ?? 0, ROOTS.length);
  const f = fit(w, h, {x0: T.x0 - .2, x1: T.x1 + .2, y0: T.y0 - .2, y1: roots ? .5 : .16}), sc = f.sc, X = x => f.ox + x * sc, Y = y => f.oy + y * sc;
  if (roots) {
    g.strokeStyle = C.bark; g.globalAlpha = .55;
    for (let i = 0; i < roots; i++) {
      const R = ROOTS[i]; g.lineWidth = Math.max(1.2, R.w * sc * .035);
      g.beginPath(); g.moveTo(X(R.bx), Y(.02)); g.quadraticCurveTo(X(R.mx), Y(R.my), X(R.ex), Y(R.ey)); g.stroke();
    }
    g.globalAlpha = 1;
  }
  g.strokeStyle = C.line; g.lineWidth = 1.5; g.beginPath(); g.ellipse(X(0), Y(0.02), sc * .55, sc * .05, 0, Math.PI, 0); g.stroke();
  g.strokeStyle = C.bark;
  const maxD = o.depth ?? 4;
  for (const s of T.segs) { if (s.d > maxD) continue; g.lineWidth = Math.max(1.2, s.w * sc * .13); g.beginPath(); g.moveTo(X(s.x), Y(s.y)); g.lineTo(X(s.x2), Y(s.y2)); g.stroke(); }
  const n = Math.min(people.length, T.slots.length);
  // Few people: fuller leaves, so a young tree does not look bare.
  const grow = n <= 40 ? 1.45 : n <= 120 ? 1.2 : 1;
  for (let i = 0; i < n; i++) {
    const p = T.slots[i], st = people[i].stage, L = sc * LEAF * grow * p.s * (st === 'bud' ? .5 : 1) * (o.fresh?.has(i) ? k : 1);
    if (L <= 0) continue;
    const sway = t ? Math.sin(t / 1300 + i * 1.7) * .14 : 0;
    g.save(); g.translate(X(p.x), Y(p.y)); g.rotate(p.rot + sway);
    g.fillStyle = st === 'bud' ? C['leaf-2'] : (p.tone > .5 ? C.leaf : C['leaf-2']);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .55, -L * .55, L * 1.25, 0); g.quadraticCurveTo(L * .55, L * .55, 0, 0); g.fill();
    if (st === 'fruit') { g.fillStyle = C.flower; g.beginPath(); g.arc(L * .16, 0, Math.max(L * .2, 2.4), 0, TAU); g.fill(); }
    g.restore();
    pts.push({i, sx: X(p.x) + Math.cos(p.rot) * L * .6, sy: Y(p.y) + Math.sin(p.rot) * L * .6, r: Math.max(L * .7, 10)});
  }
  return ring(g, pts, o);
}
