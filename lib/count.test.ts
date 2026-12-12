import { test } from 'node:test';
import assert from 'node:assert/strict';
import { format } from './count.ts';

test('count-up keeps the number format and lands on the value', () => {
  assert.equal(format('101,656', 1), '101,656');
  assert.equal(format('101,656', 0.5), '50,828');
  assert.equal(format('7.5', 1), '7.5');
  assert.equal(format('25', 0), '0');
});
