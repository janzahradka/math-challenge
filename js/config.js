// Všechna laditelná pravidla hry na jednom místě.
// Časy jsou v sekundách.

export const GAME = {
  // Volby délky kola (počet příkladů) a výchozí volba.
  // Jedna délka = výběr se v menu neukáže (2026-12-21: stačí 10).
  roundLengths: [10],
  defaultRoundLength: 10,

  // Časová dotace kola = počet příkladů × secondsPerQuestion.
  secondsPerQuestion: 7,

  // Kolik sekund strhne každá chybná odpověď.
  wrongPenaltySeconds: 3,

  // Po chybě se ignorují další stisky, dokud mezi nimi není pauza delší
  // než tahle mez. Rychle dopsané zbytky špatného čísla („-11“ místo „11“,
  // „19“ místo „09“) se tak počítají jako jedna chyba.
  wrongDeadbandSeconds: 0.6,

  // Tlačítko „Nevím“: správná odpověď se ukáže na revealSeconds („Dál“ to
  // zkrátí), příklad se pak počítá jako hotový. Časomíra mezitím běží dál
  // (revealPausesClock: false), takže cenou je čas strávený nad odpovědí;
  // skipPenaltySeconds je případná penalizace navíc. Zkrácení přes „Dál“
  // strhne zbývající sekundy, takže „Nevím“ stojí vždy revealSeconds
  // (2026-12-22: jinak šlo kolo „proklikat“ na 3 hvězdy).
  revealSeconds: 10,
  revealPausesClock: false,
  skipPenaltySeconds: 0,

  // Odpočet před startem kola (3, 2, 1).
  countdownSeconds: 3,

  // Hvězdy podle průměrného času na příklad po vyřešení celého kola.
  // Průměr = (dotace − zbývající čas) / počet příkladů, penalizace se tedy
  // započítávají. Bere se první pravidlo, jehož maxAvgSeconds průměr splní.
  stars: [
    { stars: 3, maxAvgSeconds: 3 },
    { stars: 2, maxAvgSeconds: 5 },
    { stars: 1, maxAvgSeconds: Infinity },
  ],

  // Jak dlouho svítí „Správně!“ / „Špatně!“ (jen vizuální, hra neběží pomaleji).
  feedbackSeconds: 1.2,
};

