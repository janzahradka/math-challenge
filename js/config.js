// Všechna laditelná pravidla hry na jednom místě.
// Časy jsou v sekundách.

export const GAME = {
  // Volby délky kola (počet příkladů) a výchozí volba.
  roundLengths: [10, 15, 20],
  defaultRoundLength: 10,

  // Časová dotace kola = počet příkladů × secondsPerQuestion.
  secondsPerQuestion: 7,

  // Kolik sekund strhne každá chybná odpověď.
  wrongPenaltySeconds: 3,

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

// Definice levelů. Generátor (js/generator.js) z nich skládá příklady.
//
//   terms       počet čísel v příkladu (2 = „a ± b“, 3 = „a ± b ± c“)
//   operators   z čeho se losují operace: '+', '-', '*', '/'
//   operand     rozsah losovaných čísel {min, max} (celá čísla, i záporná)
//   result      povolený rozsah výsledku {min, max}
//   example     vzorový příklad do menu
export const LEVELS = [
  {
    id: 'level-1',
    name: 'Level 1',
    description: 'Sčítání a odčítání do 10',
    example: '7 − 3',
    terms: 2,
    operators: ['+', '-'],
    operand: { min: 0, max: 10 },
    result: { min: 0, max: 10 },
  },
  {
    id: 'level-2',
    name: 'Level 2',
    description: 'Sčítání a odčítání do 20',
    example: '13 − 5',
    terms: 2,
    operators: ['+', '-'],
    operand: { min: 0, max: 20 },
    result: { min: 0, max: 20 },
  },
];
