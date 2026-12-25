// UI: přepínání obrazovek, klávesnice, časovač, ukládání výsledků.

import { GAME, LEVELS } from './config.js';
import { Round } from './game.js';
import { addEntry, bestOf, entriesFor, migrateLegacyBest, removeEntry } from './history.js';
import { buildExport, countEntries, mergeHistory, parseImport } from './transfer.js';

const $ = (id) => document.getElementById(id);
const STORE_KEY = 'math-challenge-v1';

// ---------- uložená data ----------
function loadStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
  } catch {
    return {};
  }
}
const store = loadStore();
store.length = GAME.roundLengths.includes(store.length) ? store.length : GAME.defaultRoundLength;
// Historie kol (js/history.js); dřívější store.best se převede na záznam „dřívější nejlepší“.
const levelById = (id) => LEVELS.find((l) => l.id === id);
migrateLegacyBest(store, (id, key) => {
  const lvl = levelById(id);
  return key === 'drill' ? (lvl?.drill ? lvl.drill.unique * lvl.drill.repeats : 0) : Number(key);
});
const bestFor = (levelId, key) => bestOf(entriesFor(store, levelId, key));
const hasHistory = (lvl) => entriesFor(store, lvl.id, store.length).length > 0
  || (lvl.drill && entriesFor(store, lvl.id, 'drill').length > 0);
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(store));

// ---------- pomocné ----------
const fmtSec = (s) => s.toFixed(1).replace('.', ',');
const starsHtml = (n, max = 3) =>
  Array.from({ length: max }, (_, i) =>
    `<span class="star ${i < n ? 'on' : 'off'}">${i < n ? '★' : '☆'}</span>`).join('');

function show(screenId) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === screenId));
}

// ---------- menu ----------
function renderLengths() {
  const box = $('length-options');
  box.innerHTML = '';
  box.closest('.length-picker').hidden = GAME.roundLengths.length < 2;
  for (const len of GAME.roundLengths) {
    const b = document.createElement('button');
    b.textContent = len;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(len === store.length));
    b.className = len === store.length ? 'selected' : '';
    b.onclick = () => { store.length = len; save(); renderMenu(); };
    box.appendChild(b);
  }
}

function renderMenu() {
  renderLengths();
  const list = $('level-list');
  list.innerHTML = '';
  LEVELS.forEach((level, i) => {
    const best = bestFor(level.id, store.length);
    const li = document.createElement('li');
    li.className = 'level-card';
    li.innerHTML = `
      <div class="level-info">
        <h2>${level.name}</h2>
        <span class="level-example">${level.example}</span>${hasHistory(level)
          ? '<button class="history-link" aria-label="Historie výsledků"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M1 14h14M2.5 11l3.5-4 3 2.5L14 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : ''}
      </div>
      <div class="level-buttons">
        ${level.drill ? drillButton(level) : ''}
        ${modeButton('start', 'Start', best)}
      </div>`;
    li.querySelector('.start').onclick = () => startRound(level, false);
    li.querySelector('.drill')?.addEventListener('click', () => startRound(level, true));
    if (hasHistory(level)) li.querySelector('.level-info').onclick = () => openHistory(level, null);
    list.appendChild(li);
  });
}

// ---------- hra ----------
// Klávesy se dají pro level přejmenovat (např. „.“ → „:“ u času).
function setupKeypad() {
  const keys = level.keys ?? {};
  document.querySelectorAll('#keypad button[data-base]').forEach((b) => {
    const k = keys[b.dataset.base] ?? b.dataset.base;
    b.dataset.key = k;
    b.textContent = k === '-' ? '−' : k;
  });
}

let round = null;
let level = null;
let lastFrame = 0;
let running = false;
let rafId = 0;
let countdownTimer = 0;
let feedbackTimer = 0;

