// "شجرتي": the people my seeds reached, drawn as a tree, wheat ears, a palm, or a chain.
import { tr, isEn, plural } from '../i18n.js';
import { cityLabel } from '../place.js';
import { ar, esc } from '../util.js';
import { isQ } from '../seeds.js';
import { withAdhkar } from '../adhkar.js';
import { groups } from '../draw/common.js';
import { drawTree, depthFor } from '../draw/tree.js';
import { visiblePeople } from '../backend.js';
import { drawWheat } from '../draw/wheat.js';
import { drawPalm } from '../draw/palm.js';

// The library plus the adhkar lists, which also reach people by a link.
let ALL = null, ALL_OF = null;
const allSeeds = () => { if (ALL_OF !== deps.seeds) { ALL = withAdhkar(deps.seeds, isEn()); ALL_OF = deps.seeds; } return ALL; };

// Arabic number agreement: [one, two, 3–10, 11+].
const count = (n, w) => isEn() ? plural(n, w[4], w[5]) : n === 1 ? w[0] : n === 2 ? w[1] : n <= 10 ? `${ar(n)} ${w[2]}` : `${ar(n)} ${w[3]}`;

const VIZ = {
  tree: { label: tr('شجرة', 'Tree'), draw: drawTree, words: ['ورقة واحدة', 'ورقتان', 'أوراق', 'ورقة', 'leaf', 'leaves'], hint: tr('اضغط أي ورقة لتعرف كيف وصلها الخير.', 'Tap any leaf to see how the good reached them.'),
    cap: tr('كل شخص ورقة تكبر مع عمله. رسمٌ استلهامًا من مثل الشجرة الطيبة في سورة إبراهيم، آية ٢٤، وليس تفسيرًا لها.', 'Each person is a leaf that grows with their deeds, inspired by the parable of the good tree (Surah Ibrahim, 14:24), not an explanation of it.'),
    legend: [['--bark', tr('الجذور: أعمالك أنت', 'Roots: your own deeds')], ['--leaf', tr('ورقة: عمل بها', 'Leaf: acted on it')], ['--flower', tr('ثمرة: علّمها لغيره', 'Fruit: passed it on')]] },
  wheat: { label: tr('سنبلة', 'Wheat'), draw: drawWheat, words: ['حبة واحدة', 'حبتان', 'حبات', 'حبة', 'grain', 'grains'], hint: tr('اضغط أي حبة لتعرف كيف وصلها الخير.', 'Tap any grain to see how the good reached them.'),
    cap: tr('كل بذرة أرسلتها سنبلة، وكل شخص حبة فيها. رسمٌ استلهامًا من مثل الحبة والسنابل في سورة البقرة، آية ٢٦١، وليس تفسيرًا لها.', 'Each seed you sent is an ear, each person a grain in it, inspired by the parable of the grain and its ears (Surah al-Baqarah, 2:261), not an explanation of it.'),
    legend: [['--grain', tr('ذهبية: عمل بها', 'Golden: acted on it')], ['--date-2', tr('ناضجة: علّمها لغيره', 'Ripe: passed it on')]] },
  palm: { label: tr('نخلة', 'Palm'), draw: drawPalm, words: ['تمرة واحدة', 'تمرتان', 'تمرات', 'تمرة', 'date', 'dates'], hint: tr('اضغط أي تمرة لتعرف كيف وصلها الخير.', 'Tap any date to see how the good reached them.'),
    cap: tr('كل بذرة أرسلتها عذق، وكل شخص تمرة فيه. شبّه النبي ﷺ المسلم بالنخلة (متفق عليه).', 'Each seed you sent is a bunch, each person a date in it. The Prophet ﷺ likened the Muslim to the palm tree (agreed upon).'),
    legend: [['--gold', tr('رطب: عمل بها', 'Fresh: acted on it')], ['--date', tr('تمر: علّمها لغيره', 'Dried: passed it on')]] },
  chain: { label: tr('السلسلة', 'Chain'), draw: null, words: ['شخص واحد', 'شخصان', 'أشخاص', 'شخصاً', 'person', 'people'], hint: '',
    cap: tr('من علّم من: طريق البذرة منك إلى آخر من وصلته.', 'Who passed it to whom: the path of the seed from you to the last person it reached.'), legend: [] },
};
const STAGE_TXT = isEn() ? { bud: 'reached them, then went on to others', leaf: 'acted on it', fruit: 'passed it on to others' }
  : { bud: 'وصلته، ثم انتقلت منه إلى غيره', leaf: 'عمل بها', fruit: 'انتقلت منه إلى غيره' };
