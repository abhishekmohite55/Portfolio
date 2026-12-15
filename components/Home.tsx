'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent as ClickEvent } from 'react';
import { animate, stagger, utils } from 'animejs';
import type { SiteConfig } from '@/lib/config';
import { holePath, NARROW, wideShape, type Shape } from '@/lib/curtain';
import { runAscii } from '@/lib/ascii';
import { blinkFavicon } from '@/lib/favicon';
import { tilt } from '@/lib/tilt';
import Character from './Character';
import Headline from './Headline';
import ToolStrip from './ToolStrip';
import Terminal from './Terminal';
import Work from './Work';
import Certs from './Certs';
import Skills from './Skills';
import Contact from './Contact';
import { at, hzTops, jump, jumpTo, LAG, nearest, remap, STEP, type Seg } from '@/lib/hscroll';
import { countUp } from '@/lib/count';
import { narrow, syncHeight, viewH } from '@/lib/viewport';
import { forgetIntro, introPlayed, skipIntro } from '@/lib/intro';
import { cvFileName } from '@/lib/cv';
import Nav from './Nav';
import { goTo, sectionAt, sectionTop } from './TabBar';

// Flow: 1 `>whoami` types in a block on black · 2 the ASCII field fades in (and never moves
// or restarts after that) · 3 the whoami block glides above the name, the name fades in ·
// 4 the role types in a block under the name · 5 the intro text fades out, the two-line logo
// types into the nav · 6 only the U drops in from the top: inside it the same ASCII field,
// inverted (black on white), with the character · 7 the U, character and cards scroll away with the page.
// Scroll is locked while the intro plays (owner, 12 Dec: an accidental scroll used to skip it); a nav link click still skips to the end.
// Seen in the last site.intro_hours: the page opens on the landing at once; a hard refresh plays the intro again (lib/intro.ts).
// 8 · from Projects on (desktop), the page pins and scroll moves each section sideways, right to left (lib/hscroll.ts).
const TYPE_MS = 90;       // ms per typed character (plus up to 50ms jitter)
const LOGO_MS = 45;       // ms per logo character
const SCROLL_LAG = 0.12;   // s; smoothing of scroll so wheel steps glide
// GitHub and live app links open in a new tab (owner, 12 Dec); in-page links (#…) stay.
const newTab = (href: string) => (href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {});
// Section heading parts, swapped between pages of the horizontal scroll.
const HEADS = '.work-head, section > .eyebrow, section > h2, .cf-wrap > .eyebrow, .cf-wrap > h2';

