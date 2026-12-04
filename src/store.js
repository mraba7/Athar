// What this browser remembers: seeds acted on today, pledges, drawing choice, intro flag.
// Storage may be missing or throw (private mode, sandboxed frames): everything then lives in
// memory for the session. Also kept here: my share code and name, which seeds reached me by
// a link, and the last tree the server returned (so it shows at once, and offline).

const VIZ = ['tree', 'wheat', 'palm', 'chain'];
const K = {
  done: 'athar.done', pledges: 'athar.pledges', viz: 'athar.viz', intro: 'athar.intro',
  code: 'athar.code', name: 'athar.name', received: 'athar.received', tree: 'athar.tree',
  deeds: 'athar.deeds', acted: 'athar.acted', city: 'athar.city', big: 'athar.big', reciter: 'athar.reciter',
  wird: 'athar.wird', review: 'athar.review', shown: 'athar.shown', push: 'athar.push',
  theme: 'athar.theme', favs: 'athar.favs', daily: 'athar.daily', count: 'athar.count', install: 'athar.install', visits: 'athar.visits',
};
const DAILY_SLOTS = ['fajr', 'asr', 'maghrib', 'sleep'];
const RECITERS = ['sudais', 'shuraym'];
const DAY = 864e5;
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);

const localDay = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

/**
 * @param storage  object with getItem/setItem (defaults to localStorage)
 * @param today    returns the local date as YYYY-MM-DD (injectable for tests)
 */
