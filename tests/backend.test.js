import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackend, toPeople, visiblePeople } from '../web/src/backend.js';
import { createStore } from '../web/src/store.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

/** A stand-in for the Supabase client that records what was asked of it. */
function fakeClient({ session = null, answers = {}, fail = [] } = {}) {
  const calls = [];
  return {
    calls,
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      signInAnonymously: async () => { calls.push('sign-in'); session = { user: { id: 'u1' } }; return { data: { session }, error: null }; },
    },
    rpc: async (fn, args) => {
      calls.push(args ? [fn, args] : [fn]);
      if (fail.includes(fn)) return { data: null, error: { message: 'boom' } };
      const a = answers[fn];
      return { data: typeof a === 'function' ? a(args) : a, error: null };
    },
  };
}
const make = (client, store = createStore(memory())) =>
  ({ store, client, be: createBackend({ url: 'https://x.supabase.co', key: 'k', load: async () => client, store }) });

test('my code is fetched once, signing in quietly first, then remembered by this browser', async () => {
  const { be, client, store } = make(fakeClient({ answers: { my_code: 'm7k2pq' } }));
  assert.equal(await be.code(), 'm7k2pq');
  assert.equal(await be.code(), 'm7k2pq');
  assert.deepEqual(client.calls, ['sign-in', ['my_code']]);
  assert.equal(store.code(), 'm7k2pq');
});

test('two requests for the code at the same moment make one call', async () => {
  const { be, client } = make(fakeClient({ answers: { my_code: 'abcdef' } }));
  assert.deepEqual(await Promise.all([be.code(), be.code()]), ['abcdef', 'abcdef']);
  assert.equal(client.calls.filter(c => c[0] === 'my_code').length, 1);
});

test('arriving by a link records it and says who sent the seed', async () => {
  const { be, client, store } = make(fakeClient({ session: {}, answers: { open_seed: { linked: true, from: 'أحمد' } } }));
  assert.deepEqual(await be.arrive('m7k2pq', 7), { linked: true, from: 'أحمد' });
  assert.deepEqual(client.calls, [['open_seed', { p_code: 'm7k2pq', p_seed: 7 }]]);
  assert.deepEqual(store.received(), { 7: 0 });
});

test('acting and passing on are reported only for seeds I received, only upward, each once', async () => {
  const { be, client } = make(fakeClient({ session: {}, answers: { open_seed: { linked: true, from: null }, mark_seed: true } }));
  await be.mark(7, 1);                                  // not received yet: nothing sent
  await be.arrive('m7k2pq', 7);
  await be.mark(7, 1); await be.mark(7, 1); await be.mark(7, 2); await be.mark(7, 1);
  assert.deepEqual(client.calls.filter(c => c[0] === 'mark_seed'),
    [['mark_seed', { p_seed: 7, p_stage: 1 }], ['mark_seed', { p_seed: 7, p_stage: 2 }]]);
});

test('a visitor who never shared has no tree, and none is asked for', async () => {
  const { be, client } = make(fakeClient());
  assert.deepEqual(await be.tree(5), []);
  assert.deepEqual(client.calls, []);
});

test('my tree comes back as the people list and is kept for the next visit', async () => {
  const rows = [{ id: 1, seed: 3, via: null, ring: 1, stage: 1, name: 'نورة' }, { id: 2, seed: 3, via: 1, ring: 2, stage: 0, name: null }];
  const store = createStore(memory()); store.setCode('abcdef');
  const { be } = make(fakeClient({ session: {}, answers: { my_tree: rows } }), store);
  const people = await be.tree(42);
  assert.deepEqual(people, [{ key: 1, name: 'نورة', city: '', via: -1, ring: 1, seed: 2, stage: 'leaf' }, { key: 2, name: '', city: '', via: 0, ring: 2, seed: 2, stage: 'bud' }]);
  assert.deepEqual(store.people(), people);
});

