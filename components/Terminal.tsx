'use client';
import { useEffect, useRef, useState } from 'react';
import type { SiteConfig, Snap } from '@/lib/config';
import { aboveKeyboard } from '@/lib/viewport';
import Headline from './Headline';

const vimCmd = (s: Snap) => `vim +${s.start} ${s.file}`;

// A tiny Python highlighter for the vim view: comments, strings, keywords, builtins, numbers, self, function names.
// It appends spans and text nodes, never markup.
const KW = new Set('def class return if elif else for while in not and or is None True False try except finally with as import from lambda yield break continue pass raise'.split(' '));
const BI = new Set('len range next max min print zip isinstance getattr dict list set tuple str int float bool'.split(' '));
function hl(line: string, into: HTMLElement) {
  const span = (cls: string, text: string) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; into.append(s); };
  const re = /(#.*$)|(f?"(?:[^"\\]|\\.)*"|f?'(?:[^'\\]|\\.)*')|([A-Za-z_][A-Za-z0-9_]*)|(\d+(?:\.\d+)?)|(\s+|.)/g;
  let m: RegExpExecArray | null, afterDef = false;
  while ((m = re.exec(line))) {
    const [tok, c, s, id, n] = m;
    if (c) span('tm-hc', c);
    else if (s) span('tm-hs', s);
    else if (id) {
      if (afterDef) { span('tm-hf', id); afterDef = false; }
      else if (KW.has(id)) { span('tm-hk', id); afterDef = id === 'def' || id === 'class'; }
      else if (id === 'self') span('tm-hself', id);
      else if (BI.has(id)) span('tm-hb', id);
      else if (line[m.index + id.length] === '(') span('tm-hf', id);
      else into.append(id);
    } else if (n) span('tm-hn', n);
    else into.append(tok);
  }
  if (!line) into.append(' ');
}

// The copy button on a snapshot card. After copying, the terminal prompt takes focus so a paste lands there.
function Copy({ text, onDone }: { text: string; onDone: () => void }) {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const a = Object.assign(document.createElement('textarea'), { value: text });
      document.body.append(a); a.select(); document.execCommand('copy'); a.remove();
    }
    setOk(true); setTimeout(() => setOk(false), 1400);
    onDone();
  };
  return <button type="button" className={ok ? 'ok' : undefined} onClick={copy} aria-label={`Copy command: ${text}`}>{ok ? 'copied' : 'copy'}</button>;
}