function renderGame() {
  $('game-level').textContent = `${level.short ?? level.name}${round.drill ? ' · drill' : ''}`;
  $('game-progress').textContent = `${round.solved}/${round.length}`;
  $('problem-text').textContent = round.problem.text;
  $('problem-join').textContent = round.problem.join;
  $('answer-text').textContent = round.input.replace('-', '−');
  $('answer-unit').textContent = round.problem.unit ? ` ${round.problem.unit}` : '';
  // Dlouhé zadání (čas, převody) zmenšit, ať se vejde i s odpovědí.
  const len = round.problem.text.length + (round.problem.unit?.length ?? 0) + 6;
  document.querySelector('.problem').classList.toggle('long', len > 15);
  renderTime();
}

function renderTime() {
  const remaining = round.remainingMs / 1000;
  $('time-left').textContent = fmtSec(remaining);
  $('timebar-fill').style.width = `${(round.remainingMs / round.limitMs) * 100}%`;
  $('timebar-fill').classList.toggle('low', remaining < round.length * 1.5);
  const parts = [];
  if (round.mistakes) parts.push(`chyby: ${round.mistakes}`);
  if (round.skipped) parts.push(`nevím: ${round.skipped}`);
  $('penalty').textContent = parts.length ? `${parts.join(', ')}${round.penaltyMs ? ` (−${round.penaltyMs / 1000} s)` : ''}` : '';
}

// Během mrtvého pásma po chybě je klávesnice ztlumená.
let blockTimer = 0;
function blockKeypad() {
  const pad = $('keypad');
  pad.classList.add('blocked');
  clearTimeout(blockTimer);
  const check = () => {
    if (round && round.inDeadband(performance.now())) blockTimer = setTimeout(check, 50);
    else if (!round?.revealing) pad.classList.remove('blocked');
  };
  blockTimer = setTimeout(check, 50);
}

function setFeedback(kind, note = '') {
  const fb = $('feedback');
  clearTimeout(feedbackTimer);
  fb.className = `feedback ${kind}`;
  fb.textContent = kind === 'correct' ? `✓ Správně!${note ? ` (${note})` : ''}` : '✗ Špatně, zkus to znovu';
  feedbackTimer = setTimeout(() => { fb.className = 'feedback'; fb.textContent = ''; }, GAME.feedbackSeconds * 1000);
  if (kind === 'wrong') {
    const p = document.querySelector('.problem');
    p.classList.remove('shake');
    void p.offsetWidth;
    p.classList.add('shake');
  }
}

function frame(now) {
  if (!running) return;
  const delta = now - lastFrame;
  lastFrame = now;
  if (round.tick(delta)) {
    endRound();
    return;
  }
  renderTime();
  rafId = requestAnimationFrame(frame);
}

function resume() {
  if (!round || round.finished || round.revealing || running || countdownTimer) return;
  running = true;
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
}

function pause() {
  running = false;
  cancelAnimationFrame(rafId);
}

// Tlačítko režimu s nejlepším výsledkem na druhém řádku (vždy stejně vysoké).
function modeButton(cls, label, best, aria = label) {
  const stats = `<span class="mode-stars">${starsHtml(best?.stars ?? 0)}</span><span class="best-time">${best ? `${fmtSec(best.usedSeconds)} s` : ''}</span>`;
  return `<button class="mode ${cls}" aria-label="${aria}, nejlépe ${best?.stars ?? 0} hvězdy">
    <span class="mode-label">${label}</span><span class="mode-stats">${stats}</span></button>`;
}

function drillButton(lvl) {
  const n = lvl.drill.unique * lvl.drill.repeats;
  return modeButton('drill', `Drill ${n}`, bestFor(lvl.id, 'drill'), `Drill, ${n} otázek`);
}

let drillMode = false;
function startRound(lvl, drill = drillMode && lvl === level) {
  drillMode = drill;
  level = lvl;
  round = new Round(level, GAME, store.length, Math.random, drill ? { drill: level.drill } : {});
  setupKeypad();
  stopRevealUi();
  renderGame();
  show('game');
  runCountdown();
}

function runCountdown() {
  const box = $('countdown');
  let n = GAME.countdownSeconds;
  box.classList.add('active');
  document.body.classList.add('counting');
  $('countdown-num').textContent = n;
  const step = () => {
    n -= 1;
    if (n <= 0) {
      box.classList.remove('active');
      document.body.classList.remove('counting');
      countdownTimer = 0;
      resume();
      return;
    }
    $('countdown-num').textContent = n;
    countdownTimer = setTimeout(step, 1000);
  };
  countdownTimer = setTimeout(step, 1000);
}

