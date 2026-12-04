// Notifications on this phone: reminders for seeds I pledged and "a new leaf grew". Needs a
// server, a push key and a browser that can receive pushes (on iPhone: the site added to the
// home screen). Nothing here throws.
import { PUSH_KEY } from './config.js';

export const canPush = backend => Boolean(backend.enabled && PUSH_KEY && globalThis.navigator?.serviceWorker
  && 'PushManager' in globalThis && 'Notification' in globalThis);

const keyBytes = b64 => {
  const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};

/** Ask once for permission, subscribe, and give the address to the server. → true when on. */
export async function enablePush(backend, store) {
  if (!canPush(backend)) return false;
  try {
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { store.setPush('off'); return false; }
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no worker')), 5000))]);
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUSH_KEY) });
    const ok = await backend.savePush(sub.toJSON());
    store.setPush(ok ? 'on' : 'off');
    return ok;
  } catch { return false; }
}
