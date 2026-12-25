// Historie výsledků (bez DOM, testovatelné).
// store.history[levelId][key] = [{t, stars, usedSeconds, avgSeconds, mistakes, skipped, complete, legacy?}]
// key = délka kola (10) nebo 'drill'. Nejlepší výsledek se počítá z historie,
// takže smazání záznamu ho rovnou přepočítá.

export const HISTORY_LIMIT = 100; // posledních N kol na level a režim (+ nejlepší se neztratí)

export function entriesFor(store, levelId, key) {
  return store.history?.[levelId]?.[key] ?? [];
}

export function addEntry(store, levelId, key, entry) {
  const byLevel = ((store.history ??= {})[levelId] ??= {});
  const list = (byLevel[key] ??= []);
  list.push(entry);
  trimEntries(list);
}

// Zkrátí seznam (od nejstaršího) na limit; nejlepší kolo zůstává, i když je staré.
export function trimEntries(list) {
  const best = list.length > HISTORY_LIMIT ? bestOf(list) : null;
  while (list.length > HISTORY_LIMIT) list.splice(list[0] === best ? 1 : 0, 1);
}

export function removeEntry(store, levelId, key, index) {
  const list = entriesFor(store, levelId, key);
  if (index >= 0 && index < list.length) list.splice(index, 1);
}

// Nejlepší dokončené kolo: víc hvězd, při shodě kratší čas.
export function bestOf(entries) {
  let best = null;
  for (const e of entries) {
    if (!e.complete) continue;
    if (!best || e.stars > best.stars || (e.stars === best.stars && e.usedSeconds < best.usedSeconds)) best = e;
  }
  return best;
}

// Převod starých dat (jen store.best) na první záznam historie „dřívější nejlepší“.
// lengthOf(levelId, key) vrátí počet příkladů kola (kvůli průměru).
export function migrateLegacyBest(store, lengthOf) {
  if (!store.best) return;
  for (const [levelId, byKey] of Object.entries(store.best)) {
    for (const [key, b] of Object.entries(byKey ?? {})) {
      if (!b || entriesFor(store, levelId, key).length) continue;
      const n = lengthOf(levelId, key);
      addEntry(store, levelId, key, {
        t: null, legacy: true, complete: true, stars: b.stars, usedSeconds: b.usedSeconds,
        avgSeconds: n ? b.usedSeconds / n : null, mistakes: null, skipped: null,
      });
    }
  }
  delete store.best;
}
