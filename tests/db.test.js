import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb } from './helpers/db.js';

const code = async (t, uid) => (await t.as(uid, 'select public.my_code() as c'))[0].c;
const open = async (t, uid, c, seed) => (await t.as(uid, 'select public.open_seed($1, $2) as r', [c, seed]))[0].r;
const tree = (t, uid) => t.as(uid, 'select * from public.my_tree()');

test('each person gets one short code that never changes', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  const ca = await code(t, a);
  assert.match(ca, /^[a-hjkmnp-z2-9]{6}$/);
  assert.equal(await code(t, a), ca);
  assert.notEqual(await code(t, b), ca);
});

test('opening a link puts the opener in the sender\'s tree as a bud, once', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  const ca = await code(t, a);
  assert.deepEqual(await open(t, b, ca, 7), { linked: true, from: null });
  await open(t, b, ca, 7);
  const rows = await tree(t, a);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].seed, rows[0].ring, rows[0].stage, rows[0].via, rows[0].name], [7, 1, 0, null, null]);
  assert.deepEqual(await tree(t, b), []);
});

test('codes are matched whatever their letter case; an unknown code or my own code links nothing', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  const ca = await code(t, a);
  assert.equal((await open(t, b, ca.toUpperCase(), 3)).linked, true);
  assert.equal((await open(t, b, 'zzzzzz', 4)).linked, false);
  assert.equal((await open(t, a, ca, 5)).linked, false);
  assert.equal((await tree(t, a)).length, 1);
});

test('the first sender keeps the person; a second link for the same seed changes nothing', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person(), c = await t.person();
  const ca = await code(t, a), cb = await code(t, b);
  await t.as(a, "select public.set_name('أحمد')");
  await open(t, c, ca, 9);
  assert.deepEqual(await open(t, c, cb, 9), { linked: true, from: 'أحمد' });
  assert.equal((await tree(t, a)).length, 1);
  assert.equal((await tree(t, b)).length, 0);
  // a different seed from the second sender is a new link
  await open(t, c, cb, 10);
  assert.equal((await tree(t, b)).length, 1);
});

test('stages only rise: bud, then leaf when they act, then fruit when they pass it on', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  await open(t, b, await code(t, a), 2);
  const stage = async () => (await tree(t, a))[0].stage;
  await t.as(b, 'select public.mark_seed(2, 2)'); assert.equal(await stage(), 2);
  await t.as(b, 'select public.mark_seed(2, 1)'); assert.equal(await stage(), 2);
  await t.as(b, 'select public.mark_seed(2, 0)'); assert.equal(await stage(), 2);
  await t.as(b, 'select public.mark_seed(2, 9)'); assert.equal(await stage(), 2);
  // marking a seed nobody sent me does nothing and does not fail
  assert.equal((await t.as(b, 'select public.mark_seed(5, 1) as ok'))[0].ok, false);
});

test('the tree follows the seed down the chain: rings and who it came through', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person(), c = await t.person(), d = await t.person();
  await t.as(c, "select public.set_name('  نورة   بنت  خالد  ')");
  await open(t, b, await code(t, a), 4);
  await open(t, c, await code(t, b), 4);
  await open(t, d, await code(t, c), 4);
  const rows = await tree(t, a);
  assert.deepEqual(rows.map(r => r.ring), [1, 2, 3]);
  assert.equal(rows[0].via, null); assert.equal(rows[1].via, rows[0].id); assert.equal(rows[2].via, rows[1].id);
  assert.equal(rows[1].name, 'نورة بنت خالد');
  // the middle person sees only what is below them
  assert.deepEqual((await tree(t, b)).map(r => r.ring), [1, 2]);
  // another seed passed by the same people is a separate chain
  await open(t, c, await code(t, b), 8);
  assert.equal((await tree(t, a)).length, 3);
});

test('a seed cannot loop back to someone already above in its chain', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person(), c = await t.person();
  await open(t, b, await code(t, a), 6);
  await open(t, c, await code(t, b), 6);
  assert.equal((await open(t, a, await code(t, c), 6)).linked, false);
  assert.equal((await open(t, b, await code(t, c), 6)).linked, true);   // b already has it from a: unchanged
  assert.equal((await tree(t, a)).length, 2);
  assert.equal((await tree(t, c)).length, 0);
});

test('names are trimmed, capped at 24 characters, and an empty name clears it', async () => {
  const t = await freshDb(), a = await t.person();
  const set = async v => (await t.as(a, 'select public.set_name($1) as n', [v]))[0].n;
  assert.equal(await set('  محمد  '), 'محمد');
  assert.equal((await set('ا'.repeat(40))).length, 24);
  assert.equal(await set('   '), null);
});

test('nothing works signed out, and the tables cannot be read or written directly', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  await open(t, b, await code(t, a), 1);
  await assert.rejects(t.as(null, 'select public.my_code()'), /not signed in/);
  await assert.rejects(t.as(null, "select public.open_seed('abcdef', 1)"), /not signed in/);
  for (const role of ['anon', 'authenticated']) {
    await t.db.exec(`set role ${role}`);
    try {
      await assert.rejects(t.db.query('select * from public.receipts'), /permission denied/);
      await assert.rejects(t.db.query('select * from public.profiles'), /permission denied/);
      await assert.rejects(t.db.query("update public.receipts set stage = 2"), /permission denied/);
    } finally { await t.db.exec('reset role'); }
  }
  await t.db.exec('set role anon');
  try { await assert.rejects(t.db.query('select public.my_tree()'), /permission denied/); }
  finally { await t.db.exec('reset role'); }
});

test('a seed number outside the library is refused', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  const ca = await code(t, a);
  assert.equal((await open(t, b, ca, 0)).linked, false);
  assert.equal((await open(t, b, ca, 5000)).linked, false);
});