test('when the server fails nothing throws: no code, no link, and the saved tree stays', async () => {
  const store = createStore(memory());
  const { be } = make(fakeClient({ session: {}, fail: ['my_code', 'open_seed', 'my_tree', 'mark_seed', 'set_name'] }), store);
  assert.equal(await be.code(), '');
  assert.deepEqual(await be.arrive('abcdef', 1), { linked: false, from: null });
  store.setCode('abcdef'); store.setPeople([{ name: 'x', via: -1, ring: 1, seed: 0, stage: 'bud' }]);
  assert.equal(await be.tree(42), null);
  assert.equal(store.people().length, 1);
  assert.equal(await be.setName('محمد'), false);
  await be.mark(1, 1);
});

test('a failed load of the library is survived the same way', async () => {
  const store = createStore(memory());
  const be = createBackend({ url: 'https://x.supabase.co', key: 'k', load: async () => { throw new Error('offline'); }, store });
  assert.equal(await be.code(), '');
  assert.deepEqual(await be.arrive('abcdef', 1), { linked: false, from: null });
});

test('with no project configured the backend is off and loads nothing', async () => {
  let loaded = 0;
  const be = createBackend({ url: '', key: '', load: async () => { loaded++; }, store: createStore(memory()) });
  assert.equal(be.enabled, false);
  assert.equal(await be.code(), '');
  assert.deepEqual(await be.arrive('abcdef', 1), { linked: false, from: null });
  assert.deepEqual(await be.tree(42), []);
  assert.equal(loaded, 0);
});

test('saving my name stores what the server kept', async () => {
  const { be, store } = make(fakeClient({ session: {}, answers: { set_name: a => a.p_name.trim() } }));
  assert.equal(await be.setName(' محمد '), true);
  assert.equal(store.name(), 'محمد');
});

test('people: parents come first, strangers to the library and orphans are left out', () => {
  const rows = [
    { id: 9, seed: 2, via: 4, ring: 2, stage: 2, name: 'ب', city: 'جدة' },
    { id: 4, seed: 2, via: null, ring: 1, stage: 2, name: 'أ' },
    { id: 12, seed: 99, via: null, ring: 1, stage: 0, name: 'خارج المكتبة' },
    { id: 13, seed: 2, via: 777, ring: 3, stage: 0, name: 'يتيم' },
  ];
  assert.deepEqual(toPeople(rows, 42), [
    { key: 4, name: 'أ', city: '', via: -1, ring: 1, seed: 1, stage: 'fruit' },
    { key: 9, name: 'ب', city: 'جدة', via: 0, ring: 2, seed: 1, stage: 'fruit' },
  ]);
});

test('how far a seed went is asked without signing in or loading the client library', async () => {
  const fake = fakeClient({});
  const { be } = make(fake);
  const seen = [], real = globalThis.fetch;
  globalThis.fetch = async (u, o) => { seen.push([u, JSON.parse(o.body), o.headers.apikey]); return { ok: true, json: async () => ({ acted: 3, sent: 1, seed: 7 }) }; };
  try {
    const r = await be.reach(7);
    assert.equal(r.acted, 3);
    assert.match(seen[0][0], /\/rest\/v1\/rpc\/seed_reach$/);
    assert.deepEqual(seen[0][1], { p_seed: 7 });
    assert.ok(seen[0][2]);
    assert.ok(!fake.calls.includes('sign-in'));
  } finally { globalThis.fetch = real; }
});

test('the tree hides people who only opened a seed, unless it went on from them', () => {
  const P = [
    { key: 1, stage: 'leaf', via: -1 }, { key: 2, stage: 'bud', via: -1 },
    { key: 3, stage: 'bud', via: 0 }, { key: 4, stage: 'leaf', via: 2 }, { key: 5, stage: 'fruit', via: 0 },
  ];
  assert.deepEqual(visiblePeople(P).map(p => [p.key, p.via]), [[1, -1], [3, 0], [4, 1], [5, 0]]);
});

test('the anonymous sign-in carries the bot-check token when there is one', async () => {
  const fake = fakeClient({ answers: { my_code: 'abcdef' } });
  let got;
  fake.auth.signInAnonymously = async opts => { got = opts; return { data: { session: {} }, error: null }; };
  const be = createBackend({ url: 'https://x.supabase.co', key: 'k', load: async () => fake, store: createStore(memory()), captcha: async () => 'tok-1' });
  await be.code();
  assert.deepEqual(got, { options: { captchaToken: 'tok-1' } });
});
