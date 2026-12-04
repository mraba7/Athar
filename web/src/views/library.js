// The library page: search, category chips, every seed as a card.
import { tr } from '../i18n.js';
import { ar } from '../util.js';
import { searchSeeds } from '../seeds.js';
import { CATS, packet } from './parts.js';
import { adhkarReady } from './adhkar.js';
import { adhkarNow } from '../adhkar.js';

const filter = { cat: 'all', q: '' };


// «وش حالك الحين؟»: a feeling opens the library's own seeds whose text speaks to it. Only seeds
// whose words name that state are listed (distress, worry, anger, despair, provision, sleep).
const FEEL = [["مهموم", "Worried", ["دعاء الكرب", "الاستعاذة من الهم والحزن", "طمأنينة القلوب", "مع العسر يسراً"]], ["خايف", "Afraid", ["حسبنا الله ونعم الوكيل", "الاستعاذة من الهم والحزن"]], ["محبط", "Losing hope", ["لا تقنطوا من رحمة الله", "قريبٌ يجيب الدعاء", "مع العسر يسراً"]], ["غضبان", "Angry", ["لا تغضب", "القوي الحقيقي"]], ["أبي الثبات", "Wanting steadfastness", ["مصرّف القلوب", "لا تزغ قلوبنا", "علم لا ينفع"]], ["ضيق الرزق", "Tight provision", ["صلة الرحم", "ما نقصت صدقة من مال", "الغنى غنى النفس"]], ["قبل النوم", "Before sleep", ["ذكر النوم والاستيقاظ", "الوضوء قبل النوم", "نفض الفراش قبل النوم", "خواتيم سورة البقرة"]]];
export function renderLibrary(root, deps) {
  const { seeds, store } = deps;
  const $ = id => root.querySelector('#' + id);
  const done = store.doneToday();
  // «سنن مهجورة» gathers the forgotten sunnahs, whatever their category.
  const favs = store.favs();
  if (filter.cat === 'fav' && !favs.length) filter.cat = 'all';
  const chips = [{ k: 'all', label: tr('الكل', 'All') }, ...(favs.length ? [{ k: 'fav', label: tr('♥ محفوظاتي', '♥ Saved') }] : []), ...CATS, { k: 'rare', label: tr('سنن مهجورة', 'Forgotten sunnahs'), c: '--gold' }];
  $('root-text').textContent = seeds[0].text;
  // The adhkar live with the seeds: a door to them at the top of the library.
  const door = $('adh-door');
  if (door) { door.hidden = !adhkarReady(); door.href = `#adhkar/${adhkarNow(deps.place, deps.now ? deps.now() : new Date()).k}`; }
  $('root-text').lang = 'ar';
  $('chips').innerHTML = chips.map(c => {
    const n = c.k === 'all' ? seeds.length : c.k === 'fav' ? favs.length : c.k === 'rare' ? seeds.filter(s => s.rare).length : seeds.filter(s => s.cat === c.k).length;
    return `<button type="button" class="chip" data-cat="${c.k}" aria-pressed="${filter.cat === c.k && filter.feel == null}" ${c.c ? `style="--c:var(${c.c})"` : ''}>${c.c ? '<span class="dot"></span>' : ''}${c.label}<i>${ar(n)}</i></button>`;
  }).join('');
  $('feel').innerHTML = `<p class="feel-l">${tr('كيف حالك الآن؟', 'How are you right now?')}</p>` + FEEL.map(([a, e], k) => `<button type="button" data-feel="${k}" aria-pressed="${filter.feel === k}">${tr(a, e)}</button>`).join('');
  const byTitle = t => seeds.findIndex(s => (s.arTitle ?? s.title) === t);
  if (filter.feel != null) {
    const list = FEEL[filter.feel][2].map(byTitle).filter(i => i >= 0);
    $('grid').innerHTML = list.map(i => packet(seeds, i, done.has(i))).join('');
    $('empty').hidden = true;
    return;
  }
  const list = filter.cat === 'fav' ? favs.filter(i => seeds[i] && searchSeeds([seeds[i]], filter.q, 'all').length) : searchSeeds(seeds, filter.q, filter.cat);
  $('grid').innerHTML = list.map(i => packet(seeds, i, done.has(i))).join('');
  $('empty').hidden = list.length > 0;
}

export function bindLibrary(root, rerender) {
  root.querySelector('#chips').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    filter.cat = b.dataset.cat; filter.feel = null; rerender();
  });
  root.querySelector('#feel').addEventListener('click', e => {
    const b = e.target.closest('[data-feel]'); if (!b) return;
    const k = Number(b.dataset.feel); filter.feel = filter.feel === k ? null : k; rerender();
  });
  root.querySelector('#q').addEventListener('input', e => { filter.q = e.target.value; filter.feel = null; rerender(); });
}
