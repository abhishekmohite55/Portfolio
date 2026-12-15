'use client';
import * as React from 'react';
import type { WorkProject } from '@/lib/config';
import { rest } from '@/lib/ascii';
import { narrow } from '@/lib/viewport';
import { Turn } from './FlipHint';

/*
 * Project card: the ReadingMorphCard from 21st.dev (docs/ideas/04-reading-morph-card.source.tsx,
 * https://21st.dev/@kedhareswer/components/reading-morph-card), with the same morph maths.
 *
 * Closed (dark) face: the first screenshot fills the card under a black gradient; name, hint and
 * a glass button at the top, the 4 key tools at the bottom. Hover, keyboard focus or a tap opens
 * the glass face: the screenshot shrinks into a 1905:905 frame that becomes a carousel, the
 * description fades in and 3 tools sit beside the button. Click (or a second tap, or Enter) flips
 * the card to its back: what it is for, highlights, the full stack and the links.
 *
 * Changes from the original: site fonts and colours, glass instead of a white open face, the
 * button is a link, a status dot beside the hint, a placeholder cover when there are no
 * screenshots yet, and the flip. Styles live in app/cards.css.
 */

// #region motion (unchanged from the original)
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progress of x through [a, b], eased in and out. */
function seg(x: number, a: number, b: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
/** One exact step of a critically damped spring: no overshoot, reversible mid-flight. */
function springStep(x: number, v: number, target: number, omega: number, dt: number) {
  const d = x - target;
  const c = v + omega * d;
  const e = Math.exp(-omega * dt);
  return [target + (d + c * dt) * e, (c - omega * (d + c * dt)) * e];
}
/** Offset, in slide widths, of slide j from the carousel position s on a ring of n slides. */
function ringOffset(j: number, s: number, n: number) {
  const k = j + n * Math.round((s - j) / n);
  return k - s;
}
/** Leading curve: reaches its end before p does. */
const lead = (p: number, k: number) => 1 - Math.pow(1 - clamp01(p), k);
/** Clip insets for a box (top y, height h) split at the frame edge fb: [light ink bottom inset, dark ink top inset]. */
function inkCut(y: number, h: number, fb: number) {
  const cut = Math.min(Math.max(fb - y, 0), h);
  return [h - cut, cut];
}
// #endregion motion

type Box = { x: number; y: number; w: number; h: number };
type Geo = { frame: [Box, Box]; title: [Box, Box]; author: [Box, Box]; btn: [Box, Box]; stats: [Box, Box][]; dividers: Box[]; synopsis: Box };
type Live = {
  frame: HTMLDivElement | null; scrim: HTMLDivElement | null; ctl: HTMLDivElement | null;
  title: HTMLDivElement | null; author: HTMLDivElement | null; btn: HTMLAnchorElement | null; btnShadow: HTMLDivElement | null;
  glass: HTMLSpanElement | null; solid: HTMLSpanElement | null; labelL: HTMLSpanElement | null; labelD: HTMLSpanElement | null;
  syn: HTMLParagraphElement | null; turn: HTMLSpanElement | null; slides: (HTMLImageElement | null)[]; stats: (HTMLDivElement | null)[]; dividers: (HTMLDivElement | null)[];
};

const R_OUT = 22;
const INSET = 7;
const R_IN = R_OUT - INSET;
const OMEGA = 6;
const SHOT = 1905 / 905; // every screenshot's shape

// Cover for projects without screenshots yet: dark panel, faint grid, a quiet note.
const PLACEHOLDER =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1905" height="905" viewBox="0 0 1905 905">' +
      '<defs><pattern id="g" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#fff" stroke-opacity=".06"/></pattern>' +
      '<radialGradient id="r" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#2a2a2a"/><stop offset="1" stop-color="#0e0e0e"/></radialGradient></defs>' +
      '<rect width="1905" height="905" fill="url(#r)"/><rect width="1905" height="905" fill="url(#g)"/>' +
      '<text x="952" y="470" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="40" letter-spacing="6" fill="#fff" fill-opacity=".38">SCREENSHOT COMING SOON</text></svg>',
  );

