// Herní logika bez DOM: kolo, vyhodnocení stisků, čas a hvězdy.
// Čas se předává zvenku (ms), aby šla logika testovat.

import { generateProblem } from './generator.js';

export function starsFor(avgSeconds, rules) {
  for (const rule of rules) {
    if (avgSeconds <= rule.maxAvgSeconds) return rule.stars;
  }
  return 0;
}

// Pořadí pro drill: `repeats` náhodných permutací n příkladů za sebou,
// na švu dvou permutací se nesmí opakovat stejný příklad.
// Např. A B C D | B D C A | C A D B.
export function drillOrder(n, repeats, rnd = Math.random) {
  const shuffle = () => {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const order = [];
  for (let r = 0; r < repeats; r++) {
    let block = shuffle();
    for (let t = 0; n > 1 && block[0] === order[order.length - 1] && t < 100; t++) block = shuffle();
    if (n > 1 && block[0] === order[order.length - 1]) block.push(block.shift());
    order.push(...block);
  }
  return order;
}

// Drill: několik různých příkladů, každý se v kole několikrát zopakuje.
function drillQueue(level, drill, rnd) {
  const unique = [];
  for (let t = 0; unique.length < drill.unique && t < 1000; t++) {
    const p = generateProblem(level, rnd);
    if (!unique.some((u) => u.text === p.text)) unique.push(p);
  }
  return drillOrder(unique.length, drill.repeats, rnd).map((i) => unique[i]);
}

export class Round {
  // options.drill = { unique, repeats } → délka kola = unique × repeats
  constructor(level, game, length, rnd = Math.random, options = {}) {
    this.level = level;
    this.game = game;
    this.queue = options.drill ? drillQueue(level, options.drill, rnd) : null;
    this.drill = !!this.queue;
    if (this.queue) length = this.queue.length;
    this.length = length;
    this.rnd = rnd;
    this.limitMs = length * (level.secondsPerQuestion ?? game.secondsPerQuestion) * 1000;
    this.penaltyMs = 0;
    this.elapsedMs = 0; // čistý čas hraní (bez pauz)
    this.mistakes = 0;
    this.solved = 0;
    this.input = '';
    this.lastWrongAt = -Infinity; // čas posledního stisku patřícího k chybě
    this.skipped = 0; // kolikrát hráč stiskl „Nevím“
    this.revealing = false; // právě se ukazuje správná odpověď
    this.finished = false;
    this.timedOut = false;
    this.problem = this.queue ? this.queue[0] : generateProblem(level, rnd);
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
    if (this.finished || this.revealing) return 'ignored';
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
    return this.nextProblem();
  }

  nextProblem() {
    this.input = '';
    this.solved += 1;
    if (this.solved >= this.length) {
      this.finished = true;
      return 'finished';
    }
    this.problem = this.queue
      ? this.queue[this.solved]
      : generateProblem(this.level, this.rnd, this.problem.text);
    return 'correct';
  }

  // „Nevím“: strhne penalizaci a vrátí správnou odpověď k zobrazení.
  // Příklad se pak uzavře voláním advance() (po zobrazení odpovědi).
  skip() {
    if (this.finished || this.revealing) return null;
    this.skipped += 1;
    this.penaltyMs += this.game.skipPenaltySeconds * 1000;
    this.input = '';
    this.revealing = true;
    this.revealStartMs = this.elapsedMs;
    return this.problem.reveal ?? this.problem.answers[0];
  }

  // Po zobrazení odpovědi: další příklad (nebo konec, pokud penalizace
  // vyčerpala čas). Vrací 'correct' | 'finished' | 'timeout'.
  // Zkrátí-li hráč zobrazení („Dál“), zbytek do revealSeconds se strhne
  // jako penalizace — „Nevím“ tak stojí vždy celých revealSeconds.
  advance() {
    if (!this.revealing) return 'ignored';
    this.revealing = false;
    if (!this.game.revealPausesClock) {
      const watched = this.elapsedMs - this.revealStartMs;
      this.penaltyMs += Math.max(0, this.game.revealSeconds * 1000 - watched);
    }
    if (this.remainingMs <= 0) {
      this.finished = true;
      this.timedOut = true;
      return 'timeout';
    }
    return this.nextProblem();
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
      skipped: this.skipped,
      usedSeconds,
      remainingSeconds: this.remainingMs / 1000,
      avgSeconds,
      stars: complete ? starsFor(avgSeconds, this.game.stars) : 0,
    };
  }
}
