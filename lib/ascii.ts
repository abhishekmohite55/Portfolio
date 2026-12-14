// ASCII background (from background-ascii-dither.tsx, mode "ascii"), drawn into several
// full-screen canvases from one clock and one cursor, so the dark field outside the U and
// the inverted field inside it are always the same frame. Ink = each canvas's CSS `color`.

const RAMP = ' .:-=+*#%@';
const CELL = 14;          // px per character cell
const CURSOR_R = 140;     // px; cursor brightens the field within this radius

function noise(x: number, y: number, t: number): number {
  const v =
    Math.sin(x * 1.7 + t * 0.6) +
    Math.sin(y * 2.3 - t * 0.4) +
    Math.sin((x + y) * 1.1 + t * 0.25) +
    Math.sin(Math.hypot(x - 6, y - 4) * 1.9 - t * 0.7);
  return v / 8 + 0.5;
}

// Phones: the field stands still until this time (ms, performance.now clock). A moving project card sets it, so the phone
// has its frames for the card (owner, 14 Dec).
export const rest = { until: 0 };

// Starts drawing; returns a stop function.
export function runAscii(canvases: HTMLCanvasElement[]): () => void {
  const layers = canvases.map((c) => ({ c, ctx: c.getContext('2d')!, ink: '' }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cursor = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4 };
  let cols = 0, rows = 0, w = 0, h = 0, t = 0, raf = 0, timer: ReturnType<typeof setTimeout> | undefined;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
    for (const l of layers) {
      l.c.width = w * dpr; l.c.height = h * dpr;
      l.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      l.ctx.font = `${CELL * 0.85}px "JetBrains Mono", ui-monospace, monospace`;
      l.ctx.textAlign = 'center'; l.ctx.textBaseline = 'middle';
      l.ink = getComputedStyle(l.c).color;
    }
  };

  const draw = () => {
    cursor.x += (cursor.tx - cursor.x) * 0.23; // 0.12 per frame at 60 fps, kept the same at 30 fps
    cursor.y += (cursor.ty - cursor.y) * 0.23;
    const r2 = CURSOR_R * CURSOR_R;
    const on = layers.filter((l) => !('off' in l.c.dataset)); // data-off: hidden (Home.tsx sets it on the inverted field once the U is off screen)
    for (const l of on) { l.ctx.clearRect(0, 0, w, h); l.ctx.fillStyle = l.ink; }
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        let lum = Math.pow(noise(gx * 0.35 + t * 0.22, gy * 0.35, t), 1.7);
        const px = gx * CELL + CELL / 2, py = gy * CELL + CELL / 2;
        const dx = px - cursor.x, dy = py - cursor.y, d2 = dx * dx + dy * dy;
        if (d2 < r2 * 4) lum = Math.min(1, lum + Math.exp(-d2 / r2) * 0.7);
        const ch = RAMP[Math.floor(lum * (RAMP.length - 1))];
        if (ch === ' ') continue;
        for (const l of on) { l.ctx.globalAlpha = 0.25 + lum * 0.75; l.ctx.fillText(ch, px, py); }
      }
    }
    for (const l of on) l.ctx.globalAlpha = 1;
  };

  // 30 fps (owner, 12 Dec: revert to every frame if it feels less smooth). t steps twice as far per draw, so the speed is unchanged.
  let last = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < 32 || now < rest.until) return;
    last = now; t += 0.056; draw();
  };
  const onResize = () => { clearTimeout(timer); timer = setTimeout(() => { resize(); if (reduced) draw(); }, 150); };
  // Mouse only: on phones the field lit up under the thumb (owner, 14 Dec).
  const onMove = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; cursor.tx = e.clientX; cursor.ty = e.clientY; };
  const onLeave = () => { cursor.tx = cursor.ty = -1e4; };

  resize();
  addEventListener('resize', onResize);
  addEventListener('pointermove', onMove);
  document.documentElement.addEventListener('pointerleave', onLeave);
  if (reduced) draw(); else raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf); clearTimeout(timer);
    removeEventListener('resize', onResize);
    removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
  };
}
