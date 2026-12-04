// A date palm: every seed sent is a bunch, every person a date. Green = opened, yellow = acted, brown = passed on.
// Options for every drawing: o = {t: animation time (0 = still), k: growth 0..1 of the people in the Set o.fresh, fresh, sel, seeds}.
import { TAU, tokens, prep, fit, ring, groups, qpt } from './common.js';

function frond(g, X, Y, top, a, len, sw, col, rib, sc){
  const c = {x: top.x + Math.cos(a) * len * .5, y: top.y + Math.sin(a) * len * .5 - .5};
  const e = {x: top.x + Math.cos(a) * len + sw, y: top.y + Math.sin(a) * len + .45 + .3 * Math.abs(Math.cos(a)) + sw * .6};
  const N = 13, sides = [[], []];
  for (let n = 0; n < N; n++) {
    const u = .07 + .9 * n / N, p = qpt(top, c, e, u), q = qpt(top, c, e, u + .45 / N);
    const tl = Math.hypot(p.tx, p.ty) || 1, tx = p.tx / tl, ty = p.ty / tl, ll = .46 * Math.sin(Math.PI * Math.pow(u, .72)) + .04;
    [-1, 1].forEach((s, k) => {
      sides[k].push([p.x - ty * s * ll * .1, p.y + tx * s * ll * .1]);
      sides[k].push([p.x + (tx * .75 - ty * s) * ll * .8, p.y + (ty * .75 + tx * s) * ll * .8]);
      sides[k].push([q.x - ty * s * ll * .1, q.y + tx * s * ll * .1]);
    });
  }
  g.fillStyle = col; g.beginPath(); g.moveTo(X(top.x), Y(top.y));
  for (const p of sides[0]) g.lineTo(X(p[0]), Y(p[1]));
  g.lineTo(X(e.x), Y(e.y));
  for (let i = sides[1].length - 1; i >= 0; i--) g.lineTo(X(sides[1][i][0]), Y(sides[1][i][1]));
  g.closePath(); g.fill();
  g.strokeStyle = rib; g.lineWidth = Math.max(1, sc * .014); g.beginPath(); g.moveTo(X(top.x), Y(top.y)); g.quadraticCurveTo(X(c.x), Y(c.y), X(e.x), Y(e.y)); g.stroke();
}

