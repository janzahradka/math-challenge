// Spuštění: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAME, LEVELS } from '../js/config.js';
import { generateProblem, evaluate, formatProblem } from '../js/generator.js';
import { Round, starsFor, drillOrder } from '../js/game.js';

test('příklady všech levelů dodržují rozsahy', () => {
  for (const level of LEVELS) {
    for (let i = 0; i < 2000; i++) {
      const p = generateProblem(level);
      assert.ok(p.answers.length > 0, `${level.id}: ${p.text}`);
      if (level.result && (level.type ?? 'arithmetic') === 'arithmetic') {
        const v = Number(p.answers[0]);
        assert.ok(Number.isInteger(v) && v >= level.result.min && v <= level.result.max, `${level.id}: ${p.text} = ${v}`);
      }
    }
  }
});

test('vyhodnocení a zápis', () => {
  assert.equal(evaluate([6, 8, 2], ['-', '+']), 0);
  assert.equal(evaluate([2, 3, 4], ['+', '*']), 14);
  assert.equal(evaluate([7, 2], ['/']), null);
  assert.equal(formatProblem([-1, -8], ['-']), '−1 − (−8)');
});

test('hvězdy podle průměru', () => {
  assert.equal(starsFor(2.9, GAME.stars), 3);
  assert.equal(starsFor(3, GAME.stars), 3);
  assert.equal(starsFor(4.5, GAME.stars), 2);
  assert.equal(starsFor(6.9, GAME.stars), 1);
});

test('prefixové vyhodnocení a penalizace', () => {
  const r = new Round(LEVELS[0], GAME, 10);
  r.problem = { text: 'x', answers: ['10'] };
  assert.equal(r.press('1', 0), 'typing');
  assert.equal(r.press('5', 100), 'wrong');
  assert.equal(r.input, '');
  assert.equal(r.mistakes, 1);
  assert.equal(r.remainingMs, 70000 - 3000);
  assert.equal(r.press('1', 2000), 'typing');
  assert.equal(r.press('0', 2100), 'correct');
  assert.equal(r.solved, 1);
});

test('celé kolo: hvězdy a vypršení času', () => {
  const r = new Round(LEVELS[0], GAME, 10);
  for (let i = 0; i < 10; i++) {
    r.tick(2500);
    for (const ch of r.problem.answers[0]) r.press(ch);
  }
  const res = r.result();
  assert.ok(res.complete);
  assert.equal(res.stars, 3);
  assert.equal(Math.round(res.avgSeconds * 10) / 10, 2.5);

  const t = new Round(LEVELS[0], GAME, 10);
  assert.equal(t.tick(70001), true);
  assert.equal(t.result().stars, 0);
});

const byId = (id) => LEVELS.find((l) => l.id === id);
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test('protiběžná dráha', () => {
  const lvl = byId('runway');
  const check = (rwy, opp) => {
    const p = generateProblem(lvl, seq([(rwy - 1) / 36 + 1e-9]));
    assert.equal(p.text, `RWY ${String(rwy).padStart(2, '0')}`);
    assert.deepEqual(p.answers, [opp]);
  };
  check(18, '36');
  check(36, '18');
  check(13, '31');
  check(22, '04');
  check(1, '19');
});

test('čas letu h:mm', () => {
  const lvl = byId('flight-time');
  for (let i = 0; i < 2000; i++) {
    const p = generateProblem(lvl);
    assert.match(p.answers[0], /^\d:[0-5]\d$/, p.text);
    const [h, m] = p.text.split(' ')[0].split(':').map(Number);
    const min = Number(p.text.split(' ')[2]);
    const total = p.text.includes('+') ? h * 60 + m + min : h * 60 + m - min;
    const [ah, am] = p.answers[0].split(':').map(Number);
    assert.equal(ah * 60 + am, total, p.text);
  }
});

