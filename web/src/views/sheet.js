// The bottom sheet: a seed's details, acting on it (counter, verses, pledge), and sending it.
import { ar, pad, esc } from '../util.js';
import { isQ, srcLabel, ayahRef, actLabel, counted, phraseAt, timeBadge, readVerses, heldOnce, holdSeconds } from '../seeds.js';
import { linkOf, waHref, storyCards, shareLink, greetFor, greetCard } from '../share.js';
import { hijriParts, reminderChoices, ctxAt } from '../time.js';
import { prayerTimes, prayerSlot, PRAYER_NAMES } from '../prayer.js';
import { SA_CITIES } from '../place.js';
import { canPush, enablePush } from '../push.js';
import { holdHtml, wireHold, versesHtml, wireVerses } from './act.js';
import { canRecord, voiceHtml, wireVoice } from './voice.js';
import { shareImage } from '../storyimage.js';
import { storyBlob, storyFonts } from '../draw/story.js';
import { catOf, ICON_MARK, ICON_CHECK, ICON_DONE, ICON_SPROUT, stamp, matn, textBlock, sendRow, copyText, sourceLine } from './parts.js';

const $ = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SAVED = 'حُفظت الصورة في جهازك. إن لم تجدها، اضغط مطوّلاً على الصورة واختر الحفظ.';

let deps, onChange = () => {};
let cur = 0, cnt = 0, lastFocus = null;
const senders = new Map();           // seed index → name of whoever sent it to me ('' = unnamed)
let stories = [], storyRun = 0;      // finished story images of the open seed, and which render is current
let cleanup = null;                  // stops whatever the current step started (audio, microphone, timers)
let withGreet = false;               // the story strip opens with the season's greeting card
let choices = [], picked = 0;        // reminder times offered for a pledge, and the one chosen
let review = [], qi = 0, rightN = 0; // seeds in this review, the current question, right answers

