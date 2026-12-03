function qpt(p0, p1, p2, u){ const a = 1 - u; return {x: a * a * p0.x + 2 * a * u * p1.x + u * u * p2.x, y: a * a * p0.y + 2 * a * u * p1.y + u * u * p2.y, tx: 2 * a * (p1.x - p0.x) + 2 * u * (p2.x - p1.x), ty: 2 * a * (p1.y - p0.y) + 2 * u * (p2.y - p1.y)}; }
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
