// Vypíše přehled dvojic levelu „Stopy a metry“ s přesnými hodnotami (Markdown).
// Spuštění: node tools/feet_meters_table.mjs > docs/stopy-a-metry.md
import { LEVELS } from '../js/config.js';

const FT = 0.3048; // přesně: 1 ft = 0,3048 m
const lvl = LEVELS.find((l) => l.id === 'feet-meters');
const r = lvl.metersPerFoot;
const pct = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(1).replace('.', ',')} %`;
const n = (x) => { const v = Math.round(x); return v < 0 ? `−${-v}` : `+${v}`; };
const out = [];

out.push('# Stopy a metry: dvojice po 500 ft', '');
out.push(`Vygenerováno z \`js/config.js\`. Hra se ptá oběma směry a uznává přesně hodnotu podle poměru 1000 ft ≈ ${r * 1000} m (tolerance ±${lvl.toleranceFeet} ft / ±${lvl.toleranceMeters} m).`, '');
out.push('| Stopy | Metry (hra) | Přesně ft → m | Odchylka m | Přesně m → ft | Odchylka ft |');
out.push('|---:|---:|---:|---:|---:|---:|');
for (let f = lvl.feet.min; f <= lvl.feet.max; f += lvl.feet.step) {
  const m = Math.round(f * r * 1e6) / 1e6;
  const exactM = f * FT;
  const exactFt = m / FT;
  out.push(`| ${f} ft | ${m} m | ${exactM.toFixed(1).replace('.', ',')} m | ${n(m - exactM)} m (${pct(((m - exactM) / exactM) * 100)}) | ${Math.round(exactFt)} ft | ${n(f - exactFt)} ft (${pct(((f - exactFt) / exactFt) * 100)}) |`);
}
out.push('');
out.push('**Odchylka je u všech dvojic stejná v procentech:** poměr 0,3 místo 0,3048 dává vždy o 1,6 % méně metrů (resp. o 1,6 % více stop). V absolutních číslech roste s výškou: na 10 000 ft je to 48 m, resp. 157 ft.');
console.log(out.join('\n'));