const head = label => `<header><span>${label}</span><button type="button" class="x" data-act="close" aria-label="إغلاق">×</button></header>`;
const wa = (i, label) => `<a class="btn" data-wa="${i}" href="${waHref(deps.seeds[i], linkOf(i))}" target="_blank" rel="noopener">${label}</a>`;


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
      ${sendRow(deps.seeds, cur, deps.canVoice)}
      <div class="row-links"><button type="button" class="linkish" data-act="wird">${deps.store.wird().includes(cur) ? 'في وِردك اليومي · إزالة' : 'أضفها إلى وِردي اليومي'}</button>
      <button type="button" class="linkish" data-act="copy-text">نسخ النص</button></div>
      <p class="tiny center" id="wird-msg" role="status"></p></div>`;

    case 'act':
      if (a.t === 'do') {
        const remind = canPush(deps.backend) && deps.store.push() !== 'off';
        if (remind) { choices = reminderChoices(deps.now(), ctxAt(deps.now(), deps.place, prayerTimes, prayerSlot).T, PRAYER_NAMES); picked = Math.min(1, choices.length - 1); }
        return head('اعمل بها') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s, true)}
        <div class="hint"><b>العمل</b>${esc(s.hint)}</div>
        ${remind ? `<div class="when-pick"><span class="sec-l">متى نذكّرك؟</span><div class="chips" id="when-chips">${choices.map((c, k) => `<button type="button" class="chip" data-act="when" data-k="${k}" aria-pressed="${k === picked}">${c.label}</button>`).join('')}</div></div>
        <div class="actions"><button type="button" class="btn" data-act="pledge-remind">سأعمل بها، ذكّرني</button></div>
        <button type="button" class="linkish" data-act="pledge" style="align-self:center">سأعمل بها بلا تذكير</button>`
          : '<div class="actions"><button type="button" class="btn" data-act="pledge">سأعمل بها اليوم</button></div>'}</div>`;
      }
      if (counted(s)) {
        const fixed = a.n > 1;
        return head('اعمل بها الآن') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>
        <p class="phrase" id="phrase">${esc(phraseAt(a, 0))}</p>
        <button type="button" class="tapper ${fixed ? '' : 'free'}" id="tapper" data-act="tap" style="--p:0" aria-label="اضغط مع كل مرة"><span><b id="cnt">${ar(0)}</b><i>${fixed ? `من ${ar(a.n)} · ` : ''}اضغط مع كل مرة</i></span></button>
        <div class="tap-row">${fixed ? '<button type="button" class="linkish" data-act="finish">أتممتها بدون عدّ</button>' : '<button type="button" class="btn" data-act="finish">تم</button>'}<button type="button" class="linkish" data-act="tap-reset">تصفير</button></div>
        ${textBlock(s, true)}</div>`;
      }
      if (readVerses(s).length) {
        const vs = readVerses(s), v = s.verses, ns = vs.map(x => x.n);
        const heading = v ? `سورة ${v.sura} · ${v.basmala ? 'السورة كاملة' : ns.length === 2 ? `الآيتان ${ar(ns[0])} و${ar(ns[1])}` : `الآيات ${ar(ns[0])}–${ar(ns.at(-1))}`}` : `سورة ${s.sura} · الآية ${ar(s.ayah)}`;
        return head('اقرأها الآن') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${v?.basmala ? `<p class="matn q bsm center">${esc(v.basmala)}</p>` : ''}${versesHtml(vs, deps.store.reciter(), heading)}
        ${v ? `<p class="sec-l">الحديث</p>${textBlock(s, true)}` : `<p class="nar center">${sourceLine(s)}</p>`}</div>`;
      }
      if (heldOnce(s)) return head('قلها الآن') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}${holdHtml(holdSeconds(s))}</div>`;
      return head('اعمل بها الآن') + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
        <div class="actions"><button type="button" class="btn" data-act="finish">${a.t === 'read' ? 'قرأتها' : 'قلتها'}</button></div></div>`;

    case 'pledged': return head('نويت') + `<div class="body"><div class="done">${ICON_SPROUT}
      <h3 id="sheet-title">وفّقك الله</h3>
      <p>غداً، عند أول فتحة للموقع، نسألك سؤالاً واحداً: هل عملت بها؟</p></div>
      ${sendRow(deps.seeds, cur, deps.canVoice)}</div>`;

    case 'reminded': return head('نويت') + `<div class="body"><div class="done">${ICON_SPROUT}
      <h3 id="sheet-title">وفّقك الله</h3>
      <p>نذكّرك ${esc(choices[picked]?.label ?? '')} بإشعار، وتجاوب منه مباشرة: «نعم» أو «ليس بعد».</p></div>
      <p class="note">صار لك برعم في شجرتك، ويصير ورقة إذا أجبت «نعم».</p>
      ${sendRow(deps.seeds, cur, deps.canVoice)}</div>`;

    case 'city': return head('مدينتك') + `<div class="body">
      <h3 id="sheet-title">اختر مدينتك</h3>
      <p class="pre">تُحسب مواقيت الصلاة وبذور كل وقت على مدينتك. لا نأخذ موقعك من الجهاز.</p>
      <div class="chips wrap">${SA_CITIES.map(c => `<button type="button" class="chip" data-act="pick-city" data-name="${esc(c[0])}" aria-pressed="${deps.place?.city === c[0]}">${esc(c[0])}</button>`).join('')}</div></div>`;

    case 'voice': return head('أرسلها صوتية') + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${voiceHtml(s)}
      <p class="tiny">يصل في الواتساب مقطعاً صوتياً ومعه رابط البذرة. التسجيل يبقى في جوالك، لا يُرفع إلى الموقع.</p></div>`;

    case 'review': return reviewView();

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
      ${sendRow(deps.seeds, cur, deps.canVoice)}</div>`;

    case 'share': return head(`إرسال بذرة ${pad(cur + 1)}`) + `<div class="body">
      <h3 id="sheet-title">هكذا تصل بذرتك</h3>
      <div class="card-prev"><h4>${esc(s.title)}</h4>${matn(s)}
        <div class="base"><span class="mark">${ICON_MARK}سلسلة الأثر</span>${stamp(s)}</div></div>
      <p class="tiny">يصل النص كاملاً داخل المحادثة مع الرابط.</p>
      <div class="actions">${wa(cur, 'أرسل بالواتساب')}<button type="button" class="btn ghost" data-act="story">صورة للستوري</button></div>
      ${greetFor(s, hijriParts(deps.now())) ? `<button type="button" class="btn season" data-act="season">بطاقة «${esc(greetFor(s, hijriParts(deps.now())))}»</button>` : ''}
      <div class="linkbox"><code id="link">${esc(linkOf(cur))}</code><button type="button" class="btn small ghost" data-act="copy-link">نسخ الرابط</button></div></div>`;

    case 'story': {
      const cards = storyCardsNow(s);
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

/** The story strip of the open seed, led by the season's greeting card when it was asked for. */
function storyCardsNow(seed) {
  const greet = withGreet && greetFor(seed, hijriParts(deps.now()));
  return greet ? [greetCard(seed, greet), ...storyCards(seed)] : storyCards(seed);
}

/** One review question: the seed's own quiz from the library, then its full text. */
function reviewView() {
  if (qi >= review.length) {
    return head('تمّت المراجعة') + `<div class="body center"><div class="done">${ICON_DONE}
      <h3 id="sheet-title">ثبّتّ ${ar(rightN)} من ${ar(review.length)}</h3>
      <p>نعيد عليك ما أخطأت فيه بعد ثلاثة أيام، وما أصبت فيه بعد أسبوعين.</p></div>
      <div class="actions"><button type="button" class="btn" data-act="close">تمام</button></div></div>`;
  }
  const s = deps.seeds[review[qi]];
  return head(`مراجعة ${ar(qi + 1)} من ${ar(review.length)}`) + `<div class="body">
    <div class="dots" aria-hidden="true">${review.map((_, k) => `<i class="${k < qi ? 'd' : ''}"></i>`).join('')}</div>
    <p class="pre">${esc(s.title)}</p><h3 id="sheet-title">${esc(s.q)}</h3>
    <div class="q-opts" id="q-opts">${s.opts.map((o, k) => `<button type="button" data-act="answer" data-k="${k}">${esc(o)}</button>`).join('')}</div>
    <div id="q-after" hidden>${textBlock(s, true)}<div class="actions"><button type="button" class="btn" data-act="q-next">${qi + 1 < review.length ? 'التالية' : 'النتيجة'}</button></div></div></div>`;
}

/** Start a review of the seeds due today (at most three). */
export function openReview() {
  review = deps.store.dueReviews().filter(i => deps.seeds[i]?.q).slice(0, 3); qi = 0; rightN = 0;
  if (review.length) openSheet(null, 'review');
}

function clearStories() {
  storyRun++;
  stories.forEach(x => x && URL.revokeObjectURL(x.url));
  stories = [];
}

/** Draw every card of the open seed as an image and put it in its frame. */
async function paintStories() {
  clearStories();
  const run = storyRun, cards = storyCardsNow(deps.seeds[cur]), link = linkOf(cur);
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
  cleanup?.(); cleanup = null;
  const sh = $('sheet'); sh.innerHTML = view(step); sh.scrollTop = 0; sh.focus({ preventScroll: true });
  if (step === 'story') paintStories(); else clearStories();
  const s = deps.seeds[cur];
  if (step === 'act' && readVerses(s).length) cleanup = wireVerses(sh, readVerses(s), deps.store, finish);
  else if (step === 'act' && heldOnce(s) && $('hold')) cleanup = wireHold($('hold'), holdSeconds(s), finish);
  else if (step === 'voice') cleanup = wireVoice(sh, s, sendVoice);
}

/** Hand my recording to the phone's share sheet with the link; save it where that is refused. */
async function sendVoice(file) {
  const s = deps.seeds[cur], text = `${s.title} · سلسلة الأثر 🌱\n${linkOf(cur)}`;
  passed(cur);
  const how = await shareImage(file, text, navigator, f => saveFile(f, URL.createObjectURL(f)));
  if (how === 'saved') { copyText(linkOf(cur), document.createElement('button')); return 'حُفظ التسجيل في جهازك ونُسخ الرابط. أرسلهما معاً.'; }
  return how === 'shared' ? 'وصلت، جزاك الله خيراً.' : '';
}

export function openSheet(seedIndex, step) {
  if (seedIndex != null) cur = seedIndex;
  if (step === 'act') cnt = 0;
  if (!$('scrim').classList.contains('on')) { lastFocus = document.activeElement; $('scrim').classList.add('on'); }
  show(step);
}

export function closeSheet() {
  cleanup?.(); cleanup = null; withGreet = false;
  if ($('sheet').querySelector('.intro')) deps.store.setIntroSeen();
  $('scrim').classList.remove('on');
  clearStories();
  lastFocus?.focus?.({ preventScroll: true });
}

function finish() { deps.store.markDone(cur); deps.backend.mark(cur + 1, 1); deps.backend.act(cur + 1, 1); onChange(); show('medone'); }

// Sending counts as passing the seed on, for whoever sent it to me, and in the seed's reach.
const passed = i => { deps.backend.mark(i + 1, 2); deps.backend.act(i + 1, 2); };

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
    case 'did': deps.store.answerPledge(cur, true); deps.backend.mark(cur + 1, 1); deps.backend.act(cur + 1, 1); onChange(); return show('medone');
    case 'when': picked = Number(b.dataset.k); b.parentElement.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === b)); return;
    case 'pledge-remind': {
      deps.store.pledge(cur);
      b.disabled = true; b.textContent = 'لحظة…';
      const seed = cur, at = choices[picked]?.at;
      return void enablePush(deps.backend, deps.store)
        .then(on => (on && at ? deps.backend.remind(seed + 1, at) : false))
        .then(ok => show(ok ? 'reminded' : 'pledged'));
    }
    case 'wird': {
      const r = deps.store.toggleWird(cur);
      if (r === null) { $('wird-msg').textContent = 'وِردك فيه ثلاث بذور. أزل واحدة منها أولاً.'; return; }
      b.textContent = r ? 'في وِردك اليومي · إزالة' : 'أضفها إلى وِردي اليومي';
      $('wird-msg').textContent = r ? 'أُضيفت. تجدها كل يوم في أعلى الصفحة الرئيسية.' : 'أُزيلت من وِردك.';
      return onChange();
    }
    case 'pick-city': deps.setCity(b.dataset.name); return closeSheet();
    case 'season': withGreet = true; return show('story');
    case 'answer': {
      const s2 = deps.seeds[review[qi]], k = Number(b.dataset.k), right = k === s2.ans, box = $('q-opts');
      if (box.dataset.done) return;
      box.dataset.done = '1';
      b.classList.add(right ? 'ok' : 'no'); box.children[s2.ans].classList.add('ok');
      deps.store.answerReview(review[qi], right); if (right) rightN++;
      $('q-after').hidden = false; return;
    }
    case 'q-next': qi++; onChange(); return show('review');
    case 'didnt': deps.store.answerPledge(cur, false); return show('notyet');
    case 'copy-text': return copyText((s.pre ? s.pre + ' ' : '') + (isQ(s) ? `﴿${s.text}﴾ ${ayahRef(s)}` : `${s.text} — ${srcLabel(s)}`), b);
    case 'copy-link': passed(cur); return withCode(() => copyText(linkOf(cur), b));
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

/** Run `fn` once my code is known, waiting at most 2.5 s for it (the bot check takes a moment). */
function withCode(fn) {
  if (!deps.backend.enabled || deps.store.code()) return fn();
  Promise.race([deps.backend.code(), new Promise(done => setTimeout(done, 2500))]).then(() => { deps.codeReady(); fn(); });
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
    if (b.dataset.send === 'copy') { passed(i); return withCode(() => copyText(linkOf(i), b)); }
    openSheet(i, b.dataset.send === 'snap' ? 'story' : b.dataset.send === 'voice' ? 'voice' : 'share');
  });
}
