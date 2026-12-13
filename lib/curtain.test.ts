import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holePath, INSET, WIDE, wideShape } from './curtain.ts';

test('wideShape centres the opening at the given width', () => {
  const m = wideShape(0.3);
  assert.ok(Math.abs(m.a - 0.35) < 1e-9 && Math.abs(m.b - 0.65) < 1e-9 && m.y3 === WIDE.y3);
});

const nums = (p: string) => p.match(/-?\d+\.\d/g)!.map(Number);

test('opening runs from the top edge between the walls, inset a few px', () => {
  assert.ok(holePath(1000, 1000, WIDE).startsWith(`M${327 + INSET}.0 0.0 L${327 + INSET}.0 `));
});

test('dy moves the whole opening, top edge included', () => {
  assert.ok(holePath(1000, 1000, WIDE, -100).startsWith(`M${327 + INSET}.0 -100.0 `));
  assert.ok(holePath(1000, 1000, WIDE, -100).includes(` ${780 - INSET - 100}.0 `));
});

test('every point stays inside the opening', () => {
  const ns = nums(holePath(1000, 1000, WIDE));
  const xs = ns.filter((_, i) => i % 2 === 0), ys = ns.filter((_, i) => i % 2 === 1);
  assert.ok(Math.min(...xs) >= 327 + INSET - 0.05 && Math.max(...xs) <= 673 - INSET + 0.05);
  assert.ok(Math.max(...ys) <= 780 - INSET + 0.05);
});

test('a box (y0) stays inside its four edges and moves with dy', () => {
  const ns = nums(holePath(400, 800, { a: 0.1, b: 0.9, y0: 0.25, y3: 0.75, r: 0.08 }, -50));
  const xs = ns.filter((_, i) => i % 2 === 0), ys = ns.filter((_, i) => i % 2 === 1);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [40 + INSET, 360 - INSET]);
  assert.deepEqual([Math.min(...ys), Math.max(...ys)], [150 + INSET, 550 - INSET]);
});

test('corners stay within half the opening on a narrow U', () => {
  const ns = nums(holePath(100, 100, { a: 0.4, b: 0.6, y3: 0.8, r: 5 }));
  const xs = ns.filter((_, i) => i % 2 === 0);
  assert.ok(Math.min(...xs) >= 40 + INSET - 0.05 && Math.max(...xs) <= 60 - INSET + 0.05);
});
