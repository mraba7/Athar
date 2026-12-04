// The library page: search, category chips, every seed as a card.
import { tr } from '../i18n.js';
import { ar } from '../util.js';
import { searchSeeds } from '../seeds.js';
import { CATS, packet } from './parts.js';

const filter = { cat: 'all', q: '' };

export function renderLibrary(root, { seeds, store }) {
  const $ = id => root.querySelector('#' + id);
  const done = store.doneToday();
  // «سنن مهجورة» gathers the forgotten sunnahs, whatever their category.
  const favs = store.favs();
  if (filter.cat === 'fav' && !favs.length) filter.cat = 'all';
  const chips = [{ k: 'all', label: tr('الكل', 'All') }, ...(favs.length ? [{ k: 'fav', label: tr('♥ محفوظاتي', '♥ Saved') }] : []), ...CATS, { k: 'rare', label: tr('سنن مهجورة', 'Forgotten sunnahs'), c: '--gold' }];
  $('root-text').textContent = seeds[0].text;
  $('root-text').lang = 'ar';
  $('chips').innerHTML = chips.map(c => {
    const n = c.k === 'all' ? seeds.length : c.k === 'fav' ? favs.length : c.k === 'rare' ? seeds.filter(s => s.rare).length : seeds.filter(s => s.cat === c.k).length;
    return `<button type="button" class="chip" data-cat="${c.k}" aria-pressed="${filter.cat === c.k}" ${c.c ? `style="--c:var(${c.c})"` : ''}>${c.c ? '<span class="dot"></span>' : ''}${c.label}<i>${ar(n)}</i></button>`;
  }).join('');
  const list = filter.cat === 'fav' ? favs.filter(i => seeds[i] && searchSeeds([seeds[i]], filter.q, 'all').length) : searchSeeds(seeds, filter.q, filter.cat);
  $('grid').innerHTML = list.map(i => packet(seeds, i, done.has(i))).join('');
  $('empty').hidden = list.length > 0;
}

export function bindLibrary(root, rerender) {
  root.querySelector('#chips').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    filter.cat = b.dataset.cat; rerender();
  });
  root.querySelector('#q').addEventListener('input', e => { filter.q = e.target.value; rerender(); });
}
