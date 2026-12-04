// Talks to the server (Supabase): my share code, arriving by someone's link, reporting that I
// acted on or passed on a seed, and my tree. Every visitor is a quiet anonymous user, created
// only when they first need one. Nothing here throws: when the server or the network fails,
// the site carries on as it does offline.

const STAGES = ['bud', 'leaf', 'fruit'];          // server stage 0, 1, 2

/**
 * Rows of my_tree() → the people list the drawings use: {name, via, ring, seed, stage}.
 * `via` is an index into the list (-1 = directly from me), so parents always come first.
 * Rows for seeds outside the library, and rows whose parent is missing, are left out.
 */
export function toPeople(rows, seedCount) {
  const index = new Map(), people = [];
  [...rows].sort((a, b) => a.ring - b.ring || a.id - b.id).forEach(r => {
    if (r.seed < 1 || r.seed > seedCount) return;
    if (r.via != null && !index.has(r.via)) return;
    index.set(r.id, people.length);
    people.push({ name: r.name || '', via: r.via == null ? -1 : index.get(r.via), ring: r.ring, seed: r.seed - 1, stage: STAGES[r.stage] ?? 'bud' });
  });
  return people;
}

/**
 * @param url, key  the Supabase project address and its publishable key ('' = backend off)
 * @param load      resolves to a Supabase client (called at most once, on first need)
 * @param store     the browser store (code, name, received seeds, saved tree)
 */
export function createBackend({ url, key, load, store }) {
  const enabled = Boolean(url && key);
  let client = null, signedIn = null, codeRequest = null;

  // A signed-in client, or a rejection. The sign-in is anonymous and happens once.
  async function ready() {
    client ??= load();
    const c = await client.catch(err => { client = null; throw err; });
    signedIn ??= (async () => {
      const { data } = await c.auth.getSession();
      if (data?.session) return;
      const { error } = await c.auth.signInAnonymously();
      if (error) throw error;
    })();
    await signedIn.catch(err => { signedIn = null; throw err; });
    return c;
  }

  async function call(fn, args) {
    const c = await ready();
    const { data, error } = await (args ? c.rpc(fn, args) : c.rpc(fn));
    if (error) throw error;
    return data;
  }

  return {
    enabled,

    /** My share code ('' when it cannot be had right now). */
    async code() {
      if (!enabled) return '';
      if (store.code()) return store.code();
      codeRequest ??= call('my_code').then(c => { store.setCode(c); return c; }, () => '').finally(() => { codeRequest = null; });
      return codeRequest;
    },

    /** I opened seed number `seed` from a link carrying `code`. → { linked, from } */
    async arrive(code, seed) {
      const none = { linked: false, from: null };
      if (!enabled || !code) return none;
      try {
        const r = await call('open_seed', { p_code: code, p_seed: seed });
        if (!r?.linked) return none;
        store.setReceived(seed, 0);
        return { linked: true, from: r.from ?? null };
      } catch { return none; }
    },

    /** Report that I acted on (1) or passed on (2) a seed that reached me by a link. */
    async mark(seed, stage) {
      const got = store.received()[seed];
      if (!enabled || got == null || got >= stage) return;
      try { await call('mark_seed', { p_seed: seed, p_stage: stage }); store.setReceived(seed, stage); } catch { /* tried again next time */ }
    },

    /** My tree as a people list; [] if I never shared; null when it could not be fetched. */
    async tree(seedCount) {
      if (!enabled || !store.code()) return [];
      try {
        const people = toPeople(await call('my_tree') ?? [], seedCount);
        store.setPeople(people);
        return people;
      } catch { return null; }
    },

    /** Save (or clear) the name shown to people linked with me. → true when saved. */
    async setName(name) {
      if (!enabled) return false;
      try { store.setName(await call('set_name', { p_name: name })); return true; } catch { return false; }
    },
  };
}
