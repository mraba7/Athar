const SEEDS = /*SEEDS*/;
const CATS = [
  {k:'دعاء', label:'أدعية', c:'--c-dua'},
  {k:'ذكر',  label:'أذكار', c:'--c-dhikr'},
  {k:'سنة',  label:'سنن',   c:'--c-sunnah'},
  {k:'خلق',  label:'أخلاق', c:'--c-khuluq'},
  {k:'آية',  label:'آيات',  c:'--c-ayah'}
];
const catOf = k => CATS.find(c => c.k === k);
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const pad = n => ar(String(n).padStart(2, '0'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm = s => s.replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const $ = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function rng(seed){ let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

const isQ = s => s.cat === 'آية';
const srcLabel = s => s.lafz ? s.src + '، ' + s.lafz : s.src;
const ayahRef = s => '[' + s.sura + ': ' + ar(s.ayah) + ']';
const stampOf = s => `<span class="stamp ${isQ(s) ? 'q' : ''}">${isQ(s) ? esc(s.sura) + ' ' + ar(s.ayah) : esc(s.src)}</span>`;
const linkOf = i => 'silsilat-alathar.example/b/' + String(i + 1).padStart(2, '0') + '-m7k';
function waHref(i){
  const s = SEEDS[i];
  const body = 'بذرة من «سلسلة الأثر» 🌱\n\n' + s.title + '\n' + (s.pre ? s.pre + '\n' : '') +
    (isQ(s) ? '﴿' + s.text + '﴾ ' + ayahRef(s) : s.text + '\n' + s.nar + ' · ' + srcLabel(s)) +
    '\n\nاعمل بها ثم أكّد من هنا:\nhttps://' + linkOf(i);
  return 'https://wa.me/?text=' + encodeURIComponent(body);
}
const waBtn = (i, label, cls, act) => `<a class="btn ${cls || ''}" href="${waHref(i)}" target="_blank" rel="noopener"${act ? ` data-act="${act}"` : ''}>${label}</a>`;
const counted = s => s.act.t === 'say' && (s.act.n > 1 || s.cat === 'ذكر' || /استغفار/.test(s.title));
const sendRow = i => `<div class="send"><span>أرسلها:</span>${`<a class="pill" href="${waHref(i)}" target="_blank" rel="noopener">واتساب</a>`}<button type="button" class="pill" data-send="snap" data-i="${i}">سناب</button><button type="button" class="pill" data-send="copy" data-i="${i}">نسخ الرابط</button><button type="button" class="pill more" data-send="more" data-i="${i}">المزيد</button></div>`;
const actLabel = s => s.act.t === 'do' ? 'سأعمل بها اليوم' : s.act.t === 'read' ? 'اقرأها الآن' : 'قلها الآن';

/* ---------- time: slots of the day, days of the week, hijri seasons ---------- */
const SLOTS = [
  {k:'lastnight', label:'آخر الليل', from:2,    to:4.5},
  {k:'fajr',      label:'الفجر',     from:4.5,  to:6.5},
  {k:'morning',   label:'الصباح',    from:6.5,  to:9},
  {k:'duha',      label:'الضحى',     from:9,    to:11.5},
  {k:'day',       label:'النهار',    from:11.5, to:15.5},
  {k:'evening',   label:'المساء',    from:15.5, to:19},
  {k:'night',     label:'الليل',     from:19,   to:22},
  {k:'sleep',     label:'وقت النوم', from:22,   to:26}
];
const slotLabel = k => SLOTS.find(s => s.k === k).label;
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5];
const dayNum = Math.floor(Date.now() / 864e5);
function nowCtx(){
  const d = new Date(), h = d.getHours() + d.getMinutes() / 60, hh = h < 2 ? h + 24 : h;
  return {day: h < 2 ? (d.getDay() + 6) % 7 : d.getDay(), slot: (SLOTS.find(s => hh >= s.from && hh < s.to) || SLOTS[7]).k};
}
const SEASON_RANGE = {'رمضان':[9,1,30], 'شوال':[10,2,30], '٩ ذي الحجة':[12,7,9], '١٠ محرم':[1,8,10]};
function inSeason(s){
  try {
    const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {month:'numeric', day:'numeric'}).formatToParts(new Date());
    const m = +p.find(x => x.type === 'month').value, d = +p.find(x => x.type === 'day').value, r = SEASON_RANGE[s.season];
    return !!r && m === r[0] && d >= r[1] && d <= r[2];
  } catch (e) { return false; }
}

/* ---------- demo people: every leaf is a person, with a stage ---------- */
const NAMES = ['سارة','خالد','نورة','عبدالله','ريم','فهد','منى','يوسف','هند','سلطان','لمى','تركي','جود','أنس','دانة','ماجد','شهد','عمر','غلا','بدر','رزان','فيصل','ليان','مشعل'];
const pr = rng(5), people = [];
function otherName(not){ let n; do { n = NAMES[Math.floor(pr() * NAMES.length)]; } while (n === not); return n; }
function pickParent(){ let j; do { j = Math.floor(pr() * people.length); } while (people[j].ring >= 4 || people[j].stage === 'bud'); return j; }
for (let i = 0; i < 47; i++) {
  if (i < 3) people.push({name: NAMES[i], via: -1, ring: 1, seed: [1, 12, 3][i], stage: 'leaf'});
  else { const j = pickParent(); people[j].stage = 'fruit'; people.push({name: otherName(people[j].name), via: j, ring: people[j].ring + 1, seed: people[j].seed, stage: pr() < .3 ? 'bud' : 'leaf'}); }
}
const state = { fresh: -1, freshT0: 0, sel: -1, cat: 'all', q: '', viz: 'tree', simDay: null, simSlot: null,
  done: new Set(), mode: 'me', cnt: 0, recvIdx: -1, unread: true, notifs: [], saved: '' };
function ctx(){ const n = nowCtx(); return {day: state.simDay == null ? n.day : state.simDay, slot: state.simSlot == null ? n.slot : state.simSlot, sim: state.simDay != null || state.simSlot != null}; }

function timely(c){
  const main = [], seen = new Set(), add = (i, why, fb) => { if (!seen.has(i)) { seen.add(i); main.push({i, why, fb: !!fb}); } };
  if (!c.sim) SEEDS.forEach((s, i) => { if (s.season && inSeason(s)) add(i, s.season); });
  SEEDS.forEach((s, i) => { if (s.days && s.days.includes(c.day) && s.when.includes(c.slot)) add(i, 'يوم ' + DAYS[c.day]); });
  const ss = SEEDS.map((s, i) => i).filter(i => { const s = SEEDS[i]; return !s.days && !s.season && s.when && s.when.includes(c.slot); });
  const r = ss.length ? dayNum % ss.length : 0;
  ss.slice(r).concat(ss.slice(0, r)).forEach(i => add(i, slotLabel(c.slot)));
  if (!main.length) { const gen = SEEDS.map((s, i) => i).filter(i => i > 0 && !SEEDS[i].when && !SEEDS[i].season && !SEEDS[i].days); add(gen[dayNum % gen.length], 'في أي وقت', true); }
  const tm = (c.day + 1) % 7, tomorrow = [];
  if (['evening', 'night', 'sleep'].includes(c.slot)) SEEDS.forEach((s, i) => { if (s.days && s.days.includes(tm)) tomorrow.push({i, why: 'غداً ' + DAYS[tm]}); });
  return {main, tomorrow};
}
function timeBadge(s){ return s.days ? s.days.map(d => DAYS[d]).join(' و') : s.season ? s.season : s.when ? s.when.map(slotLabel).join(' و') : ''; }

/* ---------- home ---------- */
function packet(i, badge){
  const s = SEEDS[i], c = catOf(s.cat), did = state.done.has(i), b = badge || timeBadge(s);
  return `<button type="button" class="packet ${did ? 'did' : ''}" data-seed="${i}" style="--c:var(${c.c})">
    <span class="meta"><span class="cat">${c.k}</span>${did ? '<span class="did-mark">عملت بها اليوم</span>' : `<span class="no">${pad(i + 1)}</span>`}</span>
    <h3>${esc(s.title)}</h3>
    <span class="foot">${stampOf(s)}${b ? `<span class="badge">${esc(b)}</span>` : ''}</span>
  </button>`;
}
function renderHome(){
  const c = ctx(), n = nowCtx(), T = timely(c), f = T.main[0], s = SEEDS[f.i], cat = catOf(s.cat), long = s.text.length > 260;
  let date = '';
  try { date = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}).format(new Date()); } catch (e) {}
  $('ctx-line').innerHTML = c.sim ? `تعرض الآن وقتاً آخر: <b>${DAYS[c.day]} · ${slotLabel(c.slot)}</b>` : `${esc(date)} · <b>${slotLabel(c.slot)}</b>`;
  $('back-now').hidden = !c.sim;
  $('today').innerHTML = `<div class="lbl"><b>بذرة هذا الوقت</b><span class="why">${esc(f.why)}</span></div>
    <h2>${esc(s.title)}</h2>
    ${s.pre ? `<p class="pre">${esc(s.pre)}</p>` : ''}
    <p class="matn ${isQ(s) ? 'q' : ''} ${long ? 'long' : ''}">${isQ(s) ? '﴿' + esc(s.text) + '﴾' : esc(s.text)}</p>
    <div class="src-row v6-only"><p class="nar">${isQ(s) ? ayahRef(s) : esc(s.nar)}</p>${stampOf(s)}</div>
    <button type="button" class="src-link v7-only" data-seed="${f.i}">${long ? 'اقرأها كاملة · ' : ''}${isQ(s) ? ayahRef(s) : esc(s.nar) + ' · ' + esc(s.src)}</button>
    <div class="actions"><button type="button" class="btn" data-start="${f.i}">${state.done.has(f.i) ? 'عملت بها اليوم، أعدها' : actLabel(s)}</button></div>
    ${sendRow(f.i)}
    <button type="button" class="linkish v6-only" data-seed="${f.i}" style="align-self:center">${long ? 'اقرأها كاملة' : 'افتح البذرة'}</button>`;
  $('slots').innerHTML = SLOTS.map(sl => { const k = timely({day: c.day, slot: sl.k, sim: true}).main.filter(x => !x.fb).length;
    return `<button type="button" class="chip ${sl.k === n.slot ? 'now' : ''}" data-slot="${sl.k}" aria-pressed="${sl.k === c.slot}">${sl.label}${k ? `<i>${ar(k)}</i>` : ''}</button>`; }).join('');
  $('days').innerHTML = DAY_ORDER.map(d => `<button type="button" class="chip ${d === n.day ? 'now' : ''}" data-day="${d}" aria-pressed="${d === c.day}">${SEEDS.some(x => x.days && x.days.includes(d)) ? '<span class="mark"></span>' : ''}${DAYS[d]}</button>`).join('');
  const rest = T.main.slice(1);
  $('also').innerHTML = rest.length ? `<h2 class="sub-h">أيضاً في هذا الوقت</h2><div class="grid">${rest.map(x => packet(x.i, x.why)).join('')}</div>` : '';
  $('tomorrow').innerHTML = T.tomorrow.length ? `<h2 class="sub-h">${esc(T.tomorrow[0].why)}<small>جهّزها وأرسلها لأهلك الليلة</small></h2><div class="grid">${T.tomorrow.map(x => packet(x.i, x.why)).join('')}</div>` : '';
  const nx = rest.concat(T.tomorrow).slice(0, 4);
  $('next').innerHTML = (nx.length ? `<h2 class="next-h">بعدها</h2><ul class="next">${nx.map(x => `<li><button type="button" data-seed="${x.i}"><span class="badge">${esc(x.why)}</span><b>${esc(SEEDS[x.i].title)}</b><span class="chev">‹</span></button></li>`).join('')}</ul>` : '') +
    `<button type="button" class="linkish next-all" data-go="library">كل البذور (${ar(SEEDS.length)})</button>`;
  const dl = $('done-line'); dl.hidden = !state.done.size; dl.textContent = state.done.size === 1 ? 'عملت اليوم ببذرة واحدة.' : 'عملت اليوم بـ ' + ar(state.done.size) + ' بذور.';
}
$('slots').addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (b) { state.simSlot = b.dataset.slot; if (state.simDay == null) state.simDay = nowCtx().day; renderHome(); } });
$('days').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) { state.simDay = +b.dataset.day; if (state.simSlot == null) state.simSlot = nowCtx().slot; renderHome(); } });
$('back-now').addEventListener('click', () => { state.simDay = state.simSlot = null; renderHome(); });

