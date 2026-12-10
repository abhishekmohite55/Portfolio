'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

// Where each light starts, how much slower than `duration` it drifts, and how far
// into its drift it begins, so the three never move in step. (Aurora, 21st.dev, ported to plain CSS.)
const LIGHTS = [
  { left: '-15%', top: '-30%', pace: 1, start: 0 },
  { left: '40%', top: '-15%', pace: 1.35, start: -0.3 },
  { left: '10%', top: '35%', pace: 1.7, start: -0.65 },
];

type Props = { colors: [string, string, string]; duration: number; intensity: number };

// Slow soft light behind the character. Transforms only, no blur or canvas.
// Pauses while the tab is hidden or the stage is covered by the curtain (`paused`).
const Aurora = forwardRef<HTMLDivElement, Props & { paused?: boolean }>(function Aurora(
  { colors, duration, intensity, paused = false }, ref,
) {
  const el = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => el.current!);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  return (
    <div ref={el} className="aurora" aria-hidden="true">
      {LIGHTS.map((l, i) => (
        <span
          key={i}
          style={{
            left: l.left,
            top: l.top,
            background: `radial-gradient(closest-side, ${colors[i]}, transparent)`,
            opacity: intensity,
            animationDuration: `${duration * l.pace}s`,
            animationDelay: `${duration * l.start}s`,
            animationPlayState: paused || hidden ? 'paused' : 'running',
          }}
        />
      ))}
    </div>
  );
});

export default Aurora;
