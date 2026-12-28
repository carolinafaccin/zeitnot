import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, press, pause, resume, remaining, delayLeft, checkFlag, restore, validControl } from '../public/js/clock.js';
import { clockText, controlText } from '../public/js/format.js';

const control = (mode, bonus = 3000, base = [60e3, 60e3]) => ({ base, bonus, mode });
// Side 1 presses first, so side 0 has the first move, at time 1000.
const started = (...args) => { const g = newGame(control(...args)); press(g, 1, 1000); return g; };

test('the first press starts the opponent and is not a move', () => {
  const g = started('increment');
  assert.equal(g.turn, 0);
  assert.deepEqual(g.moves, [0, 0]);
  assert.deepEqual([remaining(g, 0, 6000), remaining(g, 1, 6000)], [55e3, 60e3]);
});
test('only the side to move can press', () => {
  const g = started('increment');
  assert.equal(press(g, 1, 2000), false);
  assert.equal(g.turn, 0);
  assert.equal(press(g, 0, 2000), true);
  assert.equal(g.turn, 1);
});
test('increment is added after every move', () => {
  const g = started('increment');
  press(g, 0, 11000);
  assert.equal(g.left[0], 53e3);
  assert.deepEqual(g.moves, [1, 0]);
});
test('bronstein returns at most the time spent', () => {
  const quick = started('bronstein'), slow = started('bronstein');
  press(quick, 0, 3000);
  press(slow, 0, 11000);
  assert.deepEqual([quick.left[0], slow.left[0]], [60e3, 53e3]);
});
test('delay waits before the clock runs down', () => {
  const g = started('delay');
  assert.deepEqual([remaining(g, 0, 3000), delayLeft(g, 3000)], [60e3, 1000]);
  assert.deepEqual([remaining(g, 0, 9000), delayLeft(g, 9000)], [55e3, 0]);
  press(g, 0, 9000);
  assert.equal(g.left[0], 55e3);
  assert.equal(delayLeft(g, 9000), 3000);
});
test('a pause costs no time, and keeps the delay and bronstein count', () => {
  for (const [mode, left] of [['increment', 58e3], ['bronstein', 58e3], ['delay', 58e3]]) {
    const g = started(mode);
    pause(g, 3000);
    assert.equal(press(g, 0, 50000), false);
    assert.equal(remaining(g, 0, 90000), mode === 'delay' ? 60e3 : 58e3);
    resume(g, 100000);
    press(g, 0, 103000);
    assert.equal(g.left[0], left, mode);
  }
});
test('the flag falls at zero and ends the game', () => {
  const g = started('increment');
  assert.equal(checkFlag(g, 60999), false);
  assert.equal(checkFlag(g, 61000), true);
  assert.deepEqual([g.phase, g.turn, remaining(g, 0, 99999)], ['over', 0, 0]);
  assert.equal(press(g, 0, 99999) || press(g, 1, 99999) || pause(g, 99999) || resume(g, 99999), false);
});
test('a press or a pause that comes too late does not save the player', () => {
  for (const late of [(g) => press(g, 0, 70000), (g) => pause(g, 70000)]) {
    const g = started('increment');
    assert.equal(late(g), false);
    assert.deepEqual([g.phase, g.left[0], g.moves[0]], ['over', 0, 0]);
  }
});
test('players can have different times', () => {
  const g = started('increment', 0, [300e3, 60e3]);
  press(g, 0, 11000);
  assert.deepEqual([remaining(g, 0, 21000), remaining(g, 1, 21000)], [290e3, 50e3]);
});
test('a stored game comes back paused, and a damaged one is refused', () => {
  const g = started('increment');
  pause(g, 5000);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(g))), g);
  resume(g, 6000);
  assert.equal(restore(JSON.parse(JSON.stringify(g))).phase, 'paused');
  for (const bad of [null, {}, { ...g, left: [1] }, { ...g, turn: 7 }, { ...g, spent: 'x' }, { ...g, control: {} }]) assert.equal(restore(bad), null);
});
test('time controls are checked', () => {
  assert.ok(validControl(control('delay')));
  assert.ok(!validControl(control('hourglass')));
  assert.ok(!validControl(control('increment', -1)));
  assert.ok(!validControl(control('increment', 0, [0, 60e3])));
  assert.ok(!validControl(control('increment', 0, [NaN, 60e3])));
});
test('times are shown as on a clock', () => {
  const shown = [[5400e3, '1:30:00'], [300e3, '5:00'], [299999, '4:59'], [65e3, '1:05'], [20e3, '0:20'], [19999, '0:19.9'], [9450, '0:09.4'], [0, '0:00.0']];
  for (const [ms, text] of shown) assert.equal(clockText(ms), text);
});
test('time controls have a short name', () => {
  assert.equal(controlText(control('increment', 3000, [300e3, 300e3])), '5 + 3');
  assert.equal(controlText(control('delay', 5000, [90e3, 90e3])), '1:30 d 5');
  assert.equal(controlText(control('bronstein', 0, [300e3, 60e3])), '5 | 1 + 0');
});
