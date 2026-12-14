'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { runAscii } from '@/lib/ascii';
import Headline from './Headline';

// The wrong-link page (app/not-found.tsx) and the crash page (app/error.tsx), from launch-extras-demo.html (owner, 14 Dec).
// Their texts are in those two files, not config.yaml: the crash page runs in the browser, which cannot read it. Styles: app/error.css.
export default function ErrorScreen({ prompt, heading, text, children }: { prompt: string; heading: string; text: string; children: ReactNode }) {
  const field = useRef<HTMLCanvasElement>(null);
  useEffect(() => runAscii([field.current!]), []);
  return (
    <main className="err">
      <canvas className="ascii" ref={field} aria-hidden="true" />
      <div className="err-in">
        <span className="block">{prompt}</span>
        <h1><Headline text={heading} /></h1>
        <p>{text}</p>
        {children}
      </div>
    </main>
  );
}