test('stopy a metry s tolerancí', () => {
  const lvl = byId('feet-meters');
  for (let i = 0; i < 2000; i++) {
    const p = generateProblem(lvl);
    const value = Number(p.text.split(' ')[0]);
    // Dvojice po 500 ft: odpověď je přesná hodnota podle poměru 0,3.
    if (p.text.endsWith('ft')) {
      assert.equal(value % 500, 0);
      assert.deepEqual(p.answers, [String(value * 3 / 10)]);
    } else {
      assert.equal(value % 150, 0);
      assert.deepEqual(p.answers, [String(value * 10 / 3)]);
    }
    // Žádná přijatelná odpověď není začátkem jiné (jinak by se příklad uzavřel předčasně).
    for (const a of p.answers) assert.ok(!p.answers.some((b) => b !== a && b.startsWith(a)), `${p.text}: ${a}`);
  }
});

test('mocniny a dělení beze zbytku', () => {
  for (let i = 0; i < 1000; i++) {
    const p = generateProblem(byId('powers'));
    const v = Number(p.answers[0]);
    if (p.text.startsWith('√')) assert.equal(v * v, Number(p.text.slice(1)));
    else assert.equal(v, Number(p.text.slice(0, -1)) ** 2);
    assert.ok(Number(p.text.replace(/[√²]/g, '')) <= 1000);
  }
});

test('mrtvé pásmo po chybě: rychlé stisky = jedna chyba', () => {
  const r = new Round(LEVELS[0], GAME, 10);
  r.problem = { text: 'x', answers: ['11'] };
  assert.equal(r.press('-', 1000), 'wrong');
  assert.equal(r.press('1', 1200), 'deadband');
  assert.equal(r.press('1', 1500), 'deadband'); // pásmo se prodlužuje
  assert.equal(r.mistakes, 1);
  assert.equal(r.press('1', 2200), 'typing'); // po pauze už normálně
  assert.equal(r.press('1', 2350), 'correct');

  r.problem = { text: 'y', answers: ['09'] };
  assert.equal(r.press('1', 3000), 'wrong');
  assert.equal(r.press('9', 3150), 'deadband');
  assert.equal(r.mistakes, 2);
});

test('drill: každý příklad 3×, nikdy dvakrát po sobě', () => {
  for (let k = 0; k < 2000; k++) {
    const order = drillOrder(4, 3);
    assert.equal(order.length, 12);
    for (let i = 0; i < 4; i++) assert.equal(order.filter((x) => x === i).length, 3);
    for (let i = 1; i < 12; i++) assert.notEqual(order[i], order[i - 1], order.join(','));
  }
  const lvl = LEVELS.find((l) => l.id === 'runway');
  const r = new Round(lvl, GAME, 10, Math.random, { drill: lvl.drill });
  assert.equal(r.length, lvl.drill.unique * lvl.drill.repeats);
  assert.equal(new Set(r.queue.map((p) => p.text)).size, 4);
  for (let i = 0; i < r.length; i++) {
    assert.equal(r.problem, r.queue[i]);
    for (const ch of r.problem.answers[0]) r.press(ch, i * 10000);
  }
  assert.ok(r.result().complete);
});

test('drill u násobilky a mocnin: 4 různé příklady', () => {
  for (const id of ['times-table', 'powers', 'feet-meters']) {
    const lvl = LEVELS.find((l) => l.id === id);
    for (let k = 0; k < 200; k++) {
      const r = new Round(lvl, GAME, 10, Math.random, { drill: lvl.drill });
      assert.equal(r.length, lvl.drill.unique * lvl.drill.repeats);
      assert.equal(new Set(r.queue.map((p) => p.text)).size, 4);
    }
  }
});

