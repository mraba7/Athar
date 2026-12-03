// The bottom sheet: a seed's details, acting on it (counter, verses, pledge), and sending it.
import { ar, pad, esc } from '../util.js';
import { isQ, srcLabel, ayahRef, actLabel, counted, phraseAt, timeBadge } from '../seeds.js';
import { linkOf, waHref, storyCards } from '../share.js';
import { catOf, ICON_MARK, ICON_CHECK, ICON_DONE, ICON_SPROUT, stamp, matn, textBlock, sendRow, copyText } from './parts.js';

const $ = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const STORY_FONT_MAX = 22, STORY_FONT_MIN = 9;

let deps, onChange = () => {};
let cur = 0, cnt = 0, storyAt = 0, lastFocus = null;

const head = label => `<header><span>${label}</span><button type="button" class="x" data-act="close" aria-label="إغلاق">×</button></header>`;
const wa = (i, label) => `<a class="btn" href="${waHref(deps.seeds[i], linkOf(i))}" target="_blank" rel="noopener">${label}</a>`;

function versesBlock(s) {
  const v = s.verses, ns = v.items.map(x => x.n);
  const range = v.basmala ? 'السورة كاملة' : ns.length === 2 ? `الآيتان ${ar(ns[0])} و${ar(ns[1])}` : `الآيات ${ar(ns[0])}–${ar(ns.at(-1))}`;
  return `<div class="verses"><p class="vh">سورة ${esc(v.sura)} · ${range}</p>
    ${v.basmala ? `<p class="matn q bsm">${esc(v.basmala)}</p>` : ''}
    <p class="matn q">${v.items.map(verseHtml).join(' ')}</p></div>`;
}
const verseHtml = x => `${esc(x.text)} <span class="ay">﴿${ar(x.n)}﴾</span>`;

function storyHtml(c, i) {
  const body = c.items ? c.items.map(verseHtml).join(' ') : c.q ? '﴿' + esc(c.text) + '﴾' : esc(c.text);
  return `<figure class="story"><span class="st-top">${esc(c.label)}</span>
    <div class="st-text ${c.q ? 'q' : ''}"><span class="st-in">${c.bsm ? `<span class="bsm">${esc(c.bsm)}</span>` : ''}${body}</span></div>
    <span class="st-foot">${esc(c.foot)}</span><span class="st-brand">${ICON_MARK}سلسلة الأثر</span>
    <span class="st-link">${esc(linkOf(i).replace('https://', ''))}</span></figure>`;
}