// A name only when its owner chose one; otherwise the city their phone's time zone names.
const nm = p => p.name || (p.city ? tr(`شخص من ${p.city}`, `Someone in ${cityLabel(p.city)}`) : tr('شخص', 'Someone'));
const GROW_MS = 700, FRAME_MS = 33;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let deps, root, sel = -1, raf = 0, lastFrame = 0;
let fresh = null, grownAt = 0;       // leaves growing right now, and when they started

const people = () => visiblePeople(deps.store.people());
/** The shape shown: always the tree until the first leaf. */
const viz = () => (people().length ? deps.store.viz() : 'tree');
const GHOST_LEAVES = [[85,92],[70,105],[98,80],[210,68],[225,82],[196,58],[122,48],[110,62],[136,40],[160,62],[175,48],[150,30],[100,110],[230,100],[185,90]];
/** Before the first leaf: a faint full tree behind the real one, clearly marked as an example. */
const ghostSvg = () => `<svg class="ghost" viewBox="0 0 300 300" aria-hidden="true"><g>
  <path d="M150 290 C150 220 148 160 150 100" stroke="var(--bark)" stroke-width="10" stroke-linecap="round" fill="none"/>
  <path d="M150 170 C120 150 100 140 85 112 M150 140 C178 125 196 110 210 85 M150 115 C140 95 130 82 122 62" stroke="var(--bark)" stroke-width="5" stroke-linecap="round" fill="none"/>
  ${GHOST_LEAVES.map(([x, y], i) => `<ellipse cx="${x}" cy="${y + 12}" rx="12" ry="7" transform="rotate(${i * 37} ${x} ${y + 12})" fill="var(${i % 5 === 0 ? '--flower' : '--leaf'})"/>`).join('')}
</g></svg><span class="ghost-tag">${tr('مثال: هكذا تصبح شجرتك', 'Example: how your tree will look')}</span>`;

const shape = (P, deeds, viz) => (viz === 'tree' ? { roots: deeds, depth: P.length ? 4 : depthFor(deeds) } : {});
const opts = t => {
  const k = fresh ? Math.min(1, Math.max(0, (t - grownAt) / GROW_MS)) : 1;
  if (fresh && k >= 1 && t) fresh = null;
  return { t, k: 1 - Math.pow(1 - k, 3), fresh, sel, seeds: allSeeds(), count: n => count(n, VIZ.wheat.words), ...shape(people(), deps.store.deeds(), viz()) };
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
  const v = VIZ[viz()], cv = root.querySelector('#tree');
  if (v.draw && !cv.hidden) cv._pts = v.draw(cv, people(), opts(t));
}

function loop(now) {
  if (!root.hidden && !document.hidden && !reduced() && (people().length || deps.store.deeds()) && now - lastFrame > FRAME_MS) { lastFrame = now; draw(now); }
  raf = requestAnimationFrame(loop);
}

function info() {
  const el = root.querySelector('#leaf-info'), P = people(), p = P[sel];
  if (!p) { el.innerHTML = `<span class="muted">${P.length ? VIZ[viz()].hint : deps.store.deeds() ? tr('الجذور أعمالك أنت. وكل من يعمل ببذرة أرسلتها تنبت له ورقة.', 'The roots are your own deeds. Everyone who acts on a seed you sent grows a leaf.') : ''}</span>`; return; }
  const via = p.via < 0 ? tr('منك مباشرة', 'directly from you') : tr('عن طريق ', 'through ') + esc(nm(P[p.via]));
  el.innerHTML = isEn() ? `<b>${esc(nm(p))}</b> <span class="muted">· link ${p.ring}</span><br>Seed: “${esc(allSeeds()[p.seed].title)}”, reached them ${via}.<br><span class="muted">Status: ${STAGE_TXT[p.stage]}.</span>`
    : `<b>${esc(nm(p))}</b> <span class="muted">· الحلقة ${ar(p.ring)}</span><br>البذرة: «${esc(allSeeds()[p.seed].title)}»، وصلت ${via}.<br><span class="muted">الحالة: ${STAGE_TXT[p.stage]}.</span>`;
}

