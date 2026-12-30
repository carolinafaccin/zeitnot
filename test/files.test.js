import test from 'node:test';
import assert from 'node:assert/strict';
import { current, stamped } from '../scripts/stamp.mjs';

test('the service worker lists every published file as it is now', () => {
  assert.ok(current().join() === stamped().join(), 'run `npm run stamp`');
});