function handleKey(key) {
  if (!round || !running) return;
  const prev = round.problem;
  const now = performance.now();
  const outcome = round.press(key, now);
  if (outcome === 'wrong' || outcome === 'deadband') blockKeypad();
  if (outcome === 'wrong') setFeedback('wrong');
  if (outcome === 'correct' || outcome === 'finished') setFeedback('correct', prev.note);
  if (outcome === 'finished' || outcome === 'timeout') {
    renderGame();
    endRound();
    return;
  }
  renderGame();
}

// ---------- „Nevím“: ukázat správnou odpověď ----------
let revealTimer = 0;
let revealLeft = 0;

function startReveal() {
  if (!round || !running) return;
  const answer = round.skip();
  if (answer === null) return;
  if (GAME.revealPausesClock) pause();
  clearTimeout(feedbackTimer);
  renderGame();
  const shown = answer.replace('-', '−');
  $('answer-text').textContent = shown;
  $('answer-text').classList.add('revealed');
  const fb = $('feedback');
  fb.className = 'feedback reveal';
  fb.textContent = `Správně je ${shown}${round.problem.unit ? ` ${round.problem.unit}` : ''} — zapamatuj si`;
  $('keypad').classList.add('blocked');
  revealLeft = GAME.revealSeconds;
  const tick = () => {
    $('dunno').textContent = `Dál (${revealLeft})`;
    if (revealLeft <= 0) { finishReveal(); return; }
    revealLeft -= 1;
    revealTimer = setTimeout(tick, 1000);
  };
  tick();
}

function stopRevealUi() {
  clearTimeout(revealTimer);
  revealTimer = 0;
  $('answer-text').classList.remove('revealed');
  $('dunno').textContent = 'Nevím';
  $('keypad').classList.remove('blocked');
  $('feedback').className = 'feedback';
  $('feedback').textContent = '';
}

function finishReveal() {
  if (!round || !round.revealing) return;
  stopRevealUi();
  const outcome = round.advance();
  renderGame();
  if (outcome === 'finished' || outcome === 'timeout') { endRound(); return; }
  resume(); // po pauze (revealPausesClock nebo návrat do aplikace)
}

function endRound() {
  pause();
  stopRevealUi();
  const r = round.result();
  // Do historie jde každé kolo, které hráč dohrál nebo mu vypršel čas (ne přerušené).
  addEntry(store, level.id, round.drill ? 'drill' : round.length, {
    t: Date.now(), complete: r.complete, stars: r.stars, usedSeconds: r.usedSeconds,
    avgSeconds: r.solved ? r.avgSeconds : null, mistakes: r.mistakes, skipped: r.skipped,
  });
  save();
  $('result-title').textContent = r.complete ? 'Hotovo!' : 'Čas vypršel';
  $('result-stars').innerHTML = starsHtml(r.stars);
  $('result-stars').setAttribute('aria-label', `${r.stars} hvězdy`);
  $('r-solved').textContent = `${r.solved}/${r.length}`;
  $('r-mistakes').textContent = r.mistakes ? `${r.mistakes} (−${r.mistakes * GAME.wrongPenaltySeconds} s)` : '0';
  $('r-skipped').textContent = r.skipped && GAME.skipPenaltySeconds ? `${r.skipped} (−${r.skipped * GAME.skipPenaltySeconds} s)` : String(r.skipped);
  $('r-time').textContent = `${fmtSec(r.usedSeconds)} s`;
  $('r-avg').textContent = r.solved ? `${fmtSec(r.avgSeconds)} s` : '–';
  $('result-hint').textContent = r.complete ? hintFor(r.stars) : 'Zkus to znovu, příště to stihneš!';
  setTimeout(() => show('result'), 400);
}