// Definice levelů v pořadí, v jakém se ukazují v menu.
// Generátor (js/generator.js) z nich skládá příklady.
//
// Společné:
//   id          trvalý klíč pro uložené výsledky — neměnit
//   name        název v menu
//   short       krátký název do záhlaví hry
//   example     vzorový příklad do menu
//   type        'arithmetic' (výchozí) | 'powers' | 'time' | 'runway' | 'feetMeters'
//   keys        volitelné přejmenování kláves, např. { '.': ':' }
//   secondsPerQuestion  volitelně jiná časová dotace než GAME.secondsPerQuestion
//   drill       volitelně { unique, repeats } — přidá v menu tlačítko Drill
//
// arithmetic, jednoduchý zápis:
//   terms       počet čísel v příkladu
//   operators   z čeho se losují operace: '+', '-', '*', '/'
//   operand     rozsah losovaných čísel {min, max}
//   result      povolený rozsah výsledku {min, max}
// arithmetic s variantami (losuje se jedna):
//   variants    [{ ops: [[operace na 1. pozici], ...], operands: [{min,max}, ...], result? }]
// Dělení se bere jen beze zbytku.
export const LEVELS = [
  {
    id: 'level-1',
    name: 'Sčítání a odčítání do 10',
    short: 'Do 10',
    example: '7 − 3 = ?',
    terms: 2,
    operators: ['+', '-'],
    operand: { min: 0, max: 10 },
    result: { min: 0, max: 10 },
  },
  {
    id: 'level-2',
    name: 'Sčítání a odčítání do 20',
    short: 'Do 20',
    example: '13 − 5 = ?',
    terms: 2,
    operators: ['+', '-'],
    operand: { min: 0, max: 20 },
    result: { min: 0, max: 20 },
  },
  {
    id: 'two-digit',
    name: 'Dvouciferná čísla',
    short: '2 cifry',
    example: '27 + 54 = ?',
    terms: 2,
    operators: ['+', '-'],
    operand: { min: 10, max: 99 },
    result: { min: 0, max: 198 },
  },
  {
    id: 'times-table',
    name: 'Násobilka a dělení',
    short: 'Násobilka',
    example: '96 ÷ 4 = ?',
    drill: { unique: 4, repeats: 6 },
    variants: [
      { ops: [['*']], operands: [{ min: 2, max: 10 }, { min: 2, max: 10 }] },
      { ops: [['/']], operands: [{ min: 4, max: 100 }, { min: 2, max: 9 }] },
    ],
    result: { min: 1, max: 100 },
  },
  {
    id: 'two-ops',
    name: 'Dvě operace',
    short: '2 operace',
    example: '48 ÷ 8 − 23 = ?',
    variants: [
      { ops: [['*'], ['+', '-']], operands: [{ min: 2, max: 12 }, { min: 2, max: 12 }, { min: 1, max: 50 }] },
      { ops: [['/'], ['+', '-']], operands: [{ min: 4, max: 100 }, { min: 2, max: 9 }, { min: 1, max: 50 }] },
      { ops: [['+', '-'], ['*']], operands: [{ min: 1, max: 50 }, { min: 2, max: 12 }, { min: 2, max: 12 }] },
      { ops: [['+', '-'], ['/']], operands: [{ min: 1, max: 50 }, { min: 4, max: 100 }, { min: 2, max: 9 }] },
    ],
    result: { min: -150, max: 200 },
  },
  {
    id: 'powers',
    name: 'Mocniny a odmocniny',
    short: 'x² a √',
    example: '13², √361',
    drill: { unique: 4, repeats: 6 },
    type: 'powers',
    base: { min: 2, max: 31 }, // 31² = 961, tedy do 1000
    kinds: ['square', 'root'],
  },
  // Čas letu ve třech obtížnostech (2026-12-25): lehký a střední jsou nové,
  // těžký je původní level (id 'flight-time' zůstává kvůli uloženým výsledkům).
  {
    id: 'flight-time-easy',
    name: 'Čas letu: lehký',
    short: 'Čas lehký',
    example: '1:20 + 15 min = ?',
    type: 'time',
    keys: { '.': ':' },
    start: { min: 0, max: 3 * 60 + 55, step: 5 }, // jen časy po 5 minutách
    minutes: { min: 5, max: 60, step: 5 }, // 5, 10 … 60 min
    operators: ['+'],
    result: { min: 0, max: 4 * 60 + 55 },
    crossHourShare: 0,
    avoidCrossShare: 0.5, // přes celou hodinu zhruba každý třetí příklad
  },
  {
    id: 'flight-time-medium',
    name: 'Čas letu: střední',
    short: 'Čas střední',
    example: '2:37 − 18 min = ?',
    type: 'time',
    keys: { '.': ':' },
    start: { min: 0, max: 4 * 60 + 59 },
    minutes: { min: 5, max: 55 }, // vždy méně než hodina
    operators: ['+', '-'],
    result: { min: 0, max: 5 * 60 + 59 },
    crossHourShare: 0.5,
  },
  {
    id: 'flight-time',
    name: 'Čas letu: těžký',
    short: 'Čas těžký',
    example: '1:13 + 76 min = ?',
    type: 'time',
    keys: { '.': ':' },
    start: { min: 0, max: 5 * 60 + 59 }, // v minutách
    minutes: { min: 5, max: 119 },
    operators: ['+', '-'],
    result: { min: 0, max: 9 * 60 + 59 },
    crossHourShare: 0.85, // jak často vynutit přechod přes celou hodinu
  },
  {
    id: 'runway',
    name: 'Protiběžná dráha',
    short: 'Dráhy',
    example: 'RWY 13 → ?',
    type: 'runway',
    // Drill: kolo z `unique` různých drah, každá `repeats`× (24 otázek),
    // promíchané tak, aby stejná dráha nešla hned po sobě.
    drill: { unique: 4, repeats: 6 },
  },
  // Převody stop a metrů (2026-12-25): nejdřív každý směr zvlášť, pak
  // původní level jako mistrovský s oběma směry (id 'feet-meters' zůstává).
  {
    id: 'meters-to-feet',
    name: 'Metry na stopy',
    short: 'm → ft',
    example: '450 m ≈ ? ft',
    directions: ['toFeet'],
    type: 'feetMeters',
    metersPerFoot: 0.3,
    feet: { min: 500, max: 10000, step: 500 },
    meters: { min: 150, max: 3000, step: 150 },
    toleranceFeet: 0,
    toleranceMeters: 0,
    drill: { unique: 4, repeats: 6 },
  },
  {
    id: 'feet-to-meters',
    name: 'Stopy na metry',
    short: 'ft → m',
    example: '2500 ft ≈ ? m',
    directions: ['toMeters'],
    type: 'feetMeters',
    metersPerFoot: 0.3,
    feet: { min: 500, max: 10000, step: 500 },
    meters: { min: 150, max: 3000, step: 150 },
    toleranceFeet: 0,
    toleranceMeters: 0,
    drill: { unique: 4, repeats: 6 },
  },
  {
    id: 'feet-meters',
    name: 'Stopy a metry: mistr',
    short: 'ft ↔ m',
    example: '? ft ⇄ ? m',
    drill: { unique: 4, repeats: 6 },
    type: 'feetMeters',
    metersPerFoot: 0.3, // 1000 ft ≈ 300 m
    // Dvojice po 500 ft (2026-12-21, rozhodl uživatel): 500 ft = 150 m,
    // 1000 ft = 300 m … 10 000 ft = 3000 m. Odpověď je přesně podle poměru.
    feet: { min: 500, max: 10000, step: 500 },
    meters: { min: 150, max: 3000, step: 150 },
    toleranceFeet: 0,
    toleranceMeters: 0,
  },
];
