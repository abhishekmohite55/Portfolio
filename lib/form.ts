// The contact form's rules, apart from the form so they can be tested (form.test.ts).
export type Field = 'name' | 'email' | 'phone' | 'time';

export const isMail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isPhone = (v: string) => /^\+?[\d\s()-]{7,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 7;

// The first problem in the form, or null. A meeting request needs an email; a message needs an email or a phone.
export function formError({ name, email, phone }: Record<'name' | 'email' | 'phone', string>, meeting: boolean): { text: string; fields: Field[] } | null {
  if (!name.trim()) return { text: 'Please add your name.', fields: ['name'] };
  if (meeting && !isMail(email)) return { text: 'Add your email to confirm the meeting.', fields: ['email'] };
  if (!email.trim() && !phone.trim()) return { text: 'Add an email or a phone number.', fields: ['email', 'phone'] };
  if (email.trim() && !isMail(email)) return { text: 'That email doesn’t look right.', fields: ['email'] };
  if (phone.trim() && !isPhone(phone)) return { text: 'That phone number doesn’t look right.', fields: ['phone'] };
  return null;
}

// A picked day and an "HH:MM" time, as the moment the call starts (in the visitor's own zone).
export function startOf(day: Date, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

// The time the picker starts on for a day: `usual` ("HH:MM"), or the next full hour when that has passed today.
export function firstTime(day: Date, usual: string, now: Date): string {
  if (startOf(day, usual) > now) return usual;
  return now.getHours() < 23 ? `${String(now.getHours() + 1).padStart(2, '0')}:00` : '23:30';
}

// That moment as a clock in `zone` shows it, with the zone's short name. No zone: the visitor's own.
export const inZone = (d: Date, zone?: string) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone, timeZoneName: 'short' }).format(d);
