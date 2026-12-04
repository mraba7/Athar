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

test('daily reminders: my coming rows are replaced each visit, sent once in my language, late ones dropped', async () => {
  const t = await freshDb(), a = await t.person();
  await t.as(a, "select public.save_push('https://push.example/a', 'k', 's')");
  const items = JSON.stringify([
    { at: new Date(Date.now() + 36e5).toISOString(), seed: 9, slot: 'sleep' },
    { at: new Date(Date.now() + 864e5 * 20).toISOString(), seed: 3, slot: 'fajr' },   // too far ahead
    { at: new Date(Date.now() + 72e5).toISOString(), seed: 2, slot: 'noon' },           // unknown slot
  ]);
  assert.equal(await one(t, a, 'select public.set_daily($1::jsonb, $2)', [items, 'en']), 1);
  assert.equal(await one(t, a, 'select public.set_daily($1::jsonb, $2)', [items, 'en']), 1, 'replaced, not added');
  await t.db.query("update public.daily_reminders set due_at = now() - interval '1 minute'");
  const due = await t.as(null, 'select * from public.due_pushes()');
  assert.deepEqual(due.map(d => [d.kind, d.seed, d.lang, d.slot]), [['daily', 9, 'en', 'sleep']]);
  assert.equal((await t.as(null, 'select * from public.due_pushes()')).length, 0, 'sent once');
  await t.as(a, 'select public.set_daily($1::jsonb, $2)', [items, 'ar']);
  await t.db.query("update public.daily_reminders set due_at = now() - interval '3 hours' where sent_at is null");
  assert.equal((await t.as(null, 'select * from public.due_pushes()')).length, 0, 'too late: dropped');
  assert.equal(await one(t, a, "select public.set_daily('[]'::jsonb, 'ar')"), 0, 'an empty list turns them off');
});

test('saved seeds are kept with my account: cleaned, deduplicated, in order, mine only', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  assert.equal(await one(t, a, 'select public.set_saved($1::int[])', ['{5,9,5,0,1200,3}']), 3);
  assert.deepEqual(await one(t, a, 'select public.my_saved()'), [5, 9, 3]);
  assert.deepEqual(await one(t, b, 'select public.my_saved()'), []);
  await t.as(a, "select public.set_saved('{}'::int[])");
  assert.deepEqual(await one(t, a, 'select public.my_saved()'), []);
});

test('names: offensive words and odd characters are refused; ordinary names pass', async () => {
  const t = await freshDb(), a = await t.person();
  for (const ok of ['أبو خالد', 'زبير', 'كسبان', 'Sara M.', 'Ahmed_99', 'عبدالله']) {
    assert.equal(await one(t, a, 'select public.set_name($1)', [ok]), ok, ok);
  }
  for (const bad of ['شرموطة', 'أبو زب', 'fucker', 'www.site', 'x', '<b>hi</b>', 'كُسّ']) {
    await assert.rejects(() => t.as(a, 'select public.set_name($1)', [bad]), /name_refused/, bad);
  }
  assert.equal(await one(t, a, 'select public.set_name($1)', ['']), null, 'clearing the name is fine');
});

test('reports are kept (10 a day at most) and delete_me removes me everywhere', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  assert.equal(await one(t, a, 'select public.report($1, $2, $3)', [5, 'خطأ في التشكيل', 'ar']), true);
  assert.equal(await one(t, a, 'select public.report($1, $2, $3)', [5, 'x', 'ar']), false, 'too short');
  for (let k = 0; k < 9; k++) await t.as(a, 'select public.report($1, $2, $3)', [5, 'ملاحظة رقم ' + k, 'ar']);
  assert.equal(await one(t, a, 'select public.report($1, $2, $3)', [5, 'الحادية عشرة', 'ar']), false, 'ten a day');
  const code = await one(t, a, 'select public.my_code()');
  await t.as(b, 'select public.open_seed($1, 3)', [code]);
  assert.equal(await one(t, a, 'select public.delete_me()'), true);
  assert.equal((await t.db.query('select count(*)::int n from public.profiles where user_id = $1', [a])).rows[0].n, 0);
  assert.equal((await t.db.query('select count(*)::int n from public.reports where user_id is null')).rows[0].n, 10, 'reports stay, without who sent them');
});

