'use client';
import { Fragment, useEffect, useRef } from 'react';
import type { SiteConfig } from '@/lib/config';
import Headline from './Headline';
import { usePeek } from './FlipHint';
import ProjectCard from './ProjectCard';

// Stage 3: the Projects section. One sideways row of project cards; on desktop the page scroll moves it
// (components/Home.tsx, horizontal scroll; the arrows were removed 12 Dec). The stats band lives in Skills. Content comes from config.yaml (work:); styles live in app/cards.css.
export default function Work({ config }: { config: SiteConfig }) {
  const { work, statuses, flip_hint: hint } = config;
  const sec = useRef<HTMLElement>(null);
  usePeek(sec, '.rmc-flip', hint.lean);

  // Card height = the tallest back with all its text showing (owner, 12 Dec: "snap to the content"); cards.css caps it
  // so the strip stays on screen. Measured at the smallest height, so a back's scrollHeight is its content.
  useEffect(() => {
    const el = sec.current!;
    const fit = () => {
      el.style.setProperty('--card-fit', '306px'); // the CSS floor in cards.css
      const need = Math.max(0, ...[...el.querySelectorAll<HTMLElement>('.rmc-back')].map((b) =>
        b.querySelector<HTMLElement>('.bk-scroll')!.scrollHeight + b.querySelector<HTMLElement>('.bk-foot')!.offsetHeight));
      el.style.setProperty('--card-fit', `${Math.ceil(need)}px`);
      // The real room for a card (owner, 16 Dec): the section's screen budget (its min-height) minus what sits above
      // the cards and the paddings below them. cards.css caps the card at it, so the strip under it stays on screen.
      const row = el.querySelector<HTMLElement>('.work-row')!, s = getComputedStyle(el), r = getComputedStyle(row);
      const above = row.getBoundingClientRect().top - el.getBoundingClientRect().top;
      const room = parseFloat(s.minHeight) - above - parseFloat(r.paddingTop) - parseFloat(r.paddingBottom) - parseFloat(s.paddingBottom);
      if (room > 0) el.style.setProperty('--card-room', `${Math.floor(room)}px`);
    };
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  return (
    <section className="work" id="projects" aria-label="Projects" ref={sec}>
      <div className="work-head">
        <div>
          <p className="eyebrow">{work.eyebrow}{hint.line && <span className="flip-click"> · {hint.click}</span>}</p>
          <h2><Headline text={work.heading} /></h2>
          {hint.line && <p className="flip-tap">{hint.tap_projects}</p>}
        </div>
      </div>
      <div className="work-row">
        {work.projects.map((p) => (
          <ProjectCard key={p.name} project={p} statusColor={statuses[p.status].color} statusLabel={statuses[p.status].label} flipIcon={hint.icon} />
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