/* ---------- catalogue ---------- */
$('root-text').textContent = SEEDS[0].text;
function renderChips(){
  const all = [{k:'all', label:'الكل', n:SEEDS.length}].concat(CATS.map(c => ({...c, n:SEEDS.filter(s => s.cat === c.k).length})));
  $('chips').innerHTML = all.map(c =>
    `<button type="button" class="chip" data-cat="${c.k}" aria-pressed="${state.cat === c.k}" ${c.c ? `style="--c:var(${c.c})"` : ''}>${c.c ? '<span class="dot"></span>' : ''}${c.label}<i>${ar(c.n)}</i></button>`).join('');
}
function renderGrid(){
  const q = norm(state.q.trim());
  const list = SEEDS.map((s, i) => i).filter(i => { const s = SEEDS[i];
    return (state.cat === 'all' || s.cat === state.cat) && (!q || norm(s.title + ' ' + s.text + ' ' + s.hint + ' ' + (s.pre || '') + ' ' + timeBadge(s)).includes(q)); });
  $('grid').innerHTML = list.map(i => packet(i)).join('');
  $('empty').hidden = list.length > 0;
}
$('chips').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; state.cat = b.dataset.cat; renderChips(); renderGrid(); });
$('q').addEventListener('input', e => { state.q = e.target.value; renderGrid(); });
$('v-seeds').addEventListener('click', e => {
  const st = e.target.closest('[data-start]'); if (st) { state.mode = 'me'; state.cnt = 0; return openSheet(+st.dataset.start, 'act'); }
  const b = e.target.closest('[data-seed]'); if (b) openSheet(+b.dataset.seed, 'detail');
});

