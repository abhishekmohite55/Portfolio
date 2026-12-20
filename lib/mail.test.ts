import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailsHtml, ics, meetingHtml } from './mail.ts';

const s = { link: 'https://meet.google.com/jck-pnup-pwr', minutes: 60, inbox: 'me@example.com', time_zone: 'Asia/Kolkata',
  links: [{ kind: 'phone' as const, value: '+91 1', href: 'tel:+911' }] };
const m = { start: new Date('2027-01-05T04:30:00Z'), name: 'Riya, "<b>" Shah', email: 'riya@example.com', zone: 'Europe/London' };

test('the invite runs one hour, in UTC, with short lines', () => {
  const cal = ics(m, s, new Date('2026-12-18T00:00:00Z'));
  assert.match(cal, /DTSTART:20270105T043000Z\r\n/);
  assert.match(cal, /DTEND:20270105T053000Z\r\n/);
  assert.match(cal, /TRIGGER:-PT15M/);
  assert.ok(cal.split('\r\n').every((l) => l.length <= 75));
  assert.match(cal, /SUMMARY:Call: Riya\\, "<b>" Shah/);
});

test('a name with line breaks cannot add lines to the invite', () => {
  const cal = ics({ ...m, name: 'Riya\r\nURL:https://evil.example\nX' }, s);
  assert.ok(!/^URL:https:\/\/evil/m.test(cal));
  assert.match(cal, /CN="RiyaURL:https:\/\/evil.exampleX"/);
});

test('the email escapes what the visitor typed and gives his time too', () => {
  const html = meetingHtml(m, s);
  assert.ok(html.includes('Hi Riya,') && !html.includes('<b>"'));
  assert.match(html, /10:00 am IST/);
  assert.ok(!meetingHtml({ ...m, zone: 'Asia/Kolkata' }, s).includes('My time'));
  assert.ok(!detailsHtml({ name: '<script>' }, 'Message').includes('<script>'));
});
