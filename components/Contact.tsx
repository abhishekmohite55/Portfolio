import { useState, type FormEvent } from 'react';
import type { SiteConfig } from '@/lib/config';
import Headline from './Headline';
import { SendButton, type SendStatus } from './ui/xevrion-send-button';

// Stage 7: Contact and footer, the last screen (from contact-footer-demo.html). One centred glass card:
// the ways to reach him in a row on top; below, a square one-date calendar (click a day or type dd/mm/yyyy)
// beside the form. Picking a date turns the form into a meeting request, and then email is required.
// Heading to footer fit one screen. Content: config.yaml (contact:, footer:); styles: app/contact.css.
// Sending: the browser posts each submission to Web3Forms, which emails it to the Gmail the access key was made with.
// The key comes from NEXT_PUBLIC_WEB3FORMS_KEY (.env.local here, Vercel's settings live), never from the repo.
// It is public by design: it can only send to that one inbox. A hidden "botcheck" box is the spam honeypot.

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
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const fmtM = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const fmtD = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtS = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dmy = (d: Date) => [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + '/' + d.getFullYear();
const isMail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const isPhone = (v: string) => /^\+?[\d\s()-]{7,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 7;
const FORM_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_KEY;
const startOfToday = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };

type Field = 'name' | 'email' | 'phone';

export default function Contact({ config }: { config: SiteConfig }) {
  const { contact, footer } = config;
  const today = startOfToday();
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState<Date | null>(null);
  const [typed, setTyped] = useState('');
  const [badDate, setBadDate] = useState(false);
  const [bad, setBad] = useState<Field[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [status, setStatus] = useState<SendStatus>('idle');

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
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || `HTTP ${res.status}`);
      done();
    } catch {
      setStatus('idle');
      setMsg({ ok: false, text: 'Couldn’t send just now. Please try again, or email me directly.' });
    }
  };

  const y = view.getFullYear(), m = view.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
  const atStart = view <= new Date(today.getFullYear(), today.getMonth(), 1);
  const shift = (k: number) => setView(new Date(y, m + k, 1));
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
              <p className="cf-sub">{picked ? `${fmtS.format(picked)}, email needed` : 'Pick or type a day.'}</p>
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
                      aria-pressed={picked?.getTime() === dt.getTime()} onClick={() => pick(dt)}>{i + 1}</button>
                  );
                })}
                {Array.from({ length: 42 - first - n }, (_, i) => <span key={`b${i}`} />)}
              </div>
              <input className="cf-date" type="text" inputMode="numeric" placeholder="dd/mm/yyyy" maxLength={10} autoComplete="off"
                aria-label="Meeting date, dd/mm/yyyy" value={typed} aria-invalid={badDate || undefined} onChange={(e) => onType(e.target.value)} />
            </div>

            <div className="cf-sec">
              <h3>Send a message</h3>
              <p className="cf-sub">Name, and an email or phone.</p>
              <form className="cf-form" noValidate onSubmit={onSubmit} aria-busy={status === 'sending'}>
                <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: 'none' }} />
                <label><span>Name <em>*</em></span><input name="name" autoComplete="name" required aria-invalid={invalid('name')} /></label>
                <label>Email<input name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={invalid('email')} /></label>
                <label>Phone<input name="phone" type="tel" inputMode="tel" autoComplete="tel" aria-invalid={invalid('phone')} /></label>
                <label className="cf-grow">Message (optional)<textarea name="message" /></label>
                <div className="cf-send">
                  <SendButton className="cf-btn" status={status} label={picked ? 'Request meeting' : 'Send message'} />
                  {/* Errors show as a small "!" (owner, 13 Dec); the red field outline says where. The words stay for screen readers and on hover. */}
                  <p className="cf-msg" role="status">{msg && <span className="cf-bang" title={msg.text}><span aria-hidden="true">!</span><span className="sr-only">{msg.text}</span></span>}</p>
                </div>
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
        <a className="cf-top" href="#">&uarr; back to top</a>
        <span>{footer.copyright}</span>
      </footer>
    </div>
  );
}
