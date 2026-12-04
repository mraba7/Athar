// The "now" page: one seed for this moment (by my prayer times when my place is known), my
// daily وِرد, what comes next, how far this seed went, a review when one is due, the tree strip.
import { ar, esc } from '../util.js';
import { isQ, actLabel } from '../seeds.js';
import { SLOTS, DAYS, slotLabel, hijriParts, timely, ctxAt } from '../time.js';
import { prayerTimes, prayerSlot, currentPrayer, PRAYER_NAMES } from '../prayer.js';
import { cityLabel } from '../place.js';
import { inApp, isIOS, canPrompt, promptInstall, wantCard } from '../install.js';
import { copyText } from './parts.js';
import { tr, isEn, plural } from '../i18n.js';
import { matn, sourceLine, sendRow, catOf, ICON_PIN, ICON_MARK } from './parts.js';

const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5];           // week starts on Saturday
const LONG_TEXT = 260;                              // longer texts are clamped on the home card
const REACH_TTL = 120000;                           // ask the server again after two minutes
const sim = { day: null, slot: null };              // set while browsing another time
const reachCache = new Map();                       // seed number → { at, r }

function dateLine(date) {
  try {
    return new Intl.DateTimeFormat(isEn() ? 'en-u-ca-islamic-umalqura' : 'ar-SA-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return DAYS[date.getDay()];
  }
}
const clock = (d, tz) => { try { return new Intl.DateTimeFormat(isEn() ? 'en-GB' : 'ar-SA', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(d); } catch { return ''; } };

let showTimes = false, showSteps = false;
// Seasons announced a week ahead, by the Umm al-Qura calendar: [key, Hijri month, day, extra seed titles].
const SEASONS = [['رمضان', 9, 1, ['الثلث الأخير من الليل', 'ولو بشق تمرة']], ['٩ ذي الحجة', 12, 9, []], ['١٠ محرم', 1, 10, []]];
const SEASON_NAME = { 'رمضان': ['رمضان', 'Ramadan'], '٩ ذي الحجة': ['يوم عرفة', 'the Day of Arafah'], '١٠ محرم': ['يوم عاشوراء', 'the Day of Ashura'] };
/** The season starting within the next seven days → { key, days, idx } or null. */
function comingSeason(seeds, date) {
  for (let k = 1; k <= 7; k++) {
    const d = new Date(date); d.setDate(d.getDate() + k);
    const h = hijriParts(d); if (!h) return null;
    const s = SEASONS.find(x => x[1] === h.m && x[2] === h.d);
    if (s) {
      const idx = seeds.map((x, i) => i).filter(i => seeds[i].season === s[0] || s[3].includes(seeds[i].arTitle ?? seeds[i].title));
      return { key: s[0], days: k, idx };
    }
  }
  return null;
}
const daysLeft = n => (isEn() ? plural(n, 'day', 'days') : n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : `${ar(n)} أيام`);
function seasonCard(seeds, c) {
  const [arN, enN] = SEASON_NAME[c.key];
  return `<section class="season-card"><span class="moon" aria-hidden="true"></span>
    <h2>${isEn() ? `${daysLeft(c.days)} until ${enN}` : `باقي ${daysLeft(c.days)} على ${arN}`}</h2>
    <p>${tr('بذور الموسم جاهزة، أرسلها قبل دخوله. (حسب تقويم أم القرى)', 'The season’s seeds are ready: send them before it begins. (Umm al-Qura calendar)')}</p>
    <div class="season-seeds">${c.idx.map(i => `<button type="button" data-seed="${i}">${esc(seeds[i].title)}</button>`).join('')}</div></section>`;
}
const SHARE_ICON = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
/** "Keep Daily Athar on your screen": from the second day of visits until installed or dismissed. */
function installCard() {
  const steps = isIOS()
    ? [tr(`اضغط زر المشاركة ${SHARE_ICON} في سفاري`, `Tap Share ${SHARE_ICON} in Safari`), tr('اختر «إضافة إلى الشاشة الرئيسية»', 'Choose “Add to Home Screen”'), tr('اضغط «إضافة»', 'Tap “Add”')]
    : [tr('افتح قائمة المتصفح ⋮', 'Open the browser menu ⋮'), tr('اختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق»', 'Choose “Add to Home screen” or “Install app”')];
  const body = inApp()
    ? `<p class="sub">${tr('فتحت الموقع من داخل تطبيق آخر. انسخ الرابط وافتحه في سفاري أو كروم لتتمكن من تثبيته.', 'You opened this inside another app. Copy the link and open it in Safari or Chrome to install it from there.')}</p>
      <div class="inst-row"><button type="button" class="pill big wa" data-inst="copy">${tr('نسخ الرابط', 'Copy link')}</button><button type="button" class="pill big more" data-inst="later">${tr('لاحقًا', 'Later')}</button></div>`
    : `<p class="sub">${tr('يفتح بضغطة مثل التطبيق، دون متجر. وفي الآيفون لا تعمل التذكيرات إلا بعد التثبيت.', 'Opens with one tap like an app, no store needed. On iPhone, reminders work only after this.')}</p>
      <div class="inst-row">${canPrompt() ? `<button type="button" class="pill big wa" data-inst="prompt">${tr('ثبّته الآن', 'Install now')}</button>` : `<button type="button" class="pill big wa" data-inst="how" aria-expanded="${showSteps}">${tr('كيف أضيفه؟', 'How?')}</button>`}<button type="button" class="pill big more" data-inst="later">${tr('لاحقًا', 'Later')}</button></div>
      ${showSteps ? `<ol class="inst-steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol>` : ''}`;
  return `<section class="card inst-card"><div class="inst-h"><span class="inst-ic">${ICON_MARK}</span><h2>${tr('أضف «سلسلة الأثر» إلى شاشتك', 'Keep Daily Athar on your home screen')}</h2></div>${body}</section>`;
}
/** The next of the five prayers after `date` (tomorrow's Fajr after Isha). */
function nextPrayer(T, date, place) {
  for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) if (T[k] > date) return { k, at: T[k] };
  const t = new Date(date); t.setDate(t.getDate() + 1);
  return { k: 'fajr', at: prayerTimes(place, t).fajr };
}
/** "ساعتين و٢٠ دقيقة" / "2 h 20 min". */
function dur(ms) {
  const all = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(all / 60), m = all % 60;
  if (isEn()) return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
  const H = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? `${ar(h)} ساعات` : `${ar(h)} ساعة`;
  const M = m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? `${ar(m)} دقائق` : `${ar(m)} دقيقة`;
  return h ? (m ? `${H} و${M}` : H) : M;
}

function ago(iso, now) {
  const m = Math.max(0, Math.round((now - new Date(iso)) / 6e4));
  if (m < 2) return tr('الآن', 'just now');
  if (m < 60) return tr(m <= 10 ? `قبل ${ar(m)} دقائق` : `قبل ${ar(m)} دقيقة`, `${m} min ago`);
  const h = Math.round(m / 60);
  if (isEn()) return h < 24 ? `${plural(h, 'hour', 'hours')} ago` : 'days ago';
  return h < 24 ? (h === 1 ? 'قبل ساعة' : h === 2 ? 'قبل ساعتين' : `قبل ${ar(h)} ساعات`) : 'قبل أيام';
}

/** The seed's reach box: people who acted on it, sent it, countries, and the latest city. */
function reachHtml(r, now) {
  // No counts on the home page (numbers on deeds invite pride): only that the seed is alive.
  if (!r || !r.acted) return `<p class="reach-line quiet">${tr('أرسلها، وكل من يعمل بها عن طريقك تنبت له ورقة في شجرتك 🌱', 'Send it: everyone who acts on it through you grows a leaf on your tree 🌱')}</p>`;
  return r.last?.city
    ? `<p class="reach-last">🌱 ${tr('آخر من عمل بها: شخص من', 'Last to act on it: someone in')} <b>${esc(cityLabel(r.last.city))}</b> · ${ago(r.last.at, now)}</p>`
    : `<p class="reach-last">🌱 ${tr('يعمل بها الناس، أرسلها لمن تحب.', 'People are acting on it. Send it to someone you love.')}</p>`;
}

async function fillReach(root, deps, i) {
  const box = root.querySelector('#reach'); if (!box || !deps.backend.enabled) return;
  const n = i + 1, hit = reachCache.get(n), now = deps.now();
  if (hit && now - hit.at < REACH_TTL) { box.innerHTML = reachHtml(hit.r, now); return; }
  const r = await deps.backend.reach(n);
  if (r) reachCache.set(n, { at: now, r });
  const still = root.querySelector('#reach');
  if (still && still.dataset.seed === String(i)) still.innerHTML = reachHtml(r, now);
}

export function renderHome(root, deps) {
  const { seeds, store, now, place } = deps;
  const $ = id => root.querySelector('#' + id);
  const date = now(), dayNum = Math.floor(date.getTime() / 864e5), hijri = hijriParts(date);
  const real = ctxAt(date, place, prayerTimes, prayerSlot);
  const season = comingSeason(seeds, date);
  $('season').innerHTML = season && season.idx.length ? seasonCard(seeds, season) : '';
  $('install').innerHTML = wantCard(store, deps.visits || 0) ? installCard() : '';
  const simOn = sim.day != null || sim.slot != null;
  const ctx = { day: sim.day ?? real.day, slot: sim.slot ?? real.slot, sim: simOn };
  const T = timely(seeds, ctx, dayNum, hijri), f = T.main[0], s = seeds[f.i], done = store.doneToday();
  const long = s.text.length > LONG_TEXT;

  const city = place ? `<button type="button" class="city" data-city ${place.pick ? '' : 'disabled'}>${ICON_PIN}${esc(cityLabel(place.city))}</button>` : '';
  $('ctx-line').innerHTML = simOn
    ? `${tr('تعرض الآن وقتاً آخر:', 'Showing another time:')} <b>${DAYS[ctx.day]} · ${slotLabel(ctx.slot)}</b>`
    : `${esc(dateLine(date))} · <b>${slotLabel(ctx.slot)}</b>${city ? ' ' + city : ''}`;
  $('back-now').hidden = !simOn;
  // Browsing other times comes after the first deed.
  $('when').hidden = !store.deeds() && !simOn;

  // In Saudi Arabia the time zone cannot tell Makkah from Riyadh: ask once, before the times count.
  const askCity = place?.pick && !store.city() ? `<div class="ask-city" role="group" aria-label="${tr('اختر مدينتك', 'Choose your city')}"><p>${tr('وش مدينتك؟ عليها تُحسب مواقيت الصلاة والتذكيرات.', 'Which city are you in? Prayer times and reminders follow it.')}</p>
    <div class="chips wrap">${['مكة المكرمة', 'المدينة المنورة', 'الرياض', 'جدة'].map(c => `<button type="button" class="chip" data-pick-city="${esc(c)}">${esc(cityLabel(c))}</button>`).join('')}<button type="button" class="chip" data-city>${tr('غيرها…', 'Other…')}</button></div></div>` : '';
  // One line: the next prayer and how long until it; the five prayers open under it on demand.
  const P = real.T;
  const nx = P && !simOn ? nextPrayer(P, date, place) : null;
  $('times').innerHTML = askCity + (!nx ? '' : `<div class="nextp"><span class="np-l">${tr('الصلاة القادمة', 'Next prayer')}</span>
    <b>${PRAYER_NAMES[nx.k]} ${clock(nx.at, place.tz)}</b><span class="np-in">${tr('بعد', 'in')} ${dur(nx.at - date)}</span>
    <button type="button" class="linkish np-all" data-times aria-expanded="${showTimes}">${showTimes ? tr('إخفاء', 'Hide') : tr('كل المواقيت', 'All times')}</button></div>` + (!showTimes ? '' : `<ul class="times" aria-label="${tr('مواقيت الصلاة في', 'Prayer times in')} ${esc(cityLabel(place.city))}">${Object.keys(PRAYER_NAMES).map(k =>
    `<li class="${k === currentPrayer(P, date) ? 'now' : ''}"><b>${PRAYER_NAMES[k]}</b><span>${clock(P[k], place.tz)}</span></li>`).join('')}</ul>`));

  // وِردي: the seeds I chose to keep daily; each opens its act step, so it counts like any other.
  const wird = store.wird().filter(i => seeds[i]);
  const wdone = wird.filter(i => done.has(i)).length;
  $('wird').innerHTML = wird.length ? `<section class="card wird-card" aria-label="${tr('وِردي اليوم', 'My daily wird')}">
    <div class="card-h"><h2>${tr('وِردي اليوم', 'My daily wird')}</h2><span class="muted">${ar(wdone)} ${tr('من', 'of')} ${ar(wird.length)}</span></div>
    <div class="prog"><i style="width:${(wdone / wird.length * 100).toFixed(0)}%"></i></div>
    <ul class="wird">${wird.map(i => `<li><button type="button" data-start="${i}" class="${done.has(i) ? 'on' : ''}"><span class="ck" aria-hidden="true">✓</span><b>${esc(seeds[i].title)}</b><span class="muted">${done.has(i) ? tr('تمّ اليوم', 'Done today') : actLabel(seeds[i])}</span></button></li>`).join('')}</ul>
    ${wdone === wird.length ? `<p class="tiny">${tr('تمّ وِردك اليوم، تقبّل الله منك. يبدأ من جديد غداً، بلا عدّاد ينقطع.', 'Your wird is done today, may Allah accept it from you. It starts again tomorrow, with no streak to break.')}</p>` : ''}</section>` : '';

  $('today').innerHTML = `<p class="lbl">${tr('بذرة هذا الوقت', 'Seed for this moment')} · ${esc(f.why)}</p>
    <h2>${esc(s.title)}</h2>
    ${s.pre ? `<p class="pre">${esc(s.pre)}</p>` : ''}
    ${matn(s, long ? 'long' : '')}
    <button type="button" class="src-link" data-seed="${f.i}">${long ? tr('اقرأها كاملة · ', 'Read it all · ') : ''}${isQ(s) ? sourceLine(s) : esc(s.nar) + ' · ' + esc(s.src)}</button>
    <div class="actions"><button type="button" class="btn" data-start="${f.i}">${done.has(f.i) ? tr('عملت بها اليوم، أعدها', 'Done today. Again?') : actLabel(s)}</button></div>
    ${sendRow(seeds, f.i, deps.canVoice)}
    <div id="reach" data-seed="${f.i}"></div>`;
  fillReach(root, deps, f.i);

  // Review: seeds I acted on, asked again after three days (two weeks once answered right).
  const due = store.dueReviews().filter(i => seeds[i]?.q);
  $('review').innerHTML = due.length ? `<section class="card review-card" aria-label="${tr('راجع بذورك', 'Review your seeds')}">
    <h2>${tr('راجع بذورك', 'Review your seeds')}</h2><p class="pre">${isEn() ? `${plural(Math.min(due.length, 3), 'seed', 'seeds')} you acted on. One minute, and it stays with you.` : `${due.length === 1 ? 'بذرة عملت بها' : `${ar(Math.min(due.length, 3))} بذور عملت بها`}. دقيقة واحدة لتثبت في ذاكرتك.`}</p>
    <button type="button" class="btn" data-review>${tr('ابدأ المراجعة', 'Start review')}</button></section>` : '';

  const next = T.main.slice(1).concat(T.tomorrow).slice(0, 4);
  $('next').innerHTML = (next.length
    ? `<h2 class="next-h">${tr('بعدها', 'Next')}</h2><ul class="next">${next.map(x => {
      // Its kind, in its colour; the time only when it is not this same moment.
      const c = catOf(seeds[x.i].cat), why = x.why !== f.why ? `<span class="when-l">${esc(x.why)}</span>` : '';
      return `<li><button type="button" data-seed="${x.i}"><b>${esc(seeds[x.i].title)}</b>${why}<span class="kind" style="--c:var(${c?.c || '--leaf'})">${c?.one || ''}</span><span class="chev">${tr('‹', '›')}</span></button></li>`;
    }).join('')}</ul>`
    : '') + `<button type="button" class="linkish" data-go="library" style="margin-top:8px">${tr('كل البذور', 'All seeds')} (${ar(seeds.length)})</button>`;

  $('slots').innerHTML = SLOTS.map(sl => {
    const n = timely(seeds, { day: ctx.day, slot: sl.k, sim: true }, dayNum, null).main.filter(x => !x.fb).length;
    return `<button type="button" class="chip ${sl.k === real.slot ? 'now' : ''}" data-slot="${sl.k}" aria-pressed="${sl.k === ctx.slot}">${sl.label}${n ? `<i>${ar(n)}</i>` : ''}</button>`;
  }).join('');
  $('days').innerHTML = DAY_ORDER.map(d =>
    `<button type="button" class="chip ${d === real.day ? 'now' : ''}" data-day="${d}" aria-pressed="${d === ctx.day}">${seeds.some(x => x.days?.includes(d)) ? '<span class="mark"></span>' : ''}${DAYS[d]}</button>`).join('');

  const leaves = store.people().filter(p => p.stage !== 'bud').length, deeds = store.deeds();
  $('mini-count').textContent = leaves ? tr(`شجرتك: ${ar(leaves)} ورقة`, `Your tree: ${plural(leaves, 'leaf', 'leaves')}`) : deeds ? tr('بدأت شجرتك من أعمالك', 'Your tree has started from your deeds') : tr('شجرتك تبدأ بأول عمل', 'Your tree starts with your first deed');
  // Before any deed or leaf there is no tree to draw: a sprout stands in for it.
  root.querySelector('.strip')?.classList.toggle('bare', !leaves && !deeds);

  const dl = $('done-line');
  dl.hidden = !done.size;
  dl.textContent = isEn() ? `Today you acted on ${plural(done.size, 'seed', 'seeds')}.` : done.size === 1 ? 'عملت اليوم ببذرة واحدة.' : done.size === 2 ? 'عملت اليوم ببذرتين.' : `عملت اليوم بـ ${ar(done.size)} بذور.`;
}

/** Wire the time browser once. `rerender` redraws the home page. */
export function bindHome(root, deps, rerender) {
  const real = () => ctxAt(deps.now(), deps.place, prayerTimes, prayerSlot);
  root.querySelector('#slots').addEventListener('click', e => {
    const b = e.target.closest('[data-slot]'); if (!b) return;
    sim.slot = b.dataset.slot; sim.day ??= real().day; rerender();
  });
  root.querySelector('#days').addEventListener('click', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    sim.day = Number(b.dataset.day); sim.slot ??= real().slot; rerender();
  });
  root.querySelector('#back-now').addEventListener('click', () => { sim.day = sim.slot = null; rerender(); });
  root.querySelector('#install').addEventListener('click', async e => {
    const b = e.target.closest('[data-inst]'); if (!b) return;
    const k = b.dataset.inst;
    if (k === 'how') { showSteps = !showSteps; rerender(); }
    if (k === 'later') { deps.store.setInstall('later:' + deps.store.laterDay(14)); rerender(); }
    if (k === 'copy') copyText(location.origin + location.pathname, b);
    if (k === 'prompt') { if (await promptInstall()) deps.store.setInstall('done'); rerender(); }
  });
  root.querySelector('#times').addEventListener('click', e => { if (e.target.closest('[data-times]')) { showTimes = !showTimes; rerender(); } });
}