/* ---------- sheet ---------- */
let cur = 0, lastFocus = null;
const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.300l2.700 2.700 5.300-5.600"/></svg>';
const ICON_SPROUT = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 74V40" stroke="var(--bark)" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M40 44C20 44 12 30 12 16c20 0 28 10 28 28z" fill="var(--leaf)"/><path d="M40 54c16 0 24-10 24-24-16 0-24 10-24 24z" fill="var(--bloom)"/><path d="M22 74h36" stroke="var(--bark)" stroke-width="4" stroke-linecap="round"/></svg>';
const ICON_DONE = '<svg viewBox="0 0 80 80" fill="none" aria-hidden="true"><circle cx="40" cy="40" r="32" stroke="var(--leaf)" stroke-width="4"/><path d="M26 41l10 10 19-21" stroke="var(--leaf)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_MARK = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 30V15" stroke="var(--bark)" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M16 17C7 17 4 11 4 5c8 0 12 4 12 12z" fill="var(--leaf)"/><path d="M16 21c7 0 11-4 11-10-7 0-11 4-11 10z" fill="var(--leaf-2)"/></svg>';

function textBlock(s, small){
  return (s.pre ? `<p class="pre">${esc(s.pre)}</p>` : '') +
    `<p class="matn ${isQ(s) ? 'q' : ''} ${small ? 'sm' : ''}">${isQ(s) ? '﴿' + esc(s.text) + '﴾' : esc(s.text)}</p>` +
    `<p class="nar">${isQ(s) ? ayahRef(s) : esc(s.nar) + ' · ' + esc(srcLabel(s))}</p>`;
}
function versesBlock(s){
  const v = s.verses, ns = v.items.map(x => x.n);
  const label = 'سورة ' + v.sura + ' · ' + (v.basmala ? 'السورة كاملة' : ns.length === 2 ? 'الآيتان ' + ar(ns[0]) + ' و' + ar(ns[1]) : 'الآيات ' + ar(ns[0]) + '–' + ar(ns[ns.length - 1]));
  return `<div class="verses"><p class="vh">${label}</p>${v.basmala ? `<p class="matn q bsm">${esc(v.basmala)}</p>` : ''}<p class="matn q">${v.items.map(x => esc(x.text) + ' <span class="ay">﴿' + ar(x.n) + '﴾</span>').join(' ')}</p></div>`;
}
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const RECITERS = ['ماهر المعيقلي', 'ياسر الدوسري'];
const audioBar = what => `<div class="audio-wrap"><div class="audio"><button type="button" data-act="audio" aria-label="استمع"> ${ICON_PLAY}</button><div><b>استمع ${what}</b><span id="au-msg">بصوت ${RECITERS[state.reciter || 0]}</span></div></div>
  <div class="send">${RECITERS.map((r, i) => `<button type="button" class="pill ${i === (state.reciter || 0) ? 'on' : ''}" data-act="reciter" data-r="${i}">${r}</button>`).join('')}</div></div>`;
function storyCards(s){
  const cards = [{label: s.title, html: isQ(s) ? '﴿' + esc(s.text) + '﴾' : esc(s.text), q: isQ(s), foot: isQ(s) ? ayahRef(s) : s.src}];
  if (s.verses) {
    const v = s.verses; let group = [], len = 0, first = true;
    const flush = () => { if (!group.length) return;
      cards.push({label: 'سورة ' + v.sura, q: true, html: (first && v.basmala ? `<span class="bsm">${esc(v.basmala)}</span>` : '') + group.map(x => esc(x.text) + ' <span class="ay">﴿' + ar(x.n) + '﴾</span>').join(' '),
        foot: '[' + v.sura + ': ' + ar(group[0].n) + (group.length > 1 ? '–' + ar(group[group.length - 1].n) : '') + ']'});
      group = []; len = 0; first = false; };
    v.items.forEach(x => { if (len && len + x.text.length > 380) flush(); group.push(x); len += x.text.length; }); flush();
  }
  return cards;
}
function fitStories(){
  document.querySelectorAll('.st-text').forEach(box => { const inn = box.firstElementChild; let size = 22; box.style.fontSize = size + 'px';
    while (inn.offsetHeight > box.clientHeight && size > 9) { size -= 1; box.style.fontSize = size + 'px'; } });
}
const head = label => `<header><span>${label}</span><button type="button" class="x" data-act="close" aria-label="إغلاق">×</button></header>`;
function phraseAt(a, k){ if (a.ph) { const p = a.ph.find(p => k < p[0]); return p ? p[1] : a.ph[a.ph.length - 1][1]; } return a.lb || ''; }

