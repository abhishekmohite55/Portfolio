// 3D hover tilt (from "3d frame prompt.txt", owner 13 Dec): the card leans toward the mouse,
// up to `max` degrees on each axis, through a spring (stiffness 150, damping 15, like the prompt's
// framer-motion useSpring), and springs back flat when the mouse leaves. Mouse only.
// Writes `transform` on each element, so only use it on elements nothing else transforms.
const K = 150, C = 15;

export function tilt(els: HTMLElement[], max: number): () => void {
  const st = els.map((el) => ({ el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 }));
  let raf = 0, last = 0;

  const step = (now: number) => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    let moving = false;
    for (const s of st) {
      for (let i = 0; i < 4; i++) { // substeps keep the spring stable on slow frames
        const h = dt / 4;
        s.vx += (K * (s.tx - s.x) - C * s.vx) * h; s.x += s.vx * h;
        s.vy += (K * (s.ty - s.y) - C * s.vy) * h; s.y += s.vy * h;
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
      const b = s.el.getBoundingClientRect();
      s.tx = Math.max(-0.5, Math.min(0.5, (e.clientX - b.left) / b.width - 0.5));
      s.ty = Math.max(-0.5, Math.min(0.5, (e.clientY - b.top) / b.height - 0.5));
      kick();
    };
    const leave = () => { s.tx = 0; s.ty = 0; kick(); };
    s.el.addEventListener('pointermove', move);
    s.el.addEventListener('pointerleave', leave);
    return () => { s.el.removeEventListener('pointermove', move); s.el.removeEventListener('pointerleave', leave); s.el.style.transform = ''; };
  });
  return () => { cancelAnimationFrame(raf); offs.forEach((f) => f()); };
}
