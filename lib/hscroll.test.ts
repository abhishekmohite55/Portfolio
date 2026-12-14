import { test } from 'node:test';
import assert from 'node:assert/strict';
import { at, ease, nearest, remap, type Seg } from './hscroll.ts';

test('ease starts and ends still and passes the middle', () => {
  assert.equal(ease(0), 0); assert.equal(ease(1), 1); assert.equal(ease(0.5), 0.5);
});

const enterTravelExit: Seg[] = [
  { a: 1, b: 2, x0: 1000, x1: 0, fade: 'in' },
  { a: 2, b: 3, x0: 0, x1: -300 },
  { a: 4, b: 5, x0: -300, x1: -1400, fade: 'out' },
];

test('an element waits off screen and hidden until its first move', () => {
  assert.deepEqual(at(enterTravelExit, 0), { x: 1000, o: 0 });
  assert.deepEqual(at(enterTravelExit, 1), { x: 1000, o: 0 });
});

test('it holds between moves and ends gone', () => {
  assert.deepEqual(at(enterTravelExit, 2), { x: 0, o: 1 });
  assert.deepEqual(at(enterTravelExit, 3.5), { x: -300, o: 1 });
  assert.deepEqual(at(enterTravelExit, 9), { x: -1400, o: 0 });
});

test('mid move it is between the ends, and scrolling back retraces it', () => {
  const m = at(enterTravelExit, 1.5);
  assert.ok(m.x === 500 && m.o === 0.5);
  assert.deepEqual(at(enterTravelExit, 2.5), { x: -150, o: 1 });
});

test('an element that starts on screen is visible before it moves', () => {
  assert.deepEqual(at([{ a: 3, b: 4, x0: 0, x1: -500, fade: 'out' }], 0), { x: 0, o: 1 });
});

test('nearest picks the closest rest point', () => {
  assert.equal(nearest([0, 2, 5.5], 3.9), 5.5);
  assert.equal(nearest([0, 2, 5.5], 2.4), 2);
});

test('remap keeps the place when the timeline is rebuilt', () => {
  const from = [0, 2, 6, 10], to = [0, 3, 5, 9];
  assert.equal(remap(from, to, 0), 0);
  assert.equal(remap(from, to, 6), 5); // at a rest: the same rest
  assert.equal(remap(from, to, 4), 4); // halfway between two rests: still halfway
  assert.equal(remap(from, to, 10.5), 9.5); // past the end: the same distance past it
});

test('a straight move follows the scroll evenly; ease out is past half at mid move', () => {
  assert.equal(at([{ a: 0, b: 2, x0: 0, x1: -400, e: 'lin' }], 0.5).x, -100);
  assert.ok(at([{ a: 0, b: 1, x0: 0, x1: 100, e: 'out' }], 0.5).x > 80);
});
