'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { animate, stagger, utils } from 'animejs';
import type { SiteConfig } from '@/lib/config';
import { holePath, NARROW, wideShape } from '@/lib/curtain';
import { runAscii } from '@/lib/ascii';
import Character from './Character';
import Headline from './Headline';
import ToolStrip from './ToolStrip';
import Terminal from './Terminal';
import Work from './Work';
import Certs from './Certs';
import Skills from './Skills';
import Contact from './Contact';
import TabBar, { sectionTop } from './TabBar';

// Flow: 1 `>whoami` types in a block on black · 2 the ASCII field fades in (and never moves
// or restarts after that) · 3 the whoami block glides above the name, the name fades in ·
// 4 the role types in a block under the name · 5 the intro text fades out, the two-line logo
// types into the nav · 6 only the U drops in from the top: inside it the same ASCII field,
// inverted (black on white), with the character · 7 the U, character and cards scroll away with the page.
// The page is never locked: scrolling during the intro skips straight to the end state.
const TYPE_MS = 90;       // ms per typed character (plus up to 50ms jitter)
const LOGO_MS = 45;       // ms per logo character
const SCROLL_LAG = 0.12;   // s; smoothing of scroll so wheel steps glide
const narrow = () => innerWidth <= 820;

function Projects({ config, id }: { config: SiteConfig; id: string }) {
  return (
    <section className="proj" aria-labelledby={id}>
      <h2 id={id}>{config.projects.heading}</h2>
      <ul>
        {config.projects.items.map((p) => {
          const st = config.statuses[p.status];
          return (
            <li key={p.name}>
              <a href={p.href} style={{ '--c': st.color } as CSSProperties}>
                <b>{p.name}</b>
                <small>{p.note}</small>
                <i className="dot" role="img" aria-label={st.label} title={st.label} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// anime.js animation as a promise.
const run = (target: Parameters<typeof animate>[0], params: Parameters<typeof animate>[1]) =>
  new Promise<void>((res) => { animate(target, { ...params, onComplete: () => res() }); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Small inline icons for the hero: the bolt in the role pill, the calendar on "Book a call".
const Bolt = () => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor" /></svg>;
const Calendar = () => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" />
  </svg>
);

// ↳ drawn as SVG: the logo font has no glyph for it. One character wide, weight matched by eye.
function ReturnArrow() {
  return (
    <svg className="arrow" viewBox="0 0 10 16" aria-hidden="true">
      <path d="M2.5 1.5V11H9M6 7.8 9.2 11 6 14.2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
  );
}

export default function Home({ config }: { config: SiteConfig }) {
  const r = {
    dark: useRef<HTMLCanvasElement>(null), light: useRef<HTMLCanvasElement>(null), inside: useRef<HTMLDivElement>(null),
    intro: useRef<HTMLDivElement>(null), pool: useRef<HTMLDivElement>(null),
    who: useRef<HTMLSpanElement>(null), name: useRef<HTMLHeadingElement>(null), role: useRef<HTMLSpanElement>(null),
    character: useRef<HTMLDivElement>(null), logo: useRef<HTMLAnchorElement>(null), links: useRef<HTMLElement>(null),
    curtain: useRef<HTMLDivElement>(null), hero: useRef<HTMLElement>(null), proj: useRef<HTMLDivElement>(null),
    after: useRef<HTMLElement>(null), ghost: useRef<HTMLDivElement>(null),
  };
  const [tracking, setTracking] = useState(false);
  const aspect = useRef(0.9);
  const layoutRef = useRef<() => void>(() => {});
  const ASCII_DIM = config.layout.ascii_dark; // opacity of the dark ASCII field, so text on top stays readable
  const shape = () => (narrow() ? NARROW : wideShape(config.layout.backdrop_width));

  // Character sits at the U floor like at a desk: the laptop reaches a little past the floor (his 12 Dec screenshot).
  const layout = useCallback(() => {
    const W = innerWidth, H = innerHeight, m = shape();
    const ch = Math.min(H * config.character.height, (W * (m.b - m.a) * 0.86) / aspect.current);
    Object.assign(r.character.current!.style, { height: `${ch}px`, width: `${ch * aspect.current}px`, top: `${H * (m.y3 + 0.045) - ch}px` });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  layoutRef.current = layout;

  const onCharacterReady = useCallback((a: number) => { aspect.current = a; layoutRef.current(); }, []);

  // ASCII field: one clock for both canvases, started once and never restarted.
  useEffect(() => runAscii([r.dark.current!, r.light.current!]), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alive = true, skipped = false, raf = 0, curtainIn = false, goal = 0, sy = 0, last = performance.now(), dirty = true, tracked = false;
    const drop = { d: 0 };   // 0 = U above the screen, 1 = U in place

    // The U is a clip on the inside layer that moves with the page; the ASCII field underneath stays fixed.
    const drawCurtain = () => {
      const W = innerWidth, H = innerHeight, m = shape(), lift = (1 - drop.d) * H;
      const top = r.ghost.current!.offsetTop; // read layout before any style write this frame
      const dy = -lift - sy, gone = m.y3 * H + dy <= 0; // gone: the U is above the screen
      r.inside.current!.style.clipPath = gone ? 'path("M0 0Z")' : `path("${holePath(W, H, m, dy)}")`;
      // lib/ascii.ts skips drawing the inverted field while it cannot be seen
      if (gone) r.light.current!.dataset.off = ''; else delete r.light.current!.dataset.off;
      // Hero cards, the U, the character and the page below all move by the same smoothed scroll, so nothing drifts apart.
      for (const el of [r.hero.current, r.proj.current]) if (el) el.style.translate = `0 ${-sy}px`;
      r.after.current!.style.transform = `translate3d(0, ${top - sy}px, 0)`;
      r.character.current!.style.translate = `-50% ${dy}px`;
    };
    const goalFromScroll = () => scrollY; // raw scroll in px; sy follows it smoothly
    const onScroll = () => { goal = goalFromScroll(); dirty = true; if (!curtainIn && scrollY > 0) skip(); };
    const onResize = () => { layoutRef.current(); dirty = true; };

    // One loop for the U: follows scroll through a low-pass filter so wheel steps glide.
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (curtainIn) {
        const next = reduce ? goal : sy + (goal - sy) * (1 - Math.exp(-dt / SCROLL_LAG));
        const settled = Math.abs(goal - next) < 0.3 ? goal : next;
        if (settled !== sy) { sy = settled; dirty = true; }
        // Head stops following once it has scrolled half a screen up.
        const track = sy < innerHeight * 0.5;
        if (track !== tracked) { tracked = track; setTracking(track); } // React state only on change, not every frame
      }
      if (dirty) { drawCurtain(); dirty = false; }
      raf = requestAnimationFrame(loop);
    };

    const unlock = () => { curtainIn = true; goal = goalFromScroll(); dirty = true; };
    const who = r.who.current!, role = r.role.current!, name = r.name.current!;
    const txt = (el: HTMLElement) => el.querySelector<HTMLElement>('.txt')!;
    const caret = (el: HTMLElement) => el.querySelector<HTMLElement>('.caret')!;
    const logoChars = () => [...r.logo.current!.querySelectorAll<HTMLElement>('.ch')];

    const endState = () => {
      txt(who).textContent = config.site.prompt; txt(role).textContent = config.site.role;
      r.intro.current!.style.display = 'none';
      for (const c of logoChars()) c.style.opacity = '1';
      for (const el of [r.links.current!, r.character.current!, r.curtain.current!, r.after.current!]) el.style.opacity = '1';
      r.dark.current!.style.opacity = String(ASCII_DIM);
      drop.d = 1; dirty = true;
      tracked = true; setTracking(true);
      unlock();
    };

    // Every pause throws once this effect is torn down (React dev mounts effects twice),
    // so a stale intro can never keep animating alongside the live one.
    const STOP = Symbol('stop');
    const guard = async (p: Promise<unknown>) => { await p; if (!alive || skipped) throw STOP; };
    const skip = () => { if (!skipped) { skipped = true; endState(); } };
    const pause = (ms: number) => guard(wait(ms));
    const play$ = (t: Parameters<typeof animate>[0], p: Parameters<typeof animate>[1]) => guard(run(t, p));
    const type = async (el: HTMLElement, text: string) => {
      const out = txt(el); out.textContent = '';
      for (const ch of text) { out.textContent += ch; await pause(TYPE_MS + Math.random() * 50); }
    };

    async function play() {
      history.scrollRestoration = 'manual'; // a reload starts at the intro, not mid-page
      scrollTo(0, 0);
      layoutRef.current();
      if (reduce) return endState();
      await guard(document.fonts.ready); // measure the whoami slot with the real font
      // 1 · whoami types in the middle of the screen: measure its slot above the name, start it centred.
      txt(who).textContent = config.site.prompt;
      const b = who.getBoundingClientRect();
      const from = { x: innerWidth / 2 - (b.left + b.width / 2), y: innerHeight / 2 - (b.top + b.height / 2) };
      utils.set(who, { translateX: from.x, translateY: from.y });
      txt(who).textContent = '';
      await pause(600);
      await type(who, config.site.prompt);
      await pause(700);
      // 2 · the ASCII field fades in, dimmed so the text stays readable
      animate(r.dark.current!, { opacity: [0, ASCII_DIM], duration: 2400, ease: 'outQuad' });
      animate(r.pool.current!, { opacity: [0, 1], duration: 2400, ease: 'outQuad' });
      await pause(1200);
      // 3 · whoami glides to the top-left of the name, the name fades in
      caret(who).style.display = 'none';
      animate(who, { translateX: 0, translateY: 0, duration: 1100, ease: 'inOutCubic' });
      await pause(700);
      await play$(name, { opacity: [0, 1], translateY: [12, 0], duration: 900, ease: 'outQuad' });
      // 4 · the role types under the name
      role.style.opacity = '1';
      await type(role, config.site.role);
      await pause(1400);
      // 5 · intro text out, logo types into the nav
      caret(role).style.display = 'none';
      await play$(r.intro.current!, { opacity: 0, duration: 700, ease: 'outQuad' });
      r.intro.current!.style.display = 'none';
      await play$(r.links.current!, { opacity: [0, 1], duration: 500, ease: 'outQuad' });
      for (const c of logoChars()) { c.style.opacity = '1'; await pause(LOGO_MS); }
      await pause(300);
      // 6 · only the U drops in from the top, bringing the character with it
      r.character.current!.style.opacity = '1';
      animate(drop, { d: [0, 1], duration: 1200, ease: 'outQuint', onUpdate: () => { dirty = true; } });
      await pause(700);
      tracked = true; setTracking(true);
      // hero text and projects fade in where they sit
      const parts = '.hero .badge, .hero .w, .hero p, .hero .btn, .proj-wrap h2, .proj-wrap li';
      utils.set(parts, { opacity: 0 });
      animate(r.curtain.current!, { opacity: [0, 1], duration: 500, ease: 'outQuad' });
      // the page below (first strip included) shows only now, with the hero text
      animate(r.after.current!, { opacity: [0, 1], duration: 700, ease: 'outQuad' });
      animate(parts, { opacity: [0, 1], translateY: [24, 0], duration: 700, ease: 'outCubic', delay: stagger(55) });
      await pause(700);
      unlock();
    }

    // Sections sit inside the fixed .after, so the browser can't jump to them: scroll to where they land instead.
    const toSection = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href^="#"]');
      if (!a || e.defaultPrevented) return;
      const t = sectionTop(a.getAttribute('href')!.slice(1) || 'top');
      if (t === null) return;
      e.preventDefault();
      scrollTo({ top: t });
    };
    document.addEventListener('click', toSection);
    const ro = new ResizeObserver(() => { r.ghost.current!.style.height = `${r.after.current!.offsetHeight}px`; dirty = true; });
    ro.observe(r.after.current!);
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize);
    raf = requestAnimationFrame(loop);
    play().catch((e) => { if (e !== STOP) throw e; });
    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('click', toSection);
      removeEventListener('scroll', onScroll); removeEventListener('resize', onResize);
    };
  }, [config.site.prompt]); // eslint-disable-line react-hooks/exhaustive-deps

  const { hero, character, nav, site } = config;
  const strips = (place: string) => (
    <div className="strips">{config.tools.filter((s) => s.place === place).map((s) => <ToolStrip key={s.label} strip={s} />)}</div>
  );

  return (
    <>
      <div className="stage" aria-hidden="true">
        <canvas className="ascii dark" ref={r.dark} />
      </div>

      {/* Inside the U: the same field in black on white, clipped to the U shape. */}
      <div className="inside" ref={r.inside}>
        <canvas className="ascii light" ref={r.light} aria-hidden="true" />
      </div>
      {/* The character sits over the clip, so his laptop can reach past the U floor. */}
      <div className="charlayer">
        <Character ref={r.character} folder={character.folder} follow={character.follow} wakePx={character.wake_px} tracking={tracking} onReady={onCharacterReady} />
      </div>

      <div className="intro" ref={r.intro} aria-hidden="true">
        <div className="pool" ref={r.pool} />
        <div className="istack">
          <span className="block who" ref={r.who}><span className="txt" /><span className="caret" /></span>
          <h1 className="iname" ref={r.name}>{site.name}</h1>
          <span className="block irole" ref={r.role}><span className="txt" /><span className="caret" /></span>
        </div>
      </div>

      <div className="curtain" ref={r.curtain}>
        <section className="col hero" ref={r.hero} aria-label="Introduction">
          <span className="badge"><Bolt />{hero.badge}</span>
          <h1><Headline text={hero.headline} /></h1>
          <p>{hero.text}</p>
          <div className="btns">
            {hero.buttons.map((b) => (
              <a key={b.label} className={`btn ${b.style}`} href={b.href}>{b.style === 'ghost' && <Calendar />}{b.label}</a>
            ))}
          </div>
        </section>
        <div className="col proj-wrap" ref={r.proj}>
          <Projects config={config} id="proj-h" />
        </div>
      </div>

      <nav className="tabs" ref={r.links} aria-label="Main">
        <a className="navlogo" ref={r.logo} href="#" aria-label={site.title}>
          {site.logo.map((line, i) => (
            <span className="ln" key={i} aria-hidden="true">
              {[...line].map((c, j) => (
                <span className="ch" key={j}>{c === '↳' ? <ReturnArrow /> : c}</span>
              ))}
            </span>
          ))}
        </a>
        <TabBar items={nav} />
      </nav>

      <div className="spacer" aria-hidden="true" />
      {/* Holds the page's scroll height; .after itself is fixed and moved in drawCurtain. */}
      <div className="after-ghost" ref={r.ghost} />
      <main className="after" ref={r.after}>
        <div className="mob">
          <h2><Headline text={hero.headline} /></h2>
          <p>{hero.text}</p>
          <Projects config={config} id="proj-h-mob" />
        </div>
        {strips('landing')}
        <Work config={config} />
        {strips('projects')}
        <Skills config={config} />
        {strips('skills')}
        <Terminal config={config} />
        {strips('code')}
        <Certs config={config} />
        <Contact config={config} />
      </main>
    </>
  );
}
