// "شجرتي": the people my seeds reached, drawn as a tree, wheat ears, a palm, or a chain.
import { ar, esc } from '../util.js';
import { isQ } from '../seeds.js';
import { groups } from '../draw/common.js';
import { drawTree, depthFor } from '../draw/tree.js';
import { visiblePeople } from '../backend.js';
import { drawWheat } from '../draw/wheat.js';
import { drawPalm } from '../draw/palm.js';

// Arabic number agreement: [one, two, 3–10, 11+].
const count = (n, [one, two, few, many]) => n === 1 ? one : n === 2 ? two : n <= 10 ? `${ar(n)} ${few}` : `${ar(n)} ${many}`;

const VIZ = {
  tree: { label: 'شجرة', draw: drawTree, words: ['ورقة واحدة', 'ورقتان', 'أوراق', 'ورقة'], hint: 'اضغط أي ورقة لتعرف كيف وصلها الخير.',
    cap: 'كل شخص ورقة تكبر مع عمله. من مثل الشجرة الطيبة في سورة إبراهيم، آية ٢٤.',
    legend: [['--bark', 'الجذور: أعمالك أنت'], ['--leaf', 'ورقة: عمل بها'], ['--flower', 'ثمرة: علّمها لغيره']] },
  wheat: { label: 'سنبلة', draw: drawWheat, words: ['حبة واحدة', 'حبتان', 'حبات', 'حبة'], hint: 'اضغط أي حبة لتعرف كيف وصلها الخير.',
    cap: 'كل بذرة أرسلتها سنبلة، وكل شخص حبة فيها. من مثل الحبة والسنابل في سورة البقرة، آية ٢٦١.',
    legend: [['--grain', 'ذهبية: عمل بها'], ['--date-2', 'ناضجة: علّمها لغيره']] },
  palm: { label: 'نخلة', draw: drawPalm, words: ['تمرة واحدة', 'تمرتان', 'تمرات', 'تمرة'], hint: 'اضغط أي تمرة لتعرف كيف وصلها الخير.',
    cap: 'كل بذرة أرسلتها عذق، وكل شخص تمرة فيه. شبّه النبي ﷺ المسلم بالنخلة (متفق عليه).',
    legend: [['--gold', 'رطب: عمل بها'], ['--date', 'تمر: علّمها لغيره']] },
  chain: { label: 'السلسلة', draw: null, words: ['شخص واحد', 'شخصان', 'أشخاص', 'شخصاً'], hint: '',
    cap: 'من علّم من: طريق البذرة منك إلى آخر من وصلته.', legend: [] },
};
const STAGE_TXT = { bud: 'وصلته، ثم انتقلت منه إلى غيره', leaf: 'عمل بها', fruit: 'انتقلت منه إلى غيره' };
// A name only when its owner chose one; otherwise the city their phone's time zone names.
const nm = p => p.name || (p.city ? `شخص من ${p.city}` : 'شخص');
const GROW_MS = 700, FRAME_MS = 33;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let deps, root, sel = -1, raf = 0, lastFrame = 0;
let fresh = null, grownAt = 0;       // leaves growing right now, and when they started

const people = () => visiblePeople(deps.store.people());
const shape = (P, deeds, viz) => (viz === 'tree' ? { roots: deeds, depth: P.length ? 4 : depthFor(deeds) } : {});
const opts = t => {
  const k = fresh ? Math.min(1, Math.max(0, (t - grownAt) / GROW_MS)) : 1;
  if (fresh && k >= 1 && t) fresh = null;
  return { t, k: 1 - Math.pow(1 - k, 3), fresh, sel, seeds: deps.seeds, count: n => count(n, VIZ.wheat.words), ...shape(people(), deps.store.deeds(), deps.store.viz()) };
};

/** The small tree on the home page: my deeds as roots, the people I reached as leaves. */
export function drawMini(canvas, store) {
  const P = visiblePeople(store.people());
  drawTree(canvas, P, { t: 0, k: 1, fresh: null, sel: null, seeds: [], ...shape(P, store.deeds(), 'tree') });
}

/** Grow the leaves I have not seen yet, once, and remember them as seen. */
export function growNew() {
  if (!deps) return;
  const P = people(), seen = new Set(deps.store.seenLeaves());
  const isNew = P.map((p, i) => (p.stage !== 'bud' && !seen.has(p.key) ? i : -1)).filter(i => i >= 0);
  deps.store.setSeenLeaves(P.filter(p => p.stage !== 'bud').map(p => p.key));
  deps.backend.seen(P.filter(p => p.stage !== 'bud').length);
  if (!isNew.length || reduced()) return;
  fresh = new Set(isNew); grownAt = performance.now();
}

