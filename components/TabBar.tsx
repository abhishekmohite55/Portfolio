'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { NavItem } from '@/lib/config';
import { hzTops, jumpTo } from '@/lib/hscroll';
import { narrow, syncHeight, viewH } from '@/lib/viewport';

// Liquid glass tab bar (from navbar_prompt.txt, 12 Dec), made dark for this site: a glass bar, and a glass lens
// that springs to the active tab, lifts and magnifies on a tap, and can be dragged between tabs.
// The active tab follows the scroll. Each tab is a real link (keyboard: Tab, Enter); a tap or drag scrolls to its section. Styles: app/nav.css.

const P = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fillRule="evenodd" clipRule="evenodd" /></svg>;
export const ICONS: Record<string, ReactNode> = {
  home: P('M11.18 3.22a1.3 1.3 0 0 1 1.64 0l7.4 6.18c.49.41.78 1.02.78 1.66v7.44A2.5 2.5 0 0 1 18.5 21h-3.75a1 1 0 0 1-1-1v-4.25a1.75 1.75 0 0 0-3.5 0V20a1 1 0 0 1-1 1H5.5A2.5 2.5 0 0 1 3 18.5v-7.44c0-.64.29-1.25.78-1.66l7.4-6.18Z'),
  projects: P('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  skills: P('M13.5 2 5 13.5h6L10 22l9-12h-6.2L13.5 2Z'),
  code: P('M5 3h14a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm1.3 5.3a1 1 0 0 0 0 1.4L8.6 12l-2.3 2.3a1 1 0 1 0 1.4 1.4l3-3a1 1 0 0 0 0-1.4l-3-3a1 1 0 0 0-1.4 0ZM12 15a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2h-5Z'),
  certs: P('M12 2a7 7 0 0 1 4.6 12.28L18 22l-6-3-6 3 1.4-7.72A7 7 0 0 1 12 2Zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z'),
  contact: P('M5 4h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm-.3 3.4a1 1 0 0 0 .3 1.4l6.45 4.15a1 1 0 0 0 1.1 0L19 8.8a1 1 0 1 0-1.1-1.6L12 11l-5.9-3.8a1 1 0 0 0-1.4.2Z'),
};

const PAD = 5;
// layout.size zooms the bar: screen px from the mouse and getBoundingClientRect are divided back to the bar's own px.
const zoomOf = (el: Element) => (el as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
// Past either end the lens stretches a little and springs back.
const rubber = (v: number, min: number, max: number, over = 14) =>
  v < min ? min - over * (1 - Math.exp(-(min - v) / 42)) : v > max ? max + over * (1 - Math.exp(-(v - max) / 42)) : v;

// Where a section starts in page scroll: sections sit inside the fixed .after, which Home.tsx moves.
export function sectionTop(id: string): number | null {
  if (id === 'top') return 0;
  if (id in hzTops) return hzTops[id]; // a section inside the horizontal scroll: where it is in place
  const el = document.getElementById(id), after = document.querySelector('.after'), ghost = document.querySelector<HTMLElement>('.after-ghost');
  if (!el || !after || !ghost || !after.contains(el)) return null;
  return ghost.offsetTop + (el.closest('.cf') ?? el).getBoundingClientRect().top - after.getBoundingClientRect().top;
}

// Which of these sections is on screen: the last one that starts above a third of the way down.
export function sectionAt(ids: string[]): number {
  const y = scrollY + innerHeight * 0.35;
  return ids.reduce((i, id, j) => { const t = sectionTop(id); return t !== null && t <= y ? j : i; }, 0);
}

// Go to a section. Phones first fit the sections to the screen as it is now (browser bar shown or hidden), so the heading
// and the strip land in the same place every time (owner, 13 Dec). The resize event makes Home.tsx lay out again, at once.
export function goTo(id: string): boolean {
  if (sectionTop(id) === null) return false;
  if (narrow() && viewH() !== innerHeight) { syncHeight(true); dispatchEvent(new Event('resize')); }
  jumpTo(sectionTop(id)!);
  return true;
}

export default function TabBar({ items }: { items: NavItem[] }) {
  const [active, setActive] = useState(0);
  const bar = useRef<HTMLDivElement>(null), base = useRef<HTMLDivElement>(null), lens = useRef<HTMLDivElement>(null);
  const rest = useRef<HTMLDivElement>(null), shell = useRef<HTMLDivElement>(null), lit = useRef<HTMLDivElement>(null);
  const p = useRef({ x: 0, vx: 0, tx: 0, lift: 0, vl: 0, tl: 0, drag: false, init: false, W: 0, H: 64, slot: 0, reduce: false });
  const g = useRef({ downX: 0, downT: 0, moved: false, startX: 0 });
  const raf = useRef(0), last = useRef(0), settle = useRef(0), hold = useRef(0), downAt = useRef(0);

  const center = (i: number) => PAD + (i + 0.5) * p.current.slot;
  const nearest = (x: number) => Math.max(0, Math.min(items.length - 1, Math.round((x - PAD) / Math.max(1, p.current.slot) - 0.5)));

  const paint = useCallback(() => {
    const s = p.current, L = lens.current;
    if (!s.slot || !L) return;
    const lift = Math.max(0, Math.min(1.18, s.lift)), vis = Math.min(1, lift);
    const v = s.reduce ? 0 : Math.min(1, Math.abs(s.vx) / 1150);
    const restH = s.H - 8;
    const w = (s.slot + 24 * lift) * (1 + v * 0.28 * vis);
    const h = Math.max(restH, (restH + (s.H + 18 - restH) * lift) * (1 - v * 0.14 * vis));
    const bx = s.x - w / 2, by = s.H / 2 - h / 2;
    Object.assign(L.style, { opacity: '1', width: `${w.toFixed(2)}px`, height: `${h.toFixed(2)}px`, transform: `translate3d(${bx.toFixed(2)}px,${by.toFixed(2)}px,0)` });
    rest.current!.style.opacity = Math.max(0, 1 - vis * 1.9).toFixed(3);
    shell.current!.style.opacity = Math.min(1, vis * 1.25).toFixed(3);
    // The bright copy of the icons inside the lens, magnified while it is lifted.
    const mag = s.reduce ? 1 : 1 + 0.16 * vis;
    Object.assign(lit.current!.style, { width: `${s.W}px`, height: `${s.H}px`,
      transform: `translate3d(${(w / 2 - s.x * mag).toFixed(2)}px,${(h / 2 - (s.H / 2) * mag).toFixed(2)}px,0) scale(${mag.toFixed(4)})` });
    // Cut the lens shape out of the dim icons, so each icon shows once.
    const r = Math.max(0, Math.min(w, h) / 2 - 0.05), x1 = bx + r, x2 = Math.max(x1, bx + w - r), f = (n: number) => n.toFixed(2);
    base.current!.style.clipPath = `path(evenodd,"M -120 -120 H ${s.W + 120} V ${s.H + 120} H -120 Z M ${f(x1)} ${f(by)} H ${f(x2)} A ${f(r)} ${f(r)} 0 0 1 ${f(x2)} ${f(by + h)} H ${f(x1)} A ${f(r)} ${f(r)} 0 0 1 ${f(x1)} ${f(by)} Z")`;
  }, []);

  // Spring loop; runs only while something moves.
  const run = useCallback(() => {
    if (raf.current) return;
    last.current = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last.current) / 1000)); last.current = now;
      const s = p.current;
      s.vx += ((s.tx - s.x) * (s.drag ? 540 : 280) - s.vx * (s.drag ? 31 : 20.5)) * dt; s.x += s.vx * dt;
      const up = s.tl > s.lift;
      s.vl += ((s.tl - s.lift) * (up ? 420 : 280) - s.vl * (up ? 23 : 22)) * dt; s.lift = Math.max(0, s.lift + s.vl * dt);
      const done = !s.drag && Math.abs(s.tx - s.x) < 0.06 && Math.abs(s.vx) < 0.35 && Math.abs(s.tl - s.lift) < 0.002 && Math.abs(s.vl) < 0.015;
      if (done) { s.x = s.tx; s.vx = 0; s.lift = s.tl; s.vl = 0; }
      paint();
      raf.current = done ? 0 : requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [paint]);

  // Measure, and move the lens to the active tab.
  useEffect(() => {
    const sync = () => {
      const s = p.current, rc = bar.current!.getBoundingClientRect(), z = zoomOf(bar.current!);
      s.W = rc.width / z; s.H = rc.height / z || 64; s.slot = Math.max(0, s.W - PAD * 2) / items.length;
      s.tx = center(active);
      if (!s.init) { s.x = s.tx; s.init = true; paint(); } else if (!s.drag) run();
    };
    sync();
    const ro = new ResizeObserver(sync); ro.observe(bar.current!);
    return () => ro.disconnect();
  }, [active, items.length, paint, run]); // eslint-disable-line react-hooks/exhaustive-deps

  // The active tab follows the scroll (paused briefly after a tap, so the lens doesn't hop through every section).
  useEffect(() => {
    p.current.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onScroll = () => {
      if (performance.now() < hold.current) return;
      setActive(sectionAt(items.map((it) => it.href.slice(1))));
    };
    onScroll(); // the tabs can change (phones have no Contact tab)
    addEventListener('scroll', onScroll, { passive: true });
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(raf.current); clearTimeout(settle.current); };
  }, [items]);

  const pick = (i: number, flight: boolean) => {
    const s = p.current;
    s.tx = center(i);
    if (flight) {
      s.tl = 1; clearTimeout(settle.current);
      settle.current = window.setTimeout(() => { if (!p.current.drag) { p.current.tl = 0; run(); } }, 210);
    }
    hold.current = performance.now() + 900;
    setActive(i); run();
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const s = p.current, x = (e.clientX - bar.current!.getBoundingClientRect().left) / zoomOf(bar.current!), c = center(nearest(x));
    clearTimeout(settle.current); downAt.current = nearest(x);
    s.drag = true; s.tl = 1; s.tx = c;
    g.current = { downX: e.clientX / zoomOf(bar.current!), downT: performance.now(), moved: false, startX: c };
    run();
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = p.current;
    if (!s.drag) return;
    const dx = e.clientX / zoomOf(bar.current!) - g.current.downX;
    if (!g.current.moved && Math.abs(dx) <= 3) return;
    g.current.moved = true;
    s.tx = rubber(g.current.startX + dx, center(0), center(items.length - 1)); run();
  };
  // Mouse and touch go through here, not the links' clicks: the lens cuts its tab out of the link layer,
  // so the browser often never sees a click on the tab under it. A tap picks the pressed tab, a drag the nearest one.
  const up = () => {
    const s = p.current;
    if (!s.drag) return;
    s.drag = false;
    const i = g.current.moved ? nearest(s.tx + s.vx * 0.03) : downAt.current;
    if (g.current.moved) s.tl = 0;
    pick(i, !g.current.moved);
    goTo(items[i].href.slice(1));
  };

  const row = (cls: string, withLinks: boolean) => (
    <div className={cls} style={{ '--n': items.length } as CSSProperties}>
      {items.map((it, i) => withLinks ? (
        <a key={it.href} href={it.href} aria-current={i === active ? 'true' : undefined}
          onClick={(e) => { e.preventDefault(); if (!e.detail) { pick(i, true); goTo(it.href.slice(1)); } }}>
          {ICONS[it.icon]}<span>{it.label}</span>
        </a>
      ) : <span key={it.href} className="tb-it">{ICONS[it.icon]}<span>{it.label}</span></span>)}
    </div>
  );

  return (
    <div ref={bar} className="tb" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
      <div className="tb-glass" aria-hidden="true" />
      <div ref={base} className="tb-base">{row('tb-row', true)}</div>
      <div ref={lens} className="tb-lens" aria-hidden="true" style={{ opacity: 0 }}>
        <div ref={rest} className="tb-rest" />
        <div ref={lit} className="tb-lit">{row('tb-row', false)}</div>
        <div ref={shell} className="tb-shell" />
      </div>
    </div>
  );
}
