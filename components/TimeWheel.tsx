'use client';
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type Ref } from 'react';

// Start time as three drums: hour, minute, AM/PM (owner, 14 Dec, from ref/image.png). The picked row is in the middle, one above, one below.
// Each drum is a real scroll box that snaps to its rows, so a thumb drags and flings it; a mouse wheel or an arrow key moves one row,
// and a click on a row picks it. Styles: app/contact.css (.cf-wheels).
const NOTCH_PX = 50;  // a wheel event this big is one click of a mouse wheel; smaller ones (trackpads) add up to TRACKPAD_PX first
const TRACKPAD_PX = 40;
const GLIDE_MS = 300; // steps closer together than this count from where the drum is heading
const PASSING_MS = 250; // the page scrolled this recently: the mouse is only passing over the drum, so the page keeps the wheel

const HOURS = Array.from({ length: 12 }, (_, i) => String(i || 12));
const HALVES = ['AM', 'PM'];
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function Drum({ label, rows, index, onPick }: { label: string; rows: string[]; index: number; onPick: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef(-1); // the row in the middle
  const aim = useRef({ row: 0, at: 0 });

  // Row height from the scroll range, so layout.size (CSS zoom) does not matter.
  const rowH = () => (box.current!.scrollHeight - box.current!.clientHeight) / (rows.length - 1);
  const draw = () => {
    const at = box.current!.scrollTop / rowH();
    [...box.current!.children].forEach((el, i) => {
      const d = Math.max(-1.5, Math.min(1.5, i - at));
      Object.assign((el as HTMLElement).style, { transform: `rotateX(${(-d * 40).toFixed(1)}deg) scale(${(1 - Math.abs(d) * 0.14).toFixed(3)})`, opacity: (1 - Math.min(1, Math.abs(d)) * 0.6).toFixed(2) });
    });
  };
  const step = (by: number) => {
    const now = performance.now(), from = now - aim.current.at < GLIDE_MS ? aim.current.row : shown.current;
    const row = Math.max(0, Math.min(rows.length - 1, from + by));
    aim.current = { row, at: now };
    box.current!.scrollTo({ top: row * rowH(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };
  const onScroll = () => {
    draw();
    const i = Math.max(0, Math.min(rows.length - 1, Math.round(box.current!.scrollTop / rowH())));
    if (i !== shown.current) { shown.current = i; onPick(i); }
  };

  // A value set from outside (another day, the form cleared) moves the drum; the drum's own changes are already in place.
  useBrowserLayoutEffect(() => {
    if (index === shown.current) return;
    shown.current = index;
    box.current!.scrollTop = index * rowH();
    draw();
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  // Not React's onWheel: that one cannot stop the page from scrolling too.
  const stepRef = useRef(step);
  useEffect(() => { stepRef.current = step; });
  useEffect(() => {
    const el = box.current!;
    let sum = 0, pageAt = -Infinity;
    const onPage = () => { pageAt = performance.now(); };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !e.deltaY || performance.now() - pageAt < PASSING_MS) return;
      e.preventDefault();
      if (e.deltaMode || Math.abs(e.deltaY) >= NOTCH_PX) { sum = 0; stepRef.current(Math.sign(e.deltaY)); return; }
      sum += e.deltaY;
      if (Math.abs(sum) >= TRACKPAD_PX) { stepRef.current(Math.sign(sum)); sum = 0; }
    };
    addEventListener('scroll', onPage, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { removeEventListener('scroll', onPage); el.removeEventListener('wheel', onWheel); };
  }, []);

  const onKey = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10, Home: -rows.length, End: rows.length }[e.key];
    if (!by) return;
    e.preventDefault();
    step(by);
  };

  const id = `cf-${label.replace(/\W/g, '')}`;
  return (
    <div className="cf-drum" ref={box} role="listbox" tabIndex={0} aria-label={label} aria-activedescendant={`${id}-${index}`} onScroll={onScroll} onKeyDown={onKey}>
      {rows.map((r, i) => <div key={r} id={`${id}-${i}`} role="option" aria-selected={i === index} onClick={() => step(i - shown.current)}>{r}</div>)}
    </div>
  );
}

// value: "HH:MM", 24 hours. minuteStep: minutes between two rows.
export default function TimeWheel({ value, minuteStep, disabled, invalid, boxRef, onChange }: {
  value: string; minuteStep: number; disabled: boolean; invalid?: boolean; boxRef: Ref<HTMLDivElement>; onChange: (time: string) => void;
}) {
  const [h, m] = value.split(':').map(Number), pad = (n: number) => String(n).padStart(2, '0');
  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => pad(i * minuteStep));
  const set = (hour: number, minute: number) => onChange(`${pad(hour)}:${pad(minute)}`);
  return (
    <div className="cf-wheels" ref={boxRef} role="group" aria-label="Start time" inert={disabled} data-invalid={invalid}>
      <Drum label="Hour" rows={HOURS} index={h % 12} onPick={(i) => set((h >= 12 ? 12 : 0) + i, m)} />
      <span aria-hidden="true">:</span>
      <Drum label="Minute" rows={minutes} index={Math.floor(m / minuteStep)} onPick={(i) => set(h, i * minuteStep)} />
      <Drum label="AM or PM" rows={HALVES} index={h >= 12 ? 1 : 0} onPick={(i) => set((h % 12) + i * 12, m)} />
    </div>
  );
}
