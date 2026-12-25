import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExport, countEntries, mergeHistory, parseImport } from '../js/transfer.js';

const MODES = [{ levelId: 'a', key: 10 }, { levelId: 'a', key: 'drill' }, { levelId: 'b', key: 10 }];
const e = (t, stars, usedSeconds, complete = true) =>
  ({ t, complete, stars, usedSeconds, avgSeconds: usedSeconds / 10, mistakes: 0, skipped: 0 });
const send = (store) => parseImport(buildExport(store, MODES), MODES).history;

test('přenos: sloučení bez zdvojení, nové nejlepší, store beze změny', () => {
  const phone = { history: { a: { 10: [e(1, 2, 40), e(3, 3, 25)], drill: [e(4, 1, 90)] } } };
  const pc = { history: { a: { 10: [e(1, 2, 40), e(2, 2, 35)] } } };
  const m = mergeHistory(pc, send(phone), MODES);
  assert.deepEqual([m.total, m.added, m.duplicates, m.tooOld, m.removed], [3, 2, 1, 0, 0]);
  assert.deepEqual(m.history.a[10].map((x) => x.t), [1, 2, 3]);
  assert.deepEqual(m.improved.map((i) => i.key), [10, 'drill']);
  assert.equal(pc.history.a[10].length, 2);
  const again = mergeHistory(m, send(phone), MODES);
  assert.deepEqual([again.added, again.duplicates, again.improved.length], [0, 3, 0]);
  // Opačným směrem vyjde totéž.
  assert.deepEqual(mergeHistory(phone, send(pc), MODES).history, m.history);
});

test('přenos: „dřívější nejlepší“ bez data se nezdvojí a zůstane první', () => {
  const legacy = { ...e(null, 3, 20), legacy: true, mistakes: null, skipped: null };
  const store = { history: { a: { 10: [legacy, e(5, 1, 60)] } } };
  const m = mergeHistory({ history: { a: { 10: [e(2, 1, 65)] } } }, send(store), MODES);
  assert.deepEqual(m.history.a[10].map((x) => x.t), [null, 2, 5]);
  assert.equal(mergeHistory(m, send(store), MODES).added, 0);
});

test('přenos: limit 100 zachová nejlepší kolo, i když je nejstarší', () => {
  const old = { history: { a: { 10: [e(1, 3, 15), ...Array.from({ length: 59 }, (_, i) => e(2 + i, 1, 60))] } } };
  const now = { history: { a: { 10: Array.from({ length: 80 }, (_, i) => e(1000 + i, 1, 60)) } } };
  const m = mergeHistory(now, send(old), MODES);
  assert.equal(m.history.a[10].length, 100);
  assert.equal(m.history.a[10][0].t, 1);
  assert.deepEqual([m.added, m.tooOld, m.removed], [20, 40, 0]);
  assert.equal(mergeHistory(m, send(old), MODES).added, 0);
  assert.equal(mergeHistory(old, send(now), MODES).removed, 40);
});

test('přenos: cizí, novější a poškozený soubor', () => {
  for (const bad of ['', 'ahoj', 'null', '[]', '{}', '{"app":"math-challenge","format":1}']) {
    assert.throws(() => parseImport(bad, MODES), /foreign/);
  }
  assert.throws(() => parseImport('{"app":"math-challenge","format":2,"history":{}}', MODES), /newer/);
  const evil = [e(1, 1, 50), { ...e(2, 1, 50), mistakes: '<img onerror=x>' }, { ...e(3, 1, 50), stars: 99 }, null, { ...e('4', 1, 50) }];
  const p = parseImport(`\uFEFF${JSON.stringify({ app: 'math-challenge', format: 1, history: { a: { 10: evil }, neznamy: { 10: [e(1, 3, 1)] } } })}`, MODES);
  assert.equal(p.exported, null);
  assert.deepEqual(Object.keys(p.history), ['a']);
  assert.deepEqual(p.history.a[10].map((x) => x.t), [1]);
  assert.equal(countEntries(p, MODES), 1);
});
