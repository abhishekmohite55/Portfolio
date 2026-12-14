// Horizontal scroll (owner, 12 Dec): from Projects on, the page pins and every scroll moves things sideways,
// right to left. Timeline in steps; one step = STEP px of page scroll. Built and drawn in components/Home.tsx.

export const STEP = 360; // px of page scroll per step (about one card)
export const LAG = 0.3;   // s; extra smoothing of scroll while pinned, so moves ease out instead of snapping

// One move of one element between steps a and b: x0 to x1 (px), optionally fading in or out on the way.
// e: the easing. io = ease in and out (default), out = ease out, lin = straight with the scroll (cards running through).
export type Seg = { a: number; b: number; x0: number; x1: number; fade?: 'in' | 'out'; e?: 'io' | 'out' | 'lin' };

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // ease in and out
const EASE = { io: ease, out: (t: number) => 1 - (1 - t) ** 3, lin: (t: number) => t };

// Where an element is at step p: its x (px) and opacity. Segments are in time order.
export function at(segs: Seg[], p: number) {
  let x = segs[0].x0, o = segs[0].fade === 'in' ? 0 : 1;
  for (const s of segs) {
    if (p <= s.a) break;
    const t = p >= s.b ? 1 : EASE[s.e ?? 'io']((p - s.a) / (s.b - s.a));
    x = s.x0 + (s.x1 - s.x0) * t;
    if (s.fade === 'in') o = t;
    else if (s.fade === 'out') o = 1 - t;
    if (p < s.b) break;
  }
  return { x, o };
}

// The closest point where nothing is mid-move, for the gentle settle after scrolling stops.
export const nearest = (rests: number[], p: number) => rests.reduce((m, r) => (Math.abs(r - p) < Math.abs(m - p) ? r : m), rests[0]);

// The same place on a timeline that was rebuilt for another window size. from and to: the old and new marks (start, rests, end).
export function remap(from: number[], to: number[], p: number): number {
  const n = from.length - 1;
  if (p >= from[n]) return to[n] + p - from[n];
  const i = Math.max(0, from.filter((m) => m <= p).length - 1);
  return to[i] + ((p - from[i]) / (from[i + 1] - from[i])) * (to[i + 1] - to[i]);
}

// Page scroll (px) where each pinned section is in place, by section id. Filled by Home.tsx; read by TabBar's sectionTop.
export const hzTops: Record<string, number> = {};

// Nav jumps (tabs, "Book a call"): go straight to a section without playing the timeline on the way (owner, 12 Dec).
// Home.tsx sees jump.on in its scroll handler and moves its smoothed scroll to the new spot at once.
export const jump = { on: false };
export const jumpTo = (top: number) => {
  if (Math.abs(scrollY - top) < 1) return;
  jump.on = true;
  scrollTo({ top, behavior: 'instant' });
};