function chain() {
  const el = root.querySelector('#chain'), P = people();
  if (!P.length) { el.innerHTML = `<p class="muted">${tr('لا توجد سلسلة بعد. تظهر هنا حين تصل بذرتك إلى أحد.', 'No chain yet. It appears here once your seed reaches someone.')}</p>`; return; }
  if (!P[sel]) sel = P.findIndex(p => p.ring === Math.max(...P.map(x => x.ring)));
  const path = []; for (let j = sel; j >= 0; j = P[j].via) path.unshift(j);
  const s = allSeeds()[P[sel].seed];
  const deep = P.map((p, j) => j).filter(j => P[j].ring >= 3), ends = deep.includes(sel) ? deep.slice(0, 6) : [sel, ...deep.slice(0, 5)];
  el.innerHTML = `<p class="c-title">${isEn() ? `The path of “${esc(s.title)}” to` : `طريق «${esc(s.title)}» إلى`} <b>${esc(nm(P[sel]))}</b></p>
    <ol class="chain">
      <li class="src"><b>${tr('المصدر', 'Source')}</b><span>${isQ(s) ? `${tr('القرآن الكريم، ', 'The Quran, ')}${esc(s.sura)} ${ar(s.ayah)}` : esc(s.src)}</span></li>
      <li class="me"><b>${tr('أنت', 'You')}</b><span>${tr('أرسلت البذرة', 'sent the seed')}</span></li>
      ${path.map(j => `<li class="${j === sel ? 'end' : ''}"><b>${esc(nm(P[j]))}</b><span>${tr('الحلقة', 'link')} ${ar(P[j].ring)}</span></li>`).join('')}
    </ol>
    <p class="tiny">${tr('اختر شخصاً آخر لترى طريق البذرة إليه:', 'Pick someone else to see the seed\'s path to them:')}</p>
    <div class="chips">${ends.map(j => `<button type="button" class="chip" data-person="${j}" aria-pressed="${j === sel}">${esc(nm(P[j]))}<i>${tr('الحلقة', 'link')} ${ar(P[j].ring)}</i></button>`).join('')}</div>`;
}

// Optional name, shown only when there is a server to keep it.
const NAME_NOTE = tr('يظهر لمن تصله بذورك، ولمن وصلتك البذور عن طريقهم. بلا اسم تظهر لهم: «شخص من مدينتك».', 'Shown to people your seeds reach, and to those your seeds came through. Without a name you appear as “someone in your city”.');
const nameForm = () => !deps.backend.enabled ? '' : `<form class="myname" id="myname">
    <label for="name-in">${tr('اسمك', 'Your name')} <span class="muted">${tr('(اختياري)', '(optional)')}</span></label>
    <div class="row"><input id="name-in" maxlength="24" autocomplete="nickname" placeholder="${tr('مثال: أبو خالد', 'e.g. Abu Khalid')}" value="${esc(deps.store.name())}"><button type="submit" class="btn small ghost">${tr('حفظ', 'Save')}</button></div>
    <p class="tiny" id="name-msg" role="status">${NAME_NOTE}</p></form>`;

