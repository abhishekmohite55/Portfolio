// The emails the contact form sends through Resend (app/api/contact/route.ts), and the meeting's calendar invite.
// Built from demo/meeting-email (owner, 17 Dec; docs/ideas/37). Tables and inline styles: what Gmail, Outlook and Apple Mail all show.
import type { ContactLink } from './config.ts';

export type Meeting = { start: Date; name: string; email: string; zone: string };
export type MailSettings = { link: string; minutes: number; inbox: string; time_zone: string; links: ContactLink[] };

const LIME = '#C6FF3D';
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const when = (d: Date, zone: string) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone, timeZoneName: 'short' }).format(d);
const clock = (d: Date, zone: string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: zone, timeZoneName: 'short' }).format(d);
const endOf = (m: Meeting, s: MailSettings) => new Date(m.start.getTime() + s.minutes * 60000);
const firstName = (name: string) => name.trim().split(/\s+/)[0];

// ---- Calendar invite (.ics, RFC 5545): lines end in CRLF and are folded at 75 characters ----
const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = (line: string) => { const out = []; while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); } out.push(line); return out.join('\r\n'); };

export function ics(m: Meeting, s: MailSettings, now = new Date()) {
  const phone = s.links.find((l) => l.kind === 'phone')?.value;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//abhishekmohite.in//meeting//EN', 'METHOD:REQUEST', 'BEGIN:VEVENT',
    `UID:${m.start.getTime()}-${now.getTime().toString(36)}@abhishekmohite.in`,
    `DTSTAMP:${icsDate(now)}`, `DTSTART:${icsDate(m.start)}`, `DTEND:${icsDate(endOf(m, s))}`,
    `SUMMARY:${icsText(`Call: ${m.name} × Abhishek Mohite`)}`,
    `DESCRIPTION:${icsText(`Join: ${s.link}\nQuestions? ${s.inbox}${phone ? ` · ${phone}` : ''}`)}`,
    `LOCATION:${icsText(s.link)}`, `URL:${s.link}`,
    `ORGANIZER;CN=Abhishek Mohite:mailto:${s.inbox}`,
    `ATTENDEE;CN="${m.name.replace(/["\\\x00-\x1f\x7f]/g, '')}";RSVP=TRUE:mailto:${m.email}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Call with Abhishek in 15 minutes', 'TRIGGER:-PT15M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

const shell = (rows: string) => `<!doctype html><html><body style="margin:0;background:#000;padding:32px 12px;font-family:'DejaVu Sans Mono',Menlo,Consolas,monospace">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0d0d0d;border:1px solid #222;border-radius:16px">
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:bold;line-height:1.25;color:#fff">{&gt;ABHISHEK<br>&nbsp;<span style="color:${LIME}">↳</span>MOHITE}</td></tr>
${rows}
</table></td></tr></table></body></html>`;
const row = (k: string, v: string) => `<tr><td style="padding:6px 0;color:#8a8a8a;font-size:13px;width:110px;vertical-align:top">${k}</td><td style="padding:6px 0;color:#f2f2f2;font-size:14px">${v}</td></tr>`;

// The visitor's confirmation. His own copy: zone = his time zone, and `extra` (detailsRows) under it.
export function meetingHtml(m: Meeting, s: MailSettings, extra = '') {
  const end = endOf(m, s), link = esc(s.link);
  return shell(`<tr><td style="padding:8px 28px 0;color:${LIME};font-size:12px;letter-spacing:2px">~ MEETING CONFIRMED</td></tr>
<tr><td style="padding:16px 28px 0;color:#f2f2f2;font-size:15px;line-height:1.6">Hi ${esc(firstName(m.name))},<br><br>Thank you for booking a call. I'm looking forward to talking with you. The invite is attached, so it's one tap to add it to your calendar.</td></tr>
<tr><td style="padding:20px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #222;border-bottom:1px solid #222">
${row('Date', esc(new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: m.zone }).format(m.start)))}
${row('Time', `${esc(clock(m.start, m.zone))} to ${esc(clock(end, m.zone))}`)}
${m.zone === s.time_zone ? '' : row('My time', `${esc(clock(m.start, s.time_zone))} to ${esc(clock(end, s.time_zone))}`)}
${row('Length', `${s.minutes} minutes`)}
${row('Where', `<a href="${link}" style="color:${LIME}">${esc(s.link.replace(/^https:\/\//, ''))}</a>`)}
</table></td></tr>
<tr><td style="padding:24px 28px 0"><a href="${link}" style="display:inline-block;background:${LIME};color:#000;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;border-radius:999px">Join the call →</a></td></tr>
<tr><td style="padding:24px 28px 0;color:#8a8a8a;font-size:13px;line-height:1.8">Need to move it or ask something? Just reply to this email, or reach me here:<br>
${s.links.map((l) => `${l.kind === 'linkedin' ? 'LinkedIn' : l.kind[0].toUpperCase() + l.kind.slice(1)}: <a href="${esc(l.href)}" style="color:#f2f2f2">${esc(l.value)}</a>`).join('<br>')}</td></tr>
<tr><td style="padding:24px 28px 28px;color:#f2f2f2;font-size:14px">See you soon,<br>Abhishek <span style="color:${LIME}">_</span></td></tr>${extra}`);
}

export const meetingText = (m: Meeting, s: MailSettings) =>
  `Hi ${firstName(m.name)},\n\nThank you for booking a call. The invite is attached.\n\nWhen: ${when(m.start, m.zone)} (${s.minutes} minutes)\nJoin: ${s.link}\n\n${s.links.map((l) => `${l.kind}: ${l.value}`).join('\n')}\n\nSee you soon,\nAbhishek`;

// What the visitor typed, for his inbox (a message, or the details under his meeting copy).
export type Sent = { name: string; email?: string; phone?: string; message?: string };
export const detailsText = (f: Sent) =>
  [`Name: ${f.name}`, f.email && `Email: ${f.email}`, f.phone && `Phone: ${f.phone}`, f.message && `\n${f.message}`].filter(Boolean).join('\n');
export const detailsRows = (f: Sent, kind: string) => `<tr><td style="padding:8px 28px 0;color:${LIME};font-size:12px;letter-spacing:2px">~ ${esc(kind.toUpperCase())}</td></tr>
<tr><td style="padding:16px 28px 28px;color:#f2f2f2;font-size:14px;line-height:1.7;white-space:pre-wrap">${esc(detailsText(f))}</td></tr>`;
export const detailsHtml = (f: Sent, kind: string) => shell(detailsRows(f, kind));
