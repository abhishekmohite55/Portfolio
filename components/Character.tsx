'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { sheetFits } from '@/lib/sheet';

/*
 * Head-tracking character: the same renderer and motion as site/src/components/CharacterHero.tsx
 * (PixiJS on the GPU, damped spring, cross-fade near the midpoint, idle blinks),
 * using the same sheets (site/public/assets/hero-sheet-0..2.webp, copied to public/character).
 * The docking clip is left out. When the mouse is still, he types: the stale.mp4 loop (F:\Portfolio\assets),
 * cut out from its white background and lined up with these frames (meta.json idle; sheets stale-sheet-0..1.webp).
 *
 * Look clip frame layout. The clip is one full circle of the head:
 *   0–5 centre · 6–14 blink · 15–47 right then up-right · 48–79 up · 80–95 up-left
 *   96–135 left · 136–145 down-left · 146–175 down at the laptop · 176–187 down-right
 *   188–215 right again · 216–224 blink · 225–239 back to centre
 */
type Meta = { perSheet: number; cols: number; w: number; h: number; pad: number; fps: number; sheets: string[];
  idle?: { sheets: string[]; count: number; fps: number; start: number } }; // start: the loop frame closest to the centre pose

const CFG = {
  idleMs: 2500,                              // ms of mouse stillness before returning to centre
  workMs: 2900,                              // ms of mouse stillness before he starts typing (the loop fades in)
  idleBlinkDelay: [3200, 6800] as const,
  deadZone: 0.18,                            // cursor this close to the face (normalised) → look at viewer
};

const range = (a: number, b: number) => { const out: number[] = []; for (let i = a; i <= b; i++) out.push(i); return out; };
// One pass round the circle, blinks left out. Both ends are the centre pose.
const TRACK = [...range(0, 5), ...range(15, 215), ...range(225, 239)];
const BLINK = range(5, 14);
// Cursor angle in degrees (0 = right, 90 = up, 180 = left, 270 = down) → frame.
const ARC = [[0, 30], [45, 44], [90, 66], [135, 90], [180, 115], [225, 140], [270, 160], [315, 177], [360, 200]];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const trackPos = (frame: number) => TRACK.indexOf(frame) / (TRACK.length - 1);
function arcFrame(deg: number) {
  for (let i = 1; i < ARC.length; i++) {
    const [a0, f0] = ARC[i - 1], [a1, f1] = ARC[i];
    if (deg <= a1) return Math.round(f0 + (f1 - f0) * (deg - a0) / (a1 - a0));
  }
  return ARC[ARC.length - 1][1];
}

// follow: spring stiffness (config.yaml character.follow; damping keeps it critically damped).
// wakePx: how far the mouse must travel before the head leaves the typing loop.
type Props = { folder: string; follow: number; wakePx: number; tracking: boolean; onReady?: (aspect: number) => void };

