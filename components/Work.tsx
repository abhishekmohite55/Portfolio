'use client';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { SiteConfig } from '@/lib/config';
import Headline from './Headline';
import ProjectCard from './ProjectCard';

const ArrowL = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
);
const ArrowR = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
);

// Stage 3: the Projects section. One sideways row of project cards with prev/next arrows, and a
// stats band under it. Content comes from config.yaml (work:); styles live in app/cards.css.
export default function Work({ config }: { config: SiteConfig }) {
  const { work, statuses } = config;
  const row = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false });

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

  // One arrow press moves the row by one card.
  const step = (dir: number) => {
    const el = row.current!;
    const card = el.firstElementChild;
    const w = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap) : 400;
    el.scrollBy({ left: dir * w });
  };

  return (
    <section className="work" id="projects" aria-label="Projects">
      <div className="work-head">
        <div>
          <p className="eyebrow">{work.eyebrow}</p>
          <h2><Headline text={work.heading} /></h2>
        </div>
        <div className="work-nav">
          <button type="button" aria-label="Previous projects" disabled={ends.start} onClick={() => step(-1)}><ArrowL /></button>
          <button type="button" aria-label="Next projects" disabled={ends.end} onClick={() => step(1)}><ArrowR /></button>
        </div>
      </div>
      <div className="work-row" ref={row}>
        {work.projects.map((p) => (
          <ProjectCard key={p.name} project={p} statusColor={statuses[p.status].color} statusLabel={statuses[p.status].label} />
        ))}
      </div>
    </section>
  );
}

// The stats band (config.yaml work: band). Shown at the foot of the Skills section, right above its strip (owner, 12 Dec).
export function Band({ config: { work } }: { config: SiteConfig }) {
  return (
    <div className="wband">
      {work.band.map((b, i) =>
        'skills' in b ? (
          <div key={i} className="skills">
            {Object.entries(b.skills).map(([kind, list], j) => (
              <Fragment key={kind}>
                {j ? <em aria-hidden="true">/</em> : null}
                <p><b>{list.length}</b><span>{kind}</span></p>
              </Fragment>
            ))}
          </div>
        ) : (
          <div key={i}><b>{b.value}</b><span>{b.label}</span></div>
        ),
      )}
    </div>
  );
}