test('adhkar reminders sit beside the seed reminders and go out as kind adhkar', async () => {
  const t = await freshDb(), a = await t.person();
  await t.as(a, "select public.save_push('https://push.example/a', 'k', 's')");
  const at = new Date(Date.now() + 36e5).toISOString();
  const seedItems = JSON.stringify([{ at, seed: 9, slot: 'sleep' }]);
  const adh = JSON.stringify([{ at, slot: 'bed' }, { at: new Date(Date.now() + 72e5).toISOString(), slot: 'morning' }, { at, slot: 'fajr' }, { at, slot: 'noon' }]);
  assert.equal(await one(t, a, 'select public.set_daily($1::jsonb, $2)', [seedItems, 'ar']), 1);
  assert.equal(await one(t, a, 'select public.set_adhkar($1::jsonb, $2)', [adh, 'ar']), 2, 'only adhkar slots');
  assert.equal(await one(t, a, 'select public.set_daily($1::jsonb, $2)', [seedItems, 'ar']), 1, 'seed reminders leave adhkar alone');
  await t.db.query("update public.daily_reminders set due_at = now() - interval '1 minute' where slot in ('sleep', 'bed')");
  const due = await t.as(null, 'select * from public.due_pushes()');
  assert.deepEqual(due.map(d => [d.kind, d.slot]).sort(), [['adhkar', 'bed'], ['daily', 'sleep']]);
  assert.equal(await one(t, a, "select public.set_adhkar('[]'::jsonb, 'ar')"), 0);
});

test('review fixes: push hosts, places, hidden deeds, day-only times, delete removes the sign-in', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person();
  assert.equal(await one(t, a, "select public.save_push('https://evil.example.com/x', 'k', 's')"), false);
  assert.equal(await one(t, a, "select public.save_push('https://fcm.googleapis.com/fcm/send/abc', 'k', 's')"), true);
  assert.equal(await one(t, a, "select public.save_push('https://web.push.apple.com/QX', 'k', 's')"), true);
  await t.as(a, "select public.set_place('SA', 'www.bad.com')");
  assert.deepEqual((await t.db.query('select cc, city from public.profiles where user_id = $1', [a])).rows[0], { cc: 'SA', city: null });
  await t.as(a, "select public.set_place('xx', 'المدينة المنورة')");
  assert.deepEqual((await t.db.query('select cc, city from public.profiles where user_id = $1', [a])).rows[0], { cc: null, city: 'المدينة المنورة' });
  const code = await one(t, a, 'select public.my_code()');
  await t.as(b, 'select public.open_seed($1, 20)', [code]);
  await t.as(b, 'select public.open_seed($1, 7)', [code]);
  assert.equal(await one(t, b, 'select public.mark_seed(20, 1)'), false, 'a hidden deed is not reported');
  assert.equal(await one(t, b, 'select public.mark_seed(7, 1)'), true);
  const tree = await t.as(a, 'select seed, stage, at from public.my_tree() order by seed');
  assert.deepEqual(tree.map(r => [r.seed, r.stage]), [[7, 1], [20, 0]]);
  assert.equal(new Date(tree[0].at).getUTCHours() + new Date(tree[0].at).getUTCMinutes(), 0, 'by the day only');
  assert.equal(await one(t, b, 'select public.mark_seed(20, 2)'), true, 'passing it on still counts');
  assert.equal(await one(t, b, 'select public.delete_me()'), true);
  assert.equal((await t.db.query('select count(*)::int n from auth.users where id = $1', [b])).rows[0].n, 0);
});

test('a recovery key moves my tree to another phone; wrong keys are limited', async () => {
  const t = await freshDb(), a = await t.person(), b = await t.person(), c = await t.person();
  const code = await one(t, a, 'select public.my_code()');
  await t.as(b, 'select public.open_seed($1, 7)', [code]);
  await t.as(b, 'select public.mark_seed(7, 1)');
  const key = await one(t, a, 'select public.recovery_key()');
  assert.match(key, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  for (let i = 0; i < 10; i++) assert.equal(await one(t, c, "select public.restore_me('AAAA-BBBB-CCCC')"), null);
  assert.equal(await one(t, c, 'select public.restore_me($1)', [key]), null, 'ten wrong tries a day');
  const d = await t.person();
  assert.equal(await one(t, d, 'select public.restore_me($1)', [key.toLowerCase()]), code);
  assert.equal(await one(t, d, 'select public.my_code()'), code);
  const tree = await t.as(d, 'select seed, stage from public.my_tree()');
  assert.deepEqual(tree.map(r => [r.seed, r.stage]), [[7, 1]]);
  assert.equal((await t.as(a, 'select * from public.my_tree()')).length, 0, 'the old phone no longer has it');
});