const Character = forwardRef<HTMLDivElement, Props>(function Character({ folder, follow, wakePx, tracking, onReady }, ref) {
  const wrap = useRef<HTMLDivElement>(null);
  const trackRef = useRef(tracking);
  trackRef.current = tracking;
  useImperativeHandle(ref, () => wrap.current!);

  useEffect(() => {
    const el = wrap.current!;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const touchOnly = !matchMedia('(any-pointer: fine)').matches; // no mouse, so no head tracking: the other look sheets are never shown
    let disposed = false, destroy = () => {};
    let pose = 0, vel = 0, target = 0;
    let blink: { t: number } | null = null;
    let blinkTimer: ReturnType<typeof setTimeout> | undefined, idleTimer: ReturnType<typeof setTimeout> | undefined;
    let ready = false, lastMove = performance.now(), fade = 0, workT = 0; // fade: 0 looking, 1 typing
    let jiggle = 0, jiggleAt = 0, px = -1, py = -1; // mouse travel while he types; a small nudge does not wake him

    function nearest(...ps: number[]) {
      let best = 0, bestD = Infinity;
      for (const p of ps) { const c = p + Math.round(pose - p), d = Math.abs(c - pose); if (d < bestD) { best = c; bestD = d; } }
      return best;
    }
    const restTarget = () => Math.round(pose);

    function scheduleBlink() {
      clearTimeout(blinkTimer);
      if (!ready || reducedMotion.matches || disposed) return;
      const [a, b] = CFG.idleBlinkDelay;
      blinkTimer = setTimeout(() => {
        if (!document.hidden && pose === 0 && target === 0 && fade === 0 && trackRef.current) blink = { t: 0 }; else scheduleBlink();
      }, a + Math.random() * (b - a));
    }

    function targetFromPointer(x: number, y: number) {
      const r = el.getBoundingClientRect(), H = innerHeight;
      const eyeY = r.top + r.height * 0.3; // eyes about 30% down the sprite
      const dx = (x - (r.left + r.width / 2)) / (innerWidth * 0.42);
      const span = y < eyeY ? eyeY : H - eyeY; // up measured against space above the eyes, down against below
      const dy = (eyeY - y) / Math.max(span, 1);
      if (Math.hypot(dx, dy) < CFG.deadZone) return restTarget();
      const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      // Level-right exists twice on the loop (frames 30 and 200): take the nearer.
      if (deg < 22.5 || deg > 337.5) return nearest(trackPos(30), trackPos(200));
      return nearest(trackPos(arcFrame(deg)));
    }

    const onMove = (e: PointerEvent) => {
      if (touchOnly || !trackRef.current || e.pointerType !== 'mouse') return; // no head tracking on touch (owner, 13 Dec): a tap broke the working loop
      const now = performance.now(), step = px < 0 ? 0 : Math.hypot(e.clientX - px, e.clientY - py);
      px = e.clientX; py = e.clientY;
      if (e.type === 'pointermove' && (fade > 0 || now - lastMove > CFG.workMs)) {
        if (now - jiggleAt > 1000) jiggle = 0; // travel counts only while the mouse keeps moving
        jiggle += step; jiggleAt = now;
        if (jiggle < wakePx) return;
      }
      jiggle = 0;
      lastMove = now;
      if (blink) blink = null;
      target = targetFromPointer(e.clientX, e.clientY);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { target = restTarget(); scheduleBlink(); }, CFG.idleMs);
    };
    const onRelease = () => { clearTimeout(idleTimer); target = restTarget(); scheduleBlink(); };
    const onPointerUp = (e: PointerEvent) => { if (e.pointerType !== 'mouse') onRelease(); };
    const onVisibility = () => { if (document.hidden) onRelease(); };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onMove, { passive: true });
    addEventListener('pointercancel', onRelease);
    addEventListener('pointerup', onPointerUp);
    addEventListener('blur', onRelease);
    document.addEventListener('visibilitychange', onVisibility);

    (async () => {
      const PIXI = await import('pixi.js'); // loaded in the browser only
      const loadMeta = async (dir: string): Promise<Meta> => {
        const res = await fetch(`${dir}/meta.json`);
        if (!res.ok) throw new Error(`${dir}/meta.json: HTTP ${res.status}`);
        return res.json();
      };
      // Sheets larger than the graphics chip allows draw nothing and throw no error (most Android phones, 15 Dec).
      // Then the same frames in smaller sheets (public/character/small, made by repack_sheets.py); if those don't fit
      // either, throw, so the catch below shows the still image.
      const gl = document.createElement('canvas').getContext('webgl');
      const maxTexture = gl ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) : 0;
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // free the test context at once
      let dir = folder, meta = await loadMeta(dir);
      if (!sheetFits(meta, maxTexture)) { dir = `${folder}/small`; meta = await loadMeta(dir); }
      if (!sheetFits(meta, maxTexture)) throw new Error(`sheets are larger than this device's ${maxTexture}px limit`);
      const app = new PIXI.Application();
      await app.init({ resizeTo: el, backgroundAlpha: 0, antialias: true, autoDensity: true, resolution: Math.min(devicePixelRatio || 1, 2) });
      if (disposed) { app.destroy(true); return; }
      destroy = () => { app.ticker.stop(); app.destroy(true); };
      app.canvas.setAttribute('role', 'img');
      app.canvas.setAttribute('aria-label', 'Illustrated Abhishek at a laptop, turning to follow your cursor');
      el.appendChild(app.canvas);

      // Sheet 0 holds the centre pose and the blink, all that touch screens show.
      const tex = await Promise.all((touchOnly ? meta.sheets.slice(0, 1) : meta.sheets).map((s) => PIXI.Assets.load<InstanceType<typeof PIXI.Texture>>(`${dir}/${s}`)));
      if (disposed) return;

      // Frame i of a set of sheets (same grid for the look clip and the typing loop).
      const cut = (sheets: InstanceType<typeof PIXI.Texture>[], i: number) => {
        const { w, h, pad, perSheet, cols } = meta, k = i % perSheet;
        return new PIXI.Texture({
          source: sheets[Math.floor(i / perSheet)].source,
          frame: new PIXI.Rectangle((k % cols) * (w + 2 * pad) + pad, Math.floor(k / cols) * (h + 2 * pad) + pad, w, h),
        });
      };
      const frames: InstanceType<typeof PIXI.Texture>[] = [];
      const frameTexture = (i: number) => (frames[i] ??= cut(tex, i));
      const lookA = new PIXI.Sprite(frameTexture(0)), lookB = new PIXI.Sprite(frameTexture(0));
      lookB.visible = false;
      const look = new PIXI.Container(), work = new PIXI.Sprite();
      look.addChild(lookA, lookB);
      work.visible = false;
      app.stage.addChild(look, work);
      // The typing loop loads after the look clip, so it never delays the first frame.
      let workFrames: InstanceType<typeof PIXI.Texture>[] = [];
      const idle = meta.idle;
      if (idle) Promise.all(idle.sheets.map((s) => PIXI.Assets.load<InstanceType<typeof PIXI.Texture>>(`${dir}/${s}`)))
        .then((t) => { if (!disposed) workFrames = range(0, idle.count - 1).map((i) => cut(t, i)); })
        .catch((err) => console.warn('[character] typing loop failed to load:', err));
      onReady?.(meta.w / meta.h);
      ready = true;
      scheduleBlink();

      app.ticker.add((ticker) => {
        const dt = Math.min(ticker.deltaMS / 1000, 1 / 20);
        if (!trackRef.current && !blink) target = restTarget(); // face the viewer while the curtain covers him
        // spring
        if (blink) {
          blink.t += dt * meta.fps;
          if (blink.t >= BLINK.length - 1) { blink = null; scheduleBlink(); }
        } else {
          const k = follow, d = 2 * Math.sqrt(k), steps = Math.ceil(dt / (1 / 240)), h = dt / steps;
          for (let s = 0; s < steps; s++) { vel += (k * (target - pose) - d * vel) * h; pose += vel * h; }
          if (Math.abs(pose - target) < 0.0005 && Math.abs(vel) < 0.005) {
            pose = target; vel = 0;
            if (target === Math.round(target)) pose = target = 0; // drop whole laps
          }
        }
        // draw: all sprites fill the canvas
        const W = app.screen.width, H = app.screen.height;
        for (const s of [lookA, lookB, work]) { s.x = 0; s.y = 0; s.width = W; s.height = H; }
        // Typing: once the mouse has been still a while and he faces the viewer, the loop fades in (0.3 s);
        // any mouse move fades it out (0.2 s) while the head turns.
        const typing = idle && workFrames.length && trackRef.current && !reducedMotion.matches && !blink
          && pose === 0 && target === 0 && performance.now() - lastMove > CFG.workMs;
        fade = clamp(fade + (typing ? dt / 0.3 : -dt / 0.2), 0, 1);
        if (fade === 0) workT = idle?.start ?? 0; else workT += dt * idle!.fps;
        work.visible = fade > 0;
        if (work.visible) { work.texture = workFrames[Math.floor(workT) % workFrames.length]; work.alpha = fade; }
        look.alpha = 1 - fade;
        if (blink) {
          lookA.texture = frameTexture(BLINK[clamp(Math.floor(blink.t), 0, BLINK.length - 1)]);
          lookB.visible = false;
          return;
        }
        const u = (pose - Math.floor(pose)) * (TRACK.length - 1);
        const i = clamp(Math.floor(u), 0, TRACK.length - 2), f0 = TRACK[i], f1 = TRACK[i + 1], frac = u - i;
        if (Math.abs(f1 - f0) !== 1) {
          // A seam where the blink frames were cut out: the poses differ, so never blend them.
          lookA.texture = frameTexture(frac < 0.5 ? f0 : f1);
          lookB.visible = false;
        } else {
          // Blend only near the midpoint: a ghosted double frame reads as blur.
          lookA.texture = frameTexture(f0);
          lookB.texture = frameTexture(f1);
          lookB.alpha = smooth(0.3, 0.7, frac);
          lookB.visible = lookB.alpha > 0.004;
        }
      });
    })().catch((err) => {
      if (disposed) return;
      console.warn('[character] failed to load, showing the still image:', err);
      destroy();
      const img = new Image();
      img.src = `${folder}/still.webp`; // the centre pose, frame 0 of sheet 0
      img.alt = 'Illustrated Abhishek at a laptop';
      el.replaceChildren(img);
      destroy = () => img.remove();
    });

    return () => {
      disposed = true; destroy();
      removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onMove);
      removeEventListener('pointercancel', onRelease); removeEventListener('pointerup', onPointerUp);
      removeEventListener('blur', onRelease); document.removeEventListener('visibilitychange', onVisibility);
      clearTimeout(blinkTimer); clearTimeout(idleTimer);
    };
  }, [folder, follow, wakePx, onReady]);

  return <div ref={wrap} className="character" />;
});

export default Character;
