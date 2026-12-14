import { useEffect, type RefObject } from 'react';

// Hints that the project and skills cards flip (owner, 14 Dec). Each one has its own switch in config.yaml (flip_hint:).

export const Turn = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M13 6.5A5 5 0 0 0 3.6 4.5M3 2v3h3M3 9.5a5 5 0 0 0 9.4 2M13 14v-3h-3" /></svg>
);

// The first card in `section` leans once, the first time it is on screen. Flipping it changes its class list in React, which ends the lean.
export function usePeek(section: RefObject<HTMLElement | null>, card: string, on: boolean) {
  useEffect(() => {
    const el = section.current?.querySelector(card);
    if (!on || !el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      el.classList.add('peek');
    }, { threshold: 0.8 });
    io.observe(el);
    return () => io.disconnect();
  }, [section, card, on]);
}