// "Live" on phones, where the buttons show logos only (owner, 13 Dec): Hugeicons external-link, stroke rounded (MIT).
export const LiveMark = () => (
  <svg className="live-mark" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <path d="M15 3H18C19.4142 3 20.1213 3 20.5607 3.43934C21 3.87868 21 4.58579 21 6V9M20 4L11 13" strokeLinejoin="round" />
    <path d="M20 13C20 16.7712 20 18.6569 18.8284 19.8284C17.6569 21 15.7712 21 12 21H11C7.22876 21 5.34315 21 4.17157 19.8284C3 18.6569 3 16.7712 3 13V12C3 8.22876 3 6.34315 4.17157 5.17157C5.34315 4 7.22876 4 11 4" />
  </svg>
);

// The GitHub mark (owner, 13 Dec): Font Awesome Free v7.3.1 brands "github", by @fontawesome, https://fontawesome.com/license/free (CC BY 4.0).
const GitHubMark = () => (
  <svg className="gh-mark" viewBox="0 0 640 640" aria-hidden="true"><path fill="currentColor" d="M280.5 426.5C214.5 418.5 168 371 168 309.5C168 284.5 177 257.5 192 239.5C185.5 223 186.5 188 194 173.5C214 171 241 181.5 257 196C276 190 296 187 320.5 187C345 187 365 190 383 195.5C398.5 181.5 426 171 446 173.5C453 187 454 222 447.5 239C463.5 258 472 283.5 472 309.5C472 371 425.5 417.5 358.5 426C375.5 437 387 461 387 488.5L387 540.5C387 555.5 399.5 564 414.5 558C505 523.5 576 433 576 321C576 179.5 461 64 319.5 64C178 64 64 179.5 64 321C64 432 134.5 524 229.5 558.5C243 563.5 256 554.5 256 541L256 501C249 504 240 506 232 506C199 506 179.5 488 165.5 454.5C160 441 154 433 142.5 431.5C136.5 431 134.5 428.5 134.5 425.5C134.5 419.5 144.5 415 154.5 415C169 415 181.5 424 194.5 442.5C204.5 457 215 463.5 227.5 463.5C240 463.5 248 459 259.5 447.5C268 439 274.5 431.5 280.5 426.5z" /></svg>
);

const ArrowL = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
);
const ArrowR = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
);

// The address a Live button shows on hover (owner, 15 Dec; cards.css). GitHub buttons show none.
const siteOf = (href: string) => (href.includes('github.com') ? undefined : new URL(href).host);

