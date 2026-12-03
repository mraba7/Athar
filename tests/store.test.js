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
test('unknown stored viz falls back to tree; no people in phase 1', () => {
  const st = mem(); st.setItem('athar.viz', 'rocket');
  assert.equal(createStore(st).viz(), 'tree'); assert.deepEqual(createStore(st).people(), []);
});
