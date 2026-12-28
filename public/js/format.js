// Times and time controls as text.
export const TENTHS_BELOW = 20e3;
const two = (n) => String(n).padStart(2, '0');

// 1:30:00, 5:00 or, in the last seconds, 0:09.4
export function clockText(ms) {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  if (h) return `${h}:${two(m)}:${two(s % 60)}`;
  return `${m}:${two(s % 60)}${ms < TENTHS_BELOW ? `.${Math.floor(ms / 100) % 10}` : ''}`;
}
// Whole minutes as 5, anything else as 1:30
function baseText(ms) {
  const s = ms / 1000;
  return s % 60 ? `${Math.floor(s / 60)}:${two(s % 60)}` : String(s / 60);
}
const SIGN = { increment: '+', bronstein: 'b', delay: 'd' };
export function controlText({ base, bonus, mode }) {
  const [bottom, top] = base.map(baseText);
  return `${bottom === top ? bottom : `${bottom} | ${top}`} ${SIGN[bonus ? mode : 'increment']} ${bonus / 1000}`;
}
