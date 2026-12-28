import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);
test('the service worker stores every published file', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const listed = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  const actual = readdirSync(root, { recursive: true }).map((f) => `/${f.replaceAll('\\', '/')}`)
    .filter((f) => /\.\w+$/.test(f) && !['/sw.js', '/.DS_Store'].includes(f)).map((f) => (f === '/index.html' ? '/' : f)).sort();
  assert.deepEqual(listed, actual);
});
