// "Add to home screen": who can install, from where, and the browser's own install prompt
// (Android Chrome) when it offers one. No visible DOM here.
const UA = () => globalThis.navigator?.userAgent || '';
export const isIOS = () => /iP(hone|ad|od)/.test(UA()) || (/Macintosh/.test(UA()) && globalThis.navigator?.maxTouchPoints > 1);
export const isAndroid = () => /Android/.test(UA());
/** Opened inside another app's browser (WhatsApp, Snapchat, Instagram…), where installing is impossible. */
export const inApp = () => /FBAN|FBAV|Instagram|Snapchat|Line\/|WhatsApp|TikTok|; wv\)/i.test(UA());
export const installed = () => {
  try { return matchMedia('(display-mode: standalone)').matches || globalThis.navigator?.standalone === true; } catch { return false; }
};

let prompt = null;
try {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
} catch { /* not a browser */ }
export const canPrompt = () => Boolean(prompt);
/** Show the browser's install dialog. → true when the visitor accepted. */
export async function promptInstall() {
  if (!prompt) return false;
  const p = prompt; prompt = null;
  try { p.prompt(); return (await p.userChoice).outcome === 'accepted'; } catch { return false; }
}

/** Show the card from the second day of visits, unless installed, dismissed or postponed. */
export function wantCard(store, visits) {
  if (installed() || visits < 2) return false;
  const v = store.install();
  return v !== 'done' && !(v.startsWith('later:') && v.slice(6) > store.today());
}
