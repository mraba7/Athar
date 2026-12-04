// Talks to the server (Supabase): my share code, arriving by someone's link, reporting that I
// acted on or passed on a seed, and my tree. Every visitor is a quiet anonymous user, created
// only when they first need one. Nothing here throws: when the server or the network fails,
// the site carries on as it does offline.

const STAGES = ['bud', 'leaf', 'fruit'];          // server stage 0, 1, 2

/**
 * Rows of my_tree() → the people list the drawings use: {name, city, via, ring, seed, stage}.
 * `via` is an index into the list (-1 = directly from me), so parents always come first.
 * Rows for seeds outside the library, and rows whose parent is missing, are left out.
 */
export function toPeople(rows, seedCount) {
  const index = new Map(), people = [];
  [...rows].sort((a, b) => a.ring - b.ring || a.id - b.id).forEach(r => {
    if ((r.seed < 1 || r.seed > seedCount) && !(r.seed >= 901 && r.seed <= 904)) return;   // 901–904: the adhkar lists
    if (r.via != null && !index.has(r.via)) return;
    index.set(r.id, people.length);
    people.push({ key: r.id, name: r.name || '', city: r.city || '', via: r.via == null ? -1 : index.get(r.via), ring: r.ring, seed: r.seed - 1, stage: STAGES[r.stage] ?? 'bud' });
  });
  return people;
}

/**
 * The people the tree page shows: someone who only opened a seed (a bud) stays out of sight
 * unless it went on from them, so nobody is shown as "opened it and did nothing". Indices in
 * `via` are renumbered to the shorter list.
 */
export function visiblePeople(people) {
  const keep = people.map((p, i) => p.stage !== 'bud' || people.some(c => c.via === i));
  const at = new Map(); const out = [];
  people.forEach((p, i) => { if (keep[i]) { at.set(i, out.length); out.push({ ...p, via: p.via < 0 ? -1 : at.get(p.via) ?? -1 }); } });
  return out;
}

/**
 * @param url, key  the Supabase project address and its publishable key ('' = backend off)
 * @param load      resolves to a Supabase client (called at most once, on first need)
 * @param store     the browser store (code, name, received seeds, saved tree)
 * @param captcha   resolves to a bot-check token for the anonymous sign-in ('' when none is used)
 */
export function createBackend({ url, key, load, store, captcha = async () => '' }) {
  const enabled = Boolean(url && key);
  let client = null, signedIn = null, codeRequest = null;

  // A signed-in client, or a rejection. The sign-in is anonymous and happens once.
  async function ready() {
    client ??= load();
    const c = await client.catch(err => { client = null; throw err; });
    signedIn ??= (async () => {
      const { data } = await c.auth.getSession();
      if (data?.session) return;
      const captchaToken = await captcha();
      const { error } = await c.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined);
      if (error) throw error;
    })();
    await signedIn.catch(err => { signedIn = null; throw err; });
    return c;
  }

  // Public questions (how far a seed went) need no account and no client library: a plain
  // request with the publishable key, so a first visit does not download the library for it.
  async function ask(fn, args) {
    const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args ?? {}),
    });
    if (!res.ok) throw new Error(`${fn}: ${res.status}`);
    return res.json();
  }
  // A sign-in kept by the library on this phone (even before a share code was saved here).
  const hasSession = () => { try { return Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token')); } catch { return false; } };

  let placed = false;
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

    /** How far seed number `seed` went: {acted, sent, countries, flags, last}; null if unknown. */
    async reach(seed) {
      if (!enabled) return null;
      try { return await ask('seed_reach', { p_seed: seed }); } catch { return null; }
    },

    /** Tell the server my rough place (country and city from the time zone), once a visit. */
    async place(p) {
      if (!enabled || placed || !p) return;
      placed = true;
      try { await call('set_place', { p_cc: p.cc, p_city: p.city }); } catch { placed = false; }
    },

    /** I acted on (1) or sent (2) a seed: counts in that seed's reach, once a day. */
    async act(seed, kind) {
      if (!enabled) return;
      try { await call('log_act', { p_seed: seed, p_kind: kind }); } catch { /* not counted this time */ }
    },

    /** Keep this phone's push address (a PushSubscription as JSON), or drop it. */
    async savePush(sub) {
      if (!enabled || !sub?.endpoint || !sub.keys) return false;
      try { return Boolean(await call('save_push', { p_endpoint: sub.endpoint, p_p256dh: sub.keys.p256dh, p_auth: sub.keys.auth })); } catch { return false; }
    },
    async dropPush() {
      if (!enabled) return;
      try { await call('drop_push'); } catch { /* the server forgets it when a push bounces */ }
    },

    /** Remind me about seed number `seed` at Date `at`. → true when the server took it. */
    async remind(seed, at) {
      if (!enabled) return false;
      try { return Boolean(await call('remind', { p_seed: seed, p_at: at.toISOString() })); } catch { return false; }
    },

    /** My daily reminders for the coming week (an empty list turns them off), in my language. */
    async setDaily(items, lang) {
      if (!enabled) return false;
      try { return (await call('set_daily', { p_items: items, p_lang: lang })) >= 0; } catch { return false; }
    },
    /** My adhkar reminders for the coming days: [{ at, slot }]; [] turns them off. */
    async setAdhkar(items, lang) {
      if (!enabled) return false;
      try { return (await call('set_adhkar', { p_items: items, p_lang: lang })) >= 0; } catch { return false; }
    },
    /** My saved seeds (numbers from 1), kept with my account. */
    async setSaved(nums) {
      if (!enabled || !store.code()) return false;
      try { await call('set_saved', { p_seeds: nums }); return true; } catch { return false; }
    },
    async mySaved() {
      if (!enabled || !store.code()) return null;
      try { return await call('my_saved'); } catch { return null; }
    },
    /** The language my notifications are written in. */
    async setLang(lang) {
      if (!enabled || !store.code()) return;
      try { await call('set_lang', { p_lang: lang }); } catch { /* harmless */ }
    },

    /** The page showed `n` leaves: no push needs to announce them again. */
    async seen(n) {
      if (!enabled || !store.code()) return;
      try { await call('seen_leaves', { p_n: n }); } catch { /* harmless */ }
    },

    /** Save (or clear) the name shown to people linked with me. → true when saved. */
    /** → true, false (could not save) or 'refused' (the name is not allowed). */
    async setName(name) {
      if (!enabled) return false;
      try { store.setName(await call('set_name', { p_name: name })); return true; } catch (e) { return /name_refused/.test(String(e?.message)) ? 'refused' : false; }
    },
    /** «لقيت خطأ؟»: a short note about seed n (from 1). */
    async report(n, body, lang) {
      if (!enabled) return false;
      try { return (await call('report', { p_seed: n, p_body: body, p_lang: lang })) === true; } catch { return false; }
    },
    /** A new recovery key for my tree ('' when it cannot be had now); an older key stops working. */
    async recoveryKey() {
      if (!enabled) return '';
      try { const k = await call('recovery_key'); if (!store.code()) await this.code(); return k || ''; } catch { return ''; }
    },
    /** Move the tree that `key` belongs to onto this phone → my share code, or '' if the key is wrong. */
    async restore(key) {
      if (!enabled) return '';
      try { const c = await call('restore_me', { p_key: key }); if (c) store.setCode(c); return c || ''; } catch { return ''; }
    },
    /** Remove everything the server keeps about me. */
    async deleteMe() {
      if (!enabled || (!store.code() && !hasSession())) return true;
      try { return (await call('delete_me')) === true; } catch { return false; }
    },
  };
}
