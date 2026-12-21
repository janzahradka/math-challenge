// Vypíše přehled všech otázek levelu „Stopy a metry“ (Markdown).
// Spuštění: node tools/feet_meters_table.mjs > docs/stopy-a-metry.md
import { LEVELS } from '../js/config.js';

const lvl = LEVELS.find((l) => l.id === 'feet-meters');
const r = lvl.metersPerFoot;
const out = [];
const range = (exact, tol) => [Math.max(1, Math.ceil(exact - tol)), Math.floor(exact + tol)];

out.push('# Stopy a metry: přehled otázek a uznávaných odpovědí', '');
out.push(`Vygenerováno z \`js/config.js\`: poměr 1000 ft ≈ ${r * 1000} m, tolerance ±${lvl.toleranceFeet} ft / ±${lvl.toleranceMeters} m.`);
out.push('„Podle poměru“ je hodnota, ke které se tolerance vztahuje (a kterou ukáže „Nevím“). „Skutečně“ je přesný převod (1 ft = 0,3048 m) jen pro srovnání.', '');

out.push(`## Otázka v metrech → odpověď ve stopách (${lvl.meters.min}–${lvl.meters.max} m po ${lvl.meters.step} m)`, '');
out.push('| Otázka | Podle poměru | Uznáno | Skutečně |', '|---:|---:|---:|---:|');
for (let m = lvl.meters.min; m <= lvl.meters.max; m += lvl.meters.step) {
  const exact = m / r;
  const [a, b] = range(exact, lvl.toleranceFeet);
  out.push(`| ${m} m | ${Math.round(exact)} ft | ${a}–${b} ft | ${Math.round(m / 0.3048)} ft |`);
}
out.push('');
out.push(`## Otázka ve stopách → odpověď v metrech (${lvl.feet.min}–${lvl.feet.max} ft po ${lvl.feet.step} ft)`, '');
out.push('| Otázka | Podle poměru | Uznáno | Skutečně |', '|---:|---:|---:|---:|');
for (let f = lvl.feet.min; f <= lvl.feet.max; f += lvl.feet.step) {
  const exact = f * r;
  const [a, b] = range(exact, lvl.toleranceMeters);
  out.push(`| ${f} ft | ${Math.round(exact)} m | ${a}–${b} m | ${Math.round(f * 0.3048)} m |`);
}
console.log(out.join('\n'));