function draw(t = 0) {
  const v = VIZ[deps.store.viz()], cv = root.querySelector('#tree');
  if (v.draw && !cv.hidden) cv._pts = v.draw(cv, people(), opts(t));
}

function loop(now) {
  if (!root.hidden && !document.hidden && !reduced() && (people().length || deps.store.deeds()) && now - lastFrame > FRAME_MS) { lastFrame = now; draw(now); }
  raf = requestAnimationFrame(loop);
}

function info() {
  const el = root.querySelector('#leaf-info'), P = people(), p = P[sel];
  if (!p) { el.innerHTML = `<span class="muted">${P.length ? VIZ[deps.store.viz()].hint : deps.store.deeds() ? 'الجذور أعمالك أنت. وكل من يعمل ببذرة أرسلتها تنبت له ورقة.' : ''}</span>`; return; }
  const via = p.via < 0 ? 'منك مباشرة' : 'عن طريق ' + esc(nm(P[p.via]));
  el.innerHTML = `<b>${esc(nm(p))}</b> <span class="muted">· الحلقة ${ar(p.ring)}</span><br>البذرة: «${esc(deps.seeds[p.seed].title)}»، وصلت ${via}.<br><span class="muted">الحالة: ${STAGE_TXT[p.stage]}.</span>`;
}

function chain() {
  const el = root.querySelector('#chain'), P = people();
  if (!P.length) { el.innerHTML = '<p class="muted">لا توجد سلسلة بعد. تظهر هنا حين تصل بذرتك إلى أحد.</p>'; return; }
  if (!P[sel]) sel = P.findIndex(p => p.ring === Math.max(...P.map(x => x.ring)));
  const path = []; for (let j = sel; j >= 0; j = P[j].via) path.unshift(j);
  const s = deps.seeds[P[sel].seed];
  const deep = P.map((p, j) => j).filter(j => P[j].ring >= 3), ends = deep.includes(sel) ? deep.slice(0, 6) : [sel, ...deep.slice(0, 5)];
  el.innerHTML = `<p class="c-title">طريق «${esc(s.title)}» إلى <b>${esc(nm(P[sel]))}</b></p>
    <ol class="chain">
      <li class="src"><b>المصدر</b><span>${isQ(s) ? `القرآن الكريم، ${esc(s.sura)} ${ar(s.ayah)}` : esc(s.src)}</span></li>
      <li class="me"><b>أنت</b><span>أرسلت البذرة</span></li>
      ${path.map(j => `<li class="${j === sel ? 'end' : ''}"><b>${esc(nm(P[j]))}</b><span>الحلقة ${ar(P[j].ring)}</span></li>`).join('')}
    </ol>
    <p class="tiny">اختر شخصاً آخر لترى طريق البذرة إليه:</p>
    <div class="chips">${ends.map(j => `<button type="button" class="chip" data-person="${j}" aria-pressed="${j === sel}">${esc(nm(P[j]))}<i>الحلقة ${ar(P[j].ring)}</i></button>`).join('')}</div>`;
}

// Optional name, shown only when there is a server to keep it.
const NAME_NOTE = 'يظهر لمن تصله بذورك، ولمن وصلتك البذور عن طريقهم. بلا اسم تظهر لهم: «شخص من مدينتك».';
const nameForm = () => !deps.backend.enabled ? '' : `<form class="myname" id="myname">
    <label for="name-in">اسمك <span class="muted">(اختياري)</span></label>
    <div class="row"><input id="name-in" maxlength="24" autocomplete="nickname" placeholder="مثال: أبو خالد" value="${esc(deps.store.name())}"><button type="submit" class="btn small ghost">حفظ</button></div>
    <p class="tiny" id="name-msg" role="status">${NAME_NOTE}</p></form>`;

