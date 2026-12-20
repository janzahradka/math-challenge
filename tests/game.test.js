// Spuštění: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAME, LEVELS } from '../js/config.js';
import { generateProblem, evaluate, formatProblem } from '../js/generator.js';
import { Round, starsFor } from '../js/game.js';

test('příklady všech levelů dodržují rozsahy', () => {
  for (const level of LEVELS) {
    for (let i = 0; i < 2000; i++) {
      const p = generateProblem(level);
      assert.ok(p.value >= level.result.min && p.value <= level.result.max, `${level.id}: ${p.text} = ${p.value}`);
      assert.equal(p.answer, String(p.value));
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
  r.problem = { text: 'x', value: 10, answer: '10' };
  assert.equal(r.press('1'), 'typing');
  assert.equal(r.press('5'), 'wrong');
  assert.equal(r.input, '');
  assert.equal(r.mistakes, 1);
  assert.equal(r.remainingMs, 70000 - 3000);
  assert.equal(r.press('1'), 'typing');
  assert.equal(r.press('0'), 'correct');
  assert.equal(r.solved, 1);
});

test('celé kolo: hvězdy a vypršení času', () => {
  const r = new Round(LEVELS[0], GAME, 10);
  for (let i = 0; i < 10; i++) {
    r.tick(2500);
    for (const ch of r.problem.answer) r.press(ch);
  }
  const res = r.result();
  assert.ok(res.complete);
  assert.equal(res.stars, 3);
  assert.equal(Math.round(res.avgSeconds * 10) / 10, 2.5);

  const t = new Round(LEVELS[0], GAME, 10);
  assert.equal(t.tick(70001), true);
  assert.equal(t.result().stars, 0);
});
