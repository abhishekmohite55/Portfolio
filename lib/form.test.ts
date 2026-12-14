import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstTime, formError, inZone, isMail, isPhone, startOf } from './form.ts';

const form = { name: 'Asha', email: '', phone: '' };

test('email and phone formats', () => {
  for (const v of ['a@b.co', ' a.b+c@mail.example.com ']) assert.equal(isMail(v), true, v);
  for (const v of ['', 'a@b', 'a b@c.com', 'a@@b.com']) assert.equal(isMail(v), false, v);
  for (const v of ['+91 98765 43210', '(020) 123-4567']) assert.equal(isPhone(v), true, v);
  for (const v of ['', '12345', '98765abc43', '()()()()']) assert.equal(isPhone(v), false, v);
});

test('a message needs a name, and an email or a phone', () => {
  assert.deepEqual(formError({ ...form, name: ' ' }, false)?.fields, ['name']);
  assert.deepEqual(formError(form, false)?.fields, ['email', 'phone']);
  assert.deepEqual(formError({ ...form, email: 'nope' }, false)?.fields, ['email']);
  assert.deepEqual(formError({ ...form, phone: '123' }, false)?.fields, ['phone']);
  assert.equal(formError({ ...form, phone: '9876543210' }, false), null);
  assert.equal(formError({ ...form, email: 'a@b.co' }, false), null);
});

test('a meeting request needs an email, a phone is not enough', () => {
  assert.deepEqual(formError({ ...form, phone: '9876543210' }, true)?.fields, ['email']);
  assert.equal(formError({ ...form, email: 'a@b.co' }, true), null);
});

test('a call start is the picked day at the picked time', () => {
  assert.deepEqual(startOf(new Date(2026, 11, 16), '16:05'), new Date(2026, 11, 16, 16, 5));
});

test('the picker starts on the usual time, or the next full hour once that has passed today', () => {
  const day = new Date(2026, 11, 16);
  assert.equal(firstTime(day, '10:00', new Date(2026, 11, 15, 18, 20)), '10:00');
  assert.equal(firstTime(day, '10:00', new Date(2026, 11, 16, 8, 59)), '10:00');
  assert.equal(firstTime(day, '10:00', new Date(2026, 11, 16, 15, 20)), '16:00');
  assert.equal(firstTime(day, '10:00', new Date(2026, 11, 16, 23, 10)), '23:30');
});

test('a start time is shown in the zone asked for, with the right day', () => {
  const start = new Date('2026-12-16T21:30:00Z'); // 3 am on the 17th in India
  const ist = inZone(start, 'Asia/Kolkata');
  assert.match(ist, /17 Dec/);
  assert.match(ist, /3:00/);
  assert.match(ist, /IST/);
  assert.match(inZone(start, 'America/New_York'), /16 Dec.*4:30/);
});