function view(step){
  const s = SEEDS[cur], c = catOf(s.cat), no = pad(cur + 1), a = s.act, recv = state.mode === 'recv';
  if (step === 'intro') return head('أهلاً بك') + `<div class="body">
    <h3 id="sheet-title">سلسلة الأثر في ثلاث خطوات</h3>
    <ol class="intro">
      <li><div><b>بذرة تناسب وقتك</b><span>ذكر أو دعاء أو سنة من القرآن والصحيحين، بحسب ساعتك ويومك: الصباح، قبل النوم، الاثنين، الجمعة.</span></div></li>
      <li><div><b>اعمل بها ثم أرسلها</b><span>قلها الآن بضغطة مع كل مرة، ثم أرسلها لمن تحب بالواتساب.</span></div></li>
      <li><div><b>شجرتك تكبر</b><span>من فتحها برعم، ومن عمل بها ورقة، ومن علّمها لغيره ثمرة.</span></div></li>
    </ol>
    <div class="actions"><button type="button" class="btn" data-act="close">ابدأ</button></div>
  </div>`;
  if (step === 'notif') return head('الإشعارات') + `<div class="body">
    <h3 id="sheet-title">أخبار أثرك</h3>
    <ul class="notifs">${state.notifs.map(n => `<li><b>${esc(n.t)}</b><span>${esc(n.d)}</span><i>${esc(n.w)}</i></li>`).join('')}</ul>
    ${state.saved ? '' : '<div class="actions"><button type="button" class="btn ghost" data-act="save">احفظ شجرتك</button></div>'}
    <p class="tiny">في الموقع تصلك هذه الأخبار تنبيهاً على جوالك بعد إضافة الأيقونة لشاشتك.</p>
  </div>`;
  if (step === 'install') return head('الشاشة الرئيسية') + `<div class="body">
    <h3 id="sheet-title">أضف سلسلة الأثر لشاشتك</h3>
    <p class="pre">في الموقع يظهر هنا زر واحد يضع أيقونة «سلسلة الأثر» على شاشتك الرئيسية، فتفتح مثل التطبيق دون متصفح، وتصلك بذرة كل وقت وأخبار شجرتك.</p>
    <p class="tiny">هذه الخطوة لا تعمل داخل المعاينة.</p>
    <div class="actions"><button type="button" class="btn ghost" data-act="done">رجوع</button></div>
  </div>`;
  if (step === 'save') {
    return head('احفظ شجرتك') + `<div class="body">
    <h3 id="sheet-title">احفظ شجرتك بضغطة</h3>
    <p class="pre">تبقى معك على أي جهاز، ولا تضيع إذا غيّرت جوالك. اختر الطريقة التي تناسبك:</p>
    <div class="ask"><button type="button" class="btn ghost" data-act="save-as" data-m="google">المتابعة بحساب Google</button>
      <button type="button" class="btn ghost" data-act="save-as" data-m="passkey">بصمة الجوال (مفتاح المرور)</button>
      <button type="button" class="btn ghost" data-act="save-email">البريد الإلكتروني</button></div>
    <p class="tiny">لا نطلب كلمة سر، ولا نحفظ إلا ما يلزم لفتح شجرتك. هذه الخطوة محاكاة داخل المعاينة.</p>
  </div>`;
  }
  if (step === 'save-email') return head('احفظ شجرتك') + `<div class="body">
    <h3 id="sheet-title">البريد الإلكتروني</h3>
    <label class="lbl-f" for="em">بريدك</label>
    <input class="field" id="em" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com">
    <p class="tiny">في الموقع يصلك رابط دخول على بريدك، تضغطه مرة واحدة وتُحفظ شجرتك. بلا كلمة سر.</p>
    <div class="actions"><button type="button" class="btn" data-act="save-as" data-m="email">أرسل رابط الدخول</button><button type="button" class="btn ghost" data-act="save">رجوع</button></div>
  </div>`;
  if (step === 'saved') return head('تمّ') + `<div class="body"><div class="done">${ICON_DONE}
    <h3 id="sheet-title">شجرتك محفوظة</h3>
    <p>عن طريق ${esc(state.saved)}. افتح الموقع من أي جهاز بالطريقة نفسها وتجدها كما هي.</p></div>
    <p class="tiny center">محاكاة داخل المعاينة: لم يُنشأ حساب ولم يُرسل شيء.</p>
    <div class="actions"><button type="button" class="btn" data-act="close">تمام</button></div>
  </div>`;
  if (step === 'detail') return head(`بذرة ${no} · <span class="cat" style="--c:var(${c.c})">${c.k}</span>${timeBadge(s) ? ' · ' + esc(timeBadge(s)) : ''}`) + `<div class="body">
    <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
    <div class="verified">${ICON_CHECK}<div><b>${isQ(s) ? 'القرآن الكريم، سورة ' + esc(s.sura) + ' آية ' + ar(s.ayah) : 'صحيح: ' + esc(srcLabel(s))}</b><span>${isQ(s) ? 'بالرسم العثماني.' : 'النص منقول حرفياً من مصدره. رابط الدرر السنية يُضاف قبل الإطلاق.'}</span></div></div>
    <div class="hint"><b>العمل</b>${esc(s.hint)}</div>
    <div class="actions"><button type="button" class="btn" data-act="start-me">${actLabel(s)}</button></div>
    ${sendRow(cur)}
    <button type="button" class="linkish" data-act="copy-text" style="align-self:center">نسخ النص</button>
  </div>`;
  if (step === 'act') {
    const who = recv ? 'ما يراه المستلم' : 'اعمل بها الآن';
    if (a.t === 'do') return head(who) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s, true)}
      <div class="hint"><b>العمل</b>${esc(s.hint)}</div>
      <div class="actions"><button type="button" class="btn" data-act="pledge">سأعمل بها اليوم</button></div>
    </div>`;
    if (counted(s)) { const fixed = a.n > 1;
      return head(who) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>
      <p class="phrase" id="phrase">${esc(phraseAt(a, 0))}</p>
      <button type="button" class="tapper ${fixed ? '' : 'free'}" id="tapper" data-act="tap" style="--p:0" aria-label="اضغط مع كل مرة"><span><b id="cnt">${ar(0)}</b><i>${fixed ? 'من ' + ar(a.n) + ' · ' : ''}اضغط مع كل مرة</i></span></button>
      <div class="tap-row">${fixed ? '<button type="button" class="linkish" data-act="finish">أتممتها بدون عدّ</button>' : '<button type="button" class="btn" data-act="finish">تم</button>'}<button type="button" class="linkish" data-act="tap-reset">تصفير</button></div>
      ${textBlock(s, true)}
    </div>`; }
    if (isQ(s)) return head(who) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
      ${audioBar('للآية')}
      <div class="actions"><button type="button" class="btn" data-act="finish">قرأتها</button></div>
    </div>`;
    if (s.verses) return head(who) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${versesBlock(s)}
      ${audioBar(s.verses.basmala ? 'للسورة' : 'للآيات')}
      <div class="actions"><button type="button" class="btn" data-act="finish">قرأتها</button></div>
      <p class="sec-l">الحديث</p>${textBlock(s, true)}
    </div>`;
    return head(who) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
      <div class="actions"><button type="button" class="btn" data-act="finish">${a.t === 'read' ? 'قرأتها' : 'قلتها'}</button></div>
    </div>`;
  }
  if (step === 'pledged') return head(recv ? 'ما يراه المستلم' : 'نويت') + `<div class="body"><div class="done">${ICON_SPROUT}
    <h3 id="sheet-title">نذكّرك في وقتها</h3>
    <p>وغداً نسألك سؤالاً واحداً: هل عملت بها؟ عندها ${recv ? 'تنبت الورقة في شجرة محمد' : 'نحسبها لك'}.</p></div>
    <div class="actions"><button type="button" class="btn" data-act="ask">جرّب سؤال الغد</button><button type="button" class="btn ghost" data-act="close">إغلاق</button></div>
  </div>`;
  if (step === 'ask') return head('سؤال الغد') + `<div class="body">
    <h3 id="sheet-title">هل عملت بـ«${esc(s.title)}»؟</h3>
    <div class="ask"><button type="button" class="btn" data-act="finish">نعم، الحمد لله</button><button type="button" class="btn ghost" data-act="notyet">ليس بعد</button></div>
  </div>`;
  if (step === 'notyet') return head('لا بأس') + `<div class="body">
    <h3 id="sheet-title">نذكّرك مرة أخرى في وقتها</h3>
    <p class="pre">لا عدّاد ينقطع ولا شيء يفوتك. البذرة باقية متى أردت.</p>
    <div class="actions"><button type="button" class="btn ghost" data-act="close">إغلاق</button></div>
  </div>`;
  if (step === 'medone') return head('تمّ') + `<div class="body"><div class="done">${ICON_DONE}
    <h3 id="sheet-title">تقبّل الله منك</h3>
    <p>علّمها الآن لمن تحب. من عمل بها نبتت له ورقة في شجرتك.</p></div>
    ${sendRow(cur)}
  </div>`;
  if (step === 'share') return head(`إرسال بذرة ${no}`) + `<div class="body">
    <h3 id="sheet-title">هكذا تصل بذرتك</h3>
    <div class="card-prev">
      <span class="who">وصلتك بذرة من محمد</span>
      <h4>${esc(s.title)}</h4>
      <p class="matn ${isQ(s) ? 'q' : ''}">${isQ(s) ? '﴿' + esc(s.text) + '﴾' : esc(s.text)}</p>
      <div class="base"><span class="mark">${ICON_MARK}سلسلة الأثر</span>${stampOf(s)}</div>
    </div>
    <p class="tiny">تصل البطاقة والنص كاملاً داخل المحادثة، فيقرؤها المستلم دون أن يفتح شيئاً. الرابط للتأكيد فقط.</p>
    <div class="actions">${waBtn(cur, 'أرسل بالواتساب')}</div>
    <div class="linkbox"><code id="link">${linkOf(cur)}</code><button type="button" class="btn small ghost" data-act="copy-link">نسخ الرابط</button></div>
    <p class="tiny">الرابط تجريبي في المعاينة، ويعمل بعد الإطلاق.</p>
    <div class="actions"><button type="button" class="btn ghost" data-act="story">بطاقة للستوري: سناب وانستقرام</button></div>
    <div class="actions"><button type="button" class="btn ghost" data-act="recv">جرّب كأنك المستلم</button></div>
  </div>`;
  if (step === 'story') { const cards = storyCards(s);
    return head('بطاقة للستوري') + `<div class="body">
    <h3 id="sheet-title">${cards.length > 1 ? ar(cards.length) + ' صور جاهزة للستوري' : 'صورة جاهزة للستوري'}</h3>
    <div class="stories" id="stories">${cards.map(c => `<figure class="story"><span class="st-top">${esc(c.label)}</span><div class="st-text ${c.q ? 'q' : ''}"><span class="st-in">${c.html}</span></div><span class="st-foot">${esc(c.foot)}</span><span class="st-brand">${ICON_MARK}سلسلة الأثر</span><span class="st-link">${linkOf(cur)}</span></figure>`).join('')}</div>
    ${cards.length > 1 ? '<div class="actions"><button type="button" class="btn ghost small" data-act="st-prev">السابقة</button><button type="button" class="btn ghost small" data-act="st-next">التالية</button></div>' : ''}
    <div class="actions"><button type="button" class="btn" data-act="st-share" data-to="snap">سناب شات</button><button type="button" class="btn ghost" data-act="st-share" data-to="other">مشاركة أخرى</button></div>
    <p class="st-msg" id="st-msg" role="status"></p>
    <p class="tiny">كل آية تظهر كاملة في صورتها، ولا يُقطع نص. المشاركة لا تعمل داخل المعاينة.</p>
    <div class="actions"><button type="button" class="btn ghost" data-act="share">رجوع</button></div>
  </div>`; }
  if (step === 'recv') return head('ما يراه من يضغط الرابط') + `<div class="body">
    <div class="from"><span class="av">م</span><div><b>أرسل لك محمد بذرة</b><div class="tiny">صفحة واحدة خفيفة، بلا تسجيل.</div></div></div>
    <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
    <div class="hint"><b>العمل</b>${esc(s.hint)}</div>
    <div class="actions"><button type="button" class="btn" data-act="start">${actLabel(s)}</button></div>
    <p class="tiny center">بمجرد فتحها ظهر برعم في شجرة محمد.</p>
  </div>`;
  if (step === 'quiz') {
    const order = s.opts.map((o, i) => i).sort((x, y) => ((x + cur) % 3) - ((y + cur) % 3));
    return head('سؤال اختياري') + `<div class="body">
    <h3 id="sheet-title">${esc(s.q)}</h3>
    <div class="opts">${order.map(i => `<button type="button" data-act="answer" data-i="${i}">${esc(s.opts[i])}</button>`).join('')}</div>
    <p class="msg" id="msg" role="status"></p>
    <div class="actions"><button type="button" class="btn ghost" data-act="done">رجوع</button></div>
  </div>`;
  }
  return head('ما يراه المستلم بعد العمل') + `<div class="body"><div class="done">${ICON_SPROUT}
    <h3 id="sheet-title">نبتت ورقة جديدة في شجرة محمد</h3>
    <p>بارك الله فيك. علّمها لغيرك لتصير ثمرة، وتبدأ شجرتك أنت.</p></div>
    <div class="actions">${waBtn(cur, 'أرسلها لغيرك', '', 'fruit')}<button type="button" class="btn ghost" data-act="see-tree">شاهد الشجرة</button></div>
    <div class="actions"><button type="button" class="btn ghost small" data-act="install">أضفها لشاشتك</button><button type="button" class="btn ghost small soon" disabled>قناة الواتساب · بعد الإطلاق</button></div>
    <button type="button" class="linkish" data-act="quiz" style="align-self:center">اختبر نفسك بسؤال (اختياري)</button>
  </div>`;
}
function show(step){ const sh = $('sheet'); sh.innerHTML = view(step); sh.scrollTop = 0; sh.focus({preventScroll: true}); }
function openSheet(i, step){ if (i != null) cur = i; lastFocus = document.activeElement; $('scrim').classList.add('on'); show(step); }
function closeSheet(){ $('scrim').classList.remove('on'); if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll: true}); }
function copy(text, btn, done){
  const ok = () => { const t = btn.textContent; btn.textContent = done; setTimeout(() => { btn.textContent = t; }, 1600); };
  try { navigator.clipboard.writeText(text).then(ok, () => { btn.textContent = 'انسخه يدوياً'; }); } catch (e) { btn.textContent = 'انسخه يدوياً'; }
}
function pushNotif(t, d){ state.notifs.unshift({t, d, w: 'الآن'}); state.unread = true; $('bell-dot').hidden = false; }
function afterPeople(){ renderStats(); renderLeafInfo(); redraw(); }
function complete(){
  const s = SEEDS[cur];
  if (state.mode === 'recv') {
    const p = people[state.recvIdx];
    if (p) { p.stage = 'leaf'; state.fresh = state.sel = state.recvIdx; state.freshT0 = performance.now(); }
    pushNotif('نبتت ورقة جديدة', 'مستلم جديد عمل بـ«' + s.title + '».'); afterPeople(); show('done');
  } else { state.done.add(cur); renderHome(); renderGrid(); show('medone'); }
}
$('scrim').addEventListener('click', e => {
  if (e.target === $('scrim')) return closeSheet();
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, s = SEEDS[cur];
  if (act === 'close') closeSheet();
  else if (act === 'copy-text') copy((s.pre ? s.pre + ' ' : '') + (isQ(s) ? '﴿' + s.text + '﴾ ' + ayahRef(s) : s.text + ' — ' + srcLabel(s)), b, 'تم النسخ');
  else if (act === 'copy-link') copy('https://' + $('link').textContent, b, 'تم النسخ');
  else if (act === 'start-me') { state.mode = 'me'; state.cnt = 0; show('act'); }
  else if (act === 'start') { state.cnt = 0; show('act'); }
  else if (act === 'tap') {
    state.cnt += 1; const n = s.act.n, fixed = n > 1;
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (err) {}
    if (fixed && state.cnt >= n) return complete();
    $('cnt').textContent = ar(state.cnt);
    if (fixed) { $('tapper').style.setProperty('--p', (state.cnt / n * 100).toFixed(1)); $('phrase').textContent = phraseAt(s.act, state.cnt); }
  }
  else if (act === 'save-as') { state.saved = {google: 'حساب Google', passkey: 'بصمة الجوال', email: 'البريد الإلكتروني'}[b.dataset.m]; renderSave(); show('saved'); }
  else if (act === 'story') { state.st = 0; show('story'); requestAnimationFrame(fitStories); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStories); }
  else if (act === 'st-prev' || act === 'st-next') { const els = $('stories').children; state.st = Math.max(0, Math.min(els.length - 1, state.st + (act === 'st-next' ? 1 : -1))); els[state.st].scrollIntoView({inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth'}); }
  else if (act === 'st-share') $('st-msg').textContent = b.dataset.to === 'snap' ? 'في الموقع: يفتح سناب شات والصورة جاهزة فيه، ومعها رابط البذرة يضغطه من يشاهدها.' : 'في الموقع: تفتح قائمة المشاركة في جوالك (انستقرام، حالة واتساب، حفظ الصورة).';
  else if (act === 'tap-reset') { state.cnt = 0; $('cnt').textContent = ar(0); $('tapper').style.setProperty('--p', 0); $('phrase').textContent = phraseAt(s.act, 0); }
  else if (act === 'audio') $('au-msg').textContent = 'الصوت يعمل في الموقع، ولا يعمل داخل المعاينة.';
  else if (act === 'reciter') { state.reciter = +b.dataset.r; document.querySelectorAll('[data-act="reciter"]').forEach(x => x.classList.toggle('on', +x.dataset.r === state.reciter)); $('au-msg').textContent = 'بصوت ' + RECITERS[state.reciter]; }
  else if (act === 'finish') complete();
  else if (act === 'pledge') show('pledged');
  else if (act === 'recv') {
    state.mode = 'recv';
    const p = people[state.recvIdx];
    if (!p || p.seed !== cur || p.stage !== 'bud') {
      people.push({name: 'مستلم جديد', via: -1, ring: 1, seed: cur, stage: 'bud'});
      state.recvIdx = state.fresh = state.sel = people.length - 1; state.freshT0 = performance.now();
      pushNotif('برعم جديد', 'فُتحت بذرتك «' + s.title + '».'); afterPeople();
    }
    show('recv');
  }
  else if (act === 'fruit') { const p = people[state.recvIdx]; if (p && p.stage !== 'fruit') { p.stage = 'fruit'; pushNotif('ثمرة جديدة', 'مستلم جديد أرسل «' + s.title + '» لغيره.'); afterPeople(); } }
  else if (act === 'answer') {
    const m = $('msg');
    if (+b.dataset.i === s.ans) { b.classList.add('good'); m.className = 'msg ok'; m.textContent = 'أحسنت، إجابة صحيحة.'; }
    else { b.classList.add('bad'); m.className = 'msg'; m.textContent = 'ليست هذه. جرّب مرة أخرى.'; }
  }
  else if (act === 'see-tree') { closeSheet(); go('my-tree'); }
  else show(act);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('scrim').classList.contains('on')) closeSheet(); });
function renderSave(){
  const el = $('save-card'); el.className = 'save-card' + (state.saved ? ' ok' : '');
  el.innerHTML = state.saved ? `<b>شجرتك محفوظة</b><span>عن طريق ${esc(state.saved)}. تجدها على أي جهاز.</span>`
    : `<b>شجرتك على هذا الجوال فقط</b><span>احفظها لتبقى معك إذا غيّرت جوالك أو مسحت المتصفح.</span><button type="button" class="btn small" data-save>احفظ شجرتك</button>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-save]')) openSheet(null, 'save'); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-send]'); if (!b) return;
  const i = +b.dataset.i, k = b.dataset.send;
  if (k === 'copy') return copy('https://' + linkOf(i), b, 'تم النسخ');
  cur = i; if (!$('scrim').classList.contains('on')) { lastFocus = document.activeElement; $('scrim').classList.add('on'); }
  if (k === 'snap') { state.st = 0; show('story'); requestAnimationFrame(fitStories); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStories); }
  else show('share');
});
$('bell').addEventListener('click', () => { state.unread = false; $('bell-dot').hidden = true; openSheet(null, 'notif'); });
$('replay').addEventListener('click', () => openSheet(null, 'intro'));

