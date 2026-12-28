// The rules of a chess clock, with no screen and no timers. Times are in milliseconds and
// `now` always comes from the caller. The two sides are 0 (bottom) and 1 (top).
//
// Bonus modes, for a bonus of b per move:
//   increment  b is added after every move (Fischer)
//   bronstein  the time spent on the move comes back, up to b
//   delay      the clock waits b before it starts to run down (US delay)
export const MODES = ['increment', 'bronstein', 'delay'];
export const MAX_BASE = 10 * 3600e3 - 1000, MAX_BONUS = 600e3;
export const other = (side) => 1 - side;

const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export const validControl = (c) => Array.isArray(c?.base) && c.base.length === 2 && c.base.every((b) => whole(b, 1000, MAX_BASE))
  && whole(c.bonus, 0, MAX_BONUS) && MODES.includes(c.mode);

export const newGame = (control) => ({
  control, left: [...control.base], moves: [0, 0],
  phase: 'ready', // ready, running, paused or over
  turn: null, // whose clock is running
  spent: 0, // time used in this move before the last pause
  since: null, // when the clock last started to run
});

export const spentNow = (g, now) => g.spent + (g.phase === 'running' ? now - g.since : 0);
export function remaining(g, side, now) {
  if (side !== g.turn || g.phase === 'over') return g.left[side];
  const free = g.control.mode === 'delay' ? g.control.bonus : 0;
  return Math.max(0, g.left[side] - Math.max(0, spentNow(g, now) - free));
}
export const delayLeft = (g, now) => (g.turn === null || g.phase === 'over' || g.control.mode !== 'delay' ? 0 : Math.max(0, g.control.bonus - spentNow(g, now)));

// Each step below changes the game and returns true, or returns false when it does not apply.

// Stops the game when the running clock reaches zero.
export function checkFlag(g, now) {
  if (g.phase !== 'running' || remaining(g, g.turn, now) > 0) return false;
  g.left[g.turn] = 0;
  g.phase = 'over';
  g.since = null;
  return true;
}
// A player presses their side: before the game this starts the opponent's clock, and
// during the game it ends the player's move.
export function press(g, side, now) {
  if (g.phase === 'running' && side === g.turn) {
    if (checkFlag(g, now)) return false;
    const { mode, bonus } = g.control;
    const back = mode === 'increment' ? bonus : mode === 'bronstein' ? Math.min(bonus, spentNow(g, now)) : 0;
    g.left[side] = remaining(g, side, now) + back;
    g.moves[side]++;
  } else if (g.phase !== 'ready') return false;
  g.turn = other(side);
  g.phase = 'running';
  g.spent = 0;
  g.since = now;
  return true;
}
export function pause(g, now) {
  if (g.phase !== 'running' || checkFlag(g, now)) return false;
  g.spent = spentNow(g, now);
  g.since = null;
  g.phase = 'paused';
  return true;
}
export function resume(g, now) {
  if (g.phase !== 'paused') return false;
  g.since = now;
  g.phase = 'running';
  return true;
}

// Rebuilds a stored game, or returns null if it is damaged. A game that was running when it
// was stored comes back paused, because its timestamps mean nothing in a new page.
export function restore(stored) {
  const g = stored, count = (n) => whole(n, 0, 1e6), time = (n) => Number.isFinite(n) && n >= 0;
  if (!validControl(g?.control) || !['ready', 'running', 'paused', 'over'].includes(g.phase)) return null;
  if (![g.left, g.moves].every((a) => Array.isArray(a) && a.length === 2)) return null;
  if (!g.left.every(time) || !g.moves.every(count) || !time(g.spent)) return null;
  if (g.phase === 'ready') return newGame(g.control);
  if (g.turn !== 0 && g.turn !== 1) return null;
  return { control: g.control, left: g.left, moves: g.moves, phase: g.phase === 'over' ? 'over' : 'paused', turn: g.turn, spent: g.spent, since: null };
}
