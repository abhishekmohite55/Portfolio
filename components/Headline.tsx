import { Fragment } from 'react';

// "word *italic words* word" → words, with starred parts set in the serif italic.
export default function Headline({ text }: { text: string }) {
  return (
    <>
      {text.split('*').map((part, i) => {
        const words = part.split(/\s+/).filter(Boolean).map((w, j) => <Fragment key={j}><span className="w">{w}</span> </Fragment>);
        return i % 2 ? <em key={i}>{words}</em> : <Fragment key={i}>{words}</Fragment>;
      })}
    </>
  );
}