/* ---------- four ways to draw the same people: tree, wheat ears, palm, chain ---------- */
const VIZ = {
  tree:  {label:'شجرة',   unit:'ورقة', one:'ورقة واحدة', add:'أضف ورقة تجريبية', hint:'اضغط أي ورقة لتعرف كيف وصلها الخير.', cap:'كل شخص ورقة تكبر مع عمله. من مثل الشجرة الطيبة في سورة إبراهيم، آية ٢٤.',
          legend:[['--leaf-2','برعم صغير: فتحها'],['--leaf','ورقة: عمل بها'],['--flower','ثمرة: علّمها لغيره']]},
  wheat: {label:'سنبلة',  unit:'حبة',  one:'حبة واحدة',  add:'أضف حبة تجريبية',  hint:'اضغط أي حبة لتعرف كيف وصلها الخير.',  cap:'كل بذرة أرسلتها سنبلة، وكل شخص حبة فيها. من مثل الحبة والسنابل في سورة البقرة، آية ٢٦١.',
          legend:[['--leaf-2','خضراء: فتحها'],['--grain','ذهبية: عمل بها'],['--date-2','ناضجة: علّمها لغيره']]},
  palm:  {label:'نخلة',   unit:'تمرة', one:'تمرة واحدة', add:'أضف تمرة تجريبية', hint:'اضغط أي تمرة لتعرف كيف وصلها الخير.', cap:'كل بذرة أرسلتها عذق، وكل شخص تمرة فيه. شبّه النبي ﷺ المسلم بالنخلة (متفق عليه).',
          legend:[['--leaf-2','بلح أخضر: فتحها'],['--bloom','رطب: عمل بها'],['--date','تمر: علّمها لغيره']]},
  chain: {label:'السلسلة', unit:'شخصاً', one:'شخص واحد', add:'أضف شخصاً تجريبياً', hint:'', cap:'من علّم من: طريق البذرة منك إلى آخر من وصلته.', legend:[]}
};
const STAGE_TXT = {bud:'فُتحت ولم يُعمل بها بعد', leaf:'عُمل بها', fruit:'عُمل بها وانتقلت إلى غيره'};
/*TREE*/
let C = {};
function readTokens(){ const cs = getComputedStyle(document.body); for (const k of ['bark','leaf','leaf-2','bloom','flower','line','ink','muted','surface','grain','grain-2','date','date-2']) C[k] = cs.getPropertyValue('--' + k).trim(); }
const LEAF = .125, TAU = 6.2832;
function prep(cv){
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = 'round';
  return {g, w, h};
}
function fit(w, h, b){ const sc = Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0)); return {sc, ox: w / 2 - (b.x0 + b.x1) / 2 * sc, oy: h / 2 - (b.y0 + b.y1) / 2 * sc}; }
function finish(cv, g, pts){
  cv._pts = pts;
  if (cv.id !== 'tree') return;
  const p = pts.find(p => p.i === state.sel); if (!p) return;
  g.strokeStyle = C.ink; g.lineWidth = 1.6; g.beginPath(); g.arc(p.sx, p.sy, p.r + 4, 0, TAU); g.stroke();
}
function groups(){
  const by = new Map(); people.forEach((p, i) => { if (!by.has(p.seed)) by.set(p.seed, []); by.get(p.seed).push(i); });
  return [...by.entries()].sort((a, b) => b[1].length - a[1].length);
}