export default function ProjectCard({ project: p, statusColor, statusLabel, flipIcon }: { project: WorkProject; statusColor: string; statusLabel: string; flipIcon: boolean }) {
  // The 4th tool shows on the closed face only, like the original's restOnly stat.
  // Memoized: draw and measure depend on it, so a new list would measure the card again on every render.
  const stats = React.useMemo(() => p.tools.map((t, i) => ({ value: t.name, label: t.role, restOnly: i === 3 })), [p.tools]);
  const shownStats = stats.filter((s) => !s.restOnly);
  const scenes = p.shots.length
    ? p.shots.map((f, i) => ({ src: `/projects/${f}`, alt: `${p.name} screenshot ${i + 1}` }))
    : [{ src: PLACEHOLDER, alt: '' }];
  const n = scenes.length;
  const main = p.links[0];
  // Short button text on every face (owner, 12 Dec): "GitHub" or "Live"; the full label stays for screen readers.
  // Phones show the logo only (owner, 13 Dec): .bl-txt is hidden there, and Live gets an external-link mark that only phones show.
  const short = (href: string) => (href.includes('github.com')
    ? <><GitHubMark /><span className="bl-txt">GitHub</span></>
    : <><LiveMark /><span className="bl-txt">Live</span></>);

  const cardRef = React.useRef<HTMLDivElement>(null);
  const backRef = React.useRef<HTMLDivElement>(null);
  const ghostA = React.useRef<HTMLDivElement>(null);
  const ghostB = React.useRef<HTMLDivElement>(null);
  const live = React.useRef<Live>({
    frame: null, scrim: null, ctl: null, title: null, author: null, btn: null, btnShadow: null,
    glass: null, solid: null, labelL: null, labelD: null, syn: null, turn: null, slides: [], stats: [], dividers: [],
  });
  const geo = React.useRef<Geo | null>(null);
  const anim = React.useRef({ m: 0, mv: 0, s: 0, sv: 0, raf: 0, last: 0, reduced: false });
  const target = React.useRef({ m: 0, s: 0 });
  const pointer = React.useRef({ type: 'mouse', wasOpen: false });

  const [hovered, setHovered] = React.useState(false);
  // The card opens after a short hover (config.yaml layout.hover_delay_ms, read from its CSS variable), so a passing mouse does not open it.
  const hoverTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const [focusOpen, setFocusOpen] = React.useState(false);
  const [tapped, setTapped] = React.useState(false);
  const [flipped, setFlipped] = React.useState(false);
  // Android Chrome can't scroll a box on a 3D-turned face (15 Dec): once the turn ends there, the back is laid flat.
  const [flat, setFlat] = React.useState(false);
  const [index, setIndex] = React.useState(0);
  const isOpen = hovered || focusOpen || tapped;

  // ---- draw one frame from the current spring values ----
  const draw = React.useCallback(() => {
    const g = geo.current;
    const L = live.current;
    if (!g || !cardRef.current) return;
    const { s } = anim.current;
    // The frame leads a little, text more and the button most, so everything is clear of the
    // frame's edge before the description and controls arrive.
    const m = seg(anim.current.m, 0, 1);
    const mf = lead(m, 1.5);
    const mt = lead(m, 2.4);
    const mb = lead(m, 3);
    const at = (q: [Box, Box], k: number) => ({ x: lerp(q[0].x, q[1].x, k), y: lerp(q[0].y, q[1].y, k), w: lerp(q[0].w, q[1].w, k), h: lerp(q[0].h, q[1].h, k) });
    const place = (el: HTMLElement, b: Box) => { el.style.transform = `translate3d(${b.x}px,${b.y}px,0)`; };
    const ink = (el: HTMLElement, b: Box, fb: number) => {
      const c = inkCut(b.y, b.h, fb);
      const l = el.children[0] as HTMLElement;
      const d = el.children[1] as HTMLElement;
      if (l) l.style.clipPath = `inset(0 -40px ${c[0]}px -40px)`;
      if (d) d.style.clipPath = `inset(${c[1]}px -40px 0 -40px)`;
    };

    const f = at(g.frame, mf);
    const fb = f.y + f.h;
    // The frame element keeps the size of the closed card; a clip cuts it to f. Resizing it laid the card out again and
    // repainted the screenshot on every frame (owner, 14 Dec: low FPS).
    const f0 = g.frame[0], fx = f.x - f0.x, fy = f.y - f0.y;
    if (L.frame) L.frame.style.clipPath = `inset(${fy}px ${f0.w - fx - f.w}px ${f0.h - fy - f.h}px ${fx}px round ${lerp(R_OUT + 1, R_IN, mf)}px)`;
    if (L.scrim) L.scrim.style.opacity = String(1 - seg(m, 0, 0.5));
    const ctl = seg(m, 0.9, 1);
    if (L.ctl) {
      L.ctl.style.opacity = String(ctl);
      L.ctl.style.pointerEvents = ctl > 0.6 ? 'auto' : 'none';
    }
    // Cover f with the screenshot, 50% across and 55% down, by scaling it from its full size.
    const iw = Math.max(f.w, f.h * SHOT), ix = fx + (f.w - iw) / 2, iy = fy + (f.h - iw / SHOT) * 0.55;
    L.slides.forEach((img, j) => {
      if (!img) return;
      const o = ringOffset(j, s, n);
      const near = Math.abs(o) < 0.999;
      img.style.transform = `translate(${ix + (near ? o : 2) * f.w}px,${iy}px) scale(${iw / (f0.h * SHOT)})`;
      img.style.visibility = near ? 'visible' : 'hidden';
    });

    const t = at(g.title, mt);
    if (L.title) {
      place(L.title, t);
      L.title.style.width = `${t.w + 1}px`;
      L.title.style.fontSize = `${lerp(22.5, 26.1, mt)}px`;
      ink(L.title, t, fb);
    }
    const a = at(g.author, mt);
    if (L.author) {
      place(L.author, a);
      L.author.style.width = `${a.w + 1}px`;
      ink(L.author, a, fb);
    }
    const b = at(g.btn, mb);
    const cut = inkCut(b.y, b.h, fb);
    for (const el of [L.btn, L.btnShadow]) {
      if (!el) continue;
      place(el, b);
      el.style.width = `${b.w}px`;
      el.style.height = `${b.h}px`;
    }
    if (L.btnShadow) L.btnShadow.style.opacity = String(cut[1] / Math.max(b.h, 1));
    const top = `inset(0 0 ${cut[0]}px 0)`;
    const bottom = `inset(${cut[1]}px 0 0 0)`;
    if (L.glass) L.glass.style.clipPath = top;
    if (L.labelL) L.labelL.style.clipPath = top;
    if (L.solid) L.solid.style.clipPath = bottom;
    if (L.labelD) L.labelD.style.clipPath = bottom;

    g.stats.forEach((q, i) => {
      const el = L.stats[i];
      if (!el) return;
      const r = at(q, m);
      place(el, r);
      el.style.opacity = String(stats[i]?.restOnly ? 1 - seg(m, 0, 0.25) : 1);
      ink(el, r, fb);
    });
    g.dividers.forEach((d, i) => {
      const el = L.dividers[i];
      if (!el) return;
      place(el, d);
      el.style.height = `${d.h}px`;
      el.style.opacity = String(1 - seg(m, 0, 0.2));
    });
    const syn = seg(m, 0.84, 1);
    if (L.syn) {
      L.syn.style.transform = `translate3d(${g.synopsis.x}px,${g.synopsis.y + (1 - syn) * 8}px,0)`;
      L.syn.style.width = `${g.synopsis.w}px`;
      L.syn.style.opacity = String(syn);
    }
    if (L.turn) L.turn.style.opacity = String(syn);
  }, [n, stats]);

  // ---- measure both ghost faces ----
  const measure = React.useCallback(() => {
    const card = cardRef.current;
    const A = ghostA.current;
    const B = ghostB.current;
    if (!card || !A || !B) return;
    // Boxes in the card's own px from offset sizes, which ignore transforms: the layout.size zoom, the .97 scale of a
    // card that is not hovered (it left a wider gap on the frame's right) and the 3D hover tilt (owner, 13 Dec).
    const r = (el: Element | null): Box => {
      if (!(el instanceof HTMLElement)) return { x: 0, y: 0, w: 0, h: 0 };
      let x = 0, y = 0;
      for (let e: Element | null = el; e && e !== card; e = (e as HTMLElement).offsetParent) { x += (e as HTMLElement).offsetLeft; y += (e as HTMLElement).offsetTop; }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    };
    const statsA = Array.from(A.querySelectorAll('.rmc-gs')).map(r);
    const statsB = Array.from(B.querySelectorAll('.rmc-gs')).map(r);
    let bi = 0;
    const pairs: [Box, Box][] = statsA.map((sa, i) => {
      if (stats[i]?.restOnly) {
        const prev = statsB[Math.max(bi - 1, 0)] || sa;
        const prevA = statsA[Math.max(i - 1, 0)];
        return [sa, { x: prev.x + (sa.x - prevA.x), y: prev.y, w: sa.w, h: sa.h }];
      }
      return [sa, statsB[bi++] || sa];
    });
    geo.current = {
      // At rest the frame overhangs the card by 1px, so no card colour shows at its rounded edge.
      frame: [{ x: -1, y: -1, w: card.offsetWidth + 2, h: card.offsetHeight + 2 }, r(B.querySelector('.rmc-gframe'))],
      title: [r(A.querySelector('.rmc-t')), r(B.querySelector('.rmc-t'))],
      author: [r(A.querySelector('.rmc-a')), r(B.querySelector('.rmc-a'))],
      btn: [r(A.querySelector('.rmc-gbtn')), r(B.querySelector('.rmc-gbtn'))],
      stats: pairs,
      dividers: Array.from(A.querySelectorAll('.rmc-gdiv')).map(r),
      synopsis: r(B.querySelector('.rmc-syn')),
    };
    // Sizes that stay the same through the morph.
    const [f0, f1] = geo.current.frame, { frame, ctl, turn, slides } = live.current;
    if (frame) Object.assign(frame.style, { left: `${f0.x}px`, top: `${f0.y}px`, width: `${f0.w}px`, height: `${f0.h}px` });
    if (ctl) Object.assign(ctl.style, { left: `${f1.x - f0.x}px`, top: `${f1.y - f0.y}px`, width: `${f1.w}px`, height: `${f1.h}px` });
    for (const img of slides) if (img) Object.assign(img.style, { width: `${f0.h * SHOT}px`, height: `${f0.h}px` });
    if (turn) turn.style.top = `${geo.current.title[1].y}px`;
    draw();
  }, [draw, stats]);

  // ---- spring loop ----
  const kick = React.useCallback(() => {
    const st = anim.current;
    if (st.raf) return;
    st.last = 0;
    if (cardRef.current) cardRef.current.dataset.moving = ''; // cards.css drops the blurs while this is set
    const step = (now: number) => {
      const dt = st.last ? Math.min((now - st.last) / 1000, 1 / 30) : 1 / 60;
      st.last = now;
      const tg = target.current;
      if (st.reduced) {
        st.m = tg.m; st.mv = 0; st.s = tg.s; st.sv = 0;
      } else {
        [st.m, st.mv] = springStep(st.m, st.mv, tg.m, OMEGA, dt);
        [st.s, st.sv] = springStep(st.s, st.sv, tg.s, 7.5, dt);
      }
      const settled = Math.abs(st.m - tg.m) < 5e-4 && Math.abs(st.mv) < 5e-3 && Math.abs(st.s - tg.s) < 5e-4 && Math.abs(st.sv) < 5e-3;
      if (settled) { st.m = tg.m; st.mv = 0; st.s = tg.s; st.sv = 0; }
      draw();
      if (Math.abs(st.m - tg.m) > 0.02 && narrow()) rest.until = now + 50;
      if (settled) delete cardRef.current?.dataset.moving;
      st.raf = settled ? 0 : requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }, [draw]);

  React.useEffect(() => { target.current.m = isOpen ? 1 : 0; kick(); }, [isOpen, kick]);
  React.useEffect(() => { target.current.s = index; kick(); }, [index, kick]);

  React.useLayoutEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const onMq = () => { anim.current.reduced = mq.matches; };
    onMq();
    mq.addEventListener('change', onMq);
    measure();
    // Re-measure whenever the card or any ghost box changes size: a resize, or the webfont arriving.
    const ro = new ResizeObserver(() => measure());
    if (cardRef.current) ro.observe(cardRef.current);
    for (const gh of [ghostA.current, ghostB.current]) {
      gh?.querySelectorAll('.rmc-t,.rmc-a,.rmc-gbtn,.rmc-gs,.rmc-syn,.rmc-gframe').forEach((el) => ro.observe(el));
    }
    let alive = true;
    const onFonts = () => { if (alive) measure(); };
    void document.fonts?.ready.then(onFonts);
    document.fonts?.addEventListener('loadingdone', onFonts);
    const st = anim.current;
    return () => {
      alive = false;
      ro.disconnect();
      document.fonts?.removeEventListener('loadingdone', onFonts);
      mq.removeEventListener('change', onMq);
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
  }, [measure]);

  // A tap outside closes a tapped-open card.
  React.useEffect(() => {
    if (!tapped) return;
    const onDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) setTapped(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [tapped]);

  const flip = (on: boolean) => {
    // Android: back to 3D first, then turn. Calls turn(), not flip(): flip() from this render still sees flat = true and would loop.
    if (!on && flat) { setFlat(false); requestAnimationFrame(() => requestAnimationFrame(() => turn(false))); return; }
    turn(on);
  };
  const turn = (on: boolean) => {
    setFlipped(on);
    if (!on) setTapped(false);
    // Move focus to the face that is now showing (after React has updated inert).
    requestAnimationFrame(() => (on ? backRef.current?.querySelector<HTMLElement>('.bk-btn') : cardRef.current)?.focus({ preventScroll: true }));
  };

  const go = (d: number) => setIndex((i) => i + d);
  const goTo = (j: number) =>
    setIndex((i) => {
      const cur = ((i % n) + n) % n;
      let d = j - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return i + d;
    });
  const current = ((index % n) + n) % n;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const L = live.current;
  const statBlock = (s: { value: string; label: string }) => (
    <>
      <span className="rmc-sv">{s.value}</span>
      <span className="rmc-sl">{s.label}</span>
    </>
  );
  const author = (
    <>
      <i className="rmc-dot" style={{ background: statusColor }} role="img" aria-label={statusLabel} title={statusLabel} />
      {p.hint}
    </>
  );

  return (
    <div className={`rmc-flip${flipped ? ' flipped' : ''}${flat ? ' flat' : ''}`}>
      <div className="rmc-turn" onTransitionEnd={(e) => { if (e.target === e.currentTarget && flipped && /Android/.test(navigator.userAgent)) setFlat(true); }}>
        <div
          ref={cardRef}
          className="rmc-card"
          tabIndex={0}
          role="group"
          aria-roledescription="project card"
          aria-label={`${p.name}, ${p.hint}. Press Enter for details.`}
          data-open={isOpen ? 'true' : 'false'}
          inert={flipped}
          onPointerEnter={(e) => {
            if (e.pointerType !== 'mouse') return;
            const ms = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hover-delay')) || 0;
            hoverTimer.current = setTimeout(() => setHovered(true), ms);
          }}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') { clearTimeout(hoverTimer.current); setHovered(false); } }}
          onPointerDown={(e) => { pointer.current = { type: e.pointerType, wasOpen: tapped }; }}
          onPointerUp={(e) => {
            if (e.pointerType === 'mouse' || (e.target as Element).closest('button,a')) return;
            setTapped(true);
          }}
          onClick={(e) => {
            // Mouse: a click flips. Touch: the first tap opens the glass face, the next tap flips.
            if ((e.target as Element).closest('button,a')) return;
            if (pointer.current.type === 'mouse' || pointer.current.wasOpen) flip(true);
          }}
          onFocus={(e) => {
            let visible = false;
            try { visible = (e.target as Element).matches(':focus-visible'); } catch { visible = true; }
            if (visible) setFocusOpen(true);
          }}
          onBlur={(e) => {
            if (!cardRef.current || !cardRef.current.contains(e.relatedTarget as Node)) setFocusOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { setFocusOpen(false); setTapped(false); return; }
            if ((e.key === 'Enter' || e.key === ' ') && e.target === cardRef.current) { e.preventDefault(); flip(true); return; }
            if (!isOpen) return;
            if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
          }}
        >
          {/* Ghost faces: laid out for real, never shown, measured for the morph. */}
          <div ref={ghostA} className="rmc-ghost rmc-ghost-a" aria-hidden="true">
            <div className="rmc-head">
              <div className="rmc-headtxt">
                <span className="rmc-t" style={{ fontSize: 22.5 }}>{p.name}</span>
                <span className="rmc-a">{author}</span>
              </div>
              <span className="rmc-gbtn">{short(main.href)}</span>
            </div>
            <div className="rmc-gstats">
              {stats.map((s, i) => (
                <div key={i} style={{ position: 'relative' }}>
                  {i > 0 ? <span className="rmc-gdiv" style={{ position: 'absolute', left: 0, top: 2, bottom: 2, width: 1 }} /> : null}
                  <div className="rmc-gstat"><span className="rmc-gs">{statBlock(s)}</span></div>
                </div>
              ))}
            </div>
          </div>
          <div ref={ghostB} className="rmc-ghost rmc-ghost-b" aria-hidden="true">
            <div className="rmc-gframe" />
            <div className="rmc-body">
              <span className="rmc-t" style={{ fontSize: 26.1 }}>{p.name}</span>
              <span className="rmc-a">{author}</span>
              <p className="rmc-syn">{p.desc}</p>
              <div className="rmc-foot">
                <div className="rmc-gstats">
                  {shownStats.map((s, i) => <div key={i} className="rmc-gstat"><span className="rmc-gs">{statBlock(s)}</span></div>)}
                </div>
                <span className="rmc-gbtn">{short(main.href)}</span>
              </div>
            </div>
          </div>

          {/* Live layers. */}
          <div className="rmc-frame" ref={(el) => { L.frame = el; }}>
            {scenes.map((sc, j) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={sc.src + j}
                ref={(el) => { L.slides[j] = el; }}
                className="rmc-slide"
                src={sc.src}
                alt={j === current ? sc.alt : ''}
                aria-hidden={j === current ? undefined : true}
                width={1905}
                height={905}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            ))}
            <div className="rmc-scrim" ref={(el) => { L.scrim = el; }} />
            <div className="rmc-ctl" ref={(el) => { L.ctl = el; }} style={{ opacity: 0 }}>
              {n > 1 ? (
                <>
                  <button type="button" className="rmc-arrow" style={{ left: 10 }} aria-label="Previous screenshot" onClick={() => go(-1)} onPointerUp={stop}><ArrowL /></button>
                  <button type="button" className="rmc-arrow" style={{ right: 10 }} aria-label="Next screenshot" onClick={() => go(1)} onPointerUp={stop}><ArrowR /></button>
                  <div className="rmc-dots">
                    {scenes.map((_, j) => (
                      <button key={j} type="button" className="rmc-dot-btn" aria-label={`Show screenshot ${j + 1} of ${n}`} aria-current={j === current ? 'true' : 'false'} onClick={() => goTo(j)} onPointerUp={stop} />
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <div className="rmc-live rmc-ink" ref={(el) => { L.title = el; }} style={{ zIndex: 2 }}>
            <span className="rmc-inkl"><span className="rmc-t" style={{ fontSize: 'inherit' }}>{p.name}</span></span>
            <span className="rmc-inkd" aria-hidden="true"><span className="rmc-t" style={{ fontSize: 'inherit' }}>{p.name}</span></span>
          </div>
          <div className="rmc-live rmc-ink" ref={(el) => { L.author = el; }} style={{ zIndex: 2 }}>
            <span className="rmc-inkl"><span className="rmc-a" style={{ marginTop: 0 }}>{author}</span></span>
            <span className="rmc-inkd" aria-hidden="true"><span className="rmc-a" style={{ marginTop: 0 }}>{author}</span></span>
          </div>
          <p className="rmc-live rmc-syn" ref={(el) => { L.syn = el; }} style={{ margin: 0, opacity: 0, zIndex: 1 }}>{p.desc}</p>
          {flipIcon && <span className="rmc-turn-ico" ref={(el) => { L.turn = el; }} style={{ opacity: 0 }} title="Flip the card" aria-hidden="true"><Turn /></span>}
          {stats.map((s, i) => (
            <div key={i} className="rmc-live rmc-ink" ref={(el) => { L.stats[i] = el; }} style={{ zIndex: 2 }}>
              <span className="rmc-inkl">{statBlock(s)}</span>
              <span className="rmc-inkd" aria-hidden="true">{statBlock(s)}</span>
            </div>
          ))}
          {stats.slice(1).map((_, i) => (
            <div key={i} className="rmc-live rmc-div" ref={(el) => { L.dividers[i] = el; }} style={{ width: 1, zIndex: 2 }} aria-hidden="true" />
          ))}
          <div className="rmc-btnshadow" ref={(el) => { L.btnShadow = el; }} aria-hidden="true" />
          <a className="rmc-btn" ref={(el) => { L.btn = el; }} href={main.href} target="_blank" rel="noopener noreferrer" aria-label={main.label} data-site={siteOf(main.href)} onPointerUp={stop}>
            <span className="rmc-glass" ref={(el) => { L.glass = el; }} />
            <span className="rmc-solid" ref={(el) => { L.solid = el; }} />
            <span className="rmc-bl rmc-bl-l" ref={(el) => { L.labelL = el; }}>{short(main.href)}</span>
            <span className="rmc-bl rmc-bl-d" ref={(el) => { L.labelD = el; }} aria-hidden="true">{short(main.href)}</span>
          </a>
        </div>

        {/* Back: plain-words details. Click anywhere but a link to turn it back. */}
        <div
          ref={backRef}
          className="rmc-back"
          role="group"
          aria-label={`${p.name}, details`}
          inert={!flipped}
          onClick={(e) => { if (!(e.target as Element).closest('a')) flip(false); }}
          onKeyDown={(e) => { if (e.key === 'Escape') flip(false); }}
        >
          <div className="bk-scroll">
            <div className="bk-head">
              <span className="bk-t">{p.name}</span>
              <span className="bk-a">{author}</span>
            </div>
            <p className="bk-what">{p.back.what}</p>
            <p className="bk-k">Highlights</p>
            <ul className="bk-pts">{p.back.points.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="bk-k">Built with</p>
            <ul className="bk-stack">
              {p.back.stack.map((t) => (
                <li key={t.name}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {t.logo ? <img src={`/logos/${t.logo}.svg`} alt="" width={16} height={16} loading="lazy" /> : null}
                  {t.name}
                </li>
              ))}
            </ul>
          </div>
          <div className="bk-foot">
            {/* Short labels, bottom right (owner, 12 Dec); a click anywhere else on the back turns it back. */}
            {p.links.map((l, i) => (
              <a key={l.href} className={`bk-btn${i ? '' : ' main'}`} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} data-site={siteOf(l.href)}>
                {short(l.href)}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
