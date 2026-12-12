import { Fragment } from 'react';

// "word *italic words* word" → words, with starred parts set in the serif italic. A \n starts a new line.
export default function Headline({ text }: { text: string }) {
  return (
    <>
      {text.split('*').map((part, i) => {
        const words = part.split('\n').map((line, k) => (
          <Fragment key={k}>
            {k > 0 && <br />}
            {line.split(/\s+/).filter(Boolean).map((w, j) => <Fragment key={j}><span className="w">{w}</span> </Fragment>)}
          </Fragment>
        ));
        return i % 2 ? <em key={i}>{words}</em> : <Fragment key={i}>{words}</Fragment>;
      })}
    </>
  );
}
