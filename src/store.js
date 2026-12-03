// What this browser remembers: seeds acted on today, pledges, drawing choice, intro flag.
// Storage may be missing or throw (private mode, sandboxed frames): everything then lives in
// memory for the session. Phase 2 replaces people() with data from the backend.

const VIZ = ['tree', 'wheat', 'palm', 'chain'];
const K = { done: 'athar.done', pledges: 'athar.pledges', viz: 'athar.viz', intro: 'athar.intro' };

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

  return {
    /** Seeds acted on today (resets with the date). */
    doneToday: () => new Set(done()),
    markDone(i) { write(K.done, JSON.stringify({ day: today(), ids: [...new Set([...done(), i])] })); },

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

    /** People in my tree: {name, via, ring, seed, stage}. Empty until the backend exists. */
    people: () => [],
  };
}