function drawTree(cv, t, k){
  const P = prep(cv); if (!P) return; const {g, w, h} = P, T = TREE, pts = [];
  const f = fit(w, h, {x0: T.x0 - .2, x1: T.x1 + .2, y0: T.y0 - .2, y1: .16}), sc = f.sc, X = x => f.ox + x * sc, Y = y => f.oy + y * sc;
  g.strokeStyle = C.line; g.lineWidth = 1.5; g.beginPath(); g.ellipse(X(0), Y(0.02), sc * .55, sc * .05, 0, Math.PI, 0); g.stroke();
  g.strokeStyle = C.bark;
  for (const s of T.segs) { g.lineWidth = Math.max(1.2, s.w * sc * .13); g.beginPath(); g.moveTo(X(s.x), Y(s.y)); g.lineTo(X(s.x2), Y(s.y2)); g.stroke(); }
  const n = Math.min(people.length, T.slots.length);
  for (let i = 0; i < n; i++) {
    const p = T.slots[i], st = people[i].stage, L = sc * LEAF * p.s * (st === 'bud' ? .5 : 1) * (i === state.fresh ? k : 1);
    if (L <= 0) continue;
    const sway = t ? Math.sin(t / 1300 + i * 1.7) * .14 : 0;
    g.save(); g.translate(X(p.x), Y(p.y)); g.rotate(p.rot + sway);
    g.fillStyle = st === 'bud' ? C['leaf-2'] : (p.tone > .5 ? C.leaf : C['leaf-2']);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .55, -L * .55, L * 1.25, 0); g.quadraticCurveTo(L * .55, L * .55, 0, 0); g.fill();
    if (st === 'fruit') { g.fillStyle = C.flower; g.beginPath(); g.arc(L * .16, 0, Math.max(L * .2, 2.4), 0, TAU); g.fill(); }
    g.restore();
    pts.push({i, sx: X(p.x) + Math.cos(p.rot) * L * .6, sy: Y(p.y) + Math.sin(p.rot) * L * .6, r: Math.max(L * .7, 10)});
  }
  finish(cv, g, pts);
}

