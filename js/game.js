// Herní logika bez DOM: kolo, vyhodnocení stisků, čas a hvězdy.
// Čas se předává zvenku (ms), aby šla logika testovat.

import { generateProblem } from './generator.js';

export function starsFor(avgSeconds, rules) {
  for (const rule of rules) {
    if (avgSeconds <= rule.maxAvgSeconds) return rule.stars;
  }
  return 0;
}

export class Round {
  constructor(level, game, length, rnd = Math.random) {
    this.level = level;
    this.game = game;
    this.length = length;
    this.rnd = rnd;
    this.limitMs = length * (level.secondsPerQuestion ?? game.secondsPerQuestion) * 1000;
    this.penaltyMs = 0;
    this.elapsedMs = 0; // čistý čas hraní (bez pauz)
    this.mistakes = 0;
    this.solved = 0;
    this.input = '';
    this.lastWrongAt = -Infinity; // čas posledního stisku patřícího k chybě
    this.finished = false;
    this.timedOut = false;
    this.problem = generateProblem(level, rnd);
  }

  inDeadband(nowMs) {
    return nowMs - this.lastWrongAt < this.game.wrongDeadbandSeconds * 1000;
  }

  get remainingMs() {
    return Math.max(0, this.limitMs - this.elapsedMs - this.penaltyMs);
  }

  // Přičte uplynulý čas; vrací true, když právě vypršel.
  tick(deltaMs) {
    if (this.finished) return false;
    this.elapsedMs += deltaMs;
    if (this.remainingMs <= 0) {
      this.finished = true;
      this.timedOut = true;
      return true;
    }
    return false;
  }

  // Zpracuje stisk klávesy ('0'–'9', '-', '.', ':').
  // Stisk je v pořádku, dokud je vstup začátkem některé přijatelné odpovědi.
  // nowMs = čas stisku (ms); po chybě se stisky v mrtvém pásmu ignorují
  // a každý takový stisk pásmo prodlouží.
  // Vrací 'typing' | 'correct' | 'wrong' | 'finished' | 'timeout' | 'ignored' | 'deadband'.
  press(key, nowMs = 0) {
    if (this.finished) return 'ignored';
    if (nowMs - this.lastWrongAt < this.game.wrongDeadbandSeconds * 1000) {
      this.lastWrongAt = nowMs;
      return 'deadband';
    }
    const next = this.input + key;
    const { answers } = this.problem;
    if (!answers.some((a) => a.startsWith(next))) {
      this.input = '';
      this.lastWrongAt = nowMs;
      this.mistakes += 1;
      this.penaltyMs += this.game.wrongPenaltySeconds * 1000;
      if (this.remainingMs <= 0) {
        this.finished = true;
        this.timedOut = true;
        return 'timeout';
      }
      return 'wrong';
    }
    if (!answers.includes(next)) {
      this.input = next;
      return 'typing';
    }
    this.input = '';
    this.solved += 1;
    if (this.solved >= this.length) {
      this.finished = true;
      return 'finished';
    }
    this.problem = generateProblem(this.level, this.rnd, this.problem.text);
    return 'correct';
  }

  result() {
    const usedSeconds = (this.limitMs - this.remainingMs) / 1000;
    const avgSeconds = this.solved ? usedSeconds / this.solved : Infinity;
    const complete = !this.timedOut && this.solved >= this.length;
    return {
      complete,
      solved: this.solved,
      length: this.length,
      mistakes: this.mistakes,
      usedSeconds,
      remainingSeconds: this.remainingMs / 1000,
      avgSeconds,
      stars: complete ? starsFor(avgSeconds, this.game.stars) : 0,
    };
  }
}
