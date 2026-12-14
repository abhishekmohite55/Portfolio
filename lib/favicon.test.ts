import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withoutCursor } from './favicon.ts';

test('the blink removes only the cursor from app/icon.svg', () => {
  const svg = readFileSync('app/icon.svg', 'utf8'), off = withoutCursor(svg);
  assert.ok(svg.includes('id="cursor"') && !off.includes('id="cursor"'));
  assert.equal(off.match(/<path/g)?.length, 2);
  assert.ok(!off.includes('<rect'));
});
