// Send a seed as a voice message in my own voice: the text is shown word by word while I
// record, I listen back, then the phone's share sheet takes the recording and the link.
// WhatsApp shows a shared recording as an audio clip, not as its own voice-note bubble.
import { tr } from '../i18n.js';
import { ar, esc } from '../util.js';
import { holdSeconds, isQ } from '../seeds.js';
import { ICON_MIC, ICON_PLAY, ICON_PAUSE } from './parts.js';

const MAX_SECONDS = 90;
export const canRecord = () => Boolean(globalThis.navigator?.mediaDevices?.getUserMedia && globalThis.MediaRecorder);
const kind = () => ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';

export const voiceHtml = seed => {
  const words = (isQ(seed) ? `﴿${seed.text}﴾` : seed.text).split(/\s+/).filter(Boolean);
  return `<p class="prompt" id="prompt">${words.map(w => `<span class="w">${esc(w)}</span>`).join(' ')}</p>
    <button type="button" class="rec" id="rec" aria-label="${tr('ابدأ التسجيل', 'Start recording')}">${ICON_MIC}</button>
    <p class="rtime" id="rtime" role="status">${tr('اضغط الزر وابدأ القراءة، والكلمات تنوّر معك.', 'Press the button and start reading; the words light up with you.')}</p>
    <div id="vback" hidden>
      <div class="player"><button type="button" class="play" id="vplay" aria-label="${tr('استمع لتسجيلك', 'Play your recording')}">${ICON_PLAY}</button><div class="pl-mid"><b>${tr('تسجيلك', 'Your recording')}</b><div class="track"><i id="vbar"></i></div></div><span class="rtime" id="vlen"></span></div>
      <div class="actions"><button type="button" class="btn ghost" id="vagain">${tr('أعد التسجيل', 'Record again')}</button><button type="button" class="btn" id="vsend">${tr('أرسلها', 'Send it')}</button></div>
    </div>
    <p class="st-msg" id="vmsg" role="status"></p>`;
};

const mmss = s => `${ar(Math.floor(s / 60))}:${ar(String(s % 60).padStart(2, '0'))}`;

/**
 * Wire the recorder. `send(file)` hands the finished recording on (and resolves to a
 * message to show, or ''). Returns a cleanup that stops the microphone.
 */
export function wireVoice(root, seed, send) {
  const rec = root.querySelector('#rec'), time = root.querySelector('#rtime'), words = [...root.querySelectorAll('#prompt .w')];
  const back = root.querySelector('#vback'), msg = root.querySelector('#vmsg');
  const pace = (holdSeconds(seed) * 1300) / Math.max(1, words.length);
  let stream = null, recorder = null, chunks = [], timers = [], file = null, url = '', audio = null;

  const clear = () => { timers.forEach(t => clearInterval(t)); timers = []; };
  const release = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };

  async function start() {
    msg.textContent = '';
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { time.textContent = tr('تعذّر فتح الميكروفون. اسمح للموقع باستخدامه من إعدادات المتصفح ثم حاول مجددًا.', 'Could not open the microphone. Allow it in your browser settings, then try again.'); return; }
    const type = kind();
    recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    chunks = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = finish;
    recorder.start();
    rec.classList.add('live'); rec.setAttribute('aria-label', tr('أوقف التسجيل', 'Stop recording'));
    back.hidden = true; words.forEach(w => w.classList.remove('on'));
    let k = 0, sec = 0;
    timers.push(setInterval(() => { if (k < words.length) words[k++].classList.add('on'); }, pace));
    timers.push(setInterval(() => {
      sec++; time.textContent = `${mmss(sec)} · ${tr('اضغط المربّع عند الانتهاء', 'tap the square when done')}`;
      if (sec >= MAX_SECONDS) stop();
    }, 1000));
  }
  function stop() { clear(); if (recorder?.state === 'recording') recorder.stop(); rec.classList.remove('live'); rec.setAttribute('aria-label', tr('سجّل من جديد', 'Record again')); }
  function finish() {
    release();
    const type = recorder.mimeType || 'audio/webm', ext = type.includes('mp4') ? 'm4a' : 'webm';
    const blob = new Blob(chunks, { type });
    if (!blob.size) { time.textContent = tr('التسجيل فارغ، حاول مرة أخرى.', 'The recording is empty; try again.'); return; }
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    file = new File([blob], `athar-${seed.ref}.${ext}`, { type });
    audio = new Audio(url);
    audio.addEventListener('loadedmetadata', () => { if (Number.isFinite(audio.duration)) root.querySelector('#vlen').textContent = mmss(Math.round(audio.duration)); });
    audio.addEventListener('timeupdate', () => { if (audio.duration) root.querySelector('#vbar').style.width = (audio.currentTime / audio.duration * 100) + '%'; });
    audio.addEventListener('ended', () => { root.querySelector('#vplay').innerHTML = ICON_PLAY; });
    time.textContent = tr('استمع إلى تسجيلك، ثم أرسله إن أعجبك.', 'Listen back, and send it if you like it.');
    back.hidden = false;
  }

  rec.addEventListener('click', () => (recorder?.state === 'recording' ? stop() : start()));
  root.querySelector('#vplay').addEventListener('click', e => {
    if (!audio) return;
    if (audio.paused) { audio.play().catch(() => {}); e.currentTarget.innerHTML = ICON_PAUSE; }
    else { audio.pause(); e.currentTarget.innerHTML = ICON_PLAY; }
  });
  root.querySelector('#vagain').addEventListener('click', () => { audio?.pause(); start(); });
  root.querySelector('#vsend').addEventListener('click', async () => { if (file) { audio?.pause(); msg.textContent = await send(file); } });
  return () => { clear(); if (recorder?.state === 'recording') { recorder.onstop = null; recorder.stop(); } release(); audio?.pause(); if (url) URL.revokeObjectURL(url); };
}