function side() {
  const all = deps.store.people(), P = people(), v = VIZ[deps.store.viz()], el = root.querySelector('#tree-side'), deeds = deps.store.deeds();
  if (!all.length) {
    el.innerHTML = deeds
      ? `<p class="reach">بدأت شجرتك 🌱</p>
      <p class="sub">${deeds === 1 ? 'عملت ببذرة واحدة' : `عملت بالبذور ${ar(deeds)} مرة`}، فنبتت لشجرتك جذور وجذع. أرسل بذرة، وكل من يعمل بها تنبت له ورقة.</p>
      <div class="actions"><button type="button" class="btn" data-go="seeds">أرسل أول بذرة</button></div>${nameForm()}`
      : `<p class="reach">شجرتك تنتظر أول عمل</p>
      <p class="sub">اعمل ببذرة فتنبت جذورها، ثم أرسلها فكل من يعمل بها تنبت له ورقة.</p>
      <div class="actions"><button type="button" class="btn" data-go="seeds">اختر بذرة</button></div>${nameForm()}`;
    return;
  }
  // Everyone it reached is counted; only who acted or passed it on is drawn and named.
  const direct = all.filter(p => p.ring === 1).length, n = st => P.filter(p => p.stage === st).length;
  el.innerHTML = `<p class="reach">وصل أثرك إلى <b>${ar(all.length)}</b></p>
    <p class="sub">أرسلتها أنت إلى ${ar(direct)}، ووصلت إلى ${ar(all.length - direct)} آخرين عن طريقهم.</p>
    <ul class="rings"><li><b>${ar(deeds)}</b><span>أعمالك</span></li><li><b>${ar(n('leaf') + n('fruit'))}</b><span>عملوا بها</span></li><li><b>${ar(n('fruit'))}</b><span>علّموها لغيرهم</span></li></ul>
    <h2 class="sec">بذور أرسلتها</h2>
    <ul class="mine">${groups(all).map(([i, ids]) => `<li><span class="t">${esc(deps.seeds[i].title)}</span><span class="n">${count(ids.length, v.words)}</span></li>`).join('')}</ul>
    <p class="note">هذه الأرقام تظهر لك أنت فقط. لا يوجد ترتيب عام ولا مقارنة بين المستخدمين.</p>
    <div class="actions"><button type="button" class="btn ghost" data-go="seeds">أرسل بذرة جديدة</button></div>${nameForm()}`;
}

/** Redraw the whole page for the current drawing choice and data. */
export function renderTree() {
  const key = deps.store.viz(), v = VIZ[key], isChain = key === 'chain';
  root.querySelector('#seg').innerHTML = Object.keys(VIZ).map(k => `<button type="button" data-viz="${k}" aria-pressed="${k === key}">${VIZ[k].label}</button>`).join('');
  root.querySelector('#viz-cap').textContent = v.cap;
  root.querySelector('#legend').innerHTML = v.legend.map(l => `<li><i style="--c:var(${l[0]})"></i>${l[1]}</li>`).join('');
  for (const id of ['tree', 'legend', 'leaf-info']) root.querySelector('#' + id).hidden = isChain;
  root.querySelector('#chain').hidden = !isChain;
  side(); info();
  if (isChain) chain(); else requestAnimationFrame(() => draw(0));
}

/** Build the page once inside `el` and wire it. */
export function bindTree(el, d) {
  root = el; deps = d;
  root.innerHTML = `<div class="tree-layout">
    <div class="tree-card">
      <div class="seg" id="seg" role="group" aria-label="شكل عرض الأثر"></div>
      <p class="viz-cap" id="viz-cap"></p>
      <canvas id="tree" aria-label="رسم أثرك: كل عنصر يمثل شخصاً وصله الخير"></canvas>
      <ul class="legend" id="legend"></ul>
      <div class="leaf-info" id="leaf-info" role="status"></div>
      <div class="chain-box" id="chain" hidden></div>
    </div>
    <div id="tree-side"></div>
  </div>`;
  root.addEventListener('submit', async e => {
    if (e.target.id !== 'myname') return;
    e.preventDefault();
    const msg = root.querySelector('#name-msg');
    msg.textContent = 'جارٍ الحفظ…';
    const ok = await deps.backend.setName(root.querySelector('#name-in').value);
    if (ok) root.querySelector('#name-in').value = deps.store.name();
    msg.textContent = ok ? (deps.store.name() ? 'حُفظ اسمك.' : 'حُذف الاسم.') : 'تعذّر الحفظ الآن. جرّب بعد قليل.';
  });
  root.querySelector('#seg').addEventListener('click', e => {
    const b = e.target.closest('[data-viz]'); if (!b) return;
    deps.store.setViz(b.dataset.viz); if (b.dataset.viz === 'chain' && !(people()[sel]?.ring >= 3)) sel = -1;
    renderTree();
  });
  root.querySelector('#tree').addEventListener('click', e => {
    const cv = e.currentTarget, r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = Infinity;
    for (const p of cv._pts ?? []) { const dd = Math.hypot(p.sx - x, p.sy - y); if (dd < Math.max(p.r * 1.5, 20) && dd < bd) { bd = dd; best = p.i; } }
    sel = best; info(); draw(0);
  });
  root.querySelector('#chain').addEventListener('click', e => { const b = e.target.closest('[data-person]'); if (b) { sel = Number(b.dataset.person); chain(); } });
  new ResizeObserver(() => draw(0)).observe(root);
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
