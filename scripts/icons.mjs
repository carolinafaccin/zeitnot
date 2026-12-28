// Draws the app icon (a clock face split between the two sides) and writes the PNG files.
// Run with: node scripts/icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const DARK = hex('#1F2417'), LIGHT = hex('#FFF8F3'), HAND = hex('#D94701');

// Distance from (x, y) to the segment from the centre to (a, b).
function toHand(x, y, a, b) {
  const t = Math.max(0, Math.min(1, (x * a + y * b) / (a * a + b * b)));
  return Math.hypot(x - t * a, y - t * b);
}
function color(px, py) {
  const x = px - 0.5, y = py - 0.5, r = Math.hypot(x, y);
  if (toHand(x, y, 0, -0.2) < 0.026 || toHand(x, y, 0.13, 0.075) < 0.026) return HAND;
  const face = r < 0.33 && r > 0.275;
  return (y < 0) === face ? LIGHT : DARK;
}
function png(size) {
  const S = 4, raw = Buffer.alloc(size * (size * 3 + 1));
  for (let j = 0, p = 0; j < size; j++) {
    raw[p++] = 0;
    for (let i = 0; i < size; i++) {
      const sum = [0, 0, 0];
      for (let a = 0; a < S * S; a++) color((i + ((a % S) + 0.5) / S) / size, (j + (Math.floor(a / S) + 0.5) / S) / size).forEach((c, k) => { sum[k] += c; });
      for (const c of sum) raw[p++] = Math.round(c / (S * S));
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
for (const size of [180, 192, 512]) writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png(size));
