import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../web/src/store.js';
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; };
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('done-today persists for the day and resets the next day', () => {
  const st = mem(); let day = '2026-12-03';
  const a = createStore(st, () => day); a.markDone(4); a.markDone(4); a.markDone(9);
  assert.deepEqual([...createStore(st, () => day).doneToday()].sort(), [4, 9]);
  day = '2026-12-04'; assert.equal(createStore(st, () => day).doneToday().size, 0);
});
test('a pledge becomes due the next day and is asked once', () => {
  const st = mem(); let day = '2026-12-06';
  const s = createStore(st, () => day); s.pledge(26);
  assert.deepEqual(s.duePledges(), []);
  day = '2026-12-07'; const n = createStore(st, () => day);
  assert.deepEqual(n.duePledges(), [26]); n.answerPledge(26, true);
  assert.deepEqual(n.duePledges(), []); assert.ok(n.doneToday().has(26));
});
test('viz choice and intro flag persist; defaults are tree and false', () => {
  const st = mem(); const s = createStore(st);
  assert.equal(s.viz(), 'tree'); assert.equal(s.introSeen(), false);
  s.setViz('palm'); s.setIntroSeen();
  const n = createStore(st); assert.equal(n.viz(), 'palm'); assert.equal(n.introSeen(), true);
});
test('works for the session when storage throws', () => {
  const s = createStore(broken); s.markDone(1); s.setViz('wheat');
  assert.ok(s.doneToday().has(1)); assert.equal(s.viz(), 'wheat');
});
test('unknown stored viz falls back to tree; no people before the first tree arrives', () => {
  const st = mem(); st.setItem('athar.viz', 'rocket');
  assert.equal(createStore(st).viz(), 'tree'); assert.deepEqual(createStore(st).people(), []);
});

test('share code, name, received seeds and the saved tree persist', () => {
  const m = new Map(), storage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const s = createStore(storage);
  assert.equal(s.code(), ''); assert.equal(s.name(), ''); assert.deepEqual(s.received(), {}); assert.deepEqual(s.people(), []);
  s.setCode('m7k2pq'); s.setName('محمد'); s.setReceived(7, 0); s.setReceived(7, 2); s.setReceived(7, 1);
  s.setPeople([{ name: 'x', via: -1, ring: 1, seed: 0, stage: 'bud' }]);
  const again = createStore(storage);
  assert.equal(again.code(), 'm7k2pq'); assert.equal(again.name(), 'محمد');
  assert.deepEqual(again.received(), { 7: 2 }); assert.equal(again.people().length, 1);
});
