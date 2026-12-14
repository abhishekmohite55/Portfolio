import { test } from 'node:test';
import assert from 'node:assert/strict';
import { introScript, isHardRefresh, playedRecently } from './intro.ts';

const HOUR = 3_600_000, now = 1_800_000_000_000;

test('the intro is skipped only within the hours set', () => {
  assert.equal(playedRecently(0, 2, now), false); // never played
  assert.equal(playedRecently(now - HOUR, 2, now), true);
  assert.equal(playedRecently(now - 2 * HOUR, 2, now), false);
  assert.equal(playedRecently(now - 1, 0, now), false); // 0 hours: plays every time
  assert.equal(playedRecently(now + HOUR, 2, now), false); // the clock was set back
});

test('the script in the page head marks the page only when the intro played recently', () => {
  const marks = (last: string | null) => {
    const added: string[] = [];
    new Function('localStorage', 'document', introScript(2))({ getItem: () => last }, { documentElement: { classList: { add: (c: string) => added.push(c) } } });
    return added;
  };
  assert.deepEqual(marks(String(Date.now() - HOUR)), ['skip-intro']);
  assert.deepEqual(marks(String(Date.now() - 3 * HOUR)), []);
  assert.deepEqual(marks(null), []);
});

test('hard refresh keys are told apart from a normal refresh', () => {
  const press = (key: string, on: object = {}) => isHardRefresh({ key, ctrlKey: false, metaKey: false, shiftKey: false, ...on });
  assert.equal(press('R', { ctrlKey: true, shiftKey: true }), true);
  assert.equal(press('r', { metaKey: true, shiftKey: true }), true);
  assert.equal(press('F5', { ctrlKey: true }), true);
  assert.equal(press('F5', { shiftKey: true }), true);
  assert.equal(press('r', { ctrlKey: true }), false);
  assert.equal(press('F5'), false);
  assert.equal(press('R', { shiftKey: true }), false); // typing a capital R
});