function hintFor(stars) {
  const rules = GAME.stars;
  if (stars >= rules[0].stars) return 'Výborně! Plný počet hvězd.';
  const better = rules.find((x) => x.stars === stars + 1);
  return better ? `Pro ${better.stars} ${better.stars >= 2 && better.stars <= 4 ? 'hvězdy' : 'hvězd'} potřebuješ průměr do ${better.maxAvgSeconds} s na příklad.` : '';
}

function quit() {
  pause();
  stopRevealUi();
  clearTimeout(countdownTimer);
  countdownTimer = 0;
  $('countdown').classList.remove('active');
  document.body.classList.remove('counting');
  round = null;
  renderMenu();
  show('menu');
}

// ---------- ovládání ----------
$('keypad').addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('button[data-key]');
  if (!btn) return;
  e.preventDefault();
  btn.classList.add('pressed');
  setTimeout(() => btn.classList.remove('pressed'), 120);
  handleKey(btn.dataset.key);
});

document.addEventListener('keydown', (e) => {
  const keys = level?.keys ?? {};
  if (/^[0-9]$/.test(e.key)) handleKey(e.key);
  else if (e.key === '-' || e.key === 'Subtract') handleKey('-');
  else if (e.key === '.' || e.key === ',' || e.key === ':') handleKey(keys['.'] ?? '.');
  else if (e.key === 'Escape' && round) quit();
});

$('dunno').addEventListener('click', () => {
  if (round?.revealing) finishReveal();
  else startReveal();
});
$('quit').onclick = quit;
$('again').onclick = () => startRound(level);
$('to-menu').onclick = () => { renderMenu(); show('menu'); };
$('result-history').onclick = () => openHistory(level, round?.drill ? 'drill' : store.length);

// Při odchodu z aplikace se čas zastaví.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  else resume();
});

// ---------- historie výsledků ----------
let histLevel = null;
let histKey = null;

function openHistory(lvl, key) {
  histLevel = lvl;
  // Bez zadaného režimu: ten, který má záznamy (normální kolo přednostně).
  histKey = key ?? (entriesFor(store, lvl.id, store.length).length || !lvl.drill ? store.length : 'drill');
  renderHistory();
  const sheet = $('history');
  sheet.hidden = false;
  void sheet.offsetWidth;
  sheet.classList.add('shown');
}

function closeHistory() {
  const sheet = $('history');
  sheet.classList.remove('shown');
  setTimeout(() => { sheet.hidden = true; }, 250);
  renderMenu();
}