function side() {
  const all = deps.store.people(), P = people(), v = VIZ[viz()], el = root.querySelector('#tree-side'), deeds = deps.store.deeds();
  if (!all.length) {
    el.innerHTML = deeds
      ? `<p class="reach">${tr('بدأت شجرتك 🌱', 'Your tree has started 🌱')}</p>
      <p class="sub">${isEn() ? `You acted on seeds ${plural(deeds, 'time', 'times')}, so your tree grew roots and a trunk. Send a seed: everyone who acts on it grows a leaf.` : `${deeds === 1 ? 'عملت ببذرة واحدة' : `عملت بالبذور ${ar(deeds)} مرة`}، فنبتت لشجرتك جذور وجذع. أرسل بذرة، وكل من يعمل بها تنبت له ورقة.`}</p>
      <div class="actions"><button type="button" class="btn" data-go="seeds">${tr('أرسل أول بذرة', 'Send your first seed')}</button></div>${nameForm()}`
      : `<p class="reach">${tr('شجرتك تنتظر أول عمل', 'Your tree is waiting for your first deed')}</p>
      <p class="sub">${tr('اعمل ببذرة فتنبت جذورها، ثم أرسلها فكل من يعمل بها تنبت له ورقة.', 'Act on a seed and its roots grow; then send it, and everyone who acts on it grows a leaf.')}</p>
      <div class="actions"><button type="button" class="btn" data-go="seeds">${tr('اختر بذرة', 'Pick a seed')}</button></div>${nameForm()}`;
    return;
  }
  // Everyone it reached is counted; only who acted or passed it on is drawn and named.
  const direct = all.filter(p => p.ring === 1).length, n = st => P.filter(p => p.stage === st).length;
  el.innerHTML = `<p class="reach">${tr('وصل أثرك إلى', 'Your athar reached')} <b>${ar(all.length)}</b></p>
    <p class="sub">${tr(`أرسلتها أنت إلى ${ar(direct)}، ووصلت إلى ${ar(all.length - direct)} آخرين عن طريقهم.`, `You sent it to ${direct}, and it reached ${all.length - direct} more through them.`)}</p>
    <ul class="rings"><li><b>${ar(deeds)}</b><span>${tr('أعمالك', 'your deeds')}</span></li><li><b>${ar(n('leaf') + n('fruit'))}</b><span>${tr('عملوا بها', 'acted on it')}</span></li><li><b>${ar(n('fruit'))}</b><span>${tr('علّموها لغيرهم', 'passed it on')}</span></li></ul>
    <h2 class="sec">${tr('بذور أرسلتها', 'Seeds you sent')}</h2>
    <ul class="mine">${groups(all).map(([i, ids]) => `<li><span class="t">${esc(allSeeds()[i].title)}</span><span class="n">${count(ids.length, v.words)}</span></li>`).join('')}</ul>
    <p class="note">${tr('هذه الأرقام تظهر لك أنت فقط. لا يوجد ترتيب عام ولا مقارنة بين المستخدمين.', 'Only you see these numbers. There is no public ranking and no comparing people.')}</p>
    <div class="actions"><button type="button" class="btn ghost" data-go="seeds">${tr('أرسل بذرة جديدة', 'Send a new seed')}</button></div>${nameForm()}
    <p class="tiny center"><button type="button" class="linkish" data-recover>${tr('احفظ شجرتك برمز استرجاع', 'Keep your tree with a recovery key')}</button></p>`;
}

/** Redraw the whole page for the current drawing choice and data. */
export function renderTree() {
  // Other shapes (wheat, palm, chain) appear once the tree has its first leaf.
  const grown = people().length > 0, key = viz(), v = VIZ[key], isChain = key === 'chain';
  root.querySelector('#seg').hidden = !grown;
  root.querySelector('#seg').innerHTML = Object.keys(VIZ).map(k => `<button type="button" data-viz="${k}" aria-pressed="${k === key}">${VIZ[k].label}</button>`).join('');
  root.querySelector('#viz-cap').textContent = v.cap;
  root.querySelector('#legend').innerHTML = v.legend.map(l => `<li><i style="--c:var(${l[0]})"></i>${l[1]}</li>`).join('');
  for (const id of ['tree', 'legend', 'leaf-info']) root.querySelector('#' + id).hidden = isChain;
  root.querySelector('#chain').hidden = !isChain;
  root.querySelector('#ghost').hidden = key !== 'tree' || people().length > 0;
  side(); info();
  if (isChain) chain(); else requestAnimationFrame(() => draw(0));
}

/** Build the page once inside `el` and wire it. */
export function bindTree(el, d) {
  root = el; deps = d;
  root.innerHTML = `<div class="tree-layout">
    <div class="tree-card">
      <div class="seg" id="seg" role="group" aria-label="${tr('شكل عرض الأثر', 'How to show your athar')}"></div>
      <p class="viz-cap" id="viz-cap"></p>
      <div class="cv"><div class="ghost-box" id="ghost" hidden>${ghostSvg()}</div><canvas id="tree" aria-label="${tr('رسم أثرك: كل عنصر يمثل شخصاً وصله الخير', 'Your athar: each mark is a person the good reached')}"></canvas></div>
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
    msg.textContent = tr('جارٍ الحفظ…', 'Saving…');
    const ok = await deps.backend.setName(root.querySelector('#name-in').value);
    if (ok) root.querySelector('#name-in').value = deps.store.name();
    msg.textContent = ok === 'refused' ? tr('هذا الاسم غير مسموح. اختر اسمًا آخر (حروف وأرقام، من ٢ إلى ٢٤).', 'This name is not allowed. Choose another (letters and digits, 2–24).') : ok ? (deps.store.name() ? tr('حُفظ اسمك.', 'Name saved.') : tr('حُذف الاسم.', 'Name removed.')) : tr('تعذّر الحفظ الآن. جرّب بعد قليل.', 'Could not save now. Try again shortly.');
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
