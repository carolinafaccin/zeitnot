// The screen: draws the game, listens to the two sides and keeps everything on the device.
import * as C from './clock.js';
import { clockText, controlText } from './format.js';
import { allowSound, keepAwake, screenState, signal } from './feedback.js';
import { keepUpdated } from './updates.js';

const $ = (id) => document.getElementById(id);
const LOW = 10e3;
const minutes = (m, s, mode = 'increment') => ({ base: [m * 60e3, m * 60e3], bonus: s * 1000, mode });
const PRESETS = [[1, 0], [2, 1], [3, 0], [3, 2], [5, 0], [5, 3], [10, 0], [10, 5], [15, 10], [30, 0], [60, 0], [90, 30]].map(([m, s]) => minutes(m, s));
const MODE_NOTES = {
  increment: 'The bonus is added after every move.',
  bronstein: 'The time used on a move is given back, up to the bonus.',
  delay: 'The clock waits for the bonus to pass before it runs down.',
};

// ---- storage ----
function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode or full: the clock still runs */ }
}
const options = { sound: true, vibration: true, ...load('options') };
let game = C.restore(load('game')) ?? C.newGame(minutes(5, 3));
let warned = [false, false]; // who has already heard the low-time signal

// ---- drawing ----
const sides = [0, 1].map((s) => ({ button: $(`side-${s}`), time: $(`side-${s}`).querySelector('.time'), note: $(`side-${s}`).querySelector('.note') }));
const PLAY = 'M7 5l12 7-12 7z', PAUSE = 'M8 5v14M16 5v14';

function put(element, text) { if (element.textContent !== text) element.textContent = text; }
function noteFor(side, now) {
  if (game.phase === 'ready') return 'Playing Black? Tap to start';
  if (game.phase === 'over' && side === game.turn) return 'Out of time';
  const wait = side === game.turn ? Math.ceil(C.delayLeft(game, now) / 1000) : 0;
  if (game.phase === 'running' && wait) return `Delay ${wait}`;
  const count = `${game.moves[side]} ${game.moves[side] === 1 ? 'move' : 'moves'}`;
  return game.phase === 'paused' && side === game.turn ? `Paused, ${count}` : count;
}
function drawTimes(now) {
  sides.forEach(({ button, time, note }, side) => {
    const left = C.remaining(game, side, now), text = clockText(left);
    put(time, text);
    time.dataset.length = text.length;
    put(note, noteFor(side, now));
    button.classList.toggle('low', left < LOW);
  });
}
function draw() {
  const { phase, turn } = game;
  sides.forEach(({ button }, side) => {
    button.classList.toggle('live', phase === 'running' && side === turn);
    button.classList.toggle('paused', phase === 'paused' && side === turn);
    button.classList.toggle('out', phase === 'over' && side === turn);
  });
  $('toggle-icon').setAttribute('d', phase === 'running' ? PAUSE : PLAY);
  $('toggle').setAttribute('aria-label', phase === 'running' ? 'Pause' : 'Resume');
  $('toggle').disabled = phase === 'ready' || phase === 'over';
  $('reset').disabled = phase === 'ready' || phase === 'running';
  $('open-settings').disabled = phase === 'running';
  put($('control'), controlText(game.control));
  askReset(false);
  drawTimes(performance.now());
}

// ---- the running clock ----
let frame = 0;
function loop() {
  const now = performance.now();
  if (C.checkFlag(game, now)) { signal('flag', options); return changed(); }
  if (game.phase === 'running' && !warned[game.turn] && C.remaining(game, game.turn, now) < LOW) {
    warned[game.turn] = true;
    signal('low', options);
  }
  drawTimes(now);
  frame = requestAnimationFrame(loop);
  return undefined;
}
// After every change of state: store, redraw, and run the loop only while a clock is running.
function changed() {
  cancelAnimationFrame(frame);
  store('game', game);
  draw();
  if (game.phase === 'running') frame = requestAnimationFrame(loop);
}
function start(control) {
  game = C.newGame(control);
  warned = control.base.map((b) => b <= LOW);
  changed();
}
function pressSide(side) {
  const before = game.phase, done = C.press(game, side, performance.now());
  if (done) signal('press', options, side);
  if (game.phase === 'over' && before !== 'over') signal('flag', options);
  if (done || game.phase !== before) changed();
  return done;
}
function pauseGame() {
  const before = game.phase;
  C.pause(game, performance.now());
  if (game.phase !== before) changed();
}

