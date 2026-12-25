// Přenos výsledků mezi zařízeními souborem (bez DOM, testovatelné).
// Soubor je JSON s příponou .txt: .json neumí Web Share v Chrome poslat.
// Obsah souboru je cizí vstup: bere se jen to, co projde kontrolou typů
// (záznamy se vypisují přes innerHTML), a jen známé levely a režimy.

import { bestOf, entriesFor, trimEntries } from './history.js';

const APP = 'math-challenge';
export const FORMAT = 1;

const isNum = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const isCount = (v) => v === null || (Number.isInteger(v) && isNum(v, 10000));

function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const legacy = e.legacy === true;
  const avg = e.avgSeconds ?? null;
  const mistakes = e.mistakes ?? null;
  const skipped = e.skipped ?? null;
  if (legacy ? e.t !== null : !(Number.isInteger(e.t) && isNum(e.t, 8.64e15))) return null;
  if (typeof e.complete !== 'boolean' || !Number.isInteger(e.stars) || !isNum(e.stars, 3)) return null;
  if (!isNum(e.usedSeconds, 1e5) || (avg !== null && !isNum(avg, 1e5))) return null;
  if (!isCount(mistakes) || !isCount(skipped)) return null;
  const out = { t: e.t, complete: e.complete, stars: e.stars, usedSeconds: e.usedSeconds, avgSeconds: avg, mistakes, skipped };
  return legacy ? { ...out, legacy: true } : out;
}

// Stejné kolo = stejný okamžik i výsledek („dřívější nejlepší“ čas nemá).
const idOf = (e) => [e.t, e.complete, e.stars, e.usedSeconds].join('|');

// modes = [{ levelId, key }] — všechny režimy, které aplikace zná.
export function countEntries(store, modes) {
  return modes.reduce((n, m) => n + entriesFor(store, m.levelId, m.key).length, 0);
}

export function buildExport(store, modes, now = new Date()) {
  const history = {};
  for (const { levelId, key } of modes) {
    const list = entriesFor(store, levelId, key);
    if (list.length) (history[levelId] ??= {})[key] = list;
  }
  return JSON.stringify({ app: APP, format: FORMAT, exported: now.toISOString(), history });
}

// Vrátí { exported: Date|null, history } nebo vyhodí Error('foreign' | 'newer').
export function parseImport(text, modes) {
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('foreign');
  }
  if (data?.app !== APP || !Number.isInteger(data.format) || !data.history || typeof data.history !== 'object') throw new Error('foreign');
  if (data.format > FORMAT) throw new Error('newer');
  const history = {};
  for (const { levelId, key } of modes) {
    const raw = data.history[levelId]?.[key];
    if (!Array.isArray(raw)) continue;
    const list = raw.map(cleanEntry).filter(Boolean);
    if (list.length) (history[levelId] ??= {})[key] = list;
  }
  const exported = new Date(typeof data.exported === 'string' ? data.exported : NaN);
  return { exported: Number.isNaN(exported.getTime()) ? null : exported, history };
}

// Sloučí historie a vrátí novou (store nemění):
//   total      kol v souboru
//   added      nových, která v historii zůstanou
//   duplicates těch, která tu už jsou
//   tooOld     nových, která se nevejdou do limitu
//   removed    zdejších, která limit vytlačí
//   improved   [{ levelId, key, best }] režimy s novým nejlepším výsledkem
export function mergeHistory(store, incoming, modes) {
  const res = { history: structuredClone(store.history ?? {}), total: 0, added: 0, duplicates: 0, tooOld: 0, removed: 0, improved: [] };
  for (const { levelId, key } of modes) {
    const theirs = entriesFor({ history: incoming }, levelId, key);
    if (!theirs.length) continue;
    const mine = entriesFor(res, levelId, key);
    const seen = new Set(mine.map(idOf));
    const fresh = [];
    for (const e of theirs) {
      if (seen.has(idOf(e))) continue;
      seen.add(idOf(e));
      fresh.push(e);
    }
    res.total += theirs.length;
    res.duplicates += theirs.length - fresh.length;
    if (!fresh.length) continue;
    const before = bestOf(mine);
    const merged = [...mine, ...fresh].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
    trimEntries(merged);
    const kept = new Set(merged);
    const added = fresh.filter((e) => kept.has(e)).length;
    res.added += added;
    res.tooOld += fresh.length - added;
    res.removed += mine.filter((e) => !kept.has(e)).length;
    const best = bestOf(merged);
    if (best && (!before || best.stars !== before.stars || best.usedSeconds !== before.usedSeconds)) res.improved.push({ levelId, key, best });
    (res.history[levelId] ??= {})[key] = merged;
  }
  return res;
}
