import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cvFileName } from './cv.ts';

test('the CV name carries the day, with two digits each', () => {
  assert.equal(cvFileName('Abhishek_Mohite_Resume', new Date(2026, 11, 14)), 'Abhishek_Mohite_Resume_14-12-2026.pdf');
  assert.equal(cvFileName('CV', new Date(2027, 0, 5)), 'CV_05-01-2027.pdf');
});