function drawWheat(cv, t, k){
  const P = prep(cv); if (!P) return; const {g, w, h} = P, pts = [];
  const G = groups().slice(0, 7), m = G.length, gl = .17, step = .125, stem = 1.15, sp = m > 4 ? .62 : m > 3 ? .75 : .92;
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
      const row = Math.floor(j / 2), sd = j % 2 ? 1 : -1, d = stem + row * step, st = people[pi].stage, gL = sc * gl * (st === 'bud' ? .78 : 1) * (pi === state.fresh ? k : 1);
      if (gL <= 0) return;
      const px = bx + dx * d + nx * sd * .04, py = dy * d + ny * sd * .04, a = tilt - Math.PI / 2 + sd * .42;
      const col = st === 'bud' ? C['leaf-2'] : st === 'fruit' ? C['date-2'] : C.grain;
      g.save(); g.translate(X(px), Y(py)); g.rotate(a);
      g.strokeStyle = col; g.lineWidth = Math.max(.8, sc * .008); g.beginPath(); g.moveTo(gL * .9, 0); g.lineTo(gL * 2.3, 0); g.stroke();
      g.fillStyle = col; g.beginPath(); g.ellipse(gL * .5, 0, gL * .5, gL * .21, 0, 0, TAU); g.fill();
      g.restore();
      pts.push({i: pi, sx: X(px) + Math.cos(a) * gL * .5, sy: Y(py) + Math.sin(a) * gL * .5, r: Math.max(gL * .45, 9)});
    });
    const fs = Math.max(11, Math.min(14, sc * .095));
    g.fillStyle = C.ink; g.textAlign = 'center'; g.direction = 'rtl'; g.font = '600 ' + fs + 'px "IBM Plex Sans Arabic", sans-serif';
    g.fillText(SEEDS[seed].title, X(bx), Y(.08) + fs, sc * sp * .94);
    g.fillStyle = C.muted; g.font = '500 ' + (fs - 1) + 'px "IBM Plex Sans Arabic", sans-serif';
    g.fillText(ar(ids.length) + ' حبة', X(bx), Y(.08) + fs * 2.4, sc * sp * .94);
  });
  finish(cv, g, pts);
}

