'use client';
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { animate, stagger, utils } from 'animejs';
import type { SiteConfig } from '@/lib/config';
import { curtainPath, NARROW, WIDE } from '@/lib/curtain';
import Mesh from './Mesh';
import Aurora from './Aurora';
import Character from './Character';

// Flow: 1 `> whoami` types · 2 the wordmark fades in with the mesh showing through it ·
// 3 the role line fades in · 4 the logo moves to the nav, the mesh gives way to the
// aurora and the character · 5 the white curtain slides up around the character ·
// 6 scrolling raises and flattens the U until the page is white.

const LOGO_W = 1711, LOGO_H = 406;
const SCROLL_SPAN = 1.1;   // screens of scroll to close the curtain
const SCROLL_LAG = 0.12;   // s; smoothing of scroll so wheel steps glide
const easeIO = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const narrow = () => innerWidth <= 820;

// "word *italic words* word" → words, with starred parts set in the serif italic.
function Headline({ text }: { text: string }) {
  return (
    <>
      {text.split('*').map((part, i) => {
        const words = part.split(/\s+/).filter(Boolean).map((w, j) => <Fragment key={j}><span className="w">{w}</span> </Fragment>);
        return i % 2 ? <em key={i}>{words}</em> : <Fragment key={i}>{words}</Fragment>;
      })}
    </>
  );
}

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