// Stage 4: the Code snapshot section, a Linux terminal (port of code-snapshot-terminal-demo.html).
// It types `neofetch` once when it comes on screen, then the prompt stays live: visitors type a command
// (help, whoami, projects, ...). Colours follow a Linux shell: green user, blue path, red errors.
// Every output types itself out. Right of the terminal sit the code snapshot cards (terminal: snaps): each card gives
// a `vim +line file` command to copy; only that exact command opens the code in a vim view over the terminal (q quits).
// The log is built with DOM calls in one effect (like the demo), so typing never re-renders React.
// Content comes from config.yaml (terminal:, plus work: for projects and skills); styles live in app/terminal.css.
export default function Terminal({ config }: { config: SiteConfig }) {
  const { terminal: t, work } = config;
  const snaps = t.snaps ?? [];
  const bodyRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const home = `${t.user}@${t.host}: ~`;

  useEffect(() => {
    const body = bodyRef.current!, view = viewRef.current!, title = titleRef.current!;
    let dead = false;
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

    // Phones: while the visitor types, the prompt stays just above the keyboard.
    const lift = () => { if (document.activeElement === input) aboveKeyboard(input); };
    const down = () => { body.scrollTop = body.scrollHeight; lift(); };
    const putNow = (node: Node) => body.insertBefore(node, live);
    // Typewriter: each output waits hidden in a queue, then its text types in, one after another.
    // About 40 frames for a long block (neofetch), 5 characters a frame for short lines. Instant with reduced motion.
    const queue: HTMLElement[] = [];
    let pumping: Promise<void> | null = null;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    const pump = async () => {
      await Promise.resolve(); // let `pumping` take this promise before the loop can end
      while (queue.length && !dead) {
        const node = queue.shift()!, texts: [Text, string][] = [];
        const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const n = w.currentNode as Text; texts.push([n, n.data]); n.data = ''; }
        node.hidden = false;
        const step = Math.max(5, Math.ceil(texts.reduce((a, [, s]) => a + s.length, 0) / 40));
        let i = 0;
        for (const [n, s] of texts) for (let k = 0; k < s.length;) {
          const c = Math.min(step - i, s.length - k);
          n.data += s.slice(k, k + c); k += c; i += c;
          if (i >= step) { i = 0; down(); await frame(); if (dead) return; }
        }
        down();
      }
      pumping = null;
    };
    const put = (node: HTMLElement) => {
      putNow(node);
      if (reduced) return;
      node.hidden = true; queue.push(node);
      pumping ??= pump();
    };
    const line = (...parts: (string | Node)[]) => { const d = el('div', 'tm-ln'); d.append(...parts); put(d); };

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
        const list = [['whoami', 'who is behind this page'], ['neofetch', 'the system card'], ['projects', 'what I have built'], ['skills', 'what I build with'], ['github', 'where the code lives'],
          ...snaps.map((s) => [vimCmd(s), `${s.project}: ${s.title}`]), ['clear', 'clear the screen']];
        const w = Math.max(...list.map(([c]) => c.length)) + 2;
        for (const [c, d] of list) line(el('span', 'tm-g', c.padEnd(w)), el('span', 'tm-d', d));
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
    };

    const hist: string[] = [];
    let hi = 0, busy = false;
    const run = (raw: string) => {
      const cmd = raw.trim(), name = cmd.split(/\s+/)[0].toLowerCase();
      const echo = el('div', 'tm-ln');
      echo.append(PS(), el('span', 'tm-w', cmd));
      putNow(echo); // what the visitor typed shows at once; only outputs type themselves
      if (cmd) {
        hist.push(cmd); hi = hist.length;
        // Only the exact commands from the cards open vim.
        const snap = snaps.find((s) => vimCmd(s) === cmd.replace(/\s+/g, ' '));
        if (snap) { openVim(snap); return; }
        if (name === 'vim') line(el('span', 'tm-r', 'vim: only the commands on the cards open here'), el('span', 'tm-d', cardsRef.current?.offsetParent ? '. copy one from a card' : '. type help to see them'));
        else ((Object.hasOwn(CMDS, name) && CMDS[name]) || (() => line(el('span', 'tm-r', `command not found: ${name}`), el('span', 'tm-d', '. try '), el('span', 'tm-g', 'help'))))();
        if (name !== 'clear') line('');
      }
      down();
    };

    // vim: the snapshot fills the terminal over the log. q, :q or Esc quits; j/k or the arrows scroll.
    let vimOpen = false, colon = '', mode: HTMLElement | null = null;
    const mark = (file?: string) => { for (const c of cardsRef.current?.children ?? []) c.classList.toggle('on', (c as HTMLElement).dataset.file === file); };
    const openVim = (s: Snap) => {
      vimOpen = true; colon = '';
      const lines = s.code.split('\n'), end = s.start + lines.length - 1;
      const scroll = el('div', 'tm-vscroll');
      lines.forEach((l, i) => {
        const r = el('div', i ? 'tm-vrow' : 'tm-vrow tm-cur'), code = el('span');
        hl(l, code);
        r.append(el('span', 'tm-vn', String(s.start + i)), code);
        scroll.append(r);
      });
      scroll.append(el('div', 'tm-tilde', '~'), el('div', 'tm-tilde', '~'));
      const status = el('div', 'tm-vstatus');
      status.append(el('span', undefined, s.file), el('span', undefined, `${s.start},1   ${Math.round((end / s.total) * 100)}%`));
      const cmdl = el('div', 'tm-vcmd'), quit = el('button', 'tm-quit', 'press q to quit') as HTMLButtonElement;
      mode = el('b', undefined, '-- NORMAL --');
      quit.type = 'button';
      quit.onclick = closeVim; // phones have no q key
      cmdl.append(mode, quit);
      view.replaceChildren(scroll, status, cmdl);
      view.hidden = false; body.style.visibility = 'hidden';
      title.textContent = `vim ${s.file}`;
      mark(s.file);
      view.focus({ preventScroll: true });
    };
    const closeVim = () => {
      vimOpen = false;
      view.hidden = true; view.replaceChildren(); body.style.visibility = '';
      title.textContent = home;
      mark();
      line('');
      input.focus({ preventScroll: true });
    };
    const onVimKey = (e: KeyboardEvent) => {
      if (!vimOpen || !mode) return;
      const sc = view.querySelector('.tm-vscroll')!;
      if (colon) {
        if (e.key === 'Enter') { if (/^:(q!?|wq|x)$/.test(colon)) { e.preventDefault(); return closeVim(); } colon = ''; }
        else if (e.key === 'Escape') colon = '';
        else if (e.key === 'Backspace') colon = colon.slice(0, -1);
        else if (e.key.length === 1) colon += e.key;
        mode.textContent = colon || '-- NORMAL --';
        e.preventDefault(); return;
      }
      if (e.key === 'q' || e.key === 'Escape') closeVim();
      else if (e.key === ':') { colon = ':'; mode.textContent = colon; }
      else if (e.key === 'j' || e.key === 'ArrowDown') sc.scrollTop += 22;
      else if (e.key === 'k' || e.key === 'ArrowUp') sc.scrollTop -= 22;
      else return;
      e.preventDefault();
    };
    view.addEventListener('keydown', onVimKey);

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
      if (e.key === 'Enter') {
        if (busy) return;
        const v = input.value; input.value = '';
        if (!pumping) run(v);
        else { busy = true; void pumping.then(() => { busy = false; if (!dead) run(v); }); } // runs once the output before it has typed out
      }
      else if (e.key === 'ArrowUp' && hist.length) { hi = Math.max(0, hi - 1); input.value = hist[hi]; e.preventDefault(); }
      else if (e.key === 'ArrowDown' && hist.length) { hi = Math.min(hist.length, hi + 1); input.value = hist[hi] ?? ''; e.preventDefault(); }
      else if (e.key === 'l' && e.ctrlKey) { CMDS.clear(); e.preventDefault(); }
    });
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest('a') && !getSelection()?.toString()) input.focus({ preventScroll: true });
    };
    body.addEventListener('click', onClick);
    visualViewport?.addEventListener('resize', down); // the keyboard opened
    input.addEventListener('focus', lift); // it was open already

    // Start: a login line, then neofetch types itself the first time the terminal is on screen.
    line(el('span', 'tm-d', t.login));
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      typeRun('neofetch', () => { line(el('span', 'tm-d', 'type '), el('span', 'tm-g', 'help'), el('span', 'tm-d', ' to see what you can run.')); down(); });
    }, { threshold: 0.35 });
    io.observe(body);

    return () => {
      dead = true;
      io.disconnect();
      timers.forEach(clearTimeout);
      view.removeEventListener('keydown', onVimKey);
      view.hidden = true; view.replaceChildren(); body.style.visibility = '';
      body.removeEventListener('click', onClick);
      visualViewport?.removeEventListener('resize', down);
      body.replaceChildren();
    };
  }, [t, work, snaps, home]);

  return (
    <section className="code" id="code" aria-label="Code snapshot">
      <p className="eyebrow">{t.eyebrow}</p>
      <h2><Headline text={t.heading} /></h2>
      <div className="tm-wrap">
        <div className="tm">
          <div className="tm-bar">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="2" /><path d="m4.5 6 2 2-2 2M8.5 10h3" /></svg>
            <span className="tm-title" ref={titleRef}>{home}</span>
            <span className="tm-wbtn" aria-hidden="true"><i>–</i><i>□</i><i>×</i></span>
          </div>
          <div className="tm-screen">
            <div className="tm-body" ref={bodyRef} role="log" aria-live="polite" aria-label="Terminal" />
            <div className="tm-vim" ref={viewRef} tabIndex={0} hidden aria-label="Code viewer, press q to quit" />
          </div>
        </div>
        {snaps.length > 0 && (
          <div className="tm-cards" ref={cardsRef}>
            {snaps.map((s) => (
              <article className="tm-card" key={s.file} data-file={s.file}>
                <small><b>{s.project}</b> · {s.file}</small>
                <strong>{s.title}</strong>
                <p>{s.text}</p>
                <div className="tm-run">
                  <code><i aria-hidden="true">$ </i>{vimCmd(s)}</code>
                  <Copy text={vimCmd(s)} onDone={() => bodyRef.current?.querySelector('input')?.focus({ preventScroll: true })} />
                </div>
                <div className="tm-tags">{s.tags.map((g) => <span key={g}>{g}</span>)}</div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