const fmtDate = (t) => {
  const d = new Date(t);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function renderHistory() {
  const lvl = histLevel;
  $('history-title').textContent = lvl.name;
  const tabs = $('history-tabs');
  const modes = [[store.length, `Kolo ${store.length}`]];
  if (lvl.drill) modes.push(['drill', `Drill ${lvl.drill.unique * lvl.drill.repeats}`]);
  tabs.hidden = modes.length < 2;
  tabs.innerHTML = '';
  for (const [key, label] of modes) {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = String(key) === String(histKey) ? 'selected' : '';
    b.setAttribute('aria-pressed', String(String(key) === String(histKey)));
    b.onclick = () => { histKey = key; renderHistory(); };
    tabs.appendChild(b);
  }
  const entries = entriesFor(store, lvl.id, histKey);
  $('history-chart').innerHTML = historyChart(entries);
  const list = $('history-list');
  list.innerHTML = '';
  if (!entries.length) {
    list.innerHTML = '<li class="history-empty">Zatím žádné odehrané kolo.</li>';
    return;
  }
  const best = bestOf(entries);
  // Nejnovější nahoře; index do pole kvůli mazání.
  entries.map((e, i) => [e, i]).reverse().forEach(([e, i]) => {
    const li = document.createElement('li');
    li.className = `history-row${e.complete ? '' : ' incomplete'}${e === best ? ' best' : ''}`;
    const when = e.legacy ? 'dřívější nejlepší' : fmtDate(e.t);
    const score = e.complete
      ? `<span class="h-stars">${starsHtml(e.stars)}</span> ${e.avgSeconds != null ? `${fmtSec(e.avgSeconds)} s` : ''}`
      : 'nedokončeno';
    const extra = e.mistakes == null ? '' : `✗ ${e.mistakes}${e.skipped ? ` · nevím ${e.skipped}` : ''}`;
    li.innerHTML = `<span class="h-when">${when}${e === best ? ' <b class="h-best">nejlepší</b>' : ''}</span>
      <span class="h-score">${score}</span><span class="h-extra">${extra}</span>
      <button class="h-del" aria-label="Smazat záznam">🗑</button>`;
    li.querySelector('.h-del').onclick = async () => {
      const what = e.legacy ? 'dřívější nejlepší výsledek' : `kolo z ${fmtDate(e.t)}`;
      if (!await askConfirm(`Smazat ${what}?`, 'Smazání nejde vrátit.', 'Smazat')) return;
      removeEntry(store, lvl.id, histKey, i);
      save();
      renderHistory();
    };
    list.appendChild(li);
  });
}

// Graf průměrného času na příklad (dokončená kola, nejstarší vlevo).
// Osa je obrácená: rychlejší = výš, takže zlepšování jde nahoru.
function historyChart(entries) {
  const pts = entries.filter((e) => e.complete && e.avgSeconds != null);
  if (pts.length < 2) {
    return `<p class="history-chart-empty">${pts.length ? 'Graf se ukáže od dvou dokončených kol.' : ''}</p>`;
  }
  const W = 300, H = 130, L = 30, R = 8, T = 8, B = 18;
  const limits = GAME.stars.filter((s) => Number.isFinite(s.maxAvgSeconds));
  const vals = pts.map((e) => e.avgSeconds);
  const lo = Math.max(0, Math.min(...vals, ...limits.map((s) => s.maxAvgSeconds)) - 0.5);
  const hi = Math.max(...vals, ...limits.map((s) => s.maxAvgSeconds)) + 0.5;
  const x = (i) => L + (i * (W - L - R)) / (pts.length - 1);
  const y = (v) => T + ((v - lo) * (H - T - B)) / (hi - lo);
  const lines = limits.map((s) => `<line x1="${L}" x2="${W - R}" y1="${y(s.maxAvgSeconds)}" y2="${y(s.maxAvgSeconds)}" class="h-limit"/>
    <text x="${L - 4}" y="${y(s.maxAvgSeconds) + 4}" text-anchor="end" class="h-axis">${s.stars}★</text>`).join('');
  const poly = pts.map((e, i) => `${x(i).toFixed(1)},${y(e.avgSeconds).toFixed(1)}`).join(' ');
  const dots = pts.map((e, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(e.avgSeconds).toFixed(1)}" r="3.5"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Průměrný čas na příklad v jednotlivých kolech">
    ${lines}<polyline points="${poly}" class="h-line"/><g class="h-dots">${dots}</g>
    <text x="${(L + W - R) / 2}" y="${H - 3}" text-anchor="middle" class="h-axis">průměr na příklad · rychlejší = výš</text></svg>`;
}

// Vlastní potvrzovací okénko (místo systémového confirm()). Vrací Promise<boolean>.
// calm: modré potvrzení místo červeného „Smazat“. text smí mít \n a **tučně**.
function askConfirm(title, text, okLabel, { calm = false, cancelLabel = 'Zrušit' } = {}) {
  const box = $('confirm');
  $('confirm-title').textContent = title;
  $('confirm-text').replaceChildren(...text.split('**').map((part, i) => {
    if (i % 2 === 0) return part;
    const b = document.createElement('b');
    b.textContent = part;
    return b;
  }));
  $('confirm-ok').textContent = okLabel;
  $('confirm-ok').classList.toggle('calm', calm);
  $('confirm-cancel').textContent = cancelLabel;
  box.hidden = false;
  $('confirm-cancel').focus();
  return new Promise((resolve) => {
    const done = (v) => {
      box.hidden = true;
      $('confirm-ok').onclick = $('confirm-cancel').onclick = box.onclick = null;
      resolve(v);
    };
    $('confirm-ok').onclick = () => done(true);
    $('confirm-cancel').onclick = () => done(false);
    box.onclick = (ev) => { if (ev.target === box) done(false); };
  });
}

$('history-close').onclick = closeHistory;
$('history').addEventListener('click', (e) => { if (e.target.id === 'history') closeHistory(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('confirm').hidden) $('confirm-cancel').click();
  else if (!$('transfer').hidden) closeTransfer();
});

// ---------- přenos výsledků souborem (js/transfer.js) ----------
const MODES = LEVELS.flatMap((l) => [
  { levelId: l.id, key: store.length },
  ...(l.drill ? [{ levelId: l.id, key: 'drill' }] : []),
]);
const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);
const kol = (n) => `${n} ${plural(n, 'kolo', 'kola', 'kol')}`;

function openTransfer() {
  const empty = countEntries(store, MODES) === 0;
  $('transfer-title').textContent = 'Přenést výsledky';
  $('transfer-main').hidden = false;
  $('transfer-done').hidden = true;
  $('export-go').disabled = empty;
  $('export-text').textContent = empty
    ? 'Zatím tu nejsou žádné výsledky.'
    : 'Soubor si pošli třeba mailem a na druhém zařízení ho tady načti.';
  const sheet = $('transfer');
  sheet.hidden = false;
  void sheet.offsetWidth;
  sheet.classList.add('shown');
}

function closeTransfer() {
  const sheet = $('transfer');
  sheet.classList.remove('shown');
  setTimeout(() => { sheet.hidden = true; }, 250);
}

// Telefon a tablet: systémové sdílení (mail, disk…). Počítač: stažení souboru.
async function exportResults() {
  const d = new Date();
  const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const name = `math-challenge-vysledky-${day}.txt`;
  const file = new File([buildExport(store, MODES, d)], name, { type: 'text/plain' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      $('export-text').textContent = '✓ Soubor předán. Na druhém zařízení ho tady načti.';
      return;
    } catch (err) {
      if (err.name === 'AbortError') return; // zrušeno
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  $('export-text').textContent = `✓ Uloženo mezi stažené soubory: ${name}`;
}

async function importResults(file) {
  let data;
  try {
    if (file.size > 5e6) throw new Error('foreign');
    data = parseImport(await file.text(), MODES);
  } catch (err) {
    const text = err.message === 'newer'
      ? 'Soubor je z novější verze aplikace. Zavři ji, znovu otevři a zkus to ještě jednou.'
      : 'Tohle není soubor s výsledky z Math Challenge. Nic se nezměnilo.';
    if (await askConfirm('✗ Soubor nejde načíst', text, 'Vybrat jiný', { calm: true, cancelLabel: 'Zavřít' })) $('import-file').click();
    return;
  }
  const m = mergeHistory(store, data.history, MODES);
  const when = data.exported ? ` z ${data.exported.getDate()}. ${data.exported.getMonth() + 1}.` : '';
  const inFile = `V souboru${when} ${plural(m.total, 'je', 'jsou', 'je')} **${kol(m.total)}**.`;
  const tooOld = m.tooOld ? `\nStarších kol, která se nevejdou do limitu 100: ${m.tooOld}.` : '';
  if (!m.added) {
    const why = m.duplicates ? `${inFile}\nVšechno důležité už tu máš.${tooOld}` : 'V souboru nejsou žádná kola.';
    if (await askConfirm('Nic nového k přidání', why, 'Vybrat jiný', { calm: true, cancelLabel: 'Zavřít' })) $('import-file').click();
    return;
  }
  const text = `${inFile}\n**${m.added} ${plural(m.added, 'nové', 'nová', 'nových')}** se ${plural(m.added, 'přidá', 'přidají', 'přidá')}`
    + `${m.duplicates ? `, ${m.duplicates} už tu máš` : ''}.${tooOld}\n`
    + (m.removed ? `Nejstarších zdejších kol, která vypadnou (limit 100): ${m.removed}.` : 'Tvoje výsledky zůstanou.');
  if (!await askConfirm('Přidat výsledky?', text, 'Přidat', { calm: true })) return;
  const old = store.history;
  store.history = m.history;
  try {
    save();
  } catch {
    store.history = old;
    await askConfirm('✗ Výsledky nejde uložit', 'V zařízení asi došlo místo. Nic se nezměnilo.', 'Rozumím', { calm: true, cancelLabel: 'Zavřít' });
    return;
  }
  renderMenu();
  $('transfer-title').textContent = `✓ ${plural(m.added, 'Přidáno', 'Přidána', 'Přidáno')} ${kol(m.added)}`;
  $('gains-title').textContent = m.improved.length ? 'Nové nejlepší výsledky' : 'Nejlepší výsledky se nezměnily.';
  $('gains').innerHTML = m.improved.map(({ levelId, key, best }) =>
    `<div class="gain"><span>${levelById(levelId).name}${key === 'drill' ? ' · Drill' : ''}</span>
      <span class="gain-score">${starsHtml(best.stars)} ${fmtSec(best.usedSeconds)} s</span></div>`).join('');
  $('transfer-main').hidden = true;
  $('transfer-done').hidden = false;
}

$('open-transfer').onclick = openTransfer;
$('transfer-close').onclick = $('transfer-ok').onclick = closeTransfer;
$('transfer').addEventListener('click', (e) => { if (e.target.id === 'transfer') closeTransfer(); });
$('export-go').onclick = exportResults;
$('import-go').onclick = () => $('import-file').click();
$('import-file').addEventListener('change', (e) => {
  const [file] = e.target.files;
  e.target.value = ''; // ať jde vybrat stejný soubor znovu
  if (file) importResults(file);
});

renderMenu();

// Aktualizace: při návratu do aplikace se zeptat na novou verzi;
// jakmile ji service worker převezme, stránku jednou obnovit (ne uprostřed kola).
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let pendingReload = false;
  // Neobnovovat uprostřed kola ani přenosu (výběr souboru vyvolá visibilitychange).
  const busy = () => (round && !round.finished) || !$('transfer').hidden;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reg.update().catch(() => {});
    });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    if (busy()) pendingReload = true;
    else location.reload();
  });
  document.addEventListener('click', () => {
    if (pendingReload && !busy()) location.reload();
  });
}

// Nabídka instalace (tooltip dole na menu). Android/Chrome: systémový dialog
// přes beforeinstallprompt. iPhone/iPad: Safari nic takového nemá, ukáže návod.
// Zavření křížkem ji schová na SNOOZE_DAYS dní.
(() => {
  const SNOOZE_KEY = 'math-challenge-install-snooze';
  const SNOOZE_DAYS = 14;
  const tip = $('install-tip');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const snoozed = Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now();
  if (standalone || snoozed) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferred = null;
  const show = () => { tip.hidden = false; void tip.offsetWidth; tip.classList.add('shown'); };
  const hide = () => { tip.classList.remove('shown'); setTimeout(() => { tip.hidden = true; }, 250); };
  $('install-close').addEventListener('click', () => {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 864e5));
    hide();
  });
  if (ios) {
    $('install-hint').innerHTML = 'V Safari ťukni na <b>Sdílet</b> <span class="ios-share" aria-hidden="true">⬆︎</span> a pak <b>Přidat na plochu</b>.';
    $('install-go').hidden = true;
    if (/iphone|ipod/i.test(navigator.userAgent)) tip.classList.add('iphone');
    setTimeout(show, 1500);
    return;
  }
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    show();
  });
  $('install-go').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    hide();
  });
  addEventListener('appinstalled', hide);
})();

// Sdílení aplikace z patičky menu: systémové sdílení, jinak zkopírovat odkaz.
(() => {
  const url = new URL('.', location.href).href;
  const label = $('share-label');
  $('share-app').addEventListener('click', async () => {
    const data = { title: 'Math Challenge', text: 'Procvič si rychlé počítání:', url };
    if (navigator.share) {
      try { await navigator.share(data); } catch { /* zrušeno */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      label.textContent = 'Odkaz zkopírován ✓';
    } catch {
      label.textContent = url;
    }
    setTimeout(() => { label.textContent = 'Sdílet aplikaci'; }, 2500);
  });
})();
