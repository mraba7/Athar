// The bottom sheet: a seed's details, acting on it (counter, verses, pledge), and sending it.
import { ar, pad, esc } from '../util.js';
import { tr, isEn } from '../i18n.js';
import { isQ, srcLabel, ayahRef, actLabel, counted, phraseAt, timeBadge, readVerses, heldOnce, holdSeconds } from '../seeds.js';
import { linkOf, waHref, tgHref, xHref, storyCards, shareLink, greetFor, greetCard } from '../share.js';
import { hijriParts, reminderChoices, ctxAt } from '../time.js';
import { prayerTimes, prayerSlot, PRAYER_NAMES } from '../prayer.js';
import { SA_CITIES, cityLabel } from '../place.js';
import { canPush, enablePush } from '../push.js';
import { DAILY, dailyItems } from '../daily.js';
import { adhkarAt, adhkarItems } from '../adhkar.js';
import { st as adhkarStore } from './adhkar.js';
import { qrSvg, printCard } from '../print.js';
import { isIOS, installed } from '../install.js';
import { holdHtml, wireHold, versesHtml, wireVerses } from './act.js';
import { canRecord, voiceHtml, wireVoice } from './voice.js';
import { shareImage } from '../storyimage.js';
import { storyBlob, storyFonts } from '../draw/story.js';
import { catOf, ICON_MARK, ICON_CHECK, ICON_DONE, ICON_SPROUT, stamp, matn, textBlock, sendRow, sendWays, copyText, sourceLine, explainOf } from './parts.js';

const $ = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// The first few deeds show a root growing on a small tree; after that a quiet check mark.
const CHEER = 'athar.cheer';
function cheer() {
  try { const n = Number(localStorage.getItem(CHEER) || 0); if (n >= 3) return false; localStorage.setItem(CHEER, String(n + 1)); return true; } catch { return false; }
}
const ROOT_GROW = `<svg class="grow" viewBox="0 0 200 150" aria-hidden="true">
  <path d="M100 140 C100 110 100 90 100 70" stroke="var(--bark)" stroke-width="7" stroke-linecap="round" fill="none"/>
  <path d="M100 140 C85 144 74 146 62 148" stroke="var(--bark)" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M100 100 C84 90 76 80 70 66 M100 88 C114 80 122 70 128 58" stroke="var(--bark)" stroke-width="3.5" stroke-linecap="round" fill="none"/>
  <ellipse cx="70" cy="62" rx="10" ry="6" fill="var(--leaf)" transform="rotate(-30 70 62)"/><ellipse cx="128" cy="54" rx="10" ry="6" fill="var(--leaf-2)" transform="rotate(25 128 54)"/>
  <path class="new-root" d="M100 140 C112 145 124 147 140 149" stroke="var(--gold)" stroke-width="4" stroke-linecap="round" fill="none" pathLength="1"/>
</svg>`;
const SAVED = tr('حُفظت الصورة في جهازك. إن لم تجدها، اضغط مطوّلاً على الصورة واختر الحفظ.', 'The image is saved on your device. If you can’t find it, long-press the image and choose save.');

let deps, onChange = () => {};
let cur = 0, cnt = 0, lastFocus = null;
const senders = new Map();           // seed index → name of whoever sent it to me ('' = unnamed)
let stories = [], storyRun = 0;      // finished story images of the open seed, and which render is current
let cleanup = null;                  // stops whatever the current step started (audio, microphone, timers)
let withGreet = false;               // the story strip opens with the season's greeting card
let choices = [], picked = 0;        // reminder times offered for a pledge, and the one chosen
let review = [], qi = 0, rightN = 0; // seeds in this review, the current question, right answers

const head = label => `<header><span>${label}</span><button type="button" class="x" data-act="close" aria-label="${tr('إغلاق', 'Close')}">×</button></header>`;
const wa = (i, label) => `<a class="btn" data-wa="${i}" href="${waHref(deps.seeds[i], linkOf(i))}" target="_blank" rel="noopener">${label}</a>`;


const storyHtml = c => `<figure class="story"><img alt="${esc(`${c.label}. ${c.text} ${c.foot}`)}" hidden></figure>`;