function Projects({ config, id }: { config: SiteConfig; id: string }) {
  return (
    <section className="proj" aria-labelledby={id}>
      <h2 id={id}>{config.projects.heading}</h2>
      <ul>
        {config.projects.items.map((p) => {
          const st = config.statuses[p.status];
          return (
            <li key={p.name}>
              <a href={p.href} {...newTab(p.href)} style={{ '--c': st.color } as CSSProperties}>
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

// Small inline icons for the hero: the bolt in the role pill, the calendar on "Book a call", the arrow on "Download CV".
const Bolt = () => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor" /></svg>;
const Calendar = () => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" />
  </svg>
);
const Download = () => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
  </svg>
);

export default function Home({ config }: { config: SiteConfig }) {
  const r = {
    dark: useRef<HTMLCanvasElement>(null), light: useRef<HTMLCanvasElement>(null), inside: useRef<HTMLDivElement>(null),
    intro: useRef<HTMLDivElement>(null), pool: useRef<HTMLDivElement>(null),
    who: useRef<HTMLSpanElement>(null), name: useRef<HTMLHeadingElement>(null), role: useRef<HTMLSpanElement>(null),
    character: useRef<HTMLDivElement>(null), logo: useRef<HTMLAnchorElement>(null), links: useRef<HTMLElement>(null),
    curtain: useRef<HTMLDivElement>(null), hero: useRef<HTMLElement>(null), proj: useRef<HTMLDivElement>(null), cta: useRef<HTMLDivElement>(null), uhead: useRef<HTMLHeadingElement>(null),
    spacer: useRef<HTMLDivElement>(null),
    after: useRef<HTMLElement>(null), ghost: useRef<HTMLDivElement>(null), hz: useRef<HTMLDivElement>(null),
  };
  const [tracking, setTracking] = useState(false);
  const aspect = useRef(0.9);
  const layoutRef = useRef<() => void>(() => {});
  const ASCII_DIM = config.layout.ascii_dark; // opacity of the dark ASCII field, so text on top stays readable
  const phone = useRef<Shape>(NARROW); // the phone box behind the character, measured in layout()
  const shape = () => (narrow() ? phone.current : wideShape(config.layout.backdrop_width));

  // Character sits at the U floor like at a desk: the laptop reaches a little past the floor (his 12 Dec screenshot).
  // Phones (owner, 13 Dec, ref/image.png): nav, the headline in white on black, the character on a white box with rounded
  // corners (hair over its top edge, laptop past its floor), the hero text, the two buttons, the strip. "Building right now" is dropped.
  const layout = useCallback(() => {
    syncHeight();
    const W = innerWidth, H = viewH(), hero = r.hero.current!, cta = r.cta.current!, spacer = r.spacer.current!;
    if (narrow()) {
      // Bottom up: the strip 5px above the foot of the screen, the buttons and the text close above it, then the character,
      // then the headline 3px above his hair. .after has 24px padding on top, so the spacer ends 24px above the strip.
      const head = r.uhead.current!, line = document.createRange();
      head.style.fontSize = '40px';
      line.selectNodeContents(head);
      const fs = Math.min(44, (40 * (W - 40)) / line.getBoundingClientRect().width); // the longest line fills the width
      head.style.fontSize = `${fs}px`;
      const headH = head.offsetHeight, under = fs * 0.197; // space below the last line's baseline; it has no descenders
      const textH = hero.getBoundingClientRect().height, ctaH = cta.offsetHeight; // the hero's buttons are hidden on phones
      const strip = document.querySelector('.after > .strips')?.getBoundingClientRect().height ?? 0;
      const NAV = 72, MIN_CH = 170; // the headline starts under the nav; short screens: the character keeps this height
      const hairMin = NAV + headH - under + 3;
      const stripTop = Math.max(H - 5 - strip, hairMin + MIN_CH + 12 + textH + ctaH + 14);
      const textTop = stripTop - 14 - ctaH - textH, laptop = textTop - 12;
      const ch = Math.min(laptop - hairMin, (W - 40) / 1.02, H * 0.6), hair = laptop - ch; // his sprite fills its frame, top to bottom
      phone.current = { ...NARROW, a: 0.5 - (ch * 0.51) / W, b: 0.5 + (ch * 0.51) / W, y0: (hair + ch * 0.045) / H, y3: (laptop - ch * 0.065) / H };
      head.style.top = `${hair - 3 + under - headH}px`;
      hero.style.top = `${textTop}px`;
      cta.style.top = `${textTop + textH}px`;
      spacer.style.height = `${stripTop - 24}px`;
      Object.assign(r.character.current!.style, { height: `${ch}px`, width: `${ch * aspect.current}px`, top: `${hair}px` });
      return;
    }
    hero.style.top = cta.style.top = spacer.style.height = '';
    const m = shape();
    const ch = Math.min(H * config.character.height, (W * (m.b - m.a) * 0.86) / aspect.current);
    Object.assign(r.character.current!.style, { height: `${ch}px`, width: `${ch * aspect.current}px`, top: `${H * (m.y3 + 0.045) - ch}px` });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  layoutRef.current = layout;

  const onCharacterReady = useCallback((a: number) => { aspect.current = a; layoutRef.current(); }, []);

  // ASCII field: one clock for both canvases, started once and never restarted.
  // layout.ascii: false leaves both canvases blank (no characters, plain black and white).
  // Phones have their own switch, layout.ascii_phone (owner, 14 Dec: the page lagged there).
  useEffect(() => (config.layout.ascii === false || (narrow() && !config.layout.ascii_phone) ? undefined : runAscii([r.dark.current!, r.light.current!])), []); // eslint-disable-line react-hooks/exhaustive-deps

  // iPhones zoom the page into any text field smaller than 16px (owner, 14 Dec). This stops that; pinching still works there.
  // Only iPhones: Android does not zoom by itself, and there the same setting would switch pinching off.
  useEffect(() => {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1');
  }, []);

  // The blinking cursor in the tab icon.
  useEffect(() => blinkFavicon(), []);

  // 3D hover tilt on the project, skills and certification cards (not the terminal or contact card).
  useEffect(() => {
    const max = config.layout.tilt ?? 0;
    if (!max || !matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    return tilt([...document.querySelectorAll<HTMLElement>('.rmc-flip, .sk-flip, .ct-tilt')], max, '.rmc-btn, .rmc-arrow, .rmc-dot-btn, .bk-btn, .sk-flipback, .ct-verify');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alive = true, skipped = false, raf = 0, curtainIn = false, goal = 0, sy = 0, last = performance.now(), dirty = true, tracked = false;
    const drop = { d: 0 };   // 0 = U above the screen, 1 = U in place

    // Horizontal scroll. The stage (.hz) holds one page per section, stacked; the page pins while its timeline plays.
    // pin: the stage's top inside .after; len: timeline length in steps; rests: where a heading or a section is in place.
    // A track moves one element: x (sideways), y (the footer coming up) or clip (a strip's band erased from the right, soft edge).
    type Track = { el: HTMLElement; prop: 'x' | 'y' | 'clip'; segs: Seg[]; z: number; l: number; r: number; fades: boolean };
    // u: how far the U and the character have risen; after: where the page below sits (y) during the landing exit.
    type Count = { at: number; els: HTMLElement[]; done: boolean };
    let hz = { pin: 0, len: 0, vw: 0, rests: [] as number[], tracks: [] as Track[], u: [] as Seg[], after: [] as Seg[], counts: [] as Count[] };
    let settleT = 0;
    const buildHz = () => {
      for (const k of hz.tracks) { Object.assign(k.el.style, { transform: '', opacity: '', visibility: '' }); k.el.style.removeProperty('--cut'); }
      for (const id of Object.keys(hzTops)) delete hzTops[id];
      for (const c of hz.counts) for (const el of c.els) el.style.visibility = '';
      hz = { pin: 0, len: 0, vw: 0, rests: [], tracks: [], u: [], after: [], counts: [] };
      const stage = r.hz.current!;
      if (narrow()) return; // phones keep the normal page (stage 8)
      const S = stage.getBoundingClientRect(), vw = S.width;
      const isRow = (el: HTMLElement) => el.matches('.work-row, .sk-row');
      // A row is measured by its cards, not its padded box.
      const L = (el: HTMLElement) => (isRow(el) ? el.firstElementChild! : el).getBoundingClientRect().left - S.left;
      const R = (el: HTMLElement) => (isRow(el) ? el.lastElementChild! : el).getBoundingClientRect().right - S.left;
      const W = (el: HTMLElement) => (isRow(el) ? el.firstElementChild! : el).getBoundingClientRect().width;
      const tracks = new Map<HTMLElement, Partial<Record<Track['prop'], Track>>>();
      const add = (el: HTMLElement, s: Seg, prop: Track['prop'] = 'x') => {
        const byProp = tracks.get(el) ?? {};
        tracks.set(el, byProp);
        const k = (byProp[prop] ??= { el, prop, segs: [], z: (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1, l: L(el), r: R(el), fades: false });
        k.segs.push(s);
        if (s.fade) k.fades = true;
      };
      // In from the right edge, easing out. Only the heading and the fixed band fade; cards just move.
      const enter = (el: HTMLElement, a: number, fade = false) => { add(el, { a, b: a + 1.5, x0: vw - L(el), x1: 0, e: 'out', fade: fade ? 'in' : undefined }); return a + 1.5; };
      // Cards run left with the scroll, through to the last one and on out of the screen: about one card per step.
      const runOut = (el: HTMLElement, a: number) => { const b = a + Math.max(1.5, (R(el) + 40) / W(el)); add(el, { a, b, x0: 0, x1: -R(el) - 40, e: 'lin' }); return b; };
      // The strip's tagline slides right to left over its band, erasing it, then leaves.
      const erase = (strip: HTMLElement, a: number) => {
        const h = strip.querySelector<HTMLElement>('h3')!, band = strip.querySelector<HTMLElement>('.band')!, d = L(h) - L(band);
        add(h, { a, b: a + 2, x0: 0, x1: -d });
        add(band, { a, b: a + 2, x0: 0, x1: d }, 'clip');
        add(h, { a: a + 2, b: a + 2.6, x0: -d, x1: -R(h) - 40, fade: 'out' });
        return a + 2.6;
      };
      // Heading swap: the new heading starts where the old one's text ends and both slide left together.
      const textR = (el: HTMLElement) => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect().right - S.left; };
      const swap = (from: HTMLElement[], to: HTMLElement[], a: number) => {
        const d = Math.max(...from.map(textR)) - Math.min(...to.map(L)) + 48;
        for (const el of from) add(el, { a, b: a + 1.5, x0: 0, x1: -d, fade: 'out' });
        for (const el of to) add(el, { a, b: a + 1.5, x0: d, x1: 0, fade: 'in' });
        return a + 1.5;
      };
      const q = (el: HTMLElement, s: string) => [...el.querySelectorAll<HTMLElement>(s)];
      const pages = q(stage, '.hz-page'), rests: number[] = [], tops: Record<string, number> = {}, counts: Count[] = [];
      // Landing exit (owner, 12 Dec): the U and the character rise first, then the hero card leaves left and the
      // project list right, the landing strip is erased right to left, and once the screen is empty Projects rises from below.
      const u: Seg[] = [{ a: 0, b: 1.5, x0: 0, x1: -innerHeight * 1.05 }];
      const hero = r.hero.current!, side = r.proj.current!;
      add(hero, { a: 1.1, b: 2.6, x0: 0, x1: -R(hero) - 40 });
      add(side, { a: 1.1, b: 2.6, x0: 0, x1: vw - L(side) + 40 });
      let t = 2.4;
      for (const el of q(r.after.current!, ':scope > .strips .tstrip')) t = erase(el, t);
      const after: Seg[] = [{ a: t, b: t + 1.5, x0: r.ghost.current!.offsetTop, x1: -stage.offsetTop }];
      t += 1.5;
      pages.forEach((pg, i) => {
        const id = pg.dataset.hz!, strips = q(pg, '.strips'), last = i === pages.length - 1;
        // Code snapshot: the terminal, then the top card, then the bottom card (owner, 12 Dec), in and out.
        const cards = q(pg, '.work-row, .sk-row, .tm, .tm-card, .ct-card, .cf-card'), fixed = q(pg, '.wband');
        if (i) { t = swap(q(pages[i - 1], HEADS), q(pg, HEADS), t); rests.push(t); }
        // In, once the heading is in place (owner, 12 Dec): the strip first, then the cards one after another
        // (terminal, top card, bottom card; certificates one by one); the Skills band fades in with its cards.
        for (const el of strips) t = enter(el, t) - 0.3;
        const gap = id === 'certs' || id === 'code' ? 1 : 0;
        let e = t;
        cards.forEach((el, k) => { e = enter(el, t + k * gap); });
        for (const el of fixed) add(el, { a: t + 0.4, b: e, x0: 0, x1: 0, fade: 'in' });
        // Skills: the numbers stay blank, then count up from halfway through the cards coming in (owner, 12 Dec).
        if (id === 'skills') counts.push({ at: t + 0.75, els: q(pg, '.sk-stat, .wband b'), done: true }); // done: true so the first draw blanks them
        t = e;
        rests.push(t);
        tops[id] = t;
        if (last) {
          // Contact stays pinned; the footer slides up into the space left for it at the foot of the screen.
          for (const f of q(pg, '.cf-foot')) add(f, { a: t, b: t + 1.2, x0: f.getBoundingClientRect().height + 24, x1: 0, e: 'out' }, 'y');
          t += 1.2;
          rests.push(t);
          return;
        }
        // Certificates hold for one step (the long hold on Code was dropped, 12 Dec: its parts now come and go one by one).
        t += id === 'certs' ? 1 : 0;
        // Out: cards run left and leave (certificates one by one), then the fixed band fades out, then the strip is erased.
        e = t;
        // Code: each part leaves only after the one before it is gone (owner, 12 Dec); certificates overlap a little.
        cards.forEach((el, k) => { e = Math.max(e, runOut(el, id === 'code' ? e : t + k * 0.8)); });
        for (const el of fixed) { add(el, { a: e - 0.5, b: e + 1, x0: 0, x1: 0, fade: 'out' }); e += 1; }
        for (const el of q(pg, '.tstrip')) e = erase(el, e - 0.3);
        t = e;
      });
      hz = { pin: stage.offsetTop, len: t, vw, rests, tracks: [...tracks.values()].flatMap((m) => Object.values(m)), u, after, counts };
      for (const [id, step] of Object.entries(tops)) hzTops[id] = step * STEP; // pinned from the top of the page
    };
    const drawHz = (p: number) => {
      for (const c of hz.counts) {
        const due = p >= c.at;
        if (due === c.done) continue;
        c.done = due; // counts again on the next visit
        for (const el of c.els) { el.style.visibility = due ? '' : 'hidden'; if (due) countUp(el); }
      }
      for (const k of hz.tracks) {
        const { x, o } = at(k.segs, p), s = k.el.style;
        if (k.prop === 'clip') { if (x > 0.5) s.setProperty('--cut', `${(x / k.z).toFixed(1)}px`); else s.removeProperty('--cut'); continue; }
        if (k.prop === 'y') { s.transform = x ? `translate3d(0,${(x / k.z).toFixed(1)}px,0)` : ''; continue; }
        const off = k.r + x <= 0 || k.l + x >= hz.vw; // fully off the screen
        // zoom (layout.scale) also scales a transform, so divide it back out
        s.transform = x ? `translate3d(${(x / k.z).toFixed(1)}px,0,0)` : '';
        s.opacity = k.fades && o < 1 ? o.toFixed(3) : '';
        s.visibility = off || o <= 0.001 ? 'hidden' : '';
      }
    };
    // Settle: shortly after scrolling stops just short of or past a heading or section in place, glide onto it.
    const settle = () => {
      if (!hz.len || !curtainIn) return;
      const base = 0, p = scrollY / STEP;
      if (p <= 0 || p >= hz.len) return;
      const to = nearest(hz.rests, p), d = Math.abs(to - p);
      if (d * STEP > 2 && d < 0.6) scrollTo({ top: base + to * STEP, behavior: 'smooth' });
    };

    // The U is a clip on the inside layer that moves with the page; the ASCII field underneath stays fixed.
    const drawCurtain = () => {
      const W = innerWidth, H = viewH(), m = shape(), lift = (1 - drop.d) * H;
      const top = r.ghost.current!.offsetTop; // read layout before any style write this frame
      // Desktop: the whole page is pinned and the scroll drives the timeline (lib/hscroll.ts).
      // Phones: the browser scrolls the page itself (globals.css), so nothing here moves with the scroll (owner, 14 Dec: the keyboard
      // and the browser's own bars pushed the old fixed, script-moved page out of place).
      const flow = narrow(), moved = flow ? 0 : sy;
      const p = Math.min(Math.max(sy / STEP, 0), hz.len), len = hz.len * STEP;
      const dy = hz.len ? -lift + at(hz.u, p).x : -lift - moved, gone = m.y3 * H + dy <= 0; // gone: the U is above the screen
      r.inside.current!.style.clipPath = gone ? 'path("M0 0Z")' : `path("${holePath(W, H, m, dy)}")`;
      // lib/ascii.ts skips drawing the inverted field while it cannot be seen
      if (gone) r.light.current!.dataset.off = ''; else delete r.light.current!.dataset.off;
      // Hero cards, the U, the character and the page below all move by the same smoothed scroll, so nothing drifts apart.
      for (const el of [r.hero.current, r.proj.current, r.cta.current, r.uhead.current]) if (el) el.style.translate = hz.len || flow ? '' : `0 ${-sy}px`;
      // After the timeline ends (footer in), the page scrolls on normally.
      const ay = !hz.len ? top - sy : sy < len ? at(hz.after, p).x : -hz.pin - (sy - len);
      r.after.current!.style.transform = flow ? '' : `translate3d(0, ${ay}px, 0)`;
      if (hz.len) drawHz(p);
      r.character.current!.style.translate = `-50% ${dy}px`;
    };
    const goalFromScroll = () => scrollY; // raw scroll in px; sy follows it smoothly
    const onScroll = () => {
      goal = goalFromScroll(); if (!narrow()) dirty = true; if (!curtainIn && scrollY > 0) skip();
      here = ids[sectionAt(ids)];
      clearTimeout(settleT);
      if (jump.on) { jump.on = false; sy = goal; return; } // a nav jump lands at once, no timeline on the way
      settleT = window.setTimeout(settle, 220);
    };
    const ids = config.nav.map((n) => n.href.slice(1));
    let here = ids[0], width = innerWidth; // the section on screen, and the window width it was laid out for
    const land = (top: number) => { jumpTo(top); sy = goal = scrollY; drawCurtain(); };
    const fit = () => {
      const was = hz, y = goal, id = here, turned = innerWidth !== width;
      width = innerWidth;
      buildHz();
      const g = r.ghost.current!, h = r.after.current!.offsetHeight;
      // Desktop: page height = the timeline plus what is left of .after below the stage. Phones: .after is in the page and has its own height.
      g.style.height = `${hz.len ? Math.max(0, hz.len * STEP + h - hz.pin - g.offsetTop) : narrow() ? 0 : h}px`;
      drawCurtain();
      // A resize moves the sections, so go back to the same place in them. From goal, the last scroll position: the browser
      // may already have shifted scrollY. A phone's browser bar changes only the height: stay put.
      if (!curtainIn || !y || (!hz.len && !turned)) return;
      const marks = (z: typeof hz) => [0, ...z.rests, z.len];
      const to = was.len && hz.len ? remap(marks(was), marks(hz), y / STEP) * STEP : sectionTop(id) ?? y;
      if (Math.abs(to - scrollY) >= 1) land(to);
    };
    const onResize = () => { layoutRef.current(); fit(); };

    // Keyboard (desktop): what is off the screen is hidden, so Tab skipped the cards. Before Tab reaches such an element,
    // move the timeline to the first point where it is fully on screen.
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !hz.len || !curtainIn) return;
      const all = [...document.querySelectorAll<HTMLElement>('a[href], button:enabled, input:enabled, textarea, [tabindex="0"]')]
        .filter((el) => el.tabIndex >= 0 && el.getClientRects().length && !el.closest('[inert]'));
      const i = all.indexOf(document.activeElement as HTMLElement), el = all[i + (e.shiftKey ? -1 : 1)];
      if (i < 0 || !el) return;
      const inView = () => {
        const b = el.getBoundingClientRect();
        return getComputedStyle(el).visibility === 'visible' && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight;
      };
      if (inView()) return;
      const id = el.closest<HTMLElement>('.hz-page')?.dataset.hz, from = id ? hzTops[id] : 0;
      const end = id ? Math.min(hz.len * STEP, ...Object.values(hzTops).filter((t) => t > from)) : 0;
      let top: number | null = null;
      for (let y = from; y <= end; y += STEP / 10) { sy = y; drawCurtain(); if (inView()) { top = y; break; } }
      if (top === null && end === hz.len * STEP) { sy = end; drawCurtain(); if (inView()) top = end; } // the footer, up only at the very end
      e.preventDefault();
      land(top ?? from);
      el.focus({ preventScroll: true });
    };

    // One loop for the U: follows scroll through a low-pass filter so wheel steps glide.
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (curtainIn) {
        const lag = hz.len ? LAG : SCROLL_LAG; // softer while pinned
        const next = reduce || narrow() ? goal : sy + (goal - sy) * (1 - Math.exp(-dt / lag));
        const settled = Math.abs(goal - next) < 0.3 ? goal : next;
        if (settled !== sy) { sy = settled; if (!narrow()) dirty = true; }
        // Head stops following once it has scrolled half a screen up.
        const track = sy < innerHeight * 0.5;
        if (track !== tracked) { tracked = track; setTracking(track); } // React state only on change, not every frame
      }
      if (dirty) { drawCurtain(); dirty = false; }
      raf = requestAnimationFrame(loop);
    };

    const seen = skipIntro();
    const unlock = () => {
      if (!seen) introPlayed();
      document.documentElement.classList.remove('intro-lock'); curtainIn = true; goal = goalFromScroll(); dirty = true;
      // Opened with a link such as /#contact: go there once the intro is done (owner, 14 Dec), unless a nav click already moved the page.
      if (location.hash.length > 1 && !scrollY) { fit(); goTo(location.hash.slice(1)); }
    };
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
      document.documentElement.classList.add('intro-lock'); // wheel, touch and keys can't scroll until unlock()
      layoutRef.current();
      if (reduce || seen) return endState();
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
      onResize(); // phones: the browser bar may have settled during the intro, so measure the screen again
      r.character.current!.style.opacity = '1';
      animate(drop, { d: [0, 1], duration: 1200, ease: 'outQuint', onUpdate: () => { dirty = true; } });
      await pause(700);
      tracked = true; setTracking(true);
      // hero text and projects fade in where they sit
      const parts = '.hero .badge, .hero .w, .uhead .w, .hero p, .hero .btn, .cta .btn, .proj-wrap h2, .proj-wrap li';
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
      if (goTo(a.getAttribute('href')!.slice(1) || 'top')) e.preventDefault();
    };
    document.addEventListener('click', toSection);
    // Phones (owner, 15 Dec): a tap anywhere skips the intro to its end. curtainIn turns true when the intro is over.
    const onTap = () => { if (!curtainIn && narrow()) skip(); };
    addEventListener('pointerdown', onTap, { passive: true });
    document.addEventListener('keydown', onTab);
    addEventListener('keydown', forgetIntro);
    const ro = new ResizeObserver(fit);
    ro.observe(r.after.current!);
    void document.fonts.ready.then(() => { if (alive) { layoutRef.current(); fit(); } }); // phones measure the hero text: again with the real font
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize);
    raf = requestAnimationFrame(loop);
    play().catch((e) => { if (e !== STOP) throw e; });
    return () => {
      alive = false; document.documentElement.classList.remove('intro-lock'); cancelAnimationFrame(raf); clearTimeout(settleT); ro.disconnect(); document.removeEventListener('click', toSection); document.removeEventListener('keydown', onTab); removeEventListener('keydown', forgetIntro); removeEventListener('pointerdown', onTap);
      removeEventListener('scroll', onScroll); removeEventListener('resize', onResize);
    };
  }, [config.site.prompt]); // eslint-disable-line react-hooks/exhaustive-deps

  const { hero, character, site } = config;
  const buttons = (
    <div className="btns">
      {hero.buttons.map((b) => (
        <a key={b.label} className={`btn ${b.style}`} href={b.href} {...newTab(b.href)}
          {...(b.style === 'download' ? { download: `${config.cv.name}.pdf`, onClick: (e: ClickEvent<HTMLAnchorElement>) => { e.currentTarget.download = cvFileName(config.cv.name, new Date()); } } : {})}>
          {b.style === 'ghost' && <Calendar />}{b.style === 'download' && <Download />}{b.label}
        </a>
      ))}
    </div>
  );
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
        {/* Phones (owner, 13 Dec): the headline above the character. Desktop keeps it in .hero. */}
        <h1 className="uhead" ref={r.uhead}><Headline text={hero.headline} /></h1>
        <section className="col hero" ref={r.hero} aria-label="Introduction">
          <span className="badge"><Bolt />{hero.badge}</span>
          <h1><Headline text={hero.headline} /></h1>
          <p>{hero.text}</p>
          {buttons}
        </section>
        {/* Phones: the same buttons under the character (Home.tsx layout() places them). */}
        <div className="col cta" ref={r.cta}>{buttons}</div>
        <div className="col proj-wrap" ref={r.proj}>
          <Projects config={config} id="proj-h" />
        </div>
      </div>

      <Nav config={config} navRef={r.links} logoRef={r.logo} />

      <div className="spacer" ref={r.spacer} aria-hidden="true" />
      {/* Holds the page's scroll height; .after itself is fixed and moved in drawCurtain. */}
      <div className="after-ghost" ref={r.ghost} />
      <main className="after" ref={r.after}>
        {strips('landing')}
        {/* The horizontal scroll stage: one page per section, stacked on desktop, in a column on phones. */}
        <div className="hz" ref={r.hz}>
          <div className="hz-page" data-hz="projects"><Work config={config} />{strips('projects')}</div>
          <div className="hz-page" data-hz="skills"><Skills config={config} />{strips('skills')}</div>
          <div className="hz-page" data-hz="code"><Terminal config={config} />{strips('code')}</div>
          <div className="hz-page" data-hz="certs"><Certs config={config} />{strips('certs')}</div>
          <div className="hz-page" data-hz="contact"><Contact config={config} /></div>
        </div>
      </main>
    </>
  );
}
