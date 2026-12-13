import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekOf } from './week.ts';

test('a week runs Sunday to Saturday and crosses the year', () => {
  const days = weekOf(new Date(2026, 11, 30)); // Wednesday 30 Dec 2026
  assert.deepEqual(days.map((d) => d.getDate()), [27, 28, 29, 30, 31, 1, 2]);
  assert.equal(days[0].getDay(), 0);
  assert.equal(days[6].getFullYear(), 2027);
});

test('a Sunday starts its own week', () => {
  assert.equal(weekOf(new Date(2026, 11, 13))[0].getDate(), 13);
});
