// The bottom sheet: a seed's details, acting on it (counter, verses, pledge), and sending it.
import { ar, pad, esc } from '../util.js';
import { isQ, srcLabel, ayahRef, actLabel, counted, phraseAt, timeBadge } from '../seeds.js';
import { linkOf, waHref, storyCards, shareLink } from '../share.js';
import { shareImage } from '../storyimage.js';
import { storyBlob, storyFonts } from '../draw/story.js';
import { catOf, ICON_MARK, ICON_CHECK, ICON_DONE, ICON_SPROUT, stamp, matn, textBlock, sendRow, copyText } from './parts.js';

const $ = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SAVED = 'حُفظت الصورة في جهازك. إن لم تجدها، اضغط مطوّلاً على الصورة واختر الحفظ.';

let deps, onChange = () => {};
let cur = 0, cnt = 0, lastFocus = null;
const senders = new Map();           // seed index → name of whoever sent it to me ('' = unnamed)
let stories = [], storyRun = 0;      // finished story images of the open seed, and which render is current

const head = label => `<header><span>${label}</span><button type="button" class="x" data-act="close" aria-label="إغلاق">×</button></header>`;
const wa = (i, label) => `<a class="btn" data-wa="${i}" href="${waHref(deps.seeds[i], linkOf(i))}" target="_blank" rel="noopener">${label}</a>`;

function versesBlock(s) {
  const v = s.verses, ns = v.items.map(x => x.n);
  const range = v.basmala ? 'السورة كاملة' : ns.length === 2 ? `الآيتان ${ar(ns[0])} و${ar(ns[1])}` : `الآيات ${ar(ns[0])}–${ar(ns.at(-1))}`;
  return `<div class="verses"><p class="vh">سورة ${esc(v.sura)} · ${range}</p>
    ${v.basmala ? `<p class="matn q bsm">${esc(v.basmala)}</p>` : ''}
    <p class="matn q">${v.items.map(verseHtml).join(' ')}</p></div>`;
}
const verseHtml = x => `${esc(x.text)} <span class="ay">﴿${ar(x.n)}﴾</span>`;

