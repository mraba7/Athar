// Wheat ears: every seed sent is an ear, every person a grain. Green = opened, gold = acted, brown = passed on.
// Options for every drawing: o = {t: animation time (0 = still), k: growth 0..1 of the people in the Set o.fresh, fresh, sel, seeds}.
// o.count(n) returns the label under an ear, e.g. '٣ حبات'.
import { TAU, tokens, prep, fit, ring, groups } from './common.js';

export function drawWheat(cv, people, o) {
  const P = prep(cv); if (!P) return [];
  const C = tokens(), { t = 0, k = 1 } = o; const {g, w, h} = P, pts = [];
  const found = groups(people).slice(0, 7), G = found.length ? found : [[null, []]];   // no one yet: one bare stalk
  const m = G.length, gl = .17, step = .125, stem = 1.15, sp = m > 4 ? .62 : m > 3 ? .75 : .92;
  const rowsMax = Math.ceil(Math.max(...G.map(x => x[1].length)) / 2), H = stem + rowsMax * step + gl * 2.6;
  const half = (m - 1) / 2, reach = Math.sin(half * .17 + .06) * H + half * sp + .45;
  const f = fit(w, h, {x0: -reach, x1: reach, y0: -H - .05, y1: .56}), sc = f.sc, X = x => f.ox + x * sc, Y = y => f.oy + y * sc;
  g.strokeStyle = C.line; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(-reach * .9), Y(0)); g.lineTo(X(reach * .9), Y(0)); g.stroke();
  G.forEach(([seed, ids], si) => {
    const bx = (si - half) * sp, tilt = (si - half) * .17 + (t ? Math.sin(t / 1500 + si * 1.3) * .035 : 0);
    const dx = Math.sin(tilt), dy = -Math.cos(tilt), nx = Math.cos(tilt), ny = Math.sin(tilt);
    const L = stem + Math.ceil(ids.length / 2) * step;
    g.strokeStyle = C['leaf-2']; g.lineWidth = Math.max(1.5, sc * .022); g.beginPath(); g.moveTo(X(bx), Y(0)); g.lineTo(X(bx + dx * L), Y(dy * L)); g.stroke();
    const sd0 = si % 2 ? 1 : -1, b0x = bx + dx * .3, b0y = dy * .3;
    g.fillStyle = C['leaf-2']; g.beginPath(); g.moveTo(X(b0x), Y(b0y));
    g.quadraticCurveTo(X(b0x + nx * sd0 * .3 + dx * .22), Y(b0y + ny * sd0 * .3 + dy * .22), X(b0x + nx * sd0 * .46 + dx * .6), Y(b0y + ny * sd0 * .46 + dy * .6));
    g.quadraticCurveTo(X(b0x + nx * sd0 * .14 + dx * .36), Y(b0y + ny * sd0 * .14 + dy * .36), X(b0x), Y(b0y)); g.fill();
    ids.forEach((pi, j) => {
      const row = Math.floor(j / 2), sd = j % 2 ? 1 : -1, d = stem + row * step, st = people[pi].stage, gL = sc * gl * (st === 'bud' ? .78 : 1) * (o.fresh?.has(pi) ? k : 1);
      if (gL <= 0) return;
      const px = bx + dx * d + nx * sd * .04, py = dy * d + ny * sd * .04, a = tilt - Math.PI / 2 + sd * .42;
      const col = st === 'bud' ? C['leaf-2'] : st === 'fruit' ? C['date-2'] : C.grain;
      g.save(); g.translate(X(px), Y(py)); g.rotate(a);
      g.strokeStyle = col; g.lineWidth = Math.max(.8, sc * .008); g.beginPath(); g.moveTo(gL * .9, 0); g.lineTo(gL * 2.3, 0); g.stroke();
      g.fillStyle = col; g.beginPath(); g.ellipse(gL * .5, 0, gL * .5, gL * .21, 0, 0, TAU); g.fill();
      g.restore();
      pts.push({i: pi, sx: X(px) + Math.cos(a) * gL * .5, sy: Y(py) + Math.sin(a) * gL * .5, r: Math.max(gL * .45, 9)});
    });
    if (seed == null) return;
    const fs = Math.max(11, Math.min(14, sc * .095));
    g.fillStyle = C.ink; g.textAlign = 'center'; g.direction = 'rtl'; g.font = '600 ' + fs + 'px "IBM Plex Sans Arabic", sans-serif';
    // A title too long for its place is shortened with «…», never squeezed into tiny letters.
    const room = sc * sp * .94; let t = o.seeds[seed].title;
    if (g.measureText(t).width > room) { while (t.length > 2 && g.measureText(t + '…').width > room) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
    g.fillText(t, X(bx), Y(.08) + fs);
    g.fillStyle = C.muted; g.font = '500 ' + (fs - 1) + 'px "IBM Plex Sans Arabic", sans-serif';
    g.fillText(o.count(ids.length), X(bx), Y(.08) + fs * 2.4, sc * sp * .94);
  });
  return ring(g, pts, o);
}