// ---- input ----
sides.forEach(({ button }, side) => {
  // A press counts when the finger lands, not when it lifts.
  button.addEventListener('pointerdown', (e) => { if (e.button === 0) pressSide(side); });
  // A click without a pointer comes from the keyboard: the focus follows the turn.
  button.addEventListener('click', (e) => { if (e.detail === 0 && pressSide(side)) sides[C.other(side)].button.focus(); });
  button.addEventListener('contextmenu', (e) => e.preventDefault());
});
for (const type of ['pointerup', 'touchend', 'keydown']) document.addEventListener(type, () => { keepAwake(); if (options.sound) allowSound(); });

$('toggle').addEventListener('click', () => {
  if (game.phase === 'running') return pauseGame();
  if (C.resume(game, performance.now())) changed();
  return undefined;
});

// Reset asks once more while there is a game to lose.
let askTimer = 0;
function askReset(on) {
  clearTimeout(askTimer);
  $('reset').classList.toggle('asking', on);
  $('reset-ask').hidden = !on;
  $('reset').setAttribute('aria-label', on ? 'Tap again to reset the clock' : 'Reset the clock');
  if (on) askTimer = setTimeout(askReset, 3000, false);
}
$('reset').addEventListener('click', () => {
  if (game.phase === 'paused' && $('reset-ask').hidden) askReset(true); else start(game.control);
});

// Leaving the page (a call, another app, the lock screen) pauses the game: nobody can press
// a clock that is out of sight, and phones stop timers in the background.
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); else keepAwake(); });
window.addEventListener('pagehide', pauseGame);

// ---- settings ----
const settings = $('settings');
function useControl(control) { settings.close(); start(control); }
function drawPresets() {
  const current = JSON.stringify(game.control);
  $('presets').replaceChildren(...PRESETS.map((control) => {
    const b = document.createElement('button');
    b.textContent = controlText(control);
    b.setAttribute('aria-pressed', JSON.stringify(control) === current);
    b.addEventListener('click', () => useControl(control));
    return b;
  }));
}
function drawCustom() {
  const different = $('different').checked;
  $('top-line').hidden = !different;
  put($('label-0'), different ? 'Bottom player' : 'Each player');
  put($('mode-note'), MODE_NOTES[$('mode').value]);
  put($('problem'), '');
}
$('open-settings').addEventListener('click', () => {
  const { base, bonus, mode } = game.control;
  base.forEach((b, side) => { $(`min-${side}`).value = Math.floor(b / 60e3); $(`sec-${side}`).value = (b % 60e3) / 1000; });
  $('bonus').value = bonus / 1000;
  $('mode').value = mode;
  $('different').checked = base[0] !== base[1];
  $('warning').hidden = game.phase !== 'paused';
  drawPresets();
  drawCustom();
  settings.showModal();
  $('settings-body').scrollTop = 0;
});
$('close').addEventListener('click', () => settings.close());
settings.addEventListener('click', (e) => { if (e.target === settings) settings.close(); });
$('custom').addEventListener('input', drawCustom);
$('custom').addEventListener('submit', (e) => {
  e.preventDefault();
  const number = (id) => Number($(id).value || 0);
  const base = [0, 1].map((side) => (number(`min-${side}`) * 60 + number(`sec-${side}`)) * 1000);
  if (!$('different').checked) base[1] = base[0];
  const control = { base, bonus: number('bonus') * 1000, mode: $('mode').value };
  if (C.validControl(control)) useControl(control);
  else put($('problem'), 'Use whole numbers: from 1 second to 10 hours each, and a bonus of up to 600 seconds.');
});
for (const name of ['sound', 'vibration']) {
  $(name).checked = options[name];
  $(name).addEventListener('change', () => { options[name] = $(name).checked; store('options', options); });
}
$('vibration-line').hidden = !navigator.vibrate;
const SCREEN_NOTES = {
  waiting: 'Tap anywhere to keep the screen on.',
  on: 'The screen stays on while the app is open.',
  refused: 'The phone refused to keep the screen on. Low Power Mode can cause this.',
  missing: 'This browser cannot keep the screen on.',
};
const drawScreen = () => put($('screen-note'), SCREEN_NOTES[screenState]);
document.addEventListener('awake', drawScreen);
drawScreen();

warned = [0, 1].map((side) => C.remaining(game, side, 0) < LOW);
draw();
keepAwake();
keepUpdated(() => game.phase === 'running' || game.phase === 'paused');