export function drawPalm(cv, people, o) {
  const P = prep(cv); if (!P) return [];
  const C = tokens(), { t = 0, k = 1 } = o; const {g, w, h} = P, pts = [];
  const f = fit(w, h, {x0: -2.0, x1: 2.24, y0: -3.62, y1: .22}), sc = f.sc, X = x => f.ox + x * sc, Y = y => f.oy + y * sc;
  const base = {x: 0, y: 0}, mid = {x: -.14, y: -1.05}, top = {x: .12, y: -1.95};
  g.strokeStyle = C.line; g.lineWidth = 1.5; g.beginPath(); g.ellipse(X(0), Y(0.03), sc * .8, sc * .06, 0, Math.PI, 0); g.stroke();
  const FR = [[-196, 1.42], [12, 1.36], [-168, 1.5], [-18, 1.46], [-142, 1.44], [-44, 1.5], [-118, 1.38], [-68, 1.4], [-93, 1.3]];
  const sway = fi => t ? Math.sin(t / 1500 + fi * .9) * .045 : 0;
  FR.forEach(([deg, len], fi) => { if (fi % 2 === 0) frond(g, X, Y, top, deg * Math.PI / 180, len, sway(fi), C.leaf, C['leaf-2'], sc); });
  const L = [], R = [];
  for (let s = 0; s <= 22; s++) { const u = s / 22, p = qpt(base, mid, top, u), tl = Math.hypot(p.tx, p.ty), nx = -p.ty / tl, ny = p.tx / tl, hw = .12 - .035 * u + .09 * Math.pow(1 - u, 3);
    L.push([p.x - nx * hw, p.y - ny * hw]); R.push([p.x + nx * hw, p.y + ny * hw]); }
  g.fillStyle = C.bark; g.beginPath(); g.moveTo(X(L[0][0]), Y(L[0][1]));
  for (const p of L) g.lineTo(X(p[0]), Y(p[1]));
  for (let i = R.length - 1; i >= 0; i--) g.lineTo(X(R[i][0]), Y(R[i][1]));
  g.closePath(); g.fill();
  g.strokeStyle = C.surface; g.globalAlpha = .38; g.lineWidth = Math.max(1, sc * .014); g.lineJoin = 'round';
  for (let s = 1; s < 13; s++) { const u = s / 13, p = qpt(base, mid, top, u), tl = Math.hypot(p.tx, p.ty), tx = p.tx / tl, ty = p.ty / tl, hw = (.12 - .035 * u + .09 * Math.pow(1 - u, 3)) * .82;
    g.beginPath(); g.moveTo(X(p.x + ty * hw), Y(p.y - tx * hw)); g.lineTo(X(p.x - tx * .06), Y(p.y - ty * .06)); g.lineTo(X(p.x - ty * hw), Y(p.y + tx * hw)); g.stroke(); }
  g.globalAlpha = 1;
  const OFF = [-.56, .56, 0, -1.02, 1.02, -1.44, 1.44], dxu = .118, dyu = .112;
  groups(people).slice(0, 7).forEach(([seed, ids], gi) => {
    const ax = top.x + OFF[gi], cy0 = top.y + .62 + (gi === 2 ? .16 : 0) + (gi > 2 ? .2 : 0);
    const rows = []; for (let rem = ids.length, r = 0; rem > 0; r++) { const c = Math.min(4, r + 1, rem); rows.push(c); rem -= c; }
    g.strokeStyle = C.gold; g.lineWidth = Math.max(1.6, sc * .024); g.beginPath(); g.moveTo(X(top.x), Y(top.y + .02)); g.quadraticCurveTo(X(ax), Y(top.y - .08), X(ax), Y(cy0 - .14)); g.stroke();
    g.lineWidth = Math.max(.8, sc * .008);
    const fan = Math.min(rows.length, 4);
    for (let j = 0; j < rows[fan - 1]; j++) { g.beginPath(); g.moveTo(X(ax), Y(cy0 - .14)); g.lineTo(X(ax + (j - (rows[fan - 1] - 1) / 2) * dxu), Y(cy0 + (fan - 1) * dyu)); g.stroke(); }
    let n = 0;
    rows.forEach((c, r) => { for (let j = 0; j < c; j++, n++) {
      const pi = ids[n], st = people[pi].stage, kk = (o.fresh?.has(pi) ? k : 1) * (st === 'bud' ? .8 : 1), x = X(ax + (j - (c - 1) / 2) * dxu), y = Y(cy0 + r * dyu), rx = sc * .05 * kk, ry = sc * .066 * kk;
      if (rx <= 0) continue;
      g.fillStyle = st === 'bud' ? C['leaf-2'] : st === 'leaf' ? C.gold : (n % 3 ? C.date : C['date-2']);
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
      g.fillStyle = C.surface; g.globalAlpha = .28; g.beginPath(); g.ellipse(x - rx * .3, y - ry * .3, rx * .22, ry * .3, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
      pts.push({i: pi, sx: x, sy: y, r: Math.max(sc * .055, 9)});
    } });
  });
  FR.forEach(([deg, len], fi) => { if (fi % 2 === 1) frond(g, X, Y, top, deg * Math.PI / 180, len, sway(fi), C['leaf-2'], C.leaf, sc); });
  g.fillStyle = C.bark; g.beginPath(); g.arc(X(top.x), Y(top.y + .02), sc * .1, 0, TAU); g.fill();
  return ring(g, pts, o);
}
