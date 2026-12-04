import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb } from './helpers/db.js';

const code = async (t, uid) => (await t.as(uid, 'select public.my_code() as c'))[0].c;
const one = async (t, uid, sql, p) => Object.values((await t.as(uid, sql, p))[0])[0];
const reach = (t, uid, seed) => one(t, uid, 'select public.seed_reach($1)', [seed]);

test('a seed\'s reach counts people once a day, and anyone may read it', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  await t.as(a, "select public.set_place('sa', 'جدة')");
  await t.as(b, "select public.set_place('ID', 'جاكرتا')");
  for (let k = 0; k < 3; k++) await t.as(a, 'select public.log_act(5, 1)');
  await t.as(b, 'select public.log_act(5, 1)');
  await t.as(b, 'select public.log_act(5, 2)');
  const r = await reach(t, null, 5);
  assert.deepEqual([r.acted, r.sent, r.countries], [2, 1, 2]);
  assert.deepEqual([...r.flags].sort(), ['ID', 'SA']);
  assert.equal(r.last, null, 'no city before ten people acted');
  assert.deepEqual((await reach(t, null, 6)).flags, []);
});

test('the latest city shows only once ten people acted', async () => {
  const t = await freshDb();
  for (let k = 0; k < 10; k++) {
    const u = await t.person();
    await t.as(u, "select public.set_place('SA', $1)", [k === 9 ? 'تبوك' : 'الرياض']);
    await t.as(u, 'select public.log_act(9, 1)');
  }
  assert.equal((await reach(t, null, 9)).last.city, 'تبوك');
});

test('signed-out callers cannot log acts, and nobody reads the tables directly', async () => {
  const t = await freshDb(), a = await t.person();
  await assert.rejects(t.as(null, 'select public.log_act(1, 1)'));
  await t.db.query('set role authenticated');
  await assert.rejects(t.db.query('select * from public.acts'));
  await assert.rejects(t.db.query('select * from public.push_subs'));
  await assert.rejects(t.db.query('select public.due_pushes()'));
  await t.db.query('reset role');
  assert.equal(await one(t, a, 'select public.log_act(1, 3)'), false);
});

test('the tree carries each person\'s city; a name only when they chose one', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  const ca = await code(t, a);
  await t.as(b, "select public.set_place('SA', 'المدينة المنورة')");
  await t.as(b, 'select public.open_seed($1, 3)', [ca]);
  const [row] = await t.as(a, 'select * from public.my_tree()');
  assert.deepEqual([row.name, row.city], [null, 'المدينة المنورة']);
});

test('reminders are sent once when due, and only to people with a phone on file', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  await t.as(a, "select public.save_push('https://push.example/a', 'k', 's')");
  assert.equal(await one(t, a, "select public.remind(29, now() + interval '3 days')"), false, 'too far ahead');
  await t.as(a, 'select public.remind(29, now())');
  await t.as(b, 'select public.remind(29, now())');
  const due = await t.as(null, 'select * from public.due_pushes()');
  assert.deepEqual(due.map(d => [d.endpoint, d.kind, d.seed]), [['https://push.example/a', 'remind', 29]]);
  assert.equal((await t.as(null, 'select * from public.due_pushes()')).length, 0);
});

test('a new leaf is announced once, never what the page already showed, at most every six hours', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person(), c = await t.person();
  const ca = await code(t, a);
  await t.as(a, "select public.save_push('https://push.example/a', 'k', 's')");
  await t.as(b, 'select public.open_seed($1, 4)', [ca]);
  assert.equal((await t.as(null, 'select * from public.due_pushes()')).length, 0, 'a bud is not a leaf');
  await t.as(b, 'select public.mark_seed(4, 1)');
  const [g] = await t.as(null, 'select * from public.due_pushes()');
  assert.deepEqual([g.kind, g.leaves], ['grow', 1]);
  await t.as(c, 'select public.open_seed($1, 5)', [ca]);
  await t.as(c, 'select public.mark_seed(5, 1)');
  assert.equal((await t.as(null, 'select * from public.due_pushes()')).length, 0, 'six hours not passed');
  await t.as(null, "update public.profiles set grown_at = now() - interval '7 hours'");
  await t.as(a, 'select public.seen_leaves(2)');
  assert.equal((await t.as(null, 'select * from public.due_pushes()')).length, 0, 'already seen on the page');
});

test('the trial number: people who acted per sender, for the owner only', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person(), c = await t.person();
  const ca = (await t.as(a, 'select public.my_code() as c'))[0].c;
  for (const u of [b, c]) { await t.as(u, 'select public.open_seed($1, 2)', [ca]); }
  await t.as(b, 'select public.mark_seed(2, 1)');
  const m = (await t.as(null, 'select public.launch_metrics() as m'))[0].m;
  assert.deepEqual([m.senders, m.opened, m.acted, Number(m.spread)], [1, 2, 1, 1]);
  await t.db.query('set role authenticated');
  await assert.rejects(t.db.query('select public.launch_metrics()'));
  await t.db.query('reset role');
});
