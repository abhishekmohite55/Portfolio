// The contact form's sender (owner, 17 Dec; docs/ideas/37). Replaces Web3Forms and hCaptcha.
// In order: rate limit by IP, Cloudflare Turnstile check, field checks, the site's daily email budget, then Resend.
// A meeting request sends 2 emails (the visitor's confirmation with the invite, and his copy); a message sends 1, to him.
// Secrets live only on the server: RESEND_API_KEY, TURNSTILE_SECRET, and the Upstash Redis pair Vercel adds
// (KV_REST_API_URL / KV_REST_API_TOKEN). Settings: config.yaml, contact.meeting and contact.limits.
import { readConfig } from '@/lib/config';
import { formError, isMail } from '@/lib/form';
import { detailsHtml, detailsRows, detailsText, ics, meetingHtml, meetingText, when, type Sent } from '@/lib/mail';

export const runtime = 'nodejs';

const REDIS_URL = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const DAY = 86400;

const fail = (status: number, error: string) => Response.json({ ok: false, error }, { status });

// Adds each amount to its counter (the counter expires `ttl` seconds after its first use) and gives back the new totals.
async function count(items: [key: string, by: number, ttl: number][]): Promise<number[]> {
  const res = await fetch(`${REDIS_URL}/pipeline`, {
    method: 'POST', headers: { Authorization: `Bearer ${REDIS_TOKEN}` }, cache: 'no-store', signal: AbortSignal.timeout(5000),
    // SET … NX starts a counter at 0 with its expiry only if it doesn't exist yet; INCRBY then adds.
    body: JSON.stringify(items.flatMap(([k, by, ttl]) => [['SET', `contact:${k}`, 0, 'EX', ttl, 'NX'], ['INCRBY', `contact:${k}`, by]])),
  });
  if (!res.ok) throw new Error(`Redis ${res.status}`);
  const out = (await res.json()) as { result?: number; error?: string }[];
  return items.map((_, i) => { const r = out[i * 2 + 1]; if (typeof r?.result !== 'number') throw new Error(`Redis: ${r?.error}`); return r.result; });
}

async function human(token: string, ip: string) {
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET ?? '', response: token, remoteip: ip }),
  });
  return ((await res.json()) as { success?: boolean }).success === true;
}

type Mail = { from: string; to: string[]; reply_to?: string; subject: string; html: string; text: string; attachments?: { filename: string; content: string; content_type: string }[] };
async function send(mail: Mail) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(mail),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 10000) return fail(413, 'That’s too long.');
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return fail(400, 'Bad request.'); }
  const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
  const { contact } = readConfig();
  const { meeting, limits, max_length, time_zone } = contact;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';

  const limited = !!(REDIS_URL && REDIS_TOKEN);
  // shortcut: with no Redis (local `npm run dev`) there are no limits; production refuses to send without them.
  const missing = [['RESEND_API_KEY', process.env.RESEND_API_KEY], ['TURNSTILE_SECRET', process.env.TURNSTILE_SECRET],
    ...(process.env.NODE_ENV === 'production' ? [['UPSTASH_REDIS_REST_URL', REDIS_URL], ['UPSTASH_REDIS_REST_TOKEN', REDIS_TOKEN]] : [])]
    .filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) {
    console.error(`contact form: missing env ${missing.join(', ')} (VERCEL_ENV=${process.env.VERCEL_ENV})`); // names only, never values
    return fail(503, 'The form isn’t connected yet. Please email me directly.');
  }

  try {
    if (limited) {
      const [hour, day] = await count([[`ip:h:${ip}`, 1, 3600], [`ip:d:${ip}`, 1, DAY]]);
      if (hour > limits.per_hour || day > limits.per_day) return fail(429, 'Too many requests. Please try again later, or email me directly.');
    }
    if (!(await human(str('token'), ip))) return fail(403, 'Couldn’t check you’re human. Please try again.');

    const f: Sent = { name: str('name'), email: str('email') || undefined, phone: str('phone') || undefined, message: str('message') || undefined };
    const start = str('start') ? new Date(str('start')) : null;
    let zone = str('zone') || time_zone;
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { zone = time_zone; }
    const bad = formError({ name: f.name, email: f.email ?? '', phone: f.phone ?? '' }, !!start);
    if (bad) return fail(400, bad.text);
    if (f.name.length > max_length.name || (f.email?.length ?? 0) > max_length.email || (f.message?.length ?? 0) > max_length.message || (f.phone?.length ?? 0) > 30) return fail(400, 'That’s too long.');
    if (start && (isNaN(+start) || start < new Date() || +start - Date.now() > 366 * DAY * 1000)) return fail(400, 'Please pick a time that hasn’t passed, within a year.');

    if (limited) {
      const today = new Date().toLocaleDateString('en-CA', { timeZone: time_zone });
      const [used] = await count([[`mails:${today}`, start ? 2 : 1, 2 * DAY]]);
      if (used > limits.emails_per_day) return fail(429, 'The form is busy today. Please email me directly.');
    }

    const s = { link: meeting.link, minutes: meeting.minutes, inbox: meeting.inbox, time_zone, links: contact.links };
    if (start && f.email && isMail(f.email)) {
      const m = { start, name: f.name, email: f.email, zone };
      const invite = [{ filename: 'invite.ics', content: Buffer.from(ics(m, s)).toString('base64'), content_type: 'text/calendar; method=REQUEST' }];
      await send({ from: meeting.from, to: [f.email], reply_to: meeting.inbox, subject: `Your call with Abhishek: ${when(start, zone)}`, html: meetingHtml(m, s), text: meetingText(m, s), attachments: invite });
      // His copy: same email in his zone, the visitor's details under it. The subject keeps "[Portfolio]" so Gmail can sort it.
      const mine = { ...m, zone: time_zone };
      await send({ from: meeting.from, to: [meeting.inbox], reply_to: f.email, subject: `[Portfolio] Meeting request: ${when(start, time_zone)} from ${f.name}`,
        html: meetingHtml(mine, s, detailsRows(f, 'Booked by')),
        text: `${detailsText(f)}\n\n${meetingText(mine, s)}`, attachments: invite });
    } else {
      await send({ from: meeting.from, to: [meeting.inbox], ...(f.email && { reply_to: f.email }), subject: `[Portfolio] Message from ${f.name}`, html: detailsHtml(f, 'Message'), text: detailsText(f) });
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error('contact form:', e);
    return fail(502, 'Couldn’t send just now. Please try again, or email me directly.');
  }
}
