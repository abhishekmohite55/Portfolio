import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formError, isMail, isPhone, parseDay } from './form.ts';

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

test('typed dates: real days only', () => {
  assert.deepEqual(parseDay('29022028'), new Date(2028, 1, 29));
  for (const v of ['29022027', '31042027', '00012027', '01132027']) assert.equal(parseDay(v), null, v);
});