test('Nevím: ukáže odpověď, strhne penalizaci, pak další příklad', () => {
  const r = new Round(LEVELS[0], GAME, 10);
  r.problem = { text: 'x', answers: ['7'] };
  assert.equal(r.skip(), '7');
  assert.equal(r.press('7', 0), 'ignored'); // během zobrazení se neťuká
  assert.equal(r.skip(), null);
  assert.equal(r.remainingMs, 70000 - GAME.skipPenaltySeconds * 1000);
  r.tick(3000); // 3 s kouká na odpověď, pak „Dál“
  assert.equal(r.advance(), 'correct');
  assert.equal(r.solved, 1);
  assert.equal(r.result().skipped, 1);
  // Zkrácení nic neušetří: celkem stojí celých revealSeconds.
  assert.equal(r.remainingMs, 70000 - GAME.skipPenaltySeconds * 1000 - GAME.revealSeconds * 1000);
  // Dokoukané zobrazení nic navíc nestrhne.
  r.skip(); r.tick(GAME.revealSeconds * 1000 + 500); const before = r.remainingMs;
  r.advance();
  assert.equal(r.remainingMs, before);

  const lvl = LEVELS.find((l) => l.id === 'feet-meters');
  const f = new Round(lvl, GAME, 10);
  const shown = f.skip();
  assert.ok(f.problem.answers.includes(shown), `${f.problem.text}: ${shown}`);
});

test('historie: přidání, limit, nejlepší, mazání a převod starých dat', async () => {
  const H = await import('../js/history.js');
  const store = { best: { 'level-1': { 10: { stars: 3, usedSeconds: 11.3 } }, runway: { drill: { stars: 2, usedSeconds: 96 } } } };
  H.migrateLegacyBest(store, (id, key) => (key === 'drill' ? 24 : Number(key)));
  assert.equal(store.best, undefined);
  const legacy = H.entriesFor(store, 'level-1', '10');
  assert.equal(legacy.length, 1);
  assert.ok(legacy[0].legacy && Math.abs(legacy[0].avgSeconds - 1.13) < 1e-9);
  assert.equal(H.entriesFor(store, 'runway', 'drill')[0].avgSeconds, 4);

  H.addEntry(store, 'level-1', 10, { complete: true, stars: 3, usedSeconds: 20 });
  H.addEntry(store, 'level-1', 10, { complete: false, stars: 0, usedSeconds: 70 });
  assert.equal(H.bestOf(H.entriesFor(store, 'level-1', 10)).usedSeconds, 11.3);
  H.removeEntry(store, 'level-1', 10, 0); // smazat „dřívější nejlepší“
  assert.equal(H.bestOf(H.entriesFor(store, 'level-1', 10)).usedSeconds, 20);
  H.removeEntry(store, 'level-1', 10, 0);
  assert.equal(H.bestOf(H.entriesFor(store, 'level-1', 10)), null); // nedokončené se nepočítá

  for (let i = 0; i < H.HISTORY_LIMIT + 5; i++) H.addEntry(store, 'x', 10, { complete: true, stars: 1, usedSeconds: i });
  const list = H.entriesFor(store, 'x', 10);
  assert.equal(list.length, H.HISTORY_LIMIT);
  assert.equal(list[0].usedSeconds, 0); // nejlepší zůstává, i když je nejstarší
  assert.equal(list[1].usedSeconds, 6); // ostatní nejstarší vypadly
});

test('převody jedním směrem a lehčí časy letu', () => {
  for (let i = 0; i < 500; i++) {
    const m = generateProblem(byId('meters-to-feet'));
    assert.ok(m.text.endsWith(' m') && m.unit === 'ft', m.text);
    const f = generateProblem(byId('feet-to-meters'));
    assert.ok(f.text.endsWith(' ft') && f.unit === 'm', f.text);

    const e = generateProblem(byId('flight-time-easy'));
    const [, h, mm, mins] = e.text.match(/^(\d+):(\d\d) \+ (\d+) min$/);
    assert.equal(Number(mm) % 5, 0, e.text);
    assert.equal(Number(mins) % 5, 0, e.text);
    assert.ok(Number(mins) <= 60);
    const total = Number(h) * 60 + Number(mm) + Number(mins);
    assert.equal(e.answers[0], `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`);

    const s = generateProblem(byId('flight-time-medium'));
    const mm2 = s.text.match(/(\d+) min$/);
    assert.ok(Number(mm2[1]) < 60, s.text);
  }
});
