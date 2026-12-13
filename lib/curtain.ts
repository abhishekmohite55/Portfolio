// The U opening (white, with the character inside), as an SVG path. From his 12 Dec screenshot:
// straight walls down from the top edge at a and b, a flat floor at y3, rounded bottom corners.
// a, b, y3 are shares of the screen width and height; r is the corner radius as a share of the opening width.
// y0 (phones): the top edge; with it the opening is a closed box with four rounded corners instead of a U.
export type Shape = { a: number; b: number; y3: number; r: number; y0?: number };

export const WIDE: Shape = { a: 0.327, b: 0.673, y3: 0.78, r: 0.075 }; // his 12 Dec screenshot (character at a desk)
// The wide U centred on the screen, `width` a share of the screen width (config.yaml layout.backdrop_width).
export const wideShape = (width: number): Shape => ({ ...WIDE, a: 0.5 - width / 2, b: 0.5 + width / 2 });
export const NARROW: Shape = { a: 0.15, b: 0.85, y0: 0.3, y3: 0.6, r: 0.08 }; // phones: Home.tsx layout() sets the real box
export const INSET = 3; // px the walls and floor sit in from a, b and y3 (owner, 12 Dec: "shrink it by 2-4 px")

// iPhone-style continuous corner (the curve UIKit uses, as published by PaintCode): it starts 1.528 r
// along each edge and eases into the turn, so there is no visible joint where the edge meets the arc.
// Each pair is [distance along the incoming edge, distance along the outgoing edge], in units of r.
const K = 1.52866483;
const CORNER: [number, number][][] = [
  [[1.08849323, 0], [0.86840694, 0], [0.66993427, 0.065496]],
  [[0.63149399, 0.074911]],
  [[0.37282392, 0.16905899], [0.16905899, 0.37282392], [0.074911, 0.63149399]],
  [[0.065496, 0.66993427]],
  [[0, 0.86840694], [0, 1.08849323], [0, K]],
];

// dy shifts the whole opening (negative = up): the drop-in from above, then the page scroll.
export function holePath(W: number, H: number, m: Shape, dy = 0): string {
  const f = (v: number) => v.toFixed(1);
  const x0 = m.a * W + INSET, x1 = m.b * W - INSET, top = m.y0 === undefined ? dy : m.y0 * H + INSET + dy, bot = m.y3 * H - INSET + dy;
  const R = Math.max(0, Math.min(m.r * (x1 - x0), (x1 - x0) / 2 / K, (bot - top) / (m.y0 === undefined ? 1 : 2) / K));
  // corner at (cx, cy); u: unit vector back along the incoming edge, v: along the outgoing edge
  const corner = (cx: number, cy: number, u: [number, number], v: [number, number]) =>
    CORNER.map((seg) => (seg.length === 3 ? 'C' : 'L') + seg.map(([p, q]) =>
      `${f(cx + (p * u[0] + q * v[0]) * R)} ${f(cy + (p * u[1] + q * v[1]) * R)}`).join(' ')).join(' ');
  if (m.y0 !== undefined) {
    return `M${f(x0)} ${f(top + K * R)} L${f(x0)} ${f(bot - K * R)} ${corner(x0, bot, [0, -1], [1, 0])} ` +
      `L${f(x1 - K * R)} ${f(bot)} ${corner(x1, bot, [-1, 0], [0, -1])} L${f(x1)} ${f(top + K * R)} ${corner(x1, top, [0, 1], [-1, 0])} ` +
      `L${f(x0 + K * R)} ${f(top)} ${corner(x0, top, [1, 0], [0, 1])} Z`;
  }
  return `M${f(x0)} ${f(top)} L${f(x0)} ${f(bot - K * R)} ${corner(x0, bot, [0, -1], [1, 0])} ` +
    `L${f(x1 - K * R)} ${f(bot)} ${corner(x1, bot, [-1, 0], [0, -1])} L${f(x1)} ${f(top)} Z`;
}
