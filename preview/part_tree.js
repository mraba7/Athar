const TREE = (() => {
  const r = rng(11), segs = [], slots = [];
  (function grow(x, y, a, len, w, d){
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    segs.push({x, y, x2, y2, w});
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
