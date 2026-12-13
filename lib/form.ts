// The contact form's rules, apart from the form so they can be tested (form.test.ts).
export type Field = 'name' | 'email' | 'phone';

export const isMail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isPhone = (v: string) => /^\+?[\d\s()-]{7,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 7;

// The first problem in the form, or null. A meeting request needs an email; a message needs an email or a phone.
export function formError({ name, email, phone }: Record<Field, string>, meeting: boolean): { text: string; fields: Field[] } | null {
  if (!name.trim()) return { text: 'Please add your name.', fields: ['name'] };
  if (meeting && !isMail(email)) return { text: 'Add your email to confirm the meeting.', fields: ['email'] };
  if (!email.trim() && !phone.trim()) return { text: 'Add an email or a phone number.', fields: ['email', 'phone'] };
  if (email.trim() && !isMail(email)) return { text: 'That email doesn’t look right.', fields: ['email'] };
  if (phone.trim() && !isPhone(phone)) return { text: 'That phone number doesn’t look right.', fields: ['phone'] };
  return null;
}

// 8 digits, ddmmyyyy, to a date; null when there is no such day (31 February).
export function parseDay(digits: string): Date | null {
  const d = +digits.slice(0, 2), m = +digits.slice(2, 4), dt = new Date(+digits.slice(4), m - 1, d);
  return dt.getDate() === d && dt.getMonth() === m - 1 ? dt : null;
}
