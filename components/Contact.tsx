import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SiteConfig } from '@/lib/config';
import { firstTime, formError, startOf, type Field } from '@/lib/form';
import { weekOf } from '@/lib/week';
import Headline from './Headline';
import TimeWheel from './TimeWheel';
import { SendButton, type SendStatus } from './ui/xevrion-send-button';

// Stage 7: Contact and footer, the last screen (from contact-footer-demo.html). One centred glass card:
// the ways to reach him in a row on top; below, a square one-date calendar with a start time under it,
// beside the form. Picking a date turns the form into a meeting request, and then email is required; picking it again clears it.
// Heading to footer fit one screen. Content: config.yaml (contact:, footer:); styles: app/contact.css.
// Sending (owner, 17 Dec; docs/ideas/37): the browser posts to the site's own /api/contact, which checks the
// Cloudflare Turnstile token, rate-limits, and emails through Resend: a message to his inbox; a meeting request to the
// visitor (confirmation, meeting link, calendar invite) and to him. Web3Forms and hCaptcha are gone.
// Turnstile (owner chose it over hCaptcha, 17 Dec): loads once the visitor enters the form, mostly invisible, never a puzzle;
// it shows a box only when it wants one tick. A hidden "botcheck" box is still the spam honeypot.

// Real logos (owner, 13 Dec): Gmail, LinkedIn, and a plain blue phone. Each path is [colour, shape].
const ICON: Record<string, { box: string; paths: [string, string][] }> = {
  email: { box: '52 42 88 66', paths: [
    ['#4285f4', 'M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6'],
    ['#34a853', 'M120 108h14c3.32 0 6-2.69 6-6V59l-20 15'],
    ['#fbbc04', 'M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2'],
    ['#ea4335', 'M72 74V48l24 18 24-18v26L96 92'],
    ['#c5221f', 'M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2'],
  ] },
  linkedin: { box: '0 0 24 24', paths: [
    ['#fff', 'M2 2h20v20H2z'],
    ['#0a66c2', 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'],
  ] },
  phone: { box: '3 3 18 18', paths: [
    ['#4285f4', 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z'],
  ] },
};
// Footer social icons: one-colour outlines (paths from Lucide, ISC licence), like his reference (13 Dec).
const SOCIAL: Record<string, string> = {
  linkedin: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  github: 'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 3.5c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 10.5c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2',
  email: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM22 7l-10 7L2 7',
  phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z',
  instagram: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37zM17.5 6.5h.01',
};
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const fmtM = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const fmtD = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const startOfToday = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
// The first render uses a fixed day, the same on the server and in the browser; the visitor's own date replaces it right after.
const FIRST_RENDER_DAY = new Date(2000, 0, 1);
const CAPTCHA_LOAD_MS = 10000; // give up if Turnstile has no token by then (blocked or offline)
type Turnstile = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void };
declare global { interface Window { turnstile?: Turnstile } }

export default function Contact({ config }: { config: SiteConfig }) {
  const { contact, footer } = config;
  const [mounted, setMounted] = useState(false);
  const today = mounted ? startOfToday() : FIRST_RENDER_DAY;
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState<Date | null>(null);
  const [week, setWeek] = useState(today); // phones: any day of the week on show
  const [time, setTime] = useState(''); // call start, HH:MM in the visitor's zone; empty until a day is picked
  const timeBox = useRef<HTMLDivElement>(null);
  const [bad, setBad] = useState<Field[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [status, setStatus] = useState<SendStatus>('idle');
  const [captchaOn, setCaptchaOn] = useState(false); // loads Turnstile only once the visitor enters the form
  const captchaBox = useRef<HTMLDivElement>(null), captchaId = useRef<string>(undefined), token = useRef('');

  useEffect(() => {
    const t = startOfToday();
    setMounted(true); setWeek(t); setView(new Date(t.getFullYear(), t.getMonth(), 1));
  }, []);

  // Turnstile runs its check as soon as it loads and keeps a fresh token ready; the script is added once per page.
  useEffect(() => {
    if (!captchaOn) return;
    const render = () => {
      if (captchaId.current || !captchaBox.current || !window.turnstile) return;
      captchaId.current = window.turnstile.render(captchaBox.current, {
        sitekey: contact.turnstile_sitekey, theme: 'dark', appearance: 'interaction-only',
        callback: (t: string) => { token.current = t; }, 'expired-callback': () => { token.current = ''; },
      });
    };
    let s = document.getElementById('cf-turnstile') as HTMLScriptElement | null;
    if (window.turnstile) render();
    else {
      if (!s) {
        s = Object.assign(document.createElement('script'), { id: 'cf-turnstile', async: true, src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit' });
        document.head.appendChild(s);
      }
      s.addEventListener('load', render);
    }
    return () => {
      s?.removeEventListener('load', render);
      if (captchaId.current) window.turnstile?.remove(captchaId.current);
      captchaId.current = undefined; token.current = '';
    };
  }, [captchaOn, contact.turnstile_sitekey]);

  // The token Turnstile is holding, waiting up to CAPTCHA_LOAD_MS for one (it may be showing its box).
  const captchaToken = () => new Promise<string>((resolve, reject) => {
    const until = Date.now() + CAPTCHA_LOAD_MS;
    const look = () => token.current ? resolve(token.current) : Date.now() > until ? reject(new Error('no Turnstile token')) : setTimeout(look, 200);
    look();
  });

  // The picked day again clears it (owner, 14 Dec), and its time with it.
  const pick = (d: Date | null) => {
    const next = d && d.getTime() === picked?.getTime() ? null : d;
    setPicked(next);
    if (next) {
      setView(new Date(next.getFullYear(), next.getMonth(), 1));
      setTime((t) => (t && startOf(next, t) > new Date() ? t : firstTime(next, contact.start_time, new Date())));
    } else { setTime(''); setBad((b) => b.filter((f) => f !== 'time')); }
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status !== 'idle') return; // ignore clicks while sending or showing Sent
    const form = e.currentTarget, f = new FormData(form), name = String(f.get('name') ?? ''), email = String(f.get('email') ?? ''), phone = String(f.get('phone') ?? '');
    const error = formError({ name, email, phone }, !!picked);
    setBad(error?.fields ?? []);
    if (error) {
      setMsg({ ok: false, text: error.text });
      form.querySelector<HTMLInputElement>(`[name="${error.fields[0]}"]`)?.focus();
      return;
    }
    const start = picked && time ? startOf(picked, time) : null;
    if (start && start < new Date()) {
      setBad(['time']); setMsg({ ok: false, text: 'That time has already passed.' });
      timeBox.current?.querySelector<HTMLElement>('[role=listbox]')?.focus();
      return;
    }
    // Success has no text: the button turns green with "Sent" (owner, 13 Dec), then is ready again.
    const done = () => {
      setMsg(null); setStatus('sent');
      form.reset(); pick(null);
      setTimeout(() => setStatus('idle'), 2400);
    };
    if (f.get('botcheck')) return done(); // a bot ticked the hidden box: look sent, send nothing
    // The server checks everything again; the start goes as a moment, with the visitor's zone for their email.
    const body = {
      name, email, phone, message: String(f.get('message') ?? ''),
      ...(start && { start: start.toISOString(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    };
    setStatus('sending'); setMsg(null);
    let said = ''; // the server's own words (too many requests, a field), when it gives some
    try {
      const res = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, token: await captchaToken() }),
        signal: AbortSignal.timeout(contact.send_timeout_ms),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) { said = data.error ?? ''; throw new Error(`HTTP ${res.status}`); }
      done();
    } catch {
      setStatus('idle');
      setMsg({ ok: false, text: said || 'Couldn’t send just now. Please try again, or email me directly.' });
    } finally {
      token.current = ''; // a token works once
      if (captchaId.current) window.turnstile?.reset(captchaId.current);
    }
  };

  const y = view.getFullYear(), m = view.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
  const atStart = view <= new Date(today.getFullYear(), today.getMonth(), 1);
  const shift = (k: number) => setView(new Date(y, m + k, 1));
  const days = weekOf(week), shiftWeek = (k: number) => setWeek(new Date(days[0].getFullYear(), days[0].getMonth(), days[0].getDate() + 7 * k));
  const invalid = (f: Field) => bad.includes(f) || undefined;

  return (
    <div className="cf">
      <section className="contact" id="contact" aria-labelledby="cf-h">
        <div className="cf-wrap">
          <p className="eyebrow">{contact.eyebrow}</p>
          <h2 id="cf-h"><Headline text={contact.heading} /></h2>
          <div className="cf-card">
            <ul className="cf-ways" aria-label="Reach me directly">
              {contact.links.map((l) => {
                const ext = l.href.startsWith('http');
                return (
                  <li key={l.kind}>
                    <a href={l.href} aria-label={`${l.kind}: ${l.value}`} {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                      <span className="cf-ico"><svg viewBox={ICON[l.kind]?.box} aria-hidden="true">{ICON[l.kind]?.paths.map(([fill, d]) => <path key={d} fill={fill} d={d} />)}</svg></span>
                      <span>{l.value}</span>
                    </a>
                  </li>
                );
              })}
            </ul>

            <div className="cf-sec">
              <h3>Schedule a meeting</h3>
              {/* Always 6 week rows, so the square never changes size between months. */}
              <div className="cf-cal" role="group" aria-label="Choose a day">
                <div className="cf-cal-top">
                  <button className="cf-nav" type="button" aria-label="Previous month" disabled={atStart} onClick={() => shift(-1)}>&lsaquo;</button>
                  <p aria-live="polite">{fmtM.format(view)}</p>
                  <button className="cf-nav" type="button" aria-label="Next month" onClick={() => shift(1)}>&rsaquo;</button>
                </div>
                {WD.map((d) => <span key={d} className="cf-wd" aria-hidden="true">{d}</span>)}
                {Array.from({ length: first }, (_, i) => <span key={`a${i}`} />)}
                {Array.from({ length: n }, (_, i) => {
                  const dt = new Date(y, m, i + 1);
                  return (
                    <button key={i} type="button" className="cf-day" aria-label={fmtD.format(dt)} disabled={dt < today}
                      aria-current={dt.getTime() === today.getTime() ? 'date' : undefined} aria-pressed={picked?.getTime() === dt.getTime()} onClick={() => pick(dt)}>{i + 1}</button>
                  );
                })}
                {Array.from({ length: 42 - first - n }, (_, i) => <span key={`b${i}`} />)}
              </div>
              {/* Phones: one week at a time, no typed date (owner, 13 Dec, from his mini-calendar). CSS shows one calendar or the other. */}
              <div className="cf-week" role="group" aria-label="Choose a day">
                <div className="cf-cal-top">
                  <button className="cf-nav" type="button" aria-label="Previous week" disabled={days[0] <= today} onClick={() => shiftWeek(-1)}>&lsaquo;</button>
                  <p aria-live="polite">{fmtM.format(days[3])}</p>
                  <button className="cf-nav" type="button" aria-label="Next week" onClick={() => shiftWeek(1)}>&rsaquo;</button>
                </div>
                {WD.map((d) => <span key={d} className="cf-wd" aria-hidden="true">{d}</span>)}
                {days.map((dt) => (
                  <button key={dt.getTime()} type="button" className="cf-day" aria-label={fmtD.format(dt)} disabled={dt < today}
                    aria-current={dt.getTime() === today.getTime() ? 'date' : undefined} aria-pressed={picked?.getTime() === dt.getTime()} onClick={() => pick(dt)}>{dt.getDate()}</button>
                ))}
              </div>
              {/* One start time, any time (owner, 14 Dec; it took the place of the typed date). The email also gives it in contact.time_zone. */}
              <div className="cf-time"><span>Start time</span>
                <TimeWheel boxRef={timeBox} value={time || contact.start_time} minuteStep={contact.minute_step} disabled={!picked} invalid={invalid('time')}
                  onChange={(t) => { setTime(t); setBad((b) => b.filter((f) => f !== 'time')); }} />
              </div>
            </div>

            <div className="cf-sec">
              <h3>Send a message</h3>
              <p className="cf-sub">Name, and an email or phone.</p>
              <form className="cf-form" suppressHydrationWarning noValidate onSubmit={onSubmit} onFocus={() => setCaptchaOn(true)} aria-busy={status === 'sending'}>
                <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: 'none' }} />
                <label><span>Name <em>*</em></span><input name="name" maxLength={contact.max_length.name} suppressHydrationWarning autoComplete="name" required aria-invalid={invalid('name')} /></label>
                <label>Email<input name="email" maxLength={contact.max_length.email} suppressHydrationWarning type="email" inputMode="email" autoComplete="email" aria-invalid={invalid('email')} /></label>
                <label>Phone<input name="phone" suppressHydrationWarning type="tel" inputMode="tel" autoComplete="tel" aria-invalid={invalid('phone')} /></label>
                <label className="cf-grow">Message (optional)<textarea name="message" maxLength={contact.max_length.message} suppressHydrationWarning /></label>
                <div className="cf-send">
                  <SendButton className="cf-btn" status={status} label={picked ? 'Request meeting' : 'Send message'} />
                  {/* Errors show as a small "!" (owner, 13 Dec); the red field outline says where. The words stay for screen readers and on hover. */}
                  <p className="cf-msg" role="status">{msg && <span className="cf-bang" title={msg.text}><span aria-hidden="true">!</span><span className="sr-only">{msg.text}</span></span>}</p>
                </div>
                <div ref={captchaBox} className="cf-captcha" />
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Footer: a code editor's status bar. In the horizontal scroll it slides up last, below the pinned Contact
          (owner, 12 Dec: "only the footer comes normal from bottom"). */}
      <footer className="cf-foot">
        {footer.items.map((t) => <span key={t}>{t}</span>)}
        <span><i className="cf-dot" aria-hidden="true" />{footer.status}</span>
        <ul className="cf-social" aria-label="Social links">
          {footer.socials.map((l) => {
            const ext = l.href.startsWith('http');
            return (
              <li key={l.kind}>
                <a href={l.href} aria-label={l.label} title={l.label} {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SOCIAL[l.kind]} /></svg>
                </a>
              </li>
            );
          })}
        </ul>
        <a className="cf-top" href="#">&uarr; back to top</a>
        <span>{footer.copyright}</span>
      </footer>
    </div>
  );
}
