'use client';
import { useEffect, useRef } from 'react';
import type { SiteConfig } from '@/lib/config';
import Headline from './Headline';

// Stage 4: the Code snapshot section, a Linux terminal (port of code-snapshot-terminal-demo.html).
// It types `neofetch` once when it comes on screen, then the prompt stays live: visitors type a command
// (help, whoami, projects, ...). Colours follow a Linux shell: green user, blue path, red errors.
// The log is built with DOM calls in one effect (like the demo), so typing never re-renders React.
// Content comes from config.yaml (terminal:, plus work: for projects and skills); styles live in app/terminal.css.
export default function Terminal({ config }: { config: SiteConfig }) {
  const { terminal: t, work } = config;
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const body = bodyRef.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)); };

    const el = (tag: string, cls?: string, text?: string) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text; // visitor input and config text go in as text, never markup
      return e;
    };
    const link = (text: string, href: string) => Object.assign(el('a', undefined, text) as HTMLAnchorElement, { href, target: '_blank', rel: 'noopener' });
    const PS = () => {
      const s = el('span');
      s.append(el('span', 'tm-u', `${t.user}@${t.host}`), el('span', 'tm-p', ':'), el('span', 'tm-path', '~'), el('span', 'tm-p', '$ '));
      return s;
    };

    // The live prompt line: a real input, so phones get a keyboard when they tap the terminal.
    const live = el('div', 'tm-ln tm-prompt');
    const input = el('input') as HTMLInputElement;
    Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false });
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('aria-label', 'Type a command');
    live.append(PS(), input);
    body.replaceChildren(live);

    const put = (node: Node) => body.insertBefore(node, live);
    const line = (...parts: (string | Node)[]) => { const d = el('div', 'tm-ln'); d.append(...parts); put(d); };
    const down = () => { body.scrollTop = body.scrollHeight; };

    const projects = work.projects.map((p) => ({
      name: p.name, hint: p.hint,
      href: (p.links.find((l) => l.href.includes('github.com')) ?? p.links[0]).href,
    }));
    const band = work.band.find((b): b is { skills: Record<string, string[]> } => 'skills' in b);
    const skills = band ? Object.entries(band.skills) : [];

    const neofetch = () => {
      const box = el('div', 'tm-nf'), dl = el('dl');
      box.append(el('pre', undefined, t.logo.replace(/\n$/, '')));
      const hd = el('dd', 'tm-hd');
      hd.append(el('span', 'tm-u', t.user), el('span', 'tm-p', '@'), el('span', 'tm-u', t.host));
      dl.append(hd, el('dd', 'tm-hd tm-d', '─'.repeat(t.user.length + t.host.length + 1)));
      for (const [k, v] of t.info) dl.append(el('dt', undefined, `${k}:`), el('dd', undefined, v));
      const sw = el('dd', 'tm-sw');
      for (const g of ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'].map((c) => `var(--tm-${c})`)) { const i = el('i'); i.style.background = g; sw.append(i); }
      dl.append(sw);
      box.append(dl);
      put(box);
    };

    const CMDS: Record<string, () => void> = {
      help: () => {
        line(el('span', 'tm-w', 'available commands'));
        for (const [c, d] of [['whoami', 'who is behind this page'], ['neofetch', 'the system card'], ['projects', 'what I have built'], ['skills', 'what I build with'], ['github', 'where the code lives'], ['clear', 'clear the screen']])
          line(el('span', 'tm-g', c.padEnd(10)), el('span', 'tm-d', d));
      },
      whoami: () => t.whoami.forEach((s, i) => line(i ? el('span', 'tm-d', s) : s)),
      neofetch,
      projects: () => {
        for (const p of projects) {
          const r = el('div', 'tm-row');
          r.append(el('span', 'tm-g', '●'), link(p.name, p.href), el('span', 'tm-d', p.hint));
          put(r);
        }
      },
      skills: () => { for (const [k, list] of skills) line(el('span', 'tm-path', `${k.toLowerCase()}/`.padEnd(18)), list.join('  ')); },
      github: () => { const r = el('div', 'tm-row'); r.append(link(t.github.replace(/^https?:\/\//, ''), t.github)); put(r); },
      clear: () => { for (const n of [...body.children]) if (n !== live) n.remove(); },
      sudo: () => line(el('span', 'tm-r', 'nice try. permission denied.')),
    };

    const hist: string[] = [];
    let hi = 0, busy = false;
    const run = (raw: string) => {
      const cmd = raw.trim(), name = cmd.split(/\s+/)[0].toLowerCase();
      line(PS(), el('span', 'tm-w', cmd));
      if (cmd) {
        hist.push(cmd); hi = hist.length;
        (CMDS[name] ?? (() => line(el('span', 'tm-r', `command not found: ${name}`), el('span', 'tm-d', '. try '), el('span', 'tm-g', 'help'))))();
        if (name !== 'clear') line('');
      }
      down();
    };

    // Type a command into the prompt, then run it.
    const typeRun = (cmd: string, done?: () => void) => {
      if (busy) return;
      busy = true; input.value = '';
      if (reduced) { run(cmd); busy = false; done?.(); return; }
      let i = 0;
      const tick = () => {
        input.value = cmd.slice(0, ++i);
        if (i < cmd.length) later(tick, 70 + Math.random() * 60);
        else later(() => { input.value = ''; run(cmd); busy = false; done?.(); }, 260);
      };
      later(tick, 400);
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { if (busy) return; const v = input.value; input.value = ''; run(v); }
      else if (e.key === 'ArrowUp' && hist.length) { hi = Math.max(0, hi - 1); input.value = hist[hi]; e.preventDefault(); }
      else if (e.key === 'ArrowDown' && hist.length) { hi = Math.min(hist.length, hi + 1); input.value = hist[hi] ?? ''; e.preventDefault(); }
      else if (e.key === 'l' && e.ctrlKey) { CMDS.clear(); e.preventDefault(); }
    });
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest('a') && !getSelection()?.toString()) input.focus({ preventScroll: true });
    };
    body.addEventListener('click', onClick);

    // Start: a login line, then neofetch types itself the first time the terminal is on screen.
    line(el('span', 'tm-d', t.login));
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      typeRun('neofetch', () => { line(el('span', 'tm-d', 'type '), el('span', 'tm-g', 'help'), el('span', 'tm-d', ' to see what you can run.')); down(); });
    }, { threshold: 0.35 });
    io.observe(body);

    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
      body.removeEventListener('click', onClick);
      body.replaceChildren();
    };
  }, [t, work]);

  return (
    <section className="code" id="code" aria-label="Code snapshot">
      <p className="eyebrow">{t.eyebrow}</p>
      <h2><Headline text={t.heading} /></h2>
      <div className="tm-wrap">
        <div className="tm">
          <div className="tm-bar">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="2" /><path d="m4.5 6 2 2-2 2M8.5 10h3" /></svg>
            <span className="tm-title">{t.user}@{t.host}: ~</span>
            <span className="tm-wbtn" aria-hidden="true"><i>–</i><i>□</i><i>×</i></span>
          </div>
          <div className="tm-body" ref={bodyRef} role="log" aria-live="polite" aria-label="Terminal" />
        </div>
      </div>
    </section>
  );
}
