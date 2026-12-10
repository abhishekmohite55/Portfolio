// The U opening (white, with the character inside), as an SVG path, for a given closing progress.
// Opening in 0..1 units, from the 10 Dec sketch: corners at the top, walls at a and b,
// straight wall from y1 to y2, U bottom at y3.
export type Shape = { a: number; b: number; y1: number; y2: number; y3: number; flat?: number }; // flat 0..1 softens the bowl's sides

export const WIDE: Shape = { a: 0.335, b: 0.665, y1: 0.44, y2: 0.61, y3: 0.86 };
export const NARROW: Shape = { a: 0.2, b: 0.8, y1: 0.3, y2: 0.44, y3: 0.6 };

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

// e = 0: fully open U. e = 1: flat line at the top (no opening).
// The walls spread to the screen edges and the straight parts vanish in the first half of the
// scroll (s), while the depth shrinks evenly over all of it, so the U opens into one wide,
// smooth bowl and flattens to a straight edge (owner, 10 Dec: "looks like a pot", make it flatter).
export function closedShape(m: Shape, e: number): Shape {
  const s = 1 - (1 - Math.min(1, e / 0.5)) ** 2; // ease-out, reaches 1 at e = 0.5
  return {
    a: lerp(m.a, 0, s),
    b: lerp(m.b, 1, s),
    y1: m.y1 * (1 - s),
    y2: m.y2 * (1 - s),
    y3: m.y3 * (1 - e),
    flat: s,
  };
}

// dy shifts the whole opening down (negative = up), used to drop the U in from above the screen.
export function holePath(W: number, H: number, m: Shape, dy = 0): string {
  const X = (v: number) => (v * W).toFixed(1);
  const Y = (v: number) => (v * H + dy).toFixed(1);
  const c = (m.a + m.b) / 2, r = (m.b - m.a) / 2, q = m.y2 + (m.y3 - m.y2) * 0.62 * (1 - 0.7 * (m.flat ?? 0));
  return `M0 ${Y(0)} C${X(m.a * 0.7)} ${Y(0)} ${X(m.a)} ${Y(m.y1 * 0.4)} ${X(m.a)} ${Y(m.y1)} L${X(m.a)} ${Y(m.y2)} ` +
    `C${X(m.a)} ${Y(q)} ${X(c - r * 0.55)} ${Y(m.y3)} ${X(c)} ${Y(m.y3)} ` +
    `C${X(c + r * 0.55)} ${Y(m.y3)} ${X(m.b)} ${Y(q)} ${X(m.b)} ${Y(m.y2)} ` +
    `L${X(m.b)} ${Y(m.y1)} C${X(m.b)} ${Y(m.y1 * 0.4)} ${X(1 - (1 - m.b) * 0.7)} ${Y(0)} ${X(1)} ${Y(0)} Z`;
}

// Whole curtain: the full rectangle with the opening cut out (fill-rule evenodd).
export function curtainPath(W: number, H: number, m: Shape, e: number): string {
  const rect = `M0 0 H${W} V${H} H0 Z`;
  return e >= 0.998 ? rect : `${rect} ${holePath(W, H, closedShape(m, e))}`;
}