const storyHtml = c => `<figure class="story"><img alt="${esc(`${c.label}. ${c.text} ${c.foot}`)}" hidden></figure>`;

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
      ${senders.has(cur) ? `<p class="from">${senders.get(cur) ? `وصلتك هذه البذرة من <b>${esc(senders.get(cur))}</b>.` : 'وصلتك هذه البذرة ممن أحبّ لك الخير.'} إذا عملت بها كُتبت له ورقة في شجرته.</p>` : ''}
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
      <div class="stories" id="stories">${cards.map(storyHtml).join('')}</div>
      ${cards.length > 1 ? '<div class="actions"><button type="button" class="btn ghost small" data-act="st-prev">السابقة</button><button type="button" class="btn ghost small" data-act="st-next">التالية</button></div>' : ''}
      <div class="actions"><button type="button" class="btn" data-act="st-send">أرسل الصورة</button><button type="button" class="btn ghost" data-act="st-save">حفظ الصورة</button></div>
      <p class="st-msg" id="st-msg" role="status"></p>
      <p class="tiny">الرابط مكتوب على الصورة، وكل آية تظهر كاملة في صورتها. <button type="button" class="linkish" data-act="st-share">شارك الرابط وحده</button></p></div>`;
    }
  }
  return '';
}

function clearStories() {
  storyRun++;
  stories.forEach(x => x && URL.revokeObjectURL(x.url));
  stories = [];
}

/** Draw every card of the open seed as an image and put it in its frame. */
async function paintStories() {
  clearStories();
  const run = storyRun, cards = storyCards(deps.seeds[cur]), link = linkOf(cur);
  await storyFonts(cards.map(c => `${c.label} ${c.bsm} ${c.text} ${c.foot}`).join(' ') + ' سلسلة الأثر ﴿٠١٢٣٤٥٦٧٨٩﴾');
  for (const [k, card] of cards.entries()) {
    const made = await storyBlob(card, link);
    const img = $('stories')?.children[k]?.querySelector('img');
    if (run !== storyRun || !img || !made.blob) return;
    stories[k] = { blob: made.blob, url: URL.createObjectURL(made.blob) };
    img.src = stories[k].url; img.hidden = false; img.dataset.fits = made.fits;
  }
}

/** Index of the card nearest the middle of the strip (the person may have swiped). */
function storyNow() {
  const box = $('stories').getBoundingClientRect(), mid = box.left + box.width / 2;
  let best = 0, near = Infinity;
  [...$('stories').children].forEach((el, k) => {
    const r = el.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid);
    if (d < near) { near = d; best = k; }
  });
  return best;
}

function saveFile(file, url) {
  const a = document.createElement('a');
  a.href = url; a.download = file.name;
  document.body.append(a); a.click(); a.remove();
}

function show(step) {
  const sh = $('sheet'); sh.innerHTML = view(step); sh.scrollTop = 0; sh.focus({ preventScroll: true });
  if (step === 'story') paintStories(); else clearStories();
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
  clearStories();
  lastFocus?.focus?.({ preventScroll: true });
}

function finish() { deps.store.markDone(cur); deps.backend.mark(cur + 1, 1); onChange(); show('medone'); }

// Sending counts as passing the seed on, for whoever sent it to me.
const passed = i => deps.backend.mark(i + 1, 2);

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
    case 'did': deps.store.answerPledge(cur, true); deps.backend.mark(cur + 1, 1); onChange(); return show('medone');
    case 'didnt': deps.store.answerPledge(cur, false); return show('notyet');
    case 'copy-text': return copyText((s.pre ? s.pre + ' ' : '') + (isQ(s) ? `﴿${s.text}﴾ ${ayahRef(s)}` : `${s.text} — ${srcLabel(s)}`), b);
    case 'copy-link': passed(cur); return copyText(linkOf(cur), b);
    case 'st-prev': case 'st-next': {
      const els = $('stories').children;
      const to = Math.max(0, Math.min(els.length - 1, storyNow() + (act === 'st-next' ? 1 : -1)));
      return els[to].scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    }
    case 'st-send': case 'st-save': {
      const k = storyNow(), made = stories[k], msg = $('st-msg');
      if (!made) { msg.textContent = 'الصورة تُجهَّز، لحظة ثم أعد الضغط.'; return; }
      const file = new File([made.blob], `athar-${String(cur + 1).padStart(2, '0')}${stories.length > 1 ? `-${k + 1}` : ''}.png`, { type: 'image/png' });
      const save = f => saveFile(f, made.url);
      passed(cur);
      if (act === 'st-save') { save(file); msg.textContent = SAVED; return; }
      return void shareImage(file, `${s.title} · سلسلة الأثر\n${linkOf(cur)}`, navigator, save)
        .then(how => { msg.textContent = how === 'saved' ? SAVED : ''; });
    }
    case 'st-share': {
      const data = { title: s.title, text: `${s.title} · سلسلة الأثر`, url: linkOf(cur) };
      passed(cur);
      return void shareLink(data, navigator, url => copyText(url, b, 'نُسخ الرابط'));
    }
    default: return show(act);          // 'share', 'story'
  }
}

/** Someone sent me this seed (by their link): say so on its sheet. */
export function setSender(i, name) {
  senders.set(i, name || '');
  if (cur === i && $('scrim').classList.contains('on') && $('sheet').querySelector('[data-act="start"]')) show('detail');
}

/** My share code just arrived: put it in the links already on screen. */
export function refreshLinks() {
  document.querySelectorAll('a[data-wa]').forEach(a => { a.href = waHref(deps.seeds[Number(a.dataset.wa)], linkOf(Number(a.dataset.wa))); });
  const shown = $('link'); if (shown) shown.textContent = linkOf(cur);
  if ($('stories') && $('scrim').classList.contains('on')) paintStories();
}

// The very first send can come before the server has given my code. Wait for it briefly so
// this link is counted too; after that first time the code is remembered and nothing waits.
function sendByWhatsApp(e, i) {
  passed(i);
  if (!deps.backend.enabled || deps.store.code()) return;
  e.preventDefault();
  Promise.race([deps.backend.code(), new Promise(done => setTimeout(done, 2500))]).then(() => {
    deps.codeReady();
    const url = waHref(deps.seeds[i], linkOf(i)), win = window.open(url, '_blank');
    if (win) win.opener = null; else location.href = url;
  });
}

/** Wire the sheet once. `changed` is called whenever "done today" changes. */
export function bindSheet(d, changed) {
  deps = d; onChange = changed;
  $('scrim').addEventListener('click', onClick);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('scrim').classList.contains('on')) closeSheet(); });
  // The sending row lives outside the sheet too (home card), so it is handled on the document.
  document.addEventListener('click', e => {
    const w = e.target.closest('a[data-wa]');
    if (w) return sendByWhatsApp(e, Number(w.dataset.wa));
    const b = e.target.closest('[data-send]'); if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.send === 'copy') { passed(i); return copyText(linkOf(i), b); }
    openSheet(i, b.dataset.send === 'snap' ? 'story' : 'share');
  });
}
