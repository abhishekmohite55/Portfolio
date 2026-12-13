import type { SiteConfig } from '@/lib/config';
import Headline from './Headline';
import { LiveMark } from './ProjectCard';

// Stage 5: the Certifications section, after Code snapshot. One glass card per certificate, one per row,
// all the same width. The whole card opens the Credly badge. Content: config.yaml (certs:); styles: app/certs.css.
export default function Certs({ config }: { config: SiteConfig }) {
  const { certs } = config;
  return (
    <section className="certs" id="certs" aria-label="Certifications">
      <p className="eyebrow">{certs.eyebrow}</p>
      <h2><Headline text={certs.heading} /></h2>
      <div className="ct-grid">
        {certs.items.map((c) => (
          // .ct-tilt carries the 3D hover tilt (lib/tilt.ts); the horizontal scroll moves .ct-card, so the two transforms don't clash.
          <div key={c.name} className="ct-tilt"><a className="ct-card" href={c.href} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="ct-badge" src={`/certs/${c.badge}`} alt={`${c.name} badge`} width={132} height={132} />
            <div>
              <p className="ct-name">{c.name}</p>
              <p className="ct-meta">{c.issuer} · {c.level} · {c.code}</p>
              <p className="ct-dates"><span>Issued {c.issued}</span> · <span>Valid until {c.until}</span></p>
              <span className="ct-verify">Verify on Credly<LiveMark /></span>
            </div>
          </a></div>
        ))}
      </div>
    </section>
  );
}
