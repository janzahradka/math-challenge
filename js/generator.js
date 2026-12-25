// Skládání příkladů podle definice levelu (viz js/config.js).
//
// Každý příklad je objekt:
//   text     zadání bez rovnítka, např. „−1 − (−8)“
//   join     co stojí mezi zadáním a odpovědí (obvykle „=“)
//   unit     jednotka za odpovědí (např. „ft“), může být prázdná
//   answers  všechny přijatelné odpovědi jako řetězce, které se ťukají
//   note     volitelná poznámka po správné odpovědi (např. přesná hodnota)

const SYMBOL = { '+': '+', '-': '−', '*': '×', '/': '÷' };

function randInt(min, max, rnd) {
  return min + Math.floor(rnd() * (max - min + 1));
}
const pick = (arr, rnd) => arr[randInt(0, arr.length - 1, rnd)];
const fmtNum = (n) => (n < 0 ? `−${-n}` : String(n));

// Vyhodnocení se standardní předností násobení a dělení.
// Vrací null, když dělení nevychází beze zbytku nebo se dělí nulou.
export function evaluate(numbers, ops) {
  const nums = [numbers[0]];
  const addOps = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const b = numbers[i + 1];
    if (op === '*') {
      nums[nums.length - 1] *= b;
    } else if (op === '/') {
      const a = nums[nums.length - 1];
      if (b === 0 || a % b !== 0) return null;
      nums[nums.length - 1] = a / b;
    } else {
      addOps.push(op);
      nums.push(b);
    }
  }
  let result = nums[0];
  for (let i = 0; i < addOps.length; i++) {
    result = addOps[i] === '+' ? result + nums[i + 1] : result - nums[i + 1];
  }
  return result;
}

// Záporné číslo uprostřed příkladu jde do závorky: „−1 − (−8)“.
export function formatProblem(numbers, ops) {
  let text = fmtNum(numbers[0]);
  for (let i = 0; i < ops.length; i++) {
    const n = numbers[i + 1];
    text += ` ${SYMBOL[ops[i]]} ${n < 0 ? `(${fmtNum(n)})` : fmtNum(n)}`;
  }
  return text;
}

const simple = (text, value, extra = {}) => ({ text, join: '=', unit: '', answers: [String(value)], ...extra });

// ---------- typy úloh ----------

// Aritmetika. Level má buď přímo {terms, operators, operand, result},
// nebo seznam variant, z nichž se losuje:
//   variants: [{ ops: [['*'], ['+','-']], operands: [{min,max}, ...], result: {min,max} }]
// ops[i] = povolené operace na i-té pozici, operands[i] = rozsah i-tého čísla.
function arithmeticVariant(level, rnd) {
  if (level.variants) {
    const v = pick(level.variants, rnd);
    return { ops: v.ops, operands: v.operands, result: v.result ?? level.result };
  }
  const n = level.terms;
  return {
    ops: Array.from({ length: n - 1 }, () => level.operators),
    operands: Array.from({ length: n }, () => level.operand),
    result: level.result,
  };
}

function arithmetic(level, rnd) {
  const v = arithmeticVariant(level, rnd);
  const numbers = v.operands.map((r) => randInt(r.min, r.max, rnd));
  const ops = v.ops.map((choices) => pick(choices, rnd));
  const value = evaluate(numbers, ops);
  if (value === null || value < v.result.min || value > v.result.max) return null;
  return simple(formatProblem(numbers, ops), value);
}

// Druhé mocniny a odmocniny z druhých mocnin: „13²“, „√361“.
function powers(level, rnd) {
  const base = randInt(level.base.min, level.base.max, rnd);
  return pick(level.kinds, rnd) === 'root'
    ? simple(`√${base * base}`, base)
    : simple(`${base}²`, base * base);
}

// Čas v hodinách a minutách: „1:13 + 76 min = 2:29“.
const fmtTime = (total) => `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
// Náhodná hodnota z rozsahu {min, max, step?} (step dělí od min).
const stepped = (r, rnd) => {
  const step = r.step ?? 1;
  return r.min + randInt(0, Math.floor((r.max - r.min) / step), rnd) * step;
};
function time(level, rnd) {
  const start = stepped(level.start, rnd);
  const minutes = stepped(level.minutes, rnd);
  const op = pick(level.operators, rnd);
  const total = op === '+' ? start + minutes : start - minutes;
  if (total < level.result.min || total > level.result.max) return null;
  // Přednostně příklady, které přetečou přes celou hodinu.
  const crosses = Math.floor(start / 60) !== Math.floor(total / 60);
  if (!crosses && rnd() < (level.crossHourShare ?? 0)) return null;
  // Naopak u lehkých levelů přechod přes hodinu jen občas.
  if (crosses && rnd() < (level.avoidCrossShare ?? 0)) return null;
  return simple(`${fmtTime(start)} ${SYMBOL[op]} ${minutes} min`, fmtTime(total));
}

// Protiběžná dráha: 13 → 31, 22 → 04, 18 → 36 (00 se nepoužívá).
function runway(level, rnd) {
  const rwy = randInt(1, 36, rnd);
  const opposite = ((rwy + 17) % 36) + 1;
  const two = (n) => String(n).padStart(2, '0');
  return { text: `RWY ${two(rwy)}`, join: '→', unit: '', answers: [two(opposite)] };
}

// Stopy ↔ metry podle přibližného poměru (1000 ft ≈ 300 m) s pevnou tolerancí.
// directions: ['toMeters'] / ['toFeet'] / obojí (výchozí).
function feetMeters(level, rnd) {
  const dirs = level.directions ?? ['toMeters', 'toFeet'];
  const toMeters = pick(dirs, rnd) === 'toMeters';
  const src = toMeters ? level.feet : level.meters;
  const steps = Math.floor((src.max - src.min) / src.step);
  const value = src.min + randInt(0, steps, rnd) * src.step;
  // Zaokrouhlit plovoucí chybu (150 / 0,3 = 500,0000000001).
  const exact = Math.round((toMeters ? value * level.metersPerFoot : value / level.metersPerFoot) * 1e6) / 1e6;
  const tol = toMeters ? level.toleranceMeters : level.toleranceFeet;
  const answers = [];
  for (let a = Math.max(1, Math.ceil(exact - tol)); a <= Math.floor(exact + tol); a++) answers.push(String(a));
  const unit = toMeters ? 'm' : 'ft';
  return {
    text: `${value} ${toMeters ? 'ft' : 'm'}`,
    join: '≈',
    unit,
    answers,
    reveal: String(Math.round(exact)),
    note: `≈ ${Math.round(exact)} ${unit}`,
  };
}

const TYPES = { arithmetic, powers, time, runway, feetMeters };

export function generateProblem(level, rnd = Math.random, avoidText = null) {
  const make = TYPES[level.type ?? 'arithmetic'];
  if (!make) throw new Error(`Neznámý typ levelu: ${level.type}`);
  for (let attempt = 0; attempt < 10000; attempt++) {
    const p = make(level, rnd);
    if (p && p.text !== avoidText) return p;
  }
  throw new Error(`Level ${level.id}: nepodařilo se složit příklad, zkontroluj rozsahy.`);
}