function view(step) {
  const s = deps.seeds[cur], c = catOf(s.cat), a = s.act;
  switch (step) {
    case 'intro': return head(tr('أهلاً بك 🌱', 'Welcome 🌱')) + `<div class="body center try">
      <h3 id="sheet-title">${tr('جرّبها الآن، ثلاث ثوانٍ', 'Try it now: three seconds')}</h3>
      <p class="matn">${tr('سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ')}</p>
      ${isEn() ? '<p class="pre">Subhan Allah wa bihamdihi</p>' : ''}
      <p class="pre">${tr('قلها، واضغط الدائرة', 'Say it, then tap the circle')}</p>
      <button type="button" class="tapper try-tap" data-act="try" aria-label="${tr('قلتها', 'I said it')}"><span><b>${ar(0)}</b></span></button>
      <div id="try-after" hidden>
      <p class="lead">${tr('هذه هي الفكرة كلها: كل وقت بذرة تناسبه من القرآن والصحيحين، تعمل بها ثم ترسلها، وكل من يعمل بها تطلع له ورقة في شجرتك.', 'That is the whole idea: each moment has a seed from the Quran and the two Sahihs. Act on it, send it on, and everyone who acts on it grows a leaf on your tree.')}</p>
      <ol class="intro" hidden>
        <li><div><b>${tr('بذرة تناسب وقتك', 'A seed for your moment')}</b><span>${tr('ذكر أو دعاء أو سنة من القرآن والصحيحين، بحسب ساعتك ويومك: الصباح، قبل النوم، الاثنين، الجمعة.', 'A dhikr, dua or sunnah from the Quran and the two Sahihs, chosen by your hour and day: morning, bedtime, Monday, Friday.')}</span></div></li>
        <li><div><b>${tr('اعمل بها ثم أرسلها', 'Act on it, then send it')}</b><span>${tr('قلها الآن بضغطة مع كل مرة، ثم أرسلها لمن تحب.', 'Say it now, tapping each time, then send it to someone you love.')}</span></div></li>
        <li><div><b>${tr('شجرتك تكبر', 'Your tree grows')}</b><span>${tr('من فتحها برعم، ومن عمل بها ورقة، ومن علّمها لغيره ثمرة.', 'Whoever opens it is a bud, whoever acts on it a leaf, whoever passes it on a fruit.')}</span></div></li>
      </ol>
      <div class="actions"><button type="button" class="btn" data-act="close">${tr('ابدأ', 'Start')}</button></div></div></div>`;

    case 'detail': return head(`${tr('بذرة', 'Seed')} ${pad(cur + 1)} · <span class="cat" style="--c:var(${c.c})">${c.one}</span>${timeBadge(s) ? ' · ' + esc(timeBadge(s)) : ''}`) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
      <div class="verified">${ICON_CHECK}<div><b>${isQ(s) ? tr(`القرآن الكريم، سورة ${esc(s.sura)} آية ${ar(s.ayah)}`, `The Quran, Surah ${esc(s.sura)}, verse ${s.ayah}`) : tr('صحيح: ', 'Sahih: ') + esc(srcLabel(s))}</b><span>${isQ(s) ? tr('بنص مصحف المدينة (مجمع الملك فهد).', 'Arabic text of the King Fahd Complex Mushaf.') : tr('النص منقول حرفياً من مصدره.', 'The Arabic is copied word for word from its source.')}</span></div></div>
      <div class="hint"><b>${tr('العمل', 'To do')}</b>${esc(s.hint)}</div>
      ${explainBlock(cur)}
      ${senders.has(cur) ? `<p class="from">${senders.get(cur) ? `${tr('وصلتك هذه البذرة من', 'This seed reached you from')} <b>${esc(senders.get(cur))}</b>.` : tr('وصلتك هذه البذرة ممن أحبّ لك الخير.', 'This seed reached you from someone who wishes you good.')} ${tr('إذا عملت بها كُتبت له ورقة في شجرته.', 'If you act on it, a leaf grows on their tree.')}</p>` : ''}
      <div class="actions"><button type="button" class="btn" data-act="start">${actLabel(s)}</button></div>
      ${sendRow(deps.seeds, cur, deps.canVoice)}
      <div class="row-links"><button type="button" class="linkish fav" data-act="fav" aria-pressed="${deps.store.favs().includes(cur)}">${favLabel(deps.store.favs().includes(cur))}</button>
      ${deps.store.deeds() < 3 && !deps.store.wird().includes(cur) ? '' : `<button type="button" class="linkish" data-act="wird">${deps.store.wird().includes(cur) ? tr('في وِردك اليومي · إزالة', 'In your daily wird · remove') : tr('أضفها إلى وِردي اليومي', 'Add to my daily wird')}</button>`}
      <button type="button" class="linkish" data-act="copy-text">${tr('نسخ النص', 'Copy text')}</button>
      <button type="button" class="linkish" data-act="report">${tr('وجدت خطأ؟ أبلغنا', 'Found a mistake? Tell us')}</button></div>
      <p class="tiny center" id="wird-msg" role="status"></p></div>`;

    case 'report': return head(tr('إبلاغ عن خطأ', 'Report a mistake')) + `<div class="body">
      <h3 id="sheet-title">${isEn() ? `In “${esc(s.title)}”` : `في «${esc(s.title)}»`}</h3>
      <p class="pre">${tr('اكتب الخطأ باختصار: في النص، أو التشكيل، أو المصدر، أو الترجمة. لا نطلب اسمك ولا بريدك.', 'Describe it briefly: the text, the vowels, the source or the translation. We do not ask for your name or email.')}</p>
      <label class="sr" for="rep">${tr('الخطأ', 'The mistake')}</label>
      <textarea id="rep" class="rep" rows="4" maxlength="500" placeholder="${tr('مثال: في الكلمة الثالثة خطأ في التشكيل', 'e.g. the third word has a wrong vowel')}"></textarea>
      <div class="actions"><button type="button" class="btn" data-act="report-send">${tr('أرسل', 'Send')}</button></div>
      <p class="tiny center" id="rep-msg" role="status"></p></div>`;

    case 'about': return head(tr('عن الموقع', 'About')) + `<div class="body prose">
      <h3 id="sheet-title">${tr('سلسلة الأثر', 'Daily Athar')}</h3>
      <p>${tr('في كل وقت بذرة من القرآن الكريم أو من صحيحي البخاري ومسلم تناسب ذلك الوقت، تعمل بها ثم ترسلها لمن تحب، فيكون لك مثل أجر من عمل بها.', 'Each moment has a seed from the Quran or from the Sahihs of al-Bukhari and Muslim that suits it. You act on it, then send it to someone you love, and you share the reward of whoever acts on it.')}</p>
      <h4>${tr('منهج النصوص', 'How the texts are chosen')}</h4>
      <ul><li>${tr('الأحاديث من صحيح البخاري وصحيح مسلم فقط، ونص كل حديث منقول حرفيًا مع ذكر مصدره.', 'Hadith come only from Sahih al-Bukhari and Sahih Muslim, each copied word for word with its source.')}</li>
      <li>${tr('الآيات بنص مصحف المدينة من مجمع الملك فهد لطباعة المصحف الشريف.', 'Verses are the text of the Madinah Mushaf of the King Fahd Complex.')}</li>
      <li>${tr('تُربط البذرة بوقت أو يوم فقط إذا ذكر النص نفسه ذلك الوقت.', 'A seed is tied to a time or day only when the text itself names it.')}</li>
      <li>${tr('الشرح المختصر منقول كما هو من موسوعة الأحاديث النبوية المترجمة (HadeethEnc.com)، ومعاني الكلمات من فتح الباري لابن حجر والنهاية لابن الأثير.', 'Short explanations are quoted unchanged from the Encyclopedia of Translated Prophetic Hadiths (HadeethEnc.com); word meanings from Ibn Hajar and Ibn al-Athir.')}</li>
      <li>${tr('الترجمة الإنجليزية منشورة وغير معدّلة: للقرآن ترجمة Saheeh International عبر QuranEnc.com، وللأحاديث HadeethEnc.com حين يطابق لفظها لفظنا حرفيًا.', 'English translations are published and unchanged: Saheeh International via QuranEnc.com for the Quran, and HadeethEnc.com for hadith whose wording matches ours exactly.')}</li></ul>
      <h4>${tr('بلا تنافس', 'No competition')}</h4>
      <p>${tr('لا ترتيب ولا مقارنة بين الناس ولا عدّاد للأجور. شجرتك لا يراها غيرك.', 'No ranking, no comparing people, no reward counters. Nobody else sees your tree.')}</p>
      <h4>${tr('وجدت خطأ؟', 'Found a mistake?')}</h4>
      <p>${tr('في صفحة كل بذرة رابط «وجدت خطأ؟ أبلغنا»، ويصلنا بلاغك دون اسم أو بريد.', 'Every seed has a “Found a mistake?” link; your note reaches us without a name or email.')}</p>
      <p><button type="button" class="linkish" data-act="privacy">${tr('الخصوصية', 'Privacy')}</button></p></div>`;

    case 'privacy': return head(tr('الخصوصية', 'Privacy')) + `<div class="body prose">
      <h3 id="sheet-title">${tr('ماذا نحفظ عنك', 'What we keep about you')}</h3>
      <ul><li>${tr('رمزًا عشوائيًا من ستة أحرف بدل الاسم والبريد، ولا حساب ولا كلمة مرور.', 'A random six-letter code instead of a name or email; no account, no password.')}</li>
      <li>${tr('مدينتك، من المنطقة الزمنية لجهازك أو من اختيارك. لا نستخدم موقع GPS أبدًا.', 'Your city, from your device’s time zone or your choice. We never use GPS.')}</li>
      <li>${tr('اسمك إن كتبته بنفسك.', 'Your name, only if you typed one.')}</li>
      <li>${tr('البذور التي فتحتها أو عملت بها أو أرسلتها، ومن وصلتك عن طريقه.', 'Seeds you opened, acted on or sent, and who they reached you through.')}</li>
      <li>${tr('عنوان الإشعارات وأوقات التذكير إن فعّلتها، ومحفوظاتك ولغتك.', 'Your notification address and reminder times if you turned them on, your saved seeds and language.')}</li>
      <li>${tr('بصمة رمز الاسترجاع إن طلبته، لا الرمز نفسه.', 'A fingerprint of your recovery key if you asked for one, never the key itself.')}</li></ul>
      <h4>${tr('ما لا نحفظه', 'What we never keep')}</h4>
      <p>${tr('رقم الجوال، والبريد، والموقع الدقيق، وجهات الاتصال، والتسجيلات الصوتية (تبقى في جهازك).', 'Phone number, email, exact location, contacts, voice recordings (they stay on your device).')}</p>
      <h4>${tr('من يرى ماذا', 'Who sees what')}</h4>
      <p>${tr('شجرتك وأرقامها لا يراها غيرك. ومن تصله بذورك يرى اسمك إن كتبته، وإلا «شخص من مدينتك»، ويرى يوم وصولها له لا ساعته. والأعمال الخفية (الدعاء بظهر الغيب، والصدقة، والصيام، وقيام الليل) لا يُخبَر بها من أرسلها.', 'Only you see your tree and its numbers. People your seeds reach see your name if you set one, otherwise “someone in your city”, and the day it reached them, not the hour. Hidden deeds (praying for someone in their absence, charity, fasting, the night prayer) are never reported to the sender.')}</p>
      <h4>${tr('الحفظ والحذف', 'Keeping and deleting')}</h4>
      <p>${tr('تبقى بياناتك ما دمت تستخدم الموقع، وتُحذف كلها بزر الحذف تحت. البلاغات عن الأخطاء تبقى بلا اسم. ومزوّدو الاستضافة (GitHub وCloudflare وSupabase) يسجّلون عنوان الجهاز في سجلاتهم التقنية كأي موقع.', 'Your data stays while you use the site, and the button below deletes all of it. Error reports stay, without a name. The hosts (GitHub, Cloudflare, Supabase) log device addresses in their technical logs, as for any site.')}</p>
      <div class="actions"><button type="button" class="btn danger" data-act="delete-ask">${tr('احذف كل بياناتي', 'Delete all my data')}</button></div>
      <p class="tiny center" id="del-msg" role="status"></p></div>`;

    case 'delete-ask': return head(tr('حذف البيانات', 'Delete data')) + `<div class="body center">
      <h3 id="sheet-title">${tr('متأكد؟', 'Are you sure?')}</h3>
      <p class="pre">${tr('ستُحذف شجرتك وأوراقها ومحفوظاتك وتذكيراتك من الخادم ومن هذا الجهاز، ولا يمكن استرجاعها.', 'Your tree, its leaves, your saved seeds and reminders will be removed from the server and this device. This cannot be undone.')}</p>
      <div class="actions"><button type="button" class="btn danger" data-act="delete-now">${tr('نعم، احذف', 'Yes, delete')}</button><button type="button" class="btn ghost" data-act="privacy">${tr('تراجع', 'Go back')}</button></div>
      <p class="tiny center" id="del-msg" role="status"></p></div>`;

    case 'act':
      if (a.t === 'do') {
        const remind = canPush(deps.backend) && deps.store.push() !== 'off';
        if (remind) { choices = reminderChoices(deps.now(), ctxAt(deps.now(), deps.place, prayerTimes, prayerSlot).T, PRAYER_NAMES); picked = Math.min(1, choices.length - 1); }
        return head(tr('اعمل بها', 'Act on it')) + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s, true)}
        <div class="hint"><b>${tr('العمل', 'To do')}</b>${esc(s.hint)}</div>
        ${remind ? `<div class="when-pick"><span class="sec-l">${tr('متى نذكّرك؟', 'When should we remind you?')}</span><div class="chips" id="when-chips">${choices.map((c, k) => `<button type="button" class="chip" data-act="when" data-k="${k}" aria-pressed="${k === picked}">${c.label}</button>`).join('')}</div></div>
        <div class="actions"><button type="button" class="btn" data-act="pledge-remind">${tr('سأعمل بها، ذكّرني', "I'll do it, remind me")}</button></div>
        <button type="button" class="linkish" data-act="pledge" style="align-self:center">${tr('سأعمل بها بلا تذكير', "I'll do it, no reminder")}</button>`
          : `<div class="actions"><button type="button" class="btn" data-act="pledge">${tr('سأعمل بها اليوم', "I'll act on it today")}</button></div>`}</div>`;
      }
      if (counted(s)) {
        const fixed = a.n > 1;
        return head(tr('اعمل بها الآن', 'Act on it now')) + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>
        <p class="phrase" id="phrase">${esc(phraseAt(a, 0))}</p>
        ${fixed && cnt > 0 ? `<p class="resume" id="resume">${tr(`أكملنا من حيث وقفت (${ar(cnt)})`, `Picking up where you stopped (${cnt})`)} · <button type="button" class="linkish" data-act="tap-reset">${tr('ابدأ من جديد', 'Start over')}</button></p>` : ''}
        <button type="button" class="tapper ${fixed ? '' : 'free'}" id="tapper" data-act="tap" style="--p:${fixed ? (cnt / a.n * 100).toFixed(1) : 0}" aria-label="${tr('اضغط مع كل مرة', 'Tap each time')}"><span><b id="cnt">${ar(cnt)}</b><i>${fixed ? `${tr('من', 'of')} ${ar(a.n)} · ` : ''}${tr('اضغط هنا أو في أي مكان', 'tap here or anywhere')}</i></span></button>
        <div class="tap-row">${fixed ? `<button type="button" class="linkish" data-act="finish">${tr('أتممتها بدون عدّ', 'Done without counting')}</button>` : `<button type="button" class="btn" data-act="finish">${tr('تم', 'Done')}</button>`}<button type="button" class="linkish" data-act="tap-reset">${tr('تصفير', 'Reset')}</button></div>
        ${textBlock(s, true)}</div>`;
      }
      if (readVerses(s).length) {
        const vs = readVerses(s), v = s.verses, ns = vs.map(x => x.n);
        const heading = isEn() ? `Surah ${s.sura} · ${v ? (v.basmala ? 'the whole surah' : `verses ${ns[0]}–${ns.at(-1)}`) : `verse ${s.ayah}`}`
          : v ? `سورة ${v.sura} · ${v.basmala ? 'السورة كاملة' : ns.length === 2 ? `الآيتان ${ar(ns[0])} و${ar(ns[1])}` : `الآيات ${ar(ns[0])}–${ar(ns.at(-1))}`}` : `سورة ${s.sura} · الآية ${ar(s.ayah)}`;
        return head(tr('اقرأها الآن', 'Read it now')) + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${v?.basmala ? `<p class="matn q bsm center">${esc(v.basmala)}</p>` : ''}${versesHtml(vs, deps.store.reciter(), heading)}
        ${v ? `<p class="sec-l">${tr('الحديث', 'The hadith')}</p>${textBlock(s, true)}` : `<p class="nar center">${sourceLine(s)}</p>`}</div>`;
      }
      if (heldOnce(s)) return head(tr('قلها الآن', 'Say it now')) + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}${holdHtml(holdSeconds(s))}</div>`;
      return head(tr('اعمل بها الآن', 'Act on it now')) + `<div class="body">
        <h3 id="sheet-title">${esc(s.title)}</h3>${textBlock(s)}
        <div class="actions"><button type="button" class="btn" data-act="finish">${a.t === 'read' ? tr('قرأتها', 'I read it') : tr('قلتها', 'I said it')}</button></div></div>`;

    case 'pledged': return head(tr('نويت', 'Intention made')) + `<div class="body"><div class="done">${ICON_SPROUT}
      <h3 id="sheet-title">${tr('وفّقك الله', 'May Allah help you')}</h3>
      <p>${tr('غداً، عند أول فتحة للموقع، نسألك سؤالاً واحداً: هل عملت بها؟', 'Tomorrow, the first time you open the site, we ask you one question: did you do it?')}</p></div>
      ${sendRow(deps.seeds, cur, deps.canVoice)}</div>`;

    case 'reminded': return head(tr('نويت', 'Intention made')) + `<div class="body"><div class="done">${ICON_SPROUT}
      <h3 id="sheet-title">${tr('وفّقك الله', 'May Allah help you')}</h3>
      <p>${isEn() ? `We'll remind you ${esc((choices[picked]?.label ?? '').toLowerCase())} with a notification; answer right from it: “Yes” or “Not yet”.` : `نذكّرك ${esc(choices[picked]?.label ?? '')} بإشعار، وتجاوب منه مباشرة: «نعم» أو «ليس بعد».`}</p></div>
      <p class="note">${tr('نبت لك برعم في شجرتك، ويصبح ورقة إذا أجبت «نعم».', 'A bud is now on your tree; it becomes a leaf when you answer “Yes”.')}</p>
      ${sendRow(deps.seeds, cur, deps.canVoice)}</div>`;

    case 'print': {
      const url = printMine ? linkOf(cur, deps.store.code()) : linkOf(cur, '');
      return head(tr('بطاقة للطباعة', 'Printable card')) + `<div class="body">
      <h3 id="sheet-title">${tr('بطاقة تتعلق في المسجد أو المدرسة', 'A card for a mosque or school board')}</h3>
      <div class="seg pseg" role="group"><button type="button" data-act="pmine" aria-pressed="${printMine}">${tr('برابطي', 'With my link')}</button><button type="button" data-act="pall" aria-pressed="${!printMine}">${tr('عامة', 'General')}</button></div>
      <p class="tiny">${printMine ? tr('من يمسح الرمز ويعمل بها تطلع له ورقة في شجرتك.', 'Whoever scans it and acts on it grows a leaf on your tree.') : tr('بدون رابطك: للتوزيع العام، وما تنحسب في شجرتك.', 'Without your link: for general use, not counted in your tree.')}</p>
      <div class="pcard" id="pcard" lang="ar" dir="rtl">
        <b class="pc-t"${isEn() ? ' lang="en" dir="ltr"' : ''}>${esc(s.title)}</b>
        ${s.pre && !isEn() ? `<p class="pc-pre">${esc(s.pre)}</p>` : ''}
        <p class="pc-m ${s.text.length > 220 ? 'long' : ''}">${isQ(s) ? `﴿${esc(s.text)}﴾` : esc(s.text)}</p>
        ${isEn() && s.en?.tr && s.en.tr.length <= 320 ? `<p class="pc-tr" lang="en" dir="ltr">${esc(s.en.tr)}<small> (${esc(s.en.trBy)})</small></p>` : ''}
        <p class="pc-s"${isEn() ? ' lang="en" dir="ltr"' : ''}>${isQ(s) ? esc(isEn() ? `Quran, ${s.sura} ${s.ref.slice(1)}` : ayahRef(s)) : esc(srcLabel(s))}</p>
        <div class="pc-q"><span id="qr" class="qr"></span><span class="pc-l"${isEn() ? ' lang="en" dir="ltr"' : ''}>${tr('امسح الرمز واعمل بها', 'Scan it, then act on it')}<br><small dir="ltr" id="purl">${esc(url.replace(/^https:\/\//, ''))}</small></span></div>
        <span class="pc-f">🌱 ${tr('سلسلة الأثر', 'Daily Athar')}</span>
      </div>
      <div class="actions"><button type="button" class="btn" data-act="print-now">${tr('اطبعها أو احفظها PDF', 'Print or save as PDF')}</button></div></div>`;
    }

    case 'recover': return head(tr('رمز الاسترجاع', 'Recovery key')) + `<div class="body">
      <h3 id="sheet-title">${tr('لا تضيع شجرتك', 'Don’t lose your tree')}</h3>
      <p class="pre">${tr('الموقع ما يطلب تسجيل، فشجرتك محفوظة مع هذا الجوال. إذا غيّرت جوالك أو انمسحت بيانات المتصفح، ترجّعها بهذا الرمز.', 'There is no sign-up, so your tree lives with this phone. If you change phones or the browser’s data is cleared, this key brings it back.')}</p>
      <div class="rec-box" id="rec-box"><button type="button" class="btn" data-act="rec-make">${tr('اعرض رمزي', 'Show my key')}</button></div>
      <p class="tiny">${tr('احفظه في مكان آمن، ولا ترسله لأحد: من معه الرمز ياخذ شجرتك. كل رمز جديد يلغي اللي قبله.', 'Keep it somewhere safe and don’t share it: whoever has it takes your tree. Each new key cancels the one before.')}</p>
      <h3 class="rec-h">${tr('عندك رمز من جوال ثاني؟', 'Have a key from another phone?')}</h3>
      <div class="rec-in"><input id="rec-key" type="text" inputmode="latin" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" aria-label="${tr('رمز الاسترجاع', 'Recovery key')}">
        <button type="button" class="btn ghost" data-act="rec-use">${tr('استرجع', 'Restore')}</button></div>
      <p class="tiny" id="rec-msg" role="status"></p></div>`;

    case 'adhkar-rem': {
      const rem = adhkarStore().rem(), able = canPush(deps.backend), noon = new Date(deps.now()); noon.setHours(12, 0, 0, 0);
      const clock = d => { try { return new Intl.DateTimeFormat(isEn() ? 'en-GB' : 'ar-SA', { hour: 'numeric', minute: '2-digit' }).format(d); } catch { return ''; } };
      const hhmm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const names = { morning: tr('أذكار الصباح', 'Morning adhkar'), evening: tr('أذكار المساء', 'Evening adhkar'), sleep: tr('أذكار النوم', 'Before sleep') };
      const why = !able && isIOS() && !installed()
        ? tr('في الآيفون تشتغل التذكيرات بعد ما تضيف الموقع لشاشتك الرئيسية: زر المشاركة ← «إضافة إلى الشاشة الرئيسية». بعدها افتحه من الشاشة وارجع هنا.', 'On iPhone, reminders work once the site is on your home screen: Share → “Add to Home Screen”. Then open it from there and come back here.')
        : !able ? tr('هذا المتصفح ما يدعم الإشعارات.', 'This browser does not support notifications.') : '';
      const row = k => {
        const r = rem[k], auto = adhkarAt(k, noon, deps.place), mine = r.at !== 'auto';
        return `<div class="rem-row" data-k="${k}"><label class="tog"><span>${names[k]}</span><input type="checkbox" class="sw" data-rem-on ${r.on ? 'checked' : ''} ${able ? '' : 'disabled'}></label>
          <div class="rem-time" ${r.on ? '' : 'hidden'}>
            <label class="rem-opt"><input type="radio" name="at-${k}" value="auto" ${mine ? '' : 'checked'}><span>${deps.place ? tr('على مواقيت الصلاة', 'By prayer times') : tr('تلقائي', 'Automatic')} <i>${clock(auto)}</i></span></label>
            <label class="rem-opt"><input type="radio" name="at-${k}" value="pick" ${mine ? 'checked' : ''}><span>${tr('وقت أختاره', 'A time I choose')}</span>
              <input type="time" class="rem-at" value="${mine ? r.at : hhmm(auto)}" aria-label="${tr('الوقت', 'Time')} ${names[k]}"></label></div></div>`;
      };
      return head(tr('تذكير الأذكار', 'Adhkar reminders')) + `<div class="body">
      <h3 id="sheet-title">${tr('ذكّرني بالأذكار في وقتها', 'Remind me of the adhkar on time')}</h3>
      <p class="pre">${tr('إشعار يفتح لك الأذكار مباشرة. اختر الوقت اللي يناسبك، وأوقفه متى ما بغيت.', 'A notification that opens the adhkar straight away. Pick the time that suits you; stop it any time.')}</p>
      ${why ? `<p class="note">${why}</p>` : ''}
      <div class="toggles">${['morning', 'evening', 'sleep'].map(row).join('')}
        <div class="rem-row" data-k="prayer"><label class="tog"><span>${tr('الأذكار بعد كل صلاة', 'After each prayer')}</span><input type="checkbox" class="sw" data-rem-on ${rem.prayer.on ? 'checked' : ''} ${able && deps.place ? '' : 'disabled'}></label>
          <p class="tiny rem-note">${deps.place ? tr('بعد الأذان بنصف ساعة تقريبًا، خمس مرات في اليوم.', 'About half an hour after each adhan, five times a day.') : tr('يحتاج مدينتك لمعرفة أوقات الصلاة.', 'Needs your city to know the prayer times.')}</p></div></div>
      <div class="actions"><button type="button" class="btn" data-act="adhkar-rem-save" ${able ? '' : 'disabled'}>${tr('حفظ', 'Save')}</button></div>
      <p class="tiny center" id="rem-msg" role="status"></p></div>`;
    }

    case 'daily': {
      const on = deps.store.daily(), able = canPush(deps.backend);
      const names = { fajr: tr('بعد الفجر', 'After Fajr'), asr: tr('بعد العصر', 'After Asr'), maghrib: tr('بعد المغرب', 'After Maghrib'), sleep: tr('قبل النوم', 'Before sleep') };
      const why = !able && isIOS() && !installed()
        ? tr('في الآيفون تشتغل التذكيرات بعد ما تضيف الموقع لشاشتك الرئيسية: زر المشاركة ← «إضافة إلى الشاشة الرئيسية». بعدها افتحه من الشاشة وارجع هنا.', 'On iPhone, reminders work once the site is on your home screen: Share → “Add to Home Screen”. Then open it from there and come back here.')
        : !able ? tr('هذا المتصفح ما يدعم الإشعارات.', 'This browser does not support notifications.') : '';
      return head(tr('تذكير يومي', 'Daily reminder')) + `<div class="body">
      <h3 id="sheet-title">${tr('ذكّرني ببذرة الوقت', 'Remind me of the seed for the moment')}</h3>
      <p class="pre">${tr('إشعار خفيف فيه بذرة ذاك الوقت. تختار متى، وتوقفه متى ما بغيت.', 'A gentle notification with that moment’s seed. You choose when, and stop it any time.')}</p>
      ${why ? `<p class="note">${why}</p>` : ''}
      <div class="toggles">${DAILY.map(k => `<label class="tog"><span>${names[k]}</span><input type="checkbox" class="sw" data-slot="${k}" ${on.includes(k) ? 'checked' : ''} ${able ? '' : 'disabled'}></label>`).join('')}</div>
      <p class="tiny">${deps.place ? tr('الأوقات على مواقيت مدينتك، بعد الأذان بعشرين دقيقة تقريبًا.', 'Times follow your city’s prayer times, about twenty minutes after the adhan.') : tr('الأوقات تقريبية لأن مدينتك غير معروفة.', 'Times are approximate because your city is unknown.')}</p>
      <div class="actions"><button type="button" class="btn" data-act="daily-save" ${able ? '' : 'disabled'}>${tr('حفظ', 'Save')}</button></div>
      <p class="tiny center" id="daily-msg" role="status"></p></div>`;
    }

    case 'city': return head(tr('مدينتك', 'Your city')) + `<div class="body">
      <h3 id="sheet-title">${tr('اختر مدينتك', 'Choose your city')}</h3>
      <p class="pre">${tr('تُحسب مواقيت الصلاة وبذور كل وقت على مدينتك. لا نأخذ موقعك من الجهاز.', 'Prayer times and the seeds for each time follow your city. We never read your location from the device.')}</p>
      <div class="chips wrap">${SA_CITIES.map(c => `<button type="button" class="chip" data-act="pick-city" data-name="${esc(c[0])}" aria-pressed="${deps.place?.city === c[0]}">${esc(cityLabel(c[0]))}</button>`).join('')}</div></div>`;

    case 'voice': return head(tr('أرسلها صوتية', 'Send as voice')) + `<div class="body">
      <h3 id="sheet-title">${esc(s.title)}</h3>${voiceHtml(s)}
      <p class="tiny">${tr('يصل في الواتساب مقطعاً صوتياً ومعه رابط البذرة. التسجيل يبقى في جوالك، لا يُرفع إلى الموقع.', 'It arrives on WhatsApp as a voice clip with the seed link. The recording stays on your phone; it is never uploaded.')}</p></div>`;

    case 'review': return reviewView();

    case 'ask': return head(tr('سؤال واحد', 'One question')) + `<div class="body">
      <h3 id="sheet-title">${isEn() ? `Did you do “${esc(s.title)}”?` : `هل عملت بـ«${esc(s.title)}»؟`}</h3>
      <p class="pre">${tr('نويتها في زيارتك السابقة.', 'You intended it on your last visit.')}</p>
      <div class="ask"><button type="button" class="btn" data-act="did">${tr('نعم، الحمد لله', 'Yes, alhamdulillah')}</button><button type="button" class="btn ghost" data-act="didnt">${tr('ليس بعد', 'Not yet')}</button></div></div>`;

    case 'notyet': return head(tr('لا بأس', 'No problem')) + `<div class="body">
      <h3 id="sheet-title">${tr('البذرة باقية متى أردت', 'The seed is here whenever you want')}</h3>
      <p class="pre">${tr('لا عدّاد ينقطع ولا شيء يفوتك.', 'No streak to break, nothing to miss.')}</p>
      <div class="actions"><button type="button" class="btn ghost" data-act="close">${tr('إغلاق', 'Close')}</button></div></div>`;

    case 'medone': { const grow = cheer(); return head(tr('تمّ', 'Done')) + `<div class="body">${pending ? `<p class="undo" id="undo"><span>${tr('سُجّلت', 'Recorded')}</span><button type="button" data-act="undo">${tr('تراجع', 'Undo')}</button></p>` : ''}<div class="done">${grow ? ROOT_GROW : ICON_DONE}
      <h3 id="sheet-title">${tr('تقبّل الله منك', 'May Allah accept it from you')}</h3>
      <p>${grow ? tr('نبت لشجرتك جذر جديد. أرسلها، وكل من يعمل بها تطلع له ورقة.', 'A new root grew on your tree. Send it: everyone who acts on it grows a leaf.') : tr('علّمها الآن لمن تحب.', 'Now pass it on to someone you love.')}</p></div>
      ${sendRow(deps.seeds, cur, deps.canVoice)}
      ${!deps.store.daily().length ? `<p class="nudge">${tr('تبي نذكّرك ببذرة الوقت بكرة؟', 'Want a reminder of tomorrow’s seed?')} <button type="button" class="linkish" data-act="open-daily">${tr('ذكّرني', 'Remind me')}</button></p>` : ''}</div>`; }

    case 'share': return head(`${tr('إرسال بذرة', 'Send seed')} ${pad(cur + 1)}`) + `<div class="body">
      <h3 id="sheet-title">${tr('هكذا تصل بذرتك', 'How your seed arrives')}</h3>
      <div class="card-prev"><h4>${esc(s.title)}</h4>${matn(s)}
        <div class="base"><span class="mark">${ICON_MARK}${tr('سلسلة الأثر', 'Daily Athar')}</span>${stamp(s)}</div></div>
      <p class="tiny">${tr('يصل النص كاملاً داخل المحادثة مع الرابط.', 'The full text arrives in the chat, with the link.')}</p>
      <div class="actions">${wa(cur, tr('أرسل بالواتساب', 'Send on WhatsApp'))}</div>
      ${sendWays(cur, deps.canVoice)}
      ${greetFor(s, hijriParts(deps.now())) ? `<button type="button" class="btn season" data-act="season">${tr('بطاقة', 'Card:')} «${esc(greetFor(s, hijriParts(deps.now())))}»</button>` : ''}
      <div class="linkbox"><code id="link">${esc(linkOf(cur))}</code><button type="button" class="btn small ghost" data-act="copy-link">${tr('نسخ الرابط', 'Copy link')}</button></div></div>`;

    case 'story': {
      const cards = storyCardsNow(s);
      return head(tr('صورة للستوري', 'Story image')) + `<div class="body">
      <h3 id="sheet-title">${cards.length > 1 ? tr(`${ar(cards.length)} صور للستوري`, `${cards.length} story images`) : tr('صورة للستوري', 'Story image')}</h3>
      <div class="stories" id="stories">${cards.map(storyHtml).join('')}</div>
      ${cards.length > 1 ? `<div class="actions"><button type="button" class="btn ghost small" data-act="st-prev">${tr('السابقة', 'Previous')}</button><button type="button" class="btn ghost small" data-act="st-next">${tr('التالية', 'Next')}</button></div>` : ''}
      <div class="actions"><button type="button" class="btn" data-act="st-send">${tr('أرسل الصورة', 'Send image')}</button><button type="button" class="btn ghost" data-act="st-save">${tr('حفظ الصورة', 'Save image')}</button></div>
      <p class="st-msg" id="st-msg" role="status"></p>
      <p class="tiny">${tr('الرابط مكتوب على الصورة، وكل آية تظهر كاملة في صورتها.', 'The link is written on the image, and every verse appears in full on its own image.')} <button type="button" class="linkish" data-act="st-share">${tr('شارك الرابط وحده', 'Share the link only')}</button></p></div>`;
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
    return head(tr('تمّت المراجعة', 'Review done')) + `<div class="body center"><div class="done">${ICON_DONE}
      <h3 id="sheet-title">${tr(`ثبّتّ ${ar(rightN)} من ${ar(review.length)}`, `You got ${rightN} of ${review.length}`)}</h3>
      <p>${tr('نعيد عليك ما أخطأت فيه بعد ثلاثة أيام، وما أصبت فيه بعد أسبوعين.', 'We ask again what you missed in three days, and what you got right in two weeks.')}</p></div>
      <div class="actions"><button type="button" class="btn" data-act="close">${tr('تمام', 'OK')}</button></div></div>`;
  }
  const s = deps.seeds[review[qi]];
  return head(tr(`مراجعة ${ar(qi + 1)} من ${ar(review.length)}`, `Review ${qi + 1} of ${review.length}`)) + `<div class="body">
    <div class="dots" aria-hidden="true">${review.map((_, k) => `<i class="${k < qi ? 'd' : ''}"></i>`).join('')}</div>
    <p class="pre">${esc(s.title)}</p><h3 id="sheet-title">${esc(s.q)}</h3>
    <div class="q-opts" id="q-opts">${s.opts.map((o, k) => `<button type="button" data-act="answer" data-k="${k}">${esc(o)}</button>`).join('')}</div>
    <div id="q-after" hidden>${textBlock(s, true)}<div class="actions"><button type="button" class="btn" data-act="q-next">${qi + 1 < review.length ? tr('التالية', 'Next') : tr('النتيجة', 'Result')}</button></div></div></div>`;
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
  if (step !== 'medone') commit();
  const s0 = deps.seeds[cur];
  keepAwake(step === 'act' && counted(s0));
  $('sheet').dataset.step = step;
  const sh = $('sheet'); sh.innerHTML = view(step); sh.scrollTop = 0; sh.focus({ preventScroll: true });
  if (step === 'story') paintStories(); else clearStories();
  const s = deps.seeds[cur];
  if (step === 'act' && readVerses(s).length) cleanup = wireVerses(sh, readVerses(s), deps.store, finish);
  else if (step === 'act' && heldOnce(s) && $('hold')) cleanup = wireHold($('hold'), holdSeconds(s), finish);
  else if (step === 'voice') cleanup = wireVoice(sh, s, sendVoice);
  if (step === 'print') {
    const mine = printMine, i = cur, fill = () => qrSvg(mine ? linkOf(i, deps.store.code()) : linkOf(i, '')).then(svg => { if ($('qr') && cur === i && printMine === mine) { $('qr').innerHTML = svg; $('purl').textContent = (mine ? linkOf(i, deps.store.code()) : linkOf(i, '')).replace(/^https:\/\//, ''); } });
    if (mine && !deps.store.code() && deps.backend.enabled) withCode(fill); else fill();
  }
}

/** Hand my recording to the phone's share sheet with the link; save it where that is refused. */
async function sendVoice(file) {
  const s = deps.seeds[cur], text = `${s.title} · ${tr('سلسلة الأثر', 'Daily Athar')} 🌱\n${linkOf(cur)}`;
  passed(cur);
  const how = await shareImage(file, text, navigator, f => saveFile(f, URL.createObjectURL(f)));
  if (how === 'saved') { copyText(linkOf(cur), document.createElement('button')); return tr('حُفظ التسجيل في جهازك ونُسخ الرابط. أرسلهما معاً.', 'The recording is saved and the link copied. Send them together.'); }
  return how === 'shared' ? tr('وصلت، جزاك الله خيراً.', 'Sent. May Allah reward you.') : '';
}

const resumeAt = i => { const c = deps.store.count(); const s = deps.seeds[i]; return c && c.i === i && s.act.n > 1 && c.k < s.act.n ? c.k : 0; };
export function openSheet(seedIndex, step) {
  commit();
  if (seedIndex != null) cur = seedIndex;
  if (step === 'act') cnt = resumeAt(cur);
  if (!$('scrim').classList.contains('on')) { lastFocus = document.activeElement; $('scrim').classList.add('on'); }
  show(step);
}

export function closeSheet() {
  commit(); keepAwake(false);
  cleanup?.(); cleanup = null; withGreet = false;
  if ($('sheet').querySelector('.intro')) deps.store.setIntroSeen();
  $('scrim').classList.remove('on');
  clearStories();
  lastFocus?.focus?.({ preventScroll: true });
}

// A deed is recorded a few seconds after «تم», so a mistaken tap can be undone; closing the
// sheet or opening another step records it at once.
let pending = null, printMine = true;
function commit() {
  if (!pending) return;
  clearTimeout(pending.t); const i = pending.i; pending = null;
  deps.store.markDone(i); deps.store.setCount(i, 0); deps.backend.mark(i + 1, 1); deps.backend.act(i + 1, 1); onChange();
  document.getElementById('undo')?.remove();
}
function finish() { commit(); pending = { i: cur, cnt, t: setTimeout(commit, 6000) }; show('medone'); }
/** The short explanation of a hadith, quoted from HadeethEnc.com, folded until opened. */
function explainBlock(i) {
  const x = explainOf(i); if (!x) return '';
  const en = isEn() && x.en, text = en ? x.en : x.ar, hints = (en ? x.hints_en : x.hints_ar) || [];
  return `<details class="explain"${en ? ' lang="en" dir="ltr"' : ''}><summary>${tr('شرح مختصر', 'Short explanation')}</summary>
    <p>${esc(text)}</p>${hints.length ? `<ul>${hints.slice(0, 4).map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
    <span class="src-note">— ${tr('موسوعة الأحاديث النبوية المترجمة', 'Encyclopedia of Translated Prophetic Hadiths')} (HadeethEnc.com)</span></details>`;
}
const favLabel = on => (on ? tr('♥ محفوظة', '♥ Saved') : tr('♡ احفظها', '♡ Save it'));
let lock = null;   // keeps the screen on while counting
const keepAwake = on => {
  if (on && !lock) navigator.wakeLock?.request('screen').then(l => { lock = l; }, () => {});
  if (!on && lock) { lock.release().catch(() => {}); lock = null; }
};

// Sending counts as passing the seed on, for whoever sent it to me, and in the seed's reach.
const passed = i => { deps.backend.mark(i + 1, 2); deps.backend.act(i + 1, 2); };

function onClick(e) {
  if (e.target === $('scrim')) return closeSheet();
  // While counting, a tap anywhere on the sheet that is not a button counts.
  if ($('sheet').dataset.step === 'act' && $('tapper') && !e.target.closest('button, a, input, select, label, .g, .tip')) return onClick({ target: $('tapper') });
  const b = e.target.closest('[data-act]'); if (!b) return;
  const s = deps.seeds[cur], act = b.dataset.act;
  switch (act) {
    case 'close': return closeSheet();
    case 'start': cnt = resumeAt(cur); return show('act');
    case 'try': {
      b.querySelector('b').textContent = ar(1); b.style.setProperty('--p', 100); b.disabled = true;
      try { navigator.vibrate?.(15); } catch { /* not allowed here */ }
      deps.store.setIntroSeen(); $('try-after').hidden = false; return;
    }
    case 'undo': {
      if (!pending) return;
      clearTimeout(pending.t); const back = pending.cnt; pending = null;
      cnt = Math.max(0, s.act.n > 1 ? Math.min(back, s.act.n - 1) : back); return show('act');
    }
    case 'report': case 'about': case 'privacy': case 'delete-ask': return show(act);
    case 'report-send': {
      const body = $('rep').value.trim();
      if (body.length < 3) { $('rep-msg').textContent = tr('اكتب الخطأ أولًا.', 'Write the mistake first.'); return; }
      b.disabled = true;
      return void deps.backend.report(cur + 1, body, isEn() ? 'en' : 'ar').then(ok => {
        $('rep-msg').textContent = ok ? tr('وصلنا بلاغك، جزاك الله خيرًا.', 'Thank you, we received it.') : tr('تعذّر الإرسال الآن. حاول بعد قليل.', 'Could not send now. Try again shortly.');
        if (!ok) b.disabled = false;
      });
    }
    case 'delete-now': {
      b.disabled = true; b.textContent = tr('لحظة…', 'One moment…');
      return void deps.backend.deleteMe().then(ok => {
        if (!ok) { $('del-msg').textContent = tr('تعذّر الحذف الآن. حاول بعد قليل.', 'Could not delete now. Try again shortly.'); b.disabled = false; b.textContent = tr('نعم، احذف', 'Yes, delete'); return; }
        try { for (const k of Object.keys(localStorage)) if (k.startsWith('athar.') || k.startsWith('sb-')) localStorage.removeItem(k); } catch { /* ignore */ }
        location.replace(location.pathname);
      });
    }
    case 'pmine': case 'pall': printMine = act === 'pmine'; return show('print');
    case 'print-now': passed(cur); return printCard($('pcard'));
    case 'rec-make': {
      b.disabled = true; b.textContent = tr('لحظة…', 'One moment…');
      return void deps.backend.recoveryKey().then(k => {
        if (!k) { b.disabled = false; b.textContent = tr('اعرض رمزي', 'Show my key'); $('rec-msg').textContent = tr('تعذّر الآن. حاول بعد قليل.', 'Not possible right now. Try again shortly.'); return; }
        const wa = `https://wa.me/?text=${encodeURIComponent(tr(`رمز استرجاع شجرتي في سلسلة الأثر: ${k}`, `My Daily Athar recovery key: ${k}`))}`;
        $('rec-box').innerHTML = `<p class="rec-key" dir="ltr">${esc(k)}</p><div class="rec-acts"><button type="button" class="btn ghost small" data-act="rec-copy" data-k="${esc(k)}">${tr('انسخه', 'Copy')}</button>
          <a class="btn ghost small" href="${wa}" target="_blank" rel="noopener">${tr('أرسله لنفسك بالواتساب', 'Send it to yourself on WhatsApp')}</a></div>`;
      });
    }
    case 'rec-copy': return copyText(b.dataset.k, b, tr('نُسخ', 'Copied'));
    case 'rec-use': {
      const key = $('rec-key').value.trim(); if (key.replace(/[^A-Za-z0-9]/g, '').length < 12) { $('rec-msg').textContent = tr('الرمز ١٢ حرفًا ورقمًا.', 'The key has 12 letters and digits.'); return; }
      b.disabled = true;
      return void deps.backend.restore(key).then(c => {
        b.disabled = false;
        if (!c) { $('rec-msg').textContent = tr('الرمز غير صحيح. تأكد منه وحاول مرة ثانية.', 'That key is not right. Check it and try again.'); return; }
        deps.store.setPeople?.([]);
        $('rec-msg').textContent = tr('رجعت شجرتك ✓', 'Your tree is back ✓');
        setTimeout(() => location.replace(location.pathname + '#my-tree'), 700);
      });
    }
    case 'open-daily': return show('daily');
    case 'adhkar-rem-save': {
      const rem = adhkarStore().rem();
      $('sheet').querySelectorAll('.rem-row').forEach(r => {
        const k = r.dataset.k, on = r.querySelector('[data-rem-on]').checked;
        const pick = r.querySelector('input[type=radio][value=pick]')?.checked, at = r.querySelector('.rem-at')?.value;
        rem[k] = { on, at: pick && /^\d{2}:\d{2}$/.test(at || '') ? at : 'auto' };
      });
      const any = Object.values(rem).some(x => x.on), lang = isEn() ? 'en' : 'ar';
      b.disabled = true; b.textContent = tr('لحظة…', 'One moment…');
      const done = ok => {
        if (ok) { adhkarStore().setRem(rem); onChange(); }
        $('rem-msg').textContent = ok ? (any ? tr('تم، سنذكّرك بالأذكار في أوقاتها.', 'Done: we’ll remind you of the adhkar on time.') : tr('أوقفنا تذكير الأذكار.', 'Adhkar reminders are off.')) : tr('تعذّر تفعيل الإشعارات. تأكد من السماح بها للموقع.', 'Could not turn on notifications. Check that the site may send them.');
        b.disabled = false; b.textContent = tr('حفظ', 'Save');
      };
      if (!any) return void deps.backend.setAdhkar([], lang).then(() => done(true));
      return void enablePush(deps.backend, deps.store)
        .then(on => (on ? deps.backend.setAdhkar(adhkarItems(deps.place, deps.now(), rem), lang) : false))
        .then(done);
    }
    case 'daily-save': {
      const slots = [...$('sheet').querySelectorAll('[data-slot]')].filter(x => x.checked).map(x => x.dataset.slot);
      b.disabled = true; b.textContent = tr('لحظة…', 'One moment…');
      const lang = isEn() ? 'en' : 'ar';
      const done = ok => { deps.store.setDaily(ok ? slots : deps.store.daily()); $('daily-msg').textContent = ok ? (slots.length ? tr('تم، سنذكّرك في الأوقات التي اخترتها.', 'Done: we’ll remind you at the times you chose.') : tr('أوقفنا التذكير اليومي.', 'Daily reminders are off.')) : tr('تعذّر تفعيل الإشعارات. تأكد من السماح بها للموقع.', 'Could not turn on notifications. Check that the site may send them.'); b.disabled = false; b.textContent = tr('حفظ', 'Save'); };
      if (!slots.length) return void deps.backend.setDaily([], lang).then(() => done(true));
      return void enablePush(deps.backend, deps.store)
        .then(on => (on ? deps.backend.setDaily(dailyItems(deps.seeds, deps.place, deps.now(), slots), lang) : false))
        .then(done);
    }
    case 'fav': { const on = deps.store.toggleFav(cur); b.setAttribute('aria-pressed', on); b.textContent = favLabel(on); onChange(); deps.backend.setSaved(deps.store.favs().map(i => i + 1)); return; }
    case 'tap': {
      cnt += 1; const n = s.act.n, fixed = n > 1;
      // A longer buzz where the phrase changes (33, 66) and at the end; Android only.
      const edge = s.act.ph?.some(p => p[0] === cnt) || (fixed && cnt >= n);
      try { navigator.vibrate?.(edge ? 70 : 12); } catch { /* not allowed here */ }
      if (fixed) deps.store.setCount(cur, cnt);
      $('resume')?.remove();
      if (fixed && cnt >= n) return finish();
      $('cnt').textContent = ar(cnt);
      if (fixed) { $('tapper').style.setProperty('--p', (cnt / n * 100).toFixed(1)); $('phrase').textContent = phraseAt(s.act, cnt); }
      return;
    }
    case 'tap-reset': deps.store.setCount(cur, 0); $('resume')?.remove(); cnt = 0; $('cnt').textContent = ar(0); $('tapper').style.setProperty('--p', 0); $('phrase').textContent = phraseAt(s.act, 0); return;
    case 'finish': return finish();
    case 'pledge': deps.store.pledge(cur); return show('pledged');
    case 'did': deps.store.answerPledge(cur, true); deps.backend.mark(cur + 1, 1); deps.backend.act(cur + 1, 1); onChange(); return show('medone');
    case 'when': picked = Number(b.dataset.k); b.parentElement.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === b)); return;
    case 'pledge-remind': {
      deps.store.pledge(cur);
      b.disabled = true; b.textContent = tr('لحظة…', 'One moment…');
      const seed = cur, at = choices[picked]?.at;
      return void enablePush(deps.backend, deps.store)
        .then(on => (on && at ? deps.backend.remind(seed + 1, at) : false))
        .then(ok => show(ok ? 'reminded' : 'pledged'));
    }
    case 'wird': {
      const r = deps.store.toggleWird(cur);
      if (r === null) { $('wird-msg').textContent = tr('وِردك فيه ثلاث بذور. أزل واحدة منها أولاً.', 'Your wird has three seeds. Remove one first.'); return; }
      b.textContent = r ? tr('في وِردك اليومي · إزالة', 'In your daily wird · remove') : tr('أضفها إلى وِردي اليومي', 'Add to my daily wird');
      $('wird-msg').textContent = r ? tr('أُضيفت. تجدها كل يوم في أعلى الصفحة الرئيسية.', 'Added. You will find it every day at the top of the home page.') : tr('أُزيلت من وِردك.', 'Removed from your wird.');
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
      if (!made) { msg.textContent = tr('الصورة تُجهَّز، لحظة ثم أعد الضغط.', 'The image is being prepared; tap again in a moment.'); return; }
      const file = new File([made.blob], `athar-${String(cur + 1).padStart(2, '0')}${stories.length > 1 ? `-${k + 1}` : ''}.png`, { type: 'image/png' });
      const save = f => saveFile(f, made.url);
      passed(cur);
      if (act === 'st-save') { save(file); msg.textContent = SAVED; return; }
      return void shareImage(file, `${s.title} · ${tr('سلسلة الأثر', 'Daily Athar')}\n${linkOf(cur)}`, navigator, save)
        .then(how => { msg.textContent = how === 'saved' ? SAVED : ''; });
    }
    case 'st-share': {
      const data = { title: s.title, text: `${s.title} · ${tr('سلسلة الأثر', 'Daily Athar')}`, url: linkOf(cur) };
      passed(cur);
      return void shareLink(data, navigator, url => copyText(url, b, tr('نُسخ الرابط', 'Link copied')));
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
  // Adhkar reminders: a list's times show only while it is on; editing a time picks «a time I choose».
  $('scrim').addEventListener('change', e => {
    const row = e.target.closest('.rem-row'); if (!row) return;
    if (e.target.matches('[data-rem-on]')) { const t = row.querySelector('.rem-time'); if (t) t.hidden = !e.target.checked; }
    if (e.target.matches('.rem-at')) { const r = row.querySelector('input[type=radio][value=pick]'); if (r) r.checked = true; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('scrim').classList.contains('on')) closeSheet(); });
  // The sending row lives outside the sheet too (home card), so it is handled on the document.
  document.addEventListener('click', e => {
    const w = e.target.closest('a[data-wa]');
    if (w) return sendByWhatsApp(e, Number(w.dataset.wa));
    const b = e.target.closest('[data-send]'); if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.send === 'copy') { passed(i); return withCode(() => copyText(linkOf(i), b)); }
    if (b.dataset.send === 'tg' || b.dataset.send === 'x') {
      passed(i);
      const open = () => { const url = (b.dataset.send === 'tg' ? tgHref : xHref)(deps.seeds[i], linkOf(i)), w = window.open(url, '_blank'); if (w) w.opener = null; else location.href = url; };
      return deps.backend.enabled && !deps.store.code() ? withCode(open) : open();
    }
    if (b.dataset.send === 'print') return openSheet(i, 'print');
    openSheet(i, b.dataset.send === 'snap' || b.dataset.send === 'story' ? 'story' : b.dataset.send === 'voice' ? 'voice' : 'share');
  });
}
