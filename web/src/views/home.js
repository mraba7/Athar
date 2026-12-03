// The "now" page: one seed for this moment, a short list of what comes next, the tree strip.
import { ar, esc } from '../util.js';
import { isQ, actLabel } from '../seeds.js';
import { SLOTS, DAYS, slotLabel, nowCtx, hijriParts, timely } from '../time.js';
import { matn, sourceLine, sendRow } from './parts.js';

const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5];           // week starts on Saturday
const LONG_TEXT = 260;                              // longer texts are clamped on the home card
const sim = { day: null, slot: null };              // set while browsing another time

function dateLine(date) {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return DAYS[date.getDay()];
  }
}

export function renderHome(root, { seeds, store, now }) {
  const $ = id => root.querySelector('#' + id);
  const date = now(), real = nowCtx(date), dayNum = Math.floor(date.getTime() / 864e5), hijri = hijriParts(date);
  const simOn = sim.day != null || sim.slot != null;
  const ctx = { day: sim.day ?? real.day, slot: sim.slot ?? real.slot, sim: simOn };
  const T = timely(seeds, ctx, dayNum, hijri), f = T.main[0], s = seeds[f.i], done = store.doneToday();
  const long = s.text.length > LONG_TEXT;

  $('ctx-line').innerHTML = simOn
    ? `تعرض الآن وقتاً آخر: <b>${DAYS[ctx.day]} · ${slotLabel(ctx.slot)}</b>`
    : `${esc(dateLine(date))} · <b>${slotLabel(ctx.slot)}</b>`;
  $('back-now').hidden = !simOn;

  $('today').innerHTML = `<p class="lbl">بذرة هذا الوقت · ${esc(f.why)}</p>
    <h2>${esc(s.title)}</h2>
    ${s.pre ? `<p class="pre">${esc(s.pre)}</p>` : ''}
    ${matn(s, long ? 'long' : '')}
    <button type="button" class="src-link" data-seed="${f.i}">${long ? 'اقرأها كاملة · ' : ''}${isQ(s) ? sourceLine(s) : esc(s.nar) + ' · ' + esc(s.src)}</button>
    <div class="actions"><button type="button" class="btn" data-start="${f.i}">${done.has(f.i) ? 'عملت بها اليوم، أعدها' : actLabel(s)}</button></div>
    ${sendRow(seeds, f.i)}`;

  const next = T.main.slice(1).concat(T.tomorrow).slice(0, 4);
  $('next').innerHTML = (next.length
    ? `<h2 class="next-h">بعدها</h2><ul class="next">${next.map(x => `<li><button type="button" data-seed="${x.i}"><b>${esc(seeds[x.i].title)}</b><span class="when-l">${esc(x.why)}</span><span class="chev">‹</span></button></li>`).join('')}</ul>`
    : '') + `<button type="button" class="linkish" data-go="library" style="margin-top:8px">كل البذور (${ar(seeds.length)})</button>`;

  $('slots').innerHTML = SLOTS.map(sl => {
    const n = timely(seeds, { day: ctx.day, slot: sl.k, sim: true }, dayNum, null).main.filter(x => !x.fb).length;
    return `<button type="button" class="chip ${sl.k === real.slot ? 'now' : ''}" data-slot="${sl.k}" aria-pressed="${sl.k === ctx.slot}">${sl.label}${n ? `<i>${ar(n)}</i>` : ''}</button>`;
  }).join('');
  $('days').innerHTML = DAY_ORDER.map(d =>
    `<button type="button" class="chip ${d === real.day ? 'now' : ''}" data-day="${d}" aria-pressed="${d === ctx.day}">${seeds.some(x => x.days?.includes(d)) ? '<span class="mark"></span>' : ''}${DAYS[d]}</button>`).join('');

  const people = store.people().length;
  $('mini-count').textContent = people ? `شجرتك: ${ar(people)} ورقة` : 'شجرتك تبدأ بأول بذرة ترسلها';

  const dl = $('done-line');
  dl.hidden = !done.size;
  dl.textContent = done.size === 1 ? 'عملت اليوم ببذرة واحدة.' : done.size === 2 ? 'عملت اليوم ببذرتين.' : `عملت اليوم بـ ${ar(done.size)} بذور.`;
}

/** Wire the time browser once. `rerender` redraws the home page. */
export function bindHome(root, deps, rerender) {
  const real = () => nowCtx(deps.now());
  root.querySelector('#slots').addEventListener('click', e => {
    const b = e.target.closest('[data-slot]'); if (!b) return;
    sim.slot = b.dataset.slot; sim.day ??= real().day; rerender();
  });
  root.querySelector('#days').addEventListener('click', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    sim.day = Number(b.dataset.day); sim.slot ??= real().slot; rerender();
  });
  root.querySelector('#back-now').addEventListener('click', () => { sim.day = sim.slot = null; rerender(); });
}