/*FROND*/
function drawPalm(cv, t, k){
  const P = prep(cv); if (!P) return; const {g, w, h} = P, pts = [];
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
  groups().slice(0, 7).forEach(([seed, ids], gi) => {
    const ax = top.x + OFF[gi], cy0 = top.y + .62 + (gi === 2 ? .16 : 0) + (gi > 2 ? .2 : 0);
    const rows = []; for (let rem = ids.length, r = 0; rem > 0; r++) { const c = Math.min(4, r + 1, rem); rows.push(c); rem -= c; }
    g.strokeStyle = C.bloom; g.lineWidth = Math.max(1.6, sc * .024); g.beginPath(); g.moveTo(X(top.x), Y(top.y + .02)); g.quadraticCurveTo(X(ax), Y(top.y - .08), X(ax), Y(cy0 - .14)); g.stroke();
    g.lineWidth = Math.max(.8, sc * .008);
    const fan = Math.min(rows.length, 4);
    for (let j = 0; j < rows[fan - 1]; j++) { g.beginPath(); g.moveTo(X(ax), Y(cy0 - .14)); g.lineTo(X(ax + (j - (rows[fan - 1] - 1) / 2) * dxu), Y(cy0 + (fan - 1) * dyu)); g.stroke(); }
    let n = 0;
    rows.forEach((c, r) => { for (let j = 0; j < c; j++, n++) {
      const pi = ids[n], st = people[pi].stage, kk = (pi === state.fresh ? k : 1) * (st === 'bud' ? .8 : 1), x = X(ax + (j - (c - 1) / 2) * dxu), y = Y(cy0 + r * dyu), rx = sc * .05 * kk, ry = sc * .066 * kk;
      if (rx <= 0) continue;
      g.fillStyle = st === 'bud' ? C['leaf-2'] : st === 'leaf' ? C.bloom : (n % 3 ? C.date : C['date-2']);
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
      g.fillStyle = C.surface; g.globalAlpha = .28; g.beginPath(); g.ellipse(x - rx * .3, y - ry * .3, rx * .22, ry * .3, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
      pts.push({i: pi, sx: x, sy: y, r: Math.max(sc * .055, 9)});
    } });
  });
  FR.forEach(([deg, len], fi) => { if (fi % 2 === 1) frond(g, X, Y, top, deg * Math.PI / 180, len, sway(fi), C['leaf-2'], C.leaf, sc); });
  g.fillStyle = C.bark; g.beginPath(); g.arc(X(top.x), Y(top.y + .02), sc * .1, 0, TAU); g.fill();
  finish(cv, g, pts);
}

const DRAW = {tree: drawTree, wheat: drawWheat, palm: drawPalm};
function growK(now){
  if (state.fresh < 0) return 1;
  const p = Math.min(1, (now - state.freshT0) / 700);
  return p < 1 ? (1 - Math.pow(1 - p, 3)) * (1 + .25 * Math.sin(p * Math.PI)) : 1;
}
function redraw(){
  drawTree($('mini'), 0, 1);
  if ($('v-tree').hidden) return;
  if (state.viz === 'chain') renderChain(); else DRAW[state.viz]($('tree'), 0, reduced() ? 1 : growK(performance.now()));
}
let lastFrame = 0;
function loop(now){
  if (!$('v-tree').hidden && state.viz !== 'chain' && !document.hidden && !reduced() && now - lastFrame > 33) { lastFrame = now; DRAW[state.viz]($('tree'), now, growK(now)); }
  requestAnimationFrame(loop);
}
$('tree').addEventListener('click', e => {
  const cv = $('tree'), r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  let best = -1, bd = 1e9;
  for (const p of cv._pts || []) { const d = Math.hypot(p.sx - px, p.sy - py); if (d < Math.max(p.r * 1.5, 20) && d < bd) { bd = d; best = p.i; } }
  state.sel = best; renderLeafInfo(); redraw();
});
function renderLeafInfo(){
  const i = state.sel, el = $('leaf-info');
  if (i < 0 || !people[i]) { el.innerHTML = `<span class="muted">${VIZ[state.viz].hint}</span>`; return; }
  const p = people[i], via = p.via < 0 ? 'منك مباشرة' : 'عن طريق ' + esc(people[p.via].name);
  el.innerHTML = `<b>${esc(p.name)}</b> <span class="muted">· الحلقة ${ar(p.ring)}</span><br>البذرة: «${esc(SEEDS[p.seed].title)}»، وصلت ${via}.<br><span class="muted">الحالة: ${STAGE_TXT[p.stage]}.</span>`;
}
function chainOf(i){ const a = []; for (let j = i; j >= 0; j = people[j].via) a.unshift(j); return a; }
function renderChain(){
  let i = state.sel;
  if (i < 0 || !people[i]) { const d = Math.max(...people.map(p => p.ring)); i = state.sel = people.findIndex(p => p.ring === d); }
  const ids = chainOf(i), s = SEEDS[people[i].seed];
  const deep = people.map((p, j) => j).filter(j => people[j].ring >= 3), ends = deep.includes(i) ? deep.slice(0, 6) : [i].concat(deep.slice(0, 5));
  $('chain').innerHTML = `<p class="c-title">طريق «${esc(s.title)}» إلى <b>${esc(people[i].name)}</b></p>
    <ol class="chain">
      <li class="src"><b>المصدر</b><span>${isQ(s) ? 'القرآن الكريم، ' + esc(s.sura) + ' ' + ar(s.ayah) : esc(s.src)}</span></li>
      <li class="me"><b>أنت</b><span>أرسلت البذرة</span></li>
      ${ids.map(j => `<li class="${j === i ? 'end' : ''}"><b>${esc(people[j].name)}</b><span>الحلقة ${ar(people[j].ring)}</span></li>`).join('')}
    </ol>
    <p class="tiny">اختر شخصاً آخر لترى طريق البذرة إليه:</p>
    <div class="chips" style="margin:0">${ends.map(j => `<button type="button" class="chip" data-person="${j}" aria-pressed="${j === i}">${esc(people[j].name)}<i>الحلقة ${ar(people[j].ring)}</i></button>`).join('')}</div>`;
}
$('chain').addEventListener('click', e => { const b = e.target.closest('[data-person]'); if (b) { state.sel = +b.dataset.person; renderChain(); } });
function renderViz(){
  const v = VIZ[state.viz], chain = state.viz === 'chain';
  $('seg').innerHTML = Object.keys(VIZ).map(k => `<button type="button" data-viz="${k}" aria-pressed="${k === state.viz}">${VIZ[k].label}</button>`).join('');
  $('viz-cap').textContent = v.cap; $('grow').textContent = v.add;
  $('legend').innerHTML = v.legend.map(l => `<li><i style="--c:var(${l[0]})"></i>${l[1]}</li>`).join('');
  $('tree').hidden = chain; $('leaf-info').hidden = chain; $('legend').hidden = chain; $('chain').hidden = !chain;
  renderStats(); renderLeafInfo(); requestAnimationFrame(redraw);
}
$('seg').addEventListener('click', e => { const b = e.target.closest('[data-viz]'); if (b) { state.viz = b.dataset.viz; if (state.viz === 'chain' && (state.sel < 0 || people[state.sel].ring < 3)) state.sel = -1; renderViz(); } });
function renderStats(){
  const total = people.length, direct = people.filter(p => p.ring === 1).length, v = VIZ[state.viz], cnt = st => people.filter(p => p.stage === st).length;
  $('total').textContent = ar(total); $('mini-count').textContent = 'شجرتك: ' + ar(total) + ' ورقة';
  $('sub').textContent = 'أرسلتها أنت إلى ' + ar(direct) + '، ووصلت إلى ' + ar(total - direct) + ' آخرين عن طريقهم.';
  $('r1').textContent = ar(cnt('bud')); $('r2').textContent = ar(cnt('leaf')); $('r3').textContent = ar(cnt('fruit'));
  $('mine').innerHTML = groups().map(([i, ids]) =>
    `<li><span class="t">${esc(SEEDS[i].title)}</span><span class="n">${ids.length === 1 ? v.one : ar(ids.length) + ' ' + v.unit}</span></li>`).join('');
}
$('grow').addEventListener('click', () => {
  const j = pickParent(); people[j].stage = 'fruit';
  people.push({name: otherName(people[j].name), via: j, ring: people[j].ring + 1, seed: people[j].seed, stage: 'leaf'});
  state.fresh = state.sel = people.length - 1; state.freshT0 = performance.now();
  pushNotif('نبتت ورقة جديدة', people[state.fresh].name + ': بذرة «' + SEEDS[people[j].seed].title + '» عن طريق ' + people[j].name + '.'); afterPeople();
});

/* ---------- views ---------- */
function go(name){ if (location.hash !== '#' + name) location.hash = name; else route(); }
function setMode(m){
  document.body.classList.add('mode-new'); document.body.classList.toggle('v7', m === 'new');
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  readTokens(); requestAnimationFrame(redraw);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
function route(){
  const tree = location.hash === '#my-tree', lib = location.hash === '#library', tab = tree ? 'my-tree' : lib ? 'library' : 'seeds';
  $('v-seeds').hidden = tree; $('v-tree').hidden = !tree;
  document.body.classList.toggle('route-lib', lib); document.body.classList.toggle('route-now', !lib && !tree);
  document.querySelectorAll('[data-tab]').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  window.scrollTo(0, 0); requestAnimationFrame(redraw);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
window.addEventListener('hashchange', route);
new ResizeObserver(redraw).observe(document.body);
new MutationObserver(() => { readTokens(); redraw(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readTokens(); redraw(); });

/* ---------- start ---------- */
(function seedNotifs(){
  const T = timely(ctx());
  state.notifs = [
    {t: 'نبتت ورقة جديدة', d: 'بذرة «كلمتان خفيفتان» عُمل بها عن طريق سارة.', w: 'قبل ساعة'},
    {t: 'ثمرة جديدة', d: 'خالد أرسل «دعاء الكرب» إلى شخصين.', w: 'أمس'},
    {t: 'أثرك وصل الحلقة الرابعة', d: 'بذرتك «الصلاة على النبي ﷺ» انتقلت أربع مرات.', w: 'قبل يومين'}
  ];
  if (T.tomorrow.length) state.notifs.unshift({t: T.tomorrow[0].why, d: 'بذرة «' + SEEDS[T.tomorrow[0].i].title + '» جاهزة للإرسال الليلة.', w: 'تذكير'});
  else state.notifs.unshift({t: 'بذرة هذا الوقت', d: '«' + SEEDS[T.main[0].i].title + '» · ' + T.main[0].why + '.', w: 'تذكير'});
})();
setMode('new'); renderHome(); renderChips(); renderGrid(); renderViz(); renderSave(); route();
requestAnimationFrame(loop);
let seenIntro = false; try { seenIntro = localStorage.getItem('athar-intro') === '1'; localStorage.setItem('athar-intro', '1'); } catch (e) {}
if (!seenIntro) openSheet(null, 'intro');