export function createStore(storage = defaultStorage(), today = localDay) {
  const mem = new Map();
  const read = key => {
    try { const v = storage.getItem(key); if (v != null) return v; } catch { /* fall through to memory */ }
    return mem.has(key) ? mem.get(key) : null;
  };
  const write = (key, value) => {
    mem.set(key, value);
    try { storage.setItem(key, value); } catch { /* memory only */ }
  };
  const readJson = (key, fallback) => {
    try { const v = read(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  };

  const done = () => {
    const d = readJson(K.done, null);
    return d && d.day === today() && Array.isArray(d.ids) ? d.ids : [];
  };
  const pledges = () => { const p = readJson(K.pledges, []); return Array.isArray(p) ? p : []; };
  const received = () => { const r = readJson(K.received, {}); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; };

  return {
    /** Seeds acted on today (resets with the date). */
    doneToday: () => new Set(done()),
    markDone(i) {
      if (!done().includes(i)) {
        write(K.deeds, String(this.deeds() + 1));
        const a = this.acted();
        // A seed first acted on today comes back for review in three days.
        write(K.acted, JSON.stringify({ ...a, [i]: today() }));
        if (!(i in this.reviews())) this.setReview(i, addDays(today(), 3));
      }
      write(K.done, JSON.stringify({ day: today(), ids: [...new Set([...done(), i])] }));
    },

    /** How many times I acted on a seed, all days together: the roots of my tree. */
    deeds: () => Math.max(0, Number(read(K.deeds)) || 0),
    /** A deed that is not one seed (a whole list of adhkar): it grows the roots too. */
    addDeed() { write(K.deeds, String(this.deeds() + 1)); },
    /** Seed index → the last day I acted on it. */
    acted: () => { const a = readJson(K.acted, {}); return a && typeof a === 'object' && !Array.isArray(a) ? a : {}; },

    /** Review: seed index → the day it is next asked. Right answers wait two weeks, wrong three days. */
    reviews: () => { const r = readJson(K.review, {}); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; },
    setReview(i, day) { write(K.review, JSON.stringify({ ...this.reviews(), [i]: day })); },
    dueReviews: () => Object.entries(readJson(K.review, {}) || {}).filter(([, d]) => d <= today()).map(([i]) => Number(i)),
    answerReview(i, right) { this.setReview(i, addDays(today(), right ? 14 : 3)); },

    /** وردي: up to three seeds I chose to keep daily. */
    wird: () => { const w = readJson(K.wird, []); return Array.isArray(w) ? w.filter(Number.isInteger).slice(0, 3) : []; },
    toggleWird(i) {
      const w = this.wird();
      if (w.includes(i)) { write(K.wird, JSON.stringify(w.filter(x => x !== i))); return false; }
      if (w.length >= 3) return null;
      write(K.wird, JSON.stringify([...w, i])); return true;
    },

    /** My Saudi city (one time zone covers the country), large text, chosen reciter. */
    city: () => read(K.city) || '',
    setCity(c) { write(K.city, c || ''); },
    big: () => read(K.big) === '1',
    setBig(on) { write(K.big, on ? '1' : '0'); },
    reciter: () => { const r = read(K.reciter); return RECITERS.includes(r) ? r : 'sudais'; },
    setReciter(r) { if (RECITERS.includes(r)) write(K.reciter, r); },

    /** Keys of the leaves already shown growing, so each new one grows once. */
    seenLeaves: () => { const k = readJson(K.shown, []); return Array.isArray(k) ? k : []; },
    setSeenLeaves(keys) { write(K.shown, JSON.stringify(keys.slice(-3000))); },

    /** Whether this phone asked for notifications ('' never, 'on', 'off'). */
    /** 'light', 'dark' or '' (follow the phone). */
    theme: () => { const t = read(K.theme); return t === 'light' || t === 'dark' ? t : ''; },
    setTheme(t) { write(K.theme, t === 'light' || t === 'dark' ? t : ''); },
    /** Saved seeds (no limit, newest first). */
    favs: () => { const f = readJson(K.favs, []); return Array.isArray(f) ? f.filter(Number.isInteger) : []; },
    setFavs(list) { write(K.favs, JSON.stringify(list.filter(Number.isInteger))); },
    toggleFav(i) { const f = this.favs(), on = !f.includes(i); write(K.favs, JSON.stringify(on ? [i, ...f] : f.filter(x => x !== i))); return on; },
    /** Daily reminder times I chose: some of fajr, asr, maghrib, sleep. */
    daily: () => { const d = readJson(K.daily, []); return Array.isArray(d) ? d.filter(x => DAILY_SLOTS.includes(x)) : []; },
    setDaily(list) { write(K.daily, JSON.stringify(list.filter(x => DAILY_SLOTS.includes(x)))); },
    /** A tasbih left half way: { i, k, day } (kept for the same day only). */
    count: () => { const c = readJson(K.count, null); return c && Number.isInteger(c.i) && c.k > 0 && c.day === today() ? c : null; },
    setCount(i, k) { write(K.count, k > 0 ? JSON.stringify({ i, k, day: today() }) : ''); },
    /** Days on which the site was opened (for "add to home screen" from the second one). */
    visit() { const v = readJson(K.visits, []), d = today(), list = Array.isArray(v) ? v : []; if (!list.includes(d)) write(K.visits, JSON.stringify([...list, d].slice(-30))); return list.includes(d) ? list.length : list.length + 1; },
    /** The install card: '' (not yet), 'later:<day>' (hidden until then), 'done'. */
    install: () => read(K.install) || '',
    setInstall(v) { write(K.install, v); },
    laterDay: n => addDays(today(), n),
    today: () => today(),
    push: () => read(K.push) || '',
    setPush(v) { write(K.push, v); },

    /** "سأعمل بها اليوم": asked about once, on a later day. */
    pledges,
    pledge(i) { write(K.pledges, JSON.stringify([...pledges().filter(p => p.i !== i), { i, day: today() }])); },
    duePledges: () => pledges().filter(p => p.day < today()).map(p => p.i),
    answerPledge(i, did) {
      write(K.pledges, JSON.stringify(pledges().filter(p => p.i !== i)));
      if (did) this.markDone(i);
    },

    viz: () => { const v = read(K.viz); return VIZ.includes(v) ? v : 'tree'; },
    setViz(v) { if (VIZ.includes(v)) write(K.viz, v); },

    introSeen: () => read(K.intro) === '1',
    setIntroSeen() { write(K.intro, '1'); },

    /** My share code ('' until the server gives one) and optional display name. */
    code: () => read(K.code) || '',
    setCode(c) { write(K.code, c); },
    name: () => read(K.name) || '',
    setName(n) { write(K.name, n || ''); },

    /** Seeds that reached me by a link: { seedNumber: highest stage reported so far }. */
    received,
    setReceived(seed, stage) {
      const r = received();
      write(K.received, JSON.stringify({ ...r, [seed]: Math.max(stage, r[seed] ?? 0) }));
    },

    /** People in my tree as last returned by the server: {name, via, ring, seed, stage}. */
    people: () => { const p = readJson(K.tree, []); return Array.isArray(p) ? p : []; },
    setPeople(list) { write(K.tree, JSON.stringify(list)); },
  };
}
