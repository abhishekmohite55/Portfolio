'use client';
import { useEffect, useRef, useState } from 'react';
import type { SiteConfig } from '@/lib/config';
import Headline from './Headline';
import { Band } from './Work';

const ArrowL = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
);
const ArrowR = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
);
const Turn = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M13 6.5A5 5 0 0 0 3.6 4.5M3 2v3h3M3 9.5a5 5 0 0 0 9.4 2M13 14v-3h-3" /></svg>
);

// Stage 6: the Skills section, right after Projects (from skills-demo-v3.html). One sideways row with
// prev/next arrows like Projects. Every card has the same width, and the row stretches every card to the
// tallest one, so more text on any card grows them all. Front: title, number, proof, key tech cells.
// Click, tap or Enter flips a card to the back: the projects that prove it and how; one card open at a time. Content: config.yaml (skills:); styles: app/skills.css.
export default function Skills({ config }: { config: SiteConfig }) {
  const { skills } = config;
  const row = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false });
  const [open, setOpen] = useState(-1);

  useEffect(() => {
    const el = row.current!;
    const check = () => setEnds({ start: el.scrollLeft < 4, end: el.scrollLeft > el.scrollWidth - el.clientWidth - 4 });
    check();
    el.addEventListener('scroll', check, { passive: true });
    addEventListener('resize', check);
    return () => {
      el.removeEventListener('scroll', check);
      removeEventListener('resize', check);
    };
  }, []);

  // Move focus to the face that is now showing (after React has updated inert).
  useEffect(() => {
    if (open < 0) return;
    requestAnimationFrame(() => row.current?.children[open]?.querySelector<HTMLElement>('.sk-flipback')?.focus({ preventScroll: true }));
  }, [open]);

  const close = (i: number) => {
    setOpen(-1);
    requestAnimationFrame(() => row.current?.children[i]?.querySelector<HTMLElement>('.sk-front')?.focus({ preventScroll: true }));
  };

  // One arrow press moves the row by one card.
  const step = (dir: number) => {
    const el = row.current!;
    const card = el.firstElementChild;
    const w = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap) : 360;
    el.scrollBy({ left: dir * w });
  };

  return (
    <section className="skl" id="skills" aria-label="Skills">
      <div className="work-head">
        <div>
          <p className="eyebrow">{skills.eyebrow}</p>
          <h2><Headline text={skills.heading} /></h2>
        </div>
        <div className="work-nav">
          <button type="button" aria-label="Previous skills" disabled={ends.start} onClick={() => step(-1)}><ArrowL /></button>
          <button type="button" aria-label="Next skills" disabled={ends.end} onClick={() => step(1)}><ArrowR /></button>
        </div>
      </div>
      <div
        className="sk-row"
        ref={row}
        onKeyDown={(e) => {
          if ((e.target as Element).closest('.sk-back')) return;
          if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
        }}
      >
        {skills.items.map((s, i) => (
          <div key={s.title} className={`sk-flip${open === i ? ' flipped' : ''}`}>
            <div className="sk-turn">
              <article
                className="sk-face sk-front"
                tabIndex={0}
                role="button"
                aria-label={`${s.title}: show details`}
                inert={open === i}
                onClick={() => setOpen(i)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(i); } }}
              >
                <h3 className="sk-title">{s.title}</h3>
                <p className="sk-stat">{s.stat}<small>{s.unit}</small></p>
                <p className="sk-proof">{s.proof}</p>
                {/* Key tech, split into cells like the tool row on the project cards. */}
                <div className="sk-tools">
                  {s.tools.map((t) => <div key={t.name} className="sk-tool"><b>{t.name}</b><span>{t.role}</span></div>)}
                </div>
              </article>
              <article
                className="sk-face sk-back"
                inert={open !== i}
                onClick={() => close(i)}
                onKeyDown={(e) => { if (e.key === 'Escape') close(i); }}
              >
                <h3 className="sk-title">{s.title}</h3>
                <p className="sk-k">Proven in</p>
                <ul className="sk-pts">
                  {s.projects.map((p) => <li key={p.name}><b>{p.name}</b>{p.how}</li>)}
                </ul>
                <button type="button" className="sk-flipback" aria-label="Turn the card back"><Turn />Back</button>
              </article>
            </div>
          </div>
        ))}
      </div>
      <Band config={config} />
    </section>
  );
}
