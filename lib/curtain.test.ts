import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closedShape, curtainPath, holePath, WIDE } from './curtain.ts';

test('open curtain keeps the sketch shape', () => {
  assert.deepEqual(closedShape(WIDE, 0), { ...WIDE, flat: 0 });
});

test('closed curtain is a flat line across the full width', () => {
  const s = closedShape(WIDE, 1);
  assert.equal(s.a, 0);
  assert.equal(s.b, 1);
  assert.equal(s.y1 + s.y2 + s.y3, 0);
});

test('walls shrink faster than the bottom, so depths stay ordered', () => {
  for (const e of [0.1, 0.4, 0.8]) {
    const s = closedShape(WIDE, e);
    assert.ok(s.y1 <= s.y2 && s.y2 <= s.y3, `order broken at e=${e}`);
  }
});

test('fully closed path has no opening', () => {
  assert.equal(curtainPath(100, 100, WIDE, 1), 'M0 0 H100 V100 H0 Z');
});

test('dy moves the whole opening, top edge included', () => {
  assert.ok(holePath(100, 100, WIDE, -100).startsWith('M0 -100.0 '));
  assert.ok(holePath(100, 100, WIDE).startsWith('M0 0.0 '));
});
