'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ToolStrip as Strip } from '@/lib/config';

// One tool strip: label on the page at the left, then a glass band that runs to the right edge
// and fades in and out. The tools loop forever (two equal halves, shifted by one half; each half repeats the tools until it is as wide as the band).
export default function ToolStrip({ strip }: { strip: Strip }) {
  const track = useRef<HTMLDivElement>(null);
  const [repeat, setRepeat] = useState(1); // sets of tools per half

  // Same speed in px/s whatever the strip's length.
  useEffect(() => {
    const el = track.current!;
    const set = () => {
      setRepeat(Math.max(1, Math.ceil(el.parentElement!.clientWidth / (el.firstElementChild as HTMLElement).offsetWidth)));
      el.style.setProperty('--dur', `${el.scrollWidth / 2 / strip.speed}s`);
    };
    set();
    void document.fonts.ready.then(set);
    addEventListener('resize', set);
    return () => removeEventListener('resize', set);
  }, [strip.speed, repeat]);

  const tools = (_: unknown, i: number) => (
    <ul key={i} className="tset" aria-hidden={i > 0 || undefined}>
      {strip.items.map((t) => (
        <li key={t.logo}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${t.logo}.svg`} alt="" width={30} height={30} loading="lazy" />
          {t.name}
        </li>
      ))}
    </ul>
  );

  return (
    <section className="tstrip" aria-label={strip.label}>
      <h3>{strip.label}</h3>
      <div className="band">
        <div className="trow">
          <div className="ttrack" ref={track} style={{ '--way': strip.direction === 'right' ? 'reverse' : 'normal' } as CSSProperties}>
            {Array.from({ length: repeat * 2 }, tools)}
          </div>
        </div>
      </div>
    </section>
  );
}
