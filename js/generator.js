// Skládání příkladů podle definice levelu (viz js/config.js).

const SYMBOL = { '+': '+', '-': '−', '*': '×', '/': '÷' };

function randInt(min, max, rnd) {
  return min + Math.floor(rnd() * (max - min + 1));
}

// Vyhodnocení se standardní přednostní násobení a dělení.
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

// Text příkladu, např. „-1 − (−8) =“. Záporné číslo uprostřed jde do závorky.
export function formatProblem(numbers, ops) {
  const fmt = (n) => (n < 0 ? `−${-n}` : String(n));
  let text = fmt(numbers[0]);
  for (let i = 0; i < ops.length; i++) {
    const n = numbers[i + 1];
    text += ` ${SYMBOL[ops[i]]} ${n < 0 ? `(${fmt(n)})` : fmt(n)}`;
  }
  return text;
}

// Řetězec, který má hráč naťukat (záporné s „-“ na začátku).
export function answerString(value) {
  return String(value);
}

export function generateProblem(level, rnd = Math.random, avoidText = null) {
  const { terms, operators, operand, result } = level;
  for (let attempt = 0; attempt < 5000; attempt++) {
    const numbers = [];
    const ops = [];
    for (let i = 0; i < terms; i++) {
      numbers.push(randInt(operand.min, operand.max, rnd));
      if (i > 0) ops.push(operators[randInt(0, operators.length - 1, rnd)]);
    }
    const value = evaluate(numbers, ops);
    if (value === null || value < result.min || value > result.max) continue;
    const text = formatProblem(numbers, ops);
    if (text === avoidText) continue;
    return { text, value, answer: answerString(value) };
  }
  throw new Error(`Level ${level.id}: nepodařilo se složit příklad, zkontroluj rozsahy.`);
}
