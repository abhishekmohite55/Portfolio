'use client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent, type Ref } from 'react';
import type { SiteConfig } from '@/lib/config';
import { cvFileName } from '@/lib/cv';
import { narrow } from '@/lib/viewport';
import TabBar, { ICONS } from './TabBar';

// The bar at the top: logo, tabs, and the CV download at the end (owner, 14 Dec).
// Phones: three dots take the place of Contact and the CV. Once the page scrolls, the bar shrinks to the logo and the dots
// at the right, and the dots then hold every section. Scrolling closes the menu; the top of the page opens the bar again.
// Styles: app/nav.css. The menu's section links are handled by Home.tsx (toSection), like every other in-page link.
const SHRINK_PX = 48; // page scroll before the bar shrinks
const OPEN_PX = 8;    // and back up to here before it opens; the gap keeps a shaky thumb from flipping it back and forth
const CLOSE_PX = 8;   // scroll that closes the open menu; less is a shaky thumb
const SAID_MS = 2000; // how long "Downloading…" shows; the browser does not say when a download ends

// ↳ drawn as SVG: the logo font has no glyph for it. One character wide, weight matched by eye.
function ReturnArrow() {
  return (
    <svg className="arrow" viewBox="0 0 10 16" aria-hidden="true">
      <path d="M2.5 1.5V11H9M6 7.8 9.2 11 6 14.2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
  );
}

const Line = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

function CvLink({ cv, className }: { cv: SiteConfig['cv']; className: string }) {
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.currentTarget.download = cvFileName(cv.name, new Date()); // the day of the click, not of the page load
    setBusy(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBusy(false), SAID_MS);
  };
  return (
    <a className={className} href={cv.file} download={`${cv.name}.pdf`} title={cv.label} data-busy={busy || undefined} onClick={onClick}>
      <Line d={busy ? 'm5 12.5 4.5 4.5L19 7' : 'M12 4v11M7 10.5l5 5 5-5M5 20h14'} />
      <span aria-live="polite">{busy ? 'Downloading…' : cv.label}</span>
    </a>
  );
}

const onWidth = (change: () => void) => {
  const mq = matchMedia('(max-width:820px)');
  mq.addEventListener('change', change);
  return () => mq.removeEventListener('change', change);
};

export default function Nav({ config, navRef, logoRef }: { config: SiteConfig; navRef: Ref<HTMLElement>; logoRef: Ref<HTMLAnchorElement> }) {
  const { site, nav, cv } = config;
  const phone = useSyncExternalStore(onWidth, narrow, () => false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const openedAt = useRef(0);
  const more = useRef<HTMLDivElement>(null);
  const tabs = useMemo(() => (phone ? nav.filter((n) => n.icon !== 'contact') : nav), [phone, nav]);
  const small = phone && scrolled;

  useEffect(() => {
    const onScroll = () => {
      setScrolled((was) => scrollY > (was ? OPEN_PX : SHRINK_PX));
      if (Math.abs(scrollY - openedAt.current) > CLOSE_PX) setOpen(false);
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  // A tap outside or Escape closes the menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!more.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      more.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <nav className={`tabs${small ? ' small' : ''}`} ref={navRef} aria-label="Main">
      <span className="tglass" aria-hidden="true"><i /></span>
      <div className="tclip"><div className="tslide">
        <a className="navlogo" ref={logoRef} href="#" aria-label={site.title}>
          {site.logo.map((line, i) => (
            <span className="ln" key={i} aria-hidden="true">
              {[...line].map((c, j) => (
                <span className="ch" key={j}>{c === '↳' ? <ReturnArrow /> : c}</span>
              ))}
            </span>
          ))}
        </a>
        <TabBar items={tabs} />
      </div></div>
      <CvLink cv={cv} className="tcv" />
      <div className="tmore" ref={more}>
        <button type="button" aria-label="More" aria-expanded={open} aria-controls="tmenu"
          onClick={() => { openedAt.current = scrollY; setOpen(!open); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
        </button>
        <div className="tmenu" id="tmenu" hidden={!open}>
          {(small ? nav : nav.filter((n) => n.icon === 'contact')).map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)}>{ICONS[n.icon]}<span>{n.label}</span></a>
          ))}
          <CvLink cv={cv} className="tmenu-cv" />
        </div>
      </div>
    </nav>
  );
}
