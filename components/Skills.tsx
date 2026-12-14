'use client';
import { useEffect, useRef, useState } from 'react';
import type { SiteConfig } from '@/lib/config';
import { Turn, usePeek } from './FlipHint';
import Headline from './Headline';
import { Band } from './Work';

// Stage 6: the Skills section, right after Projects (from skills-demo-v3.html). One sideways row; on desktop the
// page scroll moves it like Projects (arrows removed 12 Dec). Every card has the same width, and the row stretches every card to the
// tallest one, so more text on any card grows them all. Front: title, number, proof, key tech cells.
// Click, tap or Enter flips a card to the back: the projects that prove it and how; one card open at a time. Content: config.yaml (skills:); styles: app/skills.css.
export default function Skills({ config }: { config: SiteConfig }) {
  const { skills, flip_hint: hint } = config;
  const row = useRef<HTMLDivElement>(null);
  usePeek(row, '.sk-flip', hint.lean);
  const [open, setOpen] = useState(-1);

  // Move focus to the face that is now showing (after React has updated inert).
  useEffect(() => {
    if (open < 0) return;
    requestAnimationFrame(() => row.current?.children[open]?.querySelector<HTMLElement>('.sk-flipback')?.focus({ preventScroll: true }));
  }, [open]);

  const close = (i: number) => {
    setOpen(-1);
    requestAnimationFrame(() => row.current?.children[i]?.querySelector<HTMLElement>('.sk-front')?.focus({ preventScroll: true }));
  };

  return (
    <section className="skl" id="skills" aria-label="Skills">
      <div className="work-head">
        <div>
          <p className="eyebrow">{skills.eyebrow}{hint.line && <span className="flip-click"> · {hint.click}</span>}</p>
          <h2><Headline text={skills.heading} /></h2>
          {hint.line && <p className="flip-tap">{hint.tap_skills}</p>}
        </div>
      </div>
      <div className="sk-row" ref={row}>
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
                {hint.icon && <span className="sk-turn-ico" aria-hidden="true"><Turn /></span>}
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
