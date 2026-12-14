// 3D hover tilt (from "3d frame prompt.txt", owner 13 Dec): the card leans toward the mouse,
// up to `max` degrees on each axis, through a spring (stiffness 150, damping 15, like the prompt's
// framer-motion useSpring), and springs back flat when the mouse leaves. Mouse only.
// Over a button (`flatOn`, a selector) the card eases back flat, slower, and stays flat until the mouse leaves the button (owner, 15 Dec).
// Writes `transform` on each element, so only use it on elements nothing else transforms.
const K = 150, C = 15;
const K_FLAT = 40, C_FLAT = 12.6; // the way back over a button: about half a second, no bounce

export function tilt(els: HTMLElement[], max: number, flatOn: string): () => void {
  const st = els.map((el) => ({ el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, flat: false }));
  let raf = 0, last = 0;

  const step = (now: number) => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    let moving = false;
    for (const s of st) {
      const k = s.flat ? K_FLAT : K, c = s.flat ? C_FLAT : C;
      for (let i = 0; i < 4; i++) { // substeps keep the spring stable on slow frames
        const h = dt / 4;
        s.vx += (k * (s.tx - s.x) - c * s.vx) * h; s.x += s.vx * h;
        s.vy += (k * (s.ty - s.y) - c * s.vy) * h; s.y += s.vy * h;
      }
      const still = Math.abs(s.tx - s.x) < 1e-3 && Math.abs(s.ty - s.y) < 1e-3 && Math.abs(s.vx) + Math.abs(s.vy) < 1e-3;
      if (still) { s.x = s.tx; s.y = s.ty; s.vx = s.vy = 0; } else moving = true;
      // x, y run -0.5..0.5 across the card; mouse right turns the right edge away, mouse low tips the bottom away
      s.el.style.transform = s.x || s.y ? `perspective(1000px) rotateX(${(-s.y * 2 * max).toFixed(2)}deg) rotateY(${(s.x * 2 * max).toFixed(2)}deg)` : '';
    }
    raf = moving ? requestAnimationFrame(step) : 0;
  };
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

  const offs = st.map((s) => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      s.flat = !!(e.target as Element).closest(flatOn);
      if (s.flat) { s.tx = s.ty = 0; kick(); return; }
      const b = s.el.getBoundingClientRect();
      s.tx = Math.max(-0.5, Math.min(0.5, (e.clientX - b.left) / b.width - 0.5));
      s.ty = Math.max(-0.5, Math.min(0.5, (e.clientY - b.top) / b.height - 0.5));
      kick();
    };
    const leave = () => { s.flat = false; s.tx = 0; s.ty = 0; kick(); };
    s.el.addEventListener('pointermove', move);
    s.el.addEventListener('pointerleave', leave);
    return () => { s.el.removeEventListener('pointermove', move); s.el.removeEventListener('pointerleave', leave); s.el.style.transform = ''; };
  });
  return () => { cancelAnimationFrame(raf); offs.forEach((f) => f()); };
}