function view(step) {
  const s = deps.seeds[cur], c = catOf(s.cat), a = s.act;
  switch (step) {
    case 'intro': return head('أهلاً بك') + `<div class="body">
      <h3 id="sheet-title">سلسلة الأثر في ثلاث خطوات</h3>
      <ol class="intro">
        <li><div><b>بذرة تناسب وقتك</b><span>ذكر أو دعاء أو سنة من القرآن والصحيحين، بحسب ساعتك ويومك: الصباح، قبل النوم، الاثنين، الجمعة.</span></div></li>
        <li><div><b>اعمل بها ثم أرسلها</b><span>قلها الآن بضغطة مع كل مرة، ثم أرسلها لمن تحب.</span></div></li>
        <li><div><b>شجرتك تكبر</b><span>من فتحها برعم، ومن عمل بها ورقة، ومن علّمها لغيره ثمرة.</span></div></li>
      </ol>
      <div class="actions"><button type="button" class="btn" data-act="close">ابدأ</button></div></div>`;

    case 'detail': return head(`بذرة ${pad(cur + 1)} · <span class="cat" style="--c:var(${c.c})">${c.k}</span>${timeBadge(s) ? ' · ' + esc(timeBadge(s)) : ''}`) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
      <div class="verified">${ICON_CHECK}<div><b>${isQ(s) ? `القرآن الكريم، سورة ${esc(s.sura)} آية ${ar(s.ayah)}` : 'صحيح: ' + esc(srcLabel(s))}</b><span>${isQ(s) ? 'بالرسم العثماني.' : 'النص منقول حرفياً من مصدره.'}</span></div></div>
      <div class="hint"><b>العمل</b>${esc(s.hint)}</div>
      <div class="actions"><button type="button" class="btn" data-act="start">${actLabel(s)}</button></div>
      ${sendRow(deps.seeds, cur)}
      <button type="button" class="linkish" data-act="copy-text" style="align-self:center">نسخ النص</button></div>`;

    case 'act':
      if (a.t === 'do') return head('اعمل بها') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s, true)}
        <div class="hint"><b>العمل</b>${esc(s.hint)}</div>
        <div class="actions"><button type="button" class="btn" data-act="pledge">سأعمل بها اليوم</button></div></div>`;
      if (counted(s)) {
        const fixed = a.n > 1;
        return head('اعمل بها الآن') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>
        <p class="phrase" id="phrase">${esc(phraseAt(a, 0))}</p>
        <button type="button" class="tapper ${fixed ? '' : 'free'}" id="tapper" data-act="tap" style="--p:0" aria-label="اضغط مع كل مرة"><span><b id="cnt">${ar(0)}</b><i>${fixed ? `من ${ar(a.n)} · ` : ''}اضغط مع كل مرة</i></span></button>
        <div class="tap-row">${fixed ? '<button type="button" class="linkish" data-act="finish">أتممتها بدون عدّ</button>' : '<button type="button" class="btn" data-act="finish">تم</button>'}<button type="button" class="linkish" data-act="tap-reset">تصفير</button></div>
        ${textBlock(s, true)}</div>`;
      }
      if (s.verses) return head('اقرأها الآن') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${versesBlock(s)}
        <div class="actions"><button type="button" class="btn" data-act="finish">قرأتها</button></div>
        <p class="sec-l">الحديث</p>${textBlock(s, true)}</div>`;
      return head('اعمل بها الآن') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
        <div class="actions"><button type="button" class="btn" data-act="finish">${a.t === 'read' ? 'قرأتها' : 'قلتها'}</button></div></div>`;

    case 'pledged': return head('نويت') + `<div class="body"><div class="done">${ICON_SPROUT}
      <h3 id="sheet-title">وفّقك الله</h3>
      <p>غداً، عند أول فتحة للموقع، نسألك سؤالاً واحداً: هل عملت بها؟</p></div>
      ${sendRow(deps.seeds, cur)}</div>`;

    case 'ask': return head('سؤال واحد') + `<div class="body">
      <h3 id="sheet-title">هل عملت بـ«${esc(s.title)}»؟</h3>
      <p class="pre">نويتها في زيارتك السابقة.</p>
      <div class="ask"><button type="button" class="btn" data-act="did">نعم، الحمد لله</button><button type="button" class="btn ghost" data-act="didnt">ليس بعد</button></div></div>`;

    case 'notyet': return head('لا بأس') + `<div class="body">
      <h3 id="sheet-title">البذرة باقية متى أردت</h3>
      <p class="pre">لا عدّاد ينقطع ولا شيء يفوتك.</p>
      <div class="actions"><button type="button" class="btn ghost" data-act="close">إغلاق</button></div></div>`;

    case 'medone': return head('تمّ') + `<div class="body"><div class="done">${ICON_DONE}
      <h3 id="sheet-title">تقبّل الله منك</h3>
      <p>علّمها الآن لمن تحب.</p></div>
      ${sendRow(deps.seeds, cur)}</div>`;

    case 'share': return head(`إرسال بذرة ${pad(cur + 1)}`) + `<div class="body">
      <h3 id="sheet-title">هكذا تصل بذرتك</h3>
      <div class="card-prev"><h4>${esc(s.title)}</h4>${matn(s)}
        <div class="base"><span class="mark">${ICON_MARK}سلسلة الأثر</span>${stamp(s)}</div></div>
      <p class="tiny">يصل النص كاملاً داخل المحادثة مع الرابط.</p>
      <div class="actions">${wa(cur, 'أرسل بالواتساب')}<button type="button" class="btn ghost" data-act="story">صورة للستوري</button></div>
      <div class="linkbox"><code id="link">${esc(linkOf(cur))}</code><button type="button" class="btn small ghost" data-act="copy-link">نسخ الرابط</button></div></div>`;

    case 'story': {
      const cards = storyCards(s);
      return head('صورة للستوري') + `<div class="body">
      <h3 id="sheet-title">${cards.length > 1 ? `${ar(cards.length)} صور للستوري` : 'صورة للستوري'}</h3>
      <div class="stories" id="stories">${cards.map(k => storyHtml(k, cur)).join('')}</div>
      ${cards.length > 1 ? '<div class="actions"><button type="button" class="btn ghost small" data-act="st-prev">السابقة</button><button type="button" class="btn ghost small" data-act="st-next">التالية</button></div>' : ''}
      <div class="actions"><button type="button" class="btn" data-act="st-share">شارك الرابط</button></div>
      <p class="st-msg" id="st-msg" role="status"></p>
      <p class="tiny">كل آية تظهر كاملة في صورتها. إرسال الصورة نفسها مباشرة يأتي في تحديث قادم؛ الآن صوّر الشاشة وأرفق الرابط.</p></div>`;
    }
  }
  return '';
}

function fitStories() {
  document.querySelectorAll('.st-text').forEach(box => {
    const inner = box.firstElementChild; let size = STORY_FONT_MAX; box.style.fontSize = size + 'px';
    while (inner.offsetHeight > box.clientHeight && size > STORY_FONT_MIN) { size -= 1; box.style.fontSize = size + 'px'; }
  });
}

function show(step) {
  const sh = $('sheet'); sh.innerHTML = view(step); sh.scrollTop = 0; sh.focus({ preventScroll: true });
  if (step === 'story') { storyAt = 0; requestAnimationFrame(fitStories); document.fonts?.ready.then(fitStories); }
}

export function openSheet(seedIndex, step) {
  if (seedIndex != null) cur = seedIndex;
  if (step === 'act') cnt = 0;
  if (!$('scrim').classList.contains('on')) { lastFocus = document.activeElement; $('scrim').classList.add('on'); }
  show(step);
}

export function closeSheet() {
  if ($('sheet').querySelector('.intro')) deps.store.setIntroSeen();
  $('scrim').classList.remove('on');
  lastFocus?.focus?.({ preventScroll: true });
}

function finish() { deps.store.markDone(cur); onChange(); show('medone'); }

function onClick(e) {
  if (e.target === $('scrim')) return closeSheet();
  const b = e.target.closest('[data-act]'); if (!b) return;
  const s = deps.seeds[cur], act = b.dataset.act;
  switch (act) {
    case 'close': return closeSheet();
    case 'start': cnt = 0; return show('act');
    case 'tap': {
      cnt += 1; const n = s.act.n, fixed = n > 1;
      try { navigator.vibrate?.(12); } catch { /* not allowed here */ }
      if (fixed && cnt >= n) return finish();
      $('cnt').textContent = ar(cnt);
      if (fixed) { $('tapper').style.setProperty('--p', (cnt / n * 100).toFixed(1)); $('phrase').textContent = phraseAt(s.act, cnt); }
      return;
    }
    case 'tap-reset': cnt = 0; $('cnt').textContent = ar(0); $('tapper').style.setProperty('--p', 0); $('phrase').textContent = phraseAt(s.act, 0); return;
    case 'finish': return finish();
    case 'pledge': deps.store.pledge(cur); return show('pledged');
    case 'did': deps.store.answerPledge(cur, true); onChange(); return show('medone');
    case 'didnt': deps.store.answerPledge(cur, false); return show('notyet');
    case 'copy-text': return copyText((s.pre ? s.pre + ' ' : '') + (isQ(s) ? `﴿${s.text}﴾ ${ayahRef(s)}` : `${s.text} — ${srcLabel(s)}`), b);
    case 'copy-link': return copyText(linkOf(cur), b);
    case 'st-prev': case 'st-next': {
      const els = $('stories').children;
      storyAt = Math.max(0, Math.min(els.length - 1, storyAt + (act === 'st-next' ? 1 : -1)));
      return els[storyAt].scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    }
    case 'st-share': {
      const data = { title: s.title, text: `${s.title} · سلسلة الأثر`, url: linkOf(cur) };
      if (navigator.share) return void navigator.share(data).catch(() => {});
      return copyText(data.url, b, 'نُسخ الرابط');
    }
    default: return show(act);          // 'share', 'story'
  }
}

/** Wire the sheet once. `changed` is called whenever "done today" changes. */
export function bindSheet(d, changed) {
  deps = d; onChange = changed;
  $('scrim').addEventListener('click', onClick);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('scrim').classList.contains('on')) closeSheet(); });
  // The sending row lives outside the sheet too (home card), so it is handled on the document.
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-send]'); if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.send === 'copy') return copyText(linkOf(i), b);
    openSheet(i, b.dataset.send === 'snap' ? 'story' : 'share');
  });
}