export default function Home({ config, logoPath }: { config: SiteConfig; logoPath: string }) {
  const r = {
    stage: useRef<HTMLDivElement>(null), stencil: useRef<SVGSVGElement>(null), hole: useRef<SVGGElement>(null),
    prompt: useRef<HTMLDivElement>(null), role: useRef<HTMLDivElement>(null), aurora: useRef<HTMLDivElement>(null),
    character: useRef<HTMLDivElement>(null), nav: useRef<SVGSVGElement>(null), links: useRef<HTMLDivElement>(null),
    curtain: useRef<HTMLDivElement>(null), cpath: useRef<SVGPathElement>(null), hero: useRef<HTMLElement>(null), proj: useRef<HTMLDivElement>(null),
  };
  const [meshOn, setMeshOn] = useState(true);
  const [tracking, setTracking] = useState(false);
  const aspect = useRef(0.9);
  const logo = useRef({ k: 0 });   // 0 = centred intro logo, 1 = docked in the nav
  const layoutRef = useRef<() => void>(() => {});

  // Logo, prompt, role and character positions for the current screen size.
  const layout = useCallback(() => {
    const W = innerWidth, H = innerHeight, w = Math.min(W * 0.8, 1100), h = (w * LOGO_H) / LOGO_W;
    const L = { x: (W - w) / 2, y: (H - h) / 2, w, h, nw: Math.min(180, W * 0.3) };
    const k = logo.current.k, sc = 1 + (L.nw / L.w - 1) * k, x = L.x + (24 - L.x) * k, y = L.y + (22 - L.y) * k;
    r.hole.current?.setAttribute('transform', `translate(${x} ${y}) scale(${(L.w / LOGO_W) * sc})`);
    const nav = r.nav.current!;
    nav.style.width = `${L.w}px`; nav.style.height = `${L.h}px`;
    nav.style.transform = `translate(${x}px,${y}px) scale(${sc})`;
    const P = r.prompt.current!, R = r.role.current!;
    const pf = Math.max(14, L.h * 0.12), rf = Math.max(18, L.h * 0.19);
    Object.assign(P.style, { fontSize: `${pf}px`, left: `${L.x + L.w * 0.005}px`, top: `${L.y - pf * 1.5}px` });
    Object.assign(R.style, { fontSize: `${rf}px`, left: 'auto', right: `${W - L.x - L.w}px`, top: `${L.y + L.h + rf * 0.2}px` });
    // Character stands in the U: bottom on the U floor, as wide as the opening allows.
    const m = narrow() ? NARROW : WIDE;
    const ch = Math.min(H * (m.y3 - 0.16), (W * (m.b - m.a) * 0.95) / aspect.current);
    Object.assign(r.character.current!.style, { height: `${ch}px`, width: `${ch * aspect.current}px`, top: `${H * m.y3 - ch}px` });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  layoutRef.current = layout;

  const onCharacterReady = useCallback((a: number) => { aspect.current = a; layoutRef.current(); }, []);

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alive = true, raf = 0, curtainIn = false, prog = 0, goal = 0, last = performance.now(), dirty = true, tracked = false;

    const drawCurtain = () => {
      const W = innerWidth, H = innerHeight, e = easeIO(prog);
      r.cpath.current!.setAttribute('d', curtainPath(W, H, narrow() ? NARROW : WIDE, e));
      const fade = 1 - Math.max(0, (prog - 0.55) / 0.45);
      for (const el of [r.hero.current, r.proj.current]) if (el) { el.style.translate = `0 ${-prog * H * 0.14}px`; el.style.opacity = String(fade); }
      r.character.current!.style.translate = `-50% ${-e * H * 0.35}px`;
    };
    const goalFromScroll = () => Math.min(1, Math.max(0, scrollY / (innerHeight * SCROLL_SPAN)));
    const onScroll = () => { goal = goalFromScroll(); };
    const onResize = () => { layoutRef.current(); dirty = true; };

    // One loop for the curtain: follows scroll through a low-pass filter so wheel steps glide.
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (curtainIn) {
        const next = reduce ? goal : prog + (goal - prog) * (1 - Math.exp(-dt / SCROLL_LAG));
        const settled = Math.abs(goal - next) < 0.0005 ? goal : next;
        if (settled !== prog || dirty) { prog = settled; drawCurtain(); dirty = false; }
        // Head stops following once the curtain has mostly closed over it.
        const track = prog < 0.6;
        if (track !== tracked) { tracked = track; setTracking(track); } // React state only on change, not every frame
      }
      raf = requestAnimationFrame(loop);
    };

    const P = r.prompt.current!, R = r.role.current!;
    const unlock = () => { curtainIn = true; document.body.classList.remove('locked'); goal = goalFromScroll(); dirty = true; };

    const endState = () => {
      logo.current.k = 1; layoutRef.current();
      P.style.opacity = '0';
      r.hole.current!.style.opacity = '1';
      r.stencil.current!.style.opacity = '0';
      setMeshOn(false);
      r.nav.current!.style.opacity = '1';
      for (const el of [r.links.current!, r.aurora.current!, r.character.current!]) el.style.opacity = '1';
      r.curtain.current!.style.transform = 'none';
      tracked = true; setTracking(true);
      unlock();
    };

    // Every pause throws once this effect is torn down (React dev mounts effects twice),
    // so a stale intro can never keep animating alongside the live one.
    const STOP = Symbol('stop');
    const guard = async (p: Promise<unknown>) => { await p; if (!alive) throw STOP; };
    const pause = (ms: number) => guard(wait(ms));
    const play$ = (t: Parameters<typeof animate>[0], p: Parameters<typeof animate>[1]) => guard(run(t, p));

    async function play() {
      scrollTo(0, 0);
      r.hole.current!.style.opacity = '0';
      layoutRef.current(); drawCurtain();
      if (reduce) return endState();
      // 1 · whoami
      await pause(400);
      const txt = config.site.prompt;
      for (let i = 0; i <= txt.length; i++) {
        P.textContent = txt.slice(0, i);
        const caret = document.createElement('span'); caret.className = 'caret'; caret.textContent = '_'; P.append(caret);
        await pause(90);
      }
      await pause(350);
      // 2 · name fades in through the mesh
      await play$(r.hole.current!, { opacity: [0, 1], duration: 1000, ease: 'outQuad' });
      // 3 · role line
      await play$(R, { opacity: [0, 1], translateY: [10, 0], duration: 800, ease: 'outCubic' });
      await pause(1400);
      // 4 · prompt and role out, logo turns solid and moves to the nav, aurora + character in
      animate([P, R], { opacity: 0, duration: 500, ease: 'outQuad' });
      await pause(450);
      await play$(r.nav.current!, { opacity: [0, 1], duration: 500, ease: 'outQuad' });
      setMeshOn(false); // mesh fades out, the logo is now solid in the nav
      await play$(logo.current, { k: 1, duration: 900, ease: 'inOutCubic', onUpdate: () => layoutRef.current() });
      animate(r.links.current!, { opacity: [0, 1], duration: 500, ease: 'outQuad' });
      // the black intro gives way to the light stage and its aurora
      animate(r.stencil.current!, { opacity: 0, duration: 900, ease: 'outQuad' });
      animate(r.aurora.current!, { opacity: [0, 1], duration: 1600, ease: 'outQuad' });
      await pause(500);
      // 5 · the dark curtain drops in from the top, bringing the character with it
      const parts = '.hero .w, .hero p, .hero .btn, .proj-wrap h2, .proj-wrap li';
      utils.set(parts, { opacity: 0 });
      animate(r.curtain.current!, { translateY: ['-100%', '0%'], duration: 1200, ease: 'outQuint' });
      animate(r.character.current!, { opacity: [0, 1], translateY: [-innerHeight, 0], duration: 1200, ease: 'outQuint' });
      await pause(700);
      tracked = true; setTracking(true);
      animate(parts, {
        opacity: [0, 1], translateY: [24, 0], duration: 700, ease: 'outCubic', delay: stagger(55),
      });
      await pause(700);
      unlock();
    }

    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize);
    raf = requestAnimationFrame(loop);
    play().catch((e) => { if (e !== STOP) throw e; });
    return () => {
      alive = false; cancelAnimationFrame(raf);
      removeEventListener('scroll', onScroll); removeEventListener('resize', onResize);
    };
  }, [config.site.prompt]); // eslint-disable-line react-hooks/exhaustive-deps

  const { hero, colors, aurora, character, nav, site } = config;

  return (
    <>
      <div className="stage" ref={r.stage}>
        <Mesh running={meshOn} />
        <svg className="stencil" ref={r.stencil} aria-hidden="true">
          <defs>
            <mask id="m" maskUnits="userSpaceOnUse">
              <rect width="100%" height="100%" fill="#fff" />
              <g ref={r.hole}><path fill="#000" d={logoPath} /></g>
            </mask>
          </defs>
          <rect width="100%" height="100%" fill={colors.intro} mask="url(#m)" />
        </svg>
        <Aurora ref={r.aurora} colors={colors.aurora} duration={aurora.duration} intensity={aurora.intensity} paused={!tracking} />
        <Character ref={r.character} folder={character.folder} tracking={tracking} onReady={onCharacterReady} />
        <div className="prompt" ref={r.prompt} aria-hidden="true" />
        <div className="role" ref={r.role}>{site.role}</div>
      </div>

      <div className="curtain" ref={r.curtain}>
        <svg aria-hidden="true"><path ref={r.cpath} fill={colors.curtain} fillRule="evenodd" /></svg>
        <section className="col hero" ref={r.hero} aria-label="Introduction">
          <h1><Headline text={hero.headline} /></h1>
          <p>{hero.text}</p>
          <div className="btns">
            {hero.buttons.map((b) => <a key={b.label} className={`btn ${b.style}`} href={b.href}>{b.label}</a>)}
          </div>
        </section>
        <div className="col proj-wrap" ref={r.proj}>
          <Projects config={config} id="proj-h" />
        </div>
      </div>

      <nav className="nav" aria-label="Main">
        <svg className="navlogo" ref={r.nav} viewBox={`0 0 ${LOGO_W} ${LOGO_H}`} role="img" aria-label={site.title}>
          <path fill="currentColor" d={logoPath} />
        </svg>
        <div className="links" ref={r.links}>
          {nav.map((l) => <a key={l.label} href={l.href}>{l.label}</a>)}
        </div>
      </nav>

      <div className="spacer" aria-hidden="true" />
      <main className="after" id="work">
        <div className="mob">
          <h2><Headline text={hero.headline} /></h2>
          <p>{hero.text}</p>
          <Projects config={config} id="proj-h-mob" />
        </div>
        <h2>Featured projects go here</h2>
        <p>The curtain has closed. The next storyboard section (the project cards) starts here.</p>
      </main>
    </>
  );
}
