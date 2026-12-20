// UI: přepínání obrazovek, klávesnice, časovač, ukládání výsledků.

import { GAME, LEVELS } from './config.js';
import { Round } from './game.js';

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
store.best ??= {}; // best[levelId][length] = {stars, usedSeconds}
store.length = GAME.roundLengths.includes(store.length) ? store.length : GAME.defaultRoundLength;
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
    const best = store.best[level.id]?.[store.length];
    const li = document.createElement('li');
    li.className = `level-card c${i % 6}`;
    li.innerHTML = `
      <div class="level-head">
        <h2>${level.name}</h2>
        <div class="stars" aria-label="Nejlepší: ${best?.stars ?? 0} hvězdy">${starsHtml(best?.stars ?? 0)}</div>
      </div>
      <p class="level-desc">${level.description}</p>
      <p class="level-example">${level.example} = ?</p>
      ${best ? `<p class="level-best">Nejlepší čas: ${fmtSec(best.usedSeconds)} s</p>` : ''}
      <button class="btn start">Start</button>`;
    li.querySelector('.start').onclick = () => startRound(level);
    list.appendChild(li);
  });
}

// ---------- hra ----------
let round = null;
let level = null;
let lastFrame = 0;
let running = false;
let rafId = 0;
let countdownTimer = 0;
let feedbackTimer = 0;

function renderGame() {
  $('game-level').textContent = level.name;
  $('game-progress').textContent = `${round.solved}/${round.length}`;
  $('problem-text').textContent = round.problem.text;
  $('answer-text').textContent = round.input.replace('-', '−');
  renderTime();
}

function renderTime() {
  const remaining = round.remainingMs / 1000;
  $('time-left').textContent = fmtSec(remaining);
  $('timebar-fill').style.width = `${(round.remainingMs / round.limitMs) * 100}%`;
  $('timebar-fill').classList.toggle('low', remaining < round.length * 1.5);
  const pen = round.penaltyMs / 1000;
  $('penalty').textContent = round.mistakes ? `chyby: ${round.mistakes} (−${pen} s)` : '';
}

function setFeedback(kind) {
  const fb = $('feedback');
  clearTimeout(feedbackTimer);
  fb.className = `feedback ${kind}`;
  fb.textContent = kind === 'correct' ? '✓ Správně!' : '✗ Špatně, zkus to znovu';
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
  if (!round || round.finished || running || countdownTimer) return;
  running = true;
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
}

function pause() {
  running = false;
  cancelAnimationFrame(rafId);
}

function startRound(lvl) {
  level = lvl;
  round = new Round(level, GAME, store.length);
  $('feedback').textContent = '';
  $('feedback').className = 'feedback';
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
  const outcome = round.press(key);
  if (outcome === 'wrong') setFeedback('wrong');
  if (outcome === 'correct') setFeedback('correct');
  if (outcome === 'finished' || outcome === 'timeout') {
    renderGame();
    endRound();
    return;
  }
  renderGame();
}

function endRound() {
  pause();
  const r = round.result();
  if (r.complete) {
    const bests = (store.best[level.id] ??= {});
    const prev = bests[round.length];
    if (!prev || r.stars > prev.stars || (r.stars === prev.stars && r.usedSeconds < prev.usedSeconds)) {
      bests[round.length] = { stars: r.stars, usedSeconds: r.usedSeconds };
      save();
    }
  }
  $('result-title').textContent = r.complete ? 'Hotovo!' : 'Čas vypršel';
  $('result-stars').innerHTML = starsHtml(r.stars);
  $('result-stars').setAttribute('aria-label', `${r.stars} hvězdy`);
  $('r-solved').textContent = `${r.solved}/${r.length}`;
  $('r-mistakes').textContent = r.mistakes ? `${r.mistakes} (−${r.mistakes * GAME.wrongPenaltySeconds} s)` : '0';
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
  if (/^[0-9]$/.test(e.key)) handleKey(e.key);
  else if (e.key === '-' || e.key === 'Subtract') handleKey('-');
  else if (e.key === '.' || e.key === ',') handleKey('.');
  else if (e.key === 'Escape' && round) quit();
});

$('quit').onclick = quit;
$('again').onclick = () => startRound(level);
$('to-menu').onclick = () => { renderMenu(); show('menu'); };

// Při odchodu z aplikace se čas zastaví.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  else resume();
});

renderMenu();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
