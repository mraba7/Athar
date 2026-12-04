// Acting on a seed with something to show for it: a dua is held while it is said, verses are
// read one by one (or heard from a reciter, verse by verse) before «قرأتها» opens.
import { tr, isEn } from '../i18n.js';
import { ar, esc } from '../util.js';
import { ICON_PLAY, ICON_PAUSE } from './parts.js';
import { SUPABASE_URL } from '../config.js';

// Recitations come from Quran Foundation (Quran.com) under its developer terms, through our
// quran-audio function. A verse it cannot serve yet is played from everyayah.com instead.
export const RECITERS = {
  sudais: { name: tr('عبدالرحمن السديس', 'Abdul-Rahman As-Sudais'), folder: 'Abdurrahmaan_As-Sudais_192kbps' },
  shuraym: { name: tr('سعود الشريم', 'Saud Al-Shuraim'), folder: 'Saood_ash-Shuraym_128kbps' },
};
const pad3 = n => String(n).padStart(3, '0');
export const fallbackUrl = (reciter, sura, n) => `https://everyayah.com/data/${RECITERS[reciter].folder}/${pad3(sura)}${pad3(n)}.mp3`;

/** The verses' audio addresses for a reciter: Quran.com where it has them, the fallback otherwise. */
export async function verseUrls(reciter, verses) {
  const keys = verses.map(v => `${v.sura}:${v.n}`);
  let got = {};
  if (SUPABASE_URL) {
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/quran-audio?r=${reciter}&keys=${keys.join(',')}`);
      if (res.ok) got = await res.json();
    } catch { /* fallback below */ }
  }
  return verses.map((v, i) => got[keys[i]] || fallbackUrl(reciter, v.sura, v.n));
}

/* ---------- hold to say ---------- */

export const holdHtml = seconds => `<button type="button" class="hold" id="hold" aria-describedby="hold-msg">
    <span class="fill" id="hold-fill"></span><span class="lab" id="hold-lab">${tr('اضغط مطوّلاً وأنت تقولها', 'Press and hold while you say it')}</span></button>
  <p class="hold-msg" id="hold-msg">${tr(`أبقِ إصبعك على الزر حتى تُتمّ الدعاء (${ar(seconds)} ثوانٍ تقريباً).`, `Keep your finger on the button until you finish the dua (about ${seconds} seconds).`)}</p>`;

/** Wire the hold button: it fills over `seconds` while held; letting go early starts again. */
export function wireHold(btn, seconds, onDone) {
  const fill = btn.querySelector('#hold-fill'), lab = btn.querySelector('#hold-lab'), msg = document.getElementById('hold-msg');
  const need = seconds * 1000;
  let t0 = 0, raf = 0, keys = false;
  const frame = () => {
    const p = Math.min(1, (performance.now() - t0) / need);
    fill.style.width = (p * 100).toFixed(1) + '%';
    btn.classList.toggle('go', p > 0.45);
    if (p >= 1) { stop(true); return; }
    raf = requestAnimationFrame(frame);
  };
  const start = e => {
    if (t0) return;
    e?.preventDefault?.();
    t0 = performance.now(); lab.textContent = tr('أكمل الدعاء…', 'Keep going…'); msg.textContent = '';
    try { navigator.vibrate?.(10); } catch { /* not allowed here */ }
    raf = requestAnimationFrame(frame);
  };
  const stop = finished => {
    cancelAnimationFrame(raf);
    if (finished) { t0 = 0; onDone(); return; }
    if (!t0) return;
    t0 = 0; fill.style.width = '0'; btn.classList.remove('go');
    lab.textContent = tr('اضغط مطوّلاً وأنت تقولها', 'Press and hold while you say it');
    msg.textContent = tr('أبقِ إصبعك ضاغطًا حتى تُتمّ الدعاء كاملًا.', 'Keep holding until you finish the whole dua.');
  };
  btn.addEventListener('pointerdown', start);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, () => stop(false));
  btn.addEventListener('contextmenu', e => e.preventDefault());
  // Keyboard: hold Space or Enter.
  btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !keys) { keys = true; start(e); } });
  btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { keys = false; stop(false); } });
  return () => cancelAnimationFrame(raf);
}

/* ---------- verses, read or heard ---------- */

export function versesHtml(verses, reciter, heading) {
  return `<div class="player" id="player">
      <button type="button" class="play" id="play" aria-label="${tr('استمع', 'Listen')}">${ICON_PLAY}</button>
      <div class="pl-mid"><label class="sr" for="reciter">${tr('القارئ', 'Reciter')}</label>
        <select id="reciter">${Object.entries(RECITERS).map(([k, r]) => `<option value="${k}" ${k === reciter ? 'selected' : ''}>${r.name}</option>`).join('')}</select>
        <div class="track"><i id="pbar"></i></div></div></div>
    <div class="verses"><p class="vh">${esc(heading)}</p>
    <p class="matn q"${isEn() ? ' lang="ar" dir="rtl"' : ''}>${verses.map((v, i) => `<button type="button" class="vline" data-v="${i}">${esc(v.text)} <span class="ay">﴿${String(v.n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])}﴾</span></button>`).join(' ')}</p>${isEn() && verses.some(v => v.tr) ? `<div class="tr" lang="en" dir="ltr">${verses.map(v => `<p><b>${v.n}</b> ${esc(v.tr ?? '')}</p>`).join('')}<span class="tr-by">— Sahih International</span></div>` : ''}</div>
    <p class="tiny center" id="v-note">${tr('استمع، أو اقرأها بنفسك واضغط على كل آية بعد قراءتها.', 'Listen, or read it yourself and tap each verse after reading it.')}</p>
    <div class="actions"><button type="button" class="btn" id="read-done" disabled>${tr(`قرأتها (${ar(0)} من ${ar(verses.length)})`, `I read it (0 of ${verses.length})`)}</button></div>`;
}

/**
 * Wire the verses: a verse is "read" when tapped or when its recitation ends. «قرأتها» opens
 * once every verse is read. Returns a cleanup that stops the audio.
 */
export function wireVerses(root, verses, store, onDone) {
  const lines = [...root.querySelectorAll('.vline')], btn = root.querySelector('#read-done');
  const play = root.querySelector('#play'), bar = root.querySelector('#pbar'), note = root.querySelector('#v-note');
  const audio = new Audio();
  audio.preload = 'auto';
  let at = -1, playing = false, urls = null, urlsFor = '';
  const urlFor = async i => {
    const r = store.reciter();
    if (!urls || urlsFor !== r) { urls = await verseUrls(r, verses); urlsFor = r; }
    return urls[i];
  };
  const sync = () => {
    const n = lines.filter(l => l.classList.contains('read')).length;
    btn.disabled = n < lines.length;
    btn.textContent = n < lines.length ? tr(`قرأتها (${ar(n)} من ${ar(lines.length)})`, `I read it (${n} of ${lines.length})`) : tr('قرأتها', 'I read it');
  };
  const mark = i => { lines[i]?.classList.add('read'); sync(); };
  const setPlaying = on => { playing = on; play.innerHTML = on ? ICON_PAUSE : ICON_PLAY; play.setAttribute('aria-label', on ? tr('إيقاف', 'Pause') : tr('استمع', 'Listen')); };
  const go = i => {
    lines.forEach(l => l.classList.remove('on'));
    if (i >= verses.length) { at = -1; setPlaying(false); bar.style.width = '100%'; return; }
    at = i; lines[i].classList.add('on');
    lines[i].scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    const fail = () => { setPlaying(false); note.textContent = tr('تعذّر تشغيل التلاوة الآن. اقرأها بنفسك واضغط على كل آية.', 'The recitation can’t play right now. Read it yourself and tap each verse.'); };
    const start = src => { if (at !== i) return undefined; audio.src = src; return audio.play().then(() => setPlaying(true), fail); };
    // Phones allow sound only straight from a tap: play at once when the addresses are known.
    if (urls && urlsFor === store.reciter()) start(urls[i]); else urlFor(i).then(start, fail);
  };
  urlFor(0).catch(() => {});                       // fetch the addresses before the first tap
  audio.addEventListener('timeupdate', () => {
    if (at < 0 || !audio.duration) return;
    bar.style.width = (((at + audio.currentTime / audio.duration) / verses.length) * 100).toFixed(1) + '%';
  });
  audio.addEventListener('ended', () => { mark(at); go(at + 1); });
  audio.addEventListener('error', () => { if (at >= 0) { setPlaying(false); note.textContent = tr('تعذّر تشغيل التلاوة الآن. اقرأها بنفسك واضغط على كل آية.', 'The recitation can’t play right now. Read it yourself and tap each verse.'); } });

  play.addEventListener('click', () => {
    if (playing) { audio.pause(); setPlaying(false); return; }
    if (at >= 0 && audio.src) { audio.play().then(() => setPlaying(true), () => {}); return; }
    const first = lines.findIndex(l => !l.classList.contains('read'));
    go(first < 0 ? 0 : first);
  });
  root.querySelector('#reciter').addEventListener('change', e => {
    store.setReciter(e.target.value);
    if (at >= 0) go(at);
  });
  lines.forEach((l, i) => l.addEventListener('click', () => mark(i)));
  btn.addEventListener('click', () => { if (!btn.disabled) { audio.pause(); onDone(); } });
  return () => { audio.pause(); audio.removeAttribute('src'); };
}
