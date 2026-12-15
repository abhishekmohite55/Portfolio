import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetFits, sheetSize } from './sheet.ts';

const meta = { perSheet: 80, cols: 10, w: 539, h: 603, pad: 2 }; // public/character/meta.json

test('the sheet size comes from the frame grid', () => {
  assert.deepEqual(sheetSize(meta), { w: 5430, h: 4856 });
});

test('a 4096px phone cannot load the sheet; 8192px can', () => {
  assert.equal(sheetFits(meta, 4096), false);
  assert.equal(sheetFits(meta, 8192), true);
  assert.equal(sheetFits(meta, 0), false); // no WebGL at all
});

test('the small set (repack_sheets.py: 7 x 6) fits a 4096px phone', () => {
  const small = { ...meta, perSheet: 42, cols: 7 };
  assert.deepEqual(sheetSize(small), { w: 3801, h: 3642 });
  assert.equal(sheetFits(small, 4096), true);
});
