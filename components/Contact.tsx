import { useEffect, useRef, useState, type FormEvent } from 'react';
import HCaptcha from '@hcaptcha/react-hcaptcha';
import type { SiteConfig } from '@/lib/config';
import { weekOf } from '@/lib/week';
import Headline from './Headline';
import { SendButton, type SendStatus } from './ui/xevrion-send-button';

// Stage 7: Contact and footer, the last screen (from contact-footer-demo.html). One centred glass card:
// the ways to reach him in a row on top; below, a square one-date calendar (click a day or type dd/mm/yyyy)
// beside the form. Picking a date turns the form into a meeting request, and then email is required.
// Heading to footer fit one screen. Content: config.yaml (contact:, footer:); styles: app/contact.css.
// Sending: the browser posts each submission to Web3Forms, which emails it to the Gmail the access key was made with.
// The key comes from NEXT_PUBLIC_WEB3FORMS_KEY (.env.local here, Vercel's settings live), never from the repo.
// It is public by design: it can only send to that one inbox. A hidden "botcheck" box is the spam honeypot.
// Invisible hCaptcha (owner, 13 Dec): no box in the form; it may open a puzzle on send. Web3Forms checks its token once hCaptcha is on in their dashboard.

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
const fmtS = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dmy = (d: Date) => [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + '/' + d.getFullYear();
const isMail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const isPhone = (v: string) => /^\+?[\d\s()-]{7,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 7;
const FORM_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_KEY;
const startOfToday = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
// The first render uses a fixed day, the same on the server and in the browser; the visitor's own date replaces it right after.
const FIRST_RENDER_DAY = new Date(2000, 0, 1);
const CAPTCHA_LOAD_MS = 10000; // give up if hCaptcha has not loaded by then (blocked or offline)

type Field = 'name' | 'email' | 'phone';

export default function Contact({ config }: { config: SiteConfig }) {
  const { contact, footer } = config;
  const [mounted, setMounted] = useState(false);
  const today = mounted ? startOfToday() : FIRST_RENDER_DAY;
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState<Date | null>(null);
  const [week, setWeek] = useState(today); // phones: any day of the week on show
  const [typed, setTyped] = useState('');
  const [badDate, setBadDate] = useState(false);
  const [bad, setBad] = useState<Field[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [status, setStatus] = useState<SendStatus>('idle');
  const [captchaOn, setCaptchaOn] = useState(false); // loads hCaptcha only once the visitor enters the form
  const captcha = useRef<HCaptcha>(null), captchaReady = useRef(false);

  useEffect(() => {
    const t = startOfToday();
    setMounted(true); setWeek(t); setView(new Date(t.getFullYear(), t.getMonth(), 1));
  }, []);

  // Runs the invisible check (a puzzle only if hCaptcha wants one) and gives back its token.
  const captchaToken = () => new Promise<string>((resolve, reject) => {
    setTimeout(() => { if (!captchaReady.current) reject(new Error('hCaptcha did not load')); }, CAPTCHA_LOAD_MS);
    captcha.current!.execute({ async: true }).then((r) => resolve(r.response), reject);
  });

  const pick = (d: Date | null) => {
    setPicked(d);
    if (d) { setView(new Date(d.getFullYear(), d.getMonth(), 1)); setTyped(dmy(d)); setBadDate(false); }
  };
  // Typed date: digits only, slashes added while typing; a full valid future date selects that day.
  const onType = (v: string) => {
    const n = v.replace(/\D/g, '').slice(0, 8);
    setTyped([n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/'));
    setBadDate(false);
    if (n.length < 8) return;
    const d = +n.slice(0, 2), m = +n.slice(2, 4), y = +n.slice(4), dt = new Date(y, m - 1, d);
    if (dt.getDate() !== d || dt.getMonth() !== m - 1 || dt < today) { setBadDate(true); setPicked(null); return; }
    pick(dt);
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status !== 'idle') return; // ignore clicks while sending or showing Sent
    const form = e.currentTarget, f = new FormData(form), name = String(f.get('name') ?? ''), email = String(f.get('email') ?? ''), phone = String(f.get('phone') ?? '');
    let err = '', fields: Field[] = [];
    if (!name.trim()) { err = 'Please add your name.'; fields = ['name']; }
    else if (picked && !isMail(email)) { err = 'Add your email to confirm the meeting.'; fields = ['email']; }
    else if (!email.trim() && !phone.trim()) { err = 'Add an email or a phone number.'; fields = ['email', 'phone']; }
    else if (email.trim() && !isMail(email)) { err = 'That email doesn’t look right.'; fields = ['email']; }
    else if (phone.trim() && !isPhone(phone)) { err = 'That phone number doesn’t look right.'; fields = ['phone']; }
    setBad(fields);
    if (err) {
      setMsg({ ok: false, text: err });
      form.querySelector<HTMLInputElement>(`[name="${fields[0]}"]`)?.focus();
      return;
    }
    // Success has no text: the button turns green with "Sent" (owner, 13 Dec), then is ready again.
    const done = () => {
      setMsg(null); setStatus('sent');
      form.reset(); setTyped(''); setPicked(null);
      setTimeout(() => setStatus('idle'), 2400);
    };
    if (f.get('botcheck')) return done(); // a bot ticked the hidden box: look sent, send nothing
    if (!FORM_KEY) { setMsg({ ok: false, text: 'The form isn’t connected yet. Please email me directly.' }); return; }
    // The subject says which kind it is, so Gmail can sort them. "email" also becomes the reply-to address.
    const who = name.trim(), message = String(f.get('message') ?? '').trim();
    const body: Record<string, string> = {
      access_key: FORM_KEY,
      subject: picked ? `[Portfolio] Meeting request: ${fmtS.format(picked)} from ${who}` : `[Portfolio] Message from ${who}`,
      from_name: 'Portfolio contact form',
      type: picked ? 'Meeting request' : 'Message',
      name: who,
      ...(email.trim() && { email: email.trim() }),
      ...(phone.trim() && { phone: phone.trim() }),
      ...(picked && { meeting_date: fmtD.format(picked) }),
      ...(message && { message }),
    };
    setStatus('sending'); setMsg(null);
    try {
      body['h-captcha-response'] = await captchaToken();
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.timeout(contact.send_timeout_ms),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || `HTTP ${res.status}`);
      done();
    } catch {
      setStatus('idle');
      setMsg({ ok: false, text: 'Couldn’t send just now. Please try again, or email me directly.' });
    } finally {
      captcha.current?.resetCaptcha(); // a token works once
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
              <p className="cf-sub cf-hint">{picked ? `${fmtS.format(picked)}, email needed` : <>Pick <span className="cf-pc">or type </span>a day.</>}</p>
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
              <input className="cf-date" suppressHydrationWarning type="text" inputMode="numeric" placeholder="dd/mm/yyyy" maxLength={10} autoComplete="off"
                aria-label="Meeting date, dd/mm/yyyy" value={typed} aria-invalid={badDate || undefined} onChange={(e) => onType(e.target.value)} />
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
                {captchaOn && <HCaptcha ref={captcha} sitekey={contact.hcaptcha_sitekey} size="invisible" theme="dark" reCaptchaCompat={false} onLoad={() => { captchaReady.current = true; }} />}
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
