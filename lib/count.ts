// Number count-up (owner, 12 Dec): every number in an element runs from 0 to its value, fast at first and slowing
// smoothly into the final number. Works on text nodes, so markup such as <small> units stays. Formats kept: 101,656 · 7.5.
const original = new WeakMap<Text, string>();
const NUM = /\d[\d,]*(?:\.\d+)?/g;

export function format(m: string, k: number) {
  const dec = (m.split('.')[1] ?? '').length, v = parseFloat(m.replace(/,/g, '')) * k;
  return m.includes(',') ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec);
}

export function countUp(root: HTMLElement, ms = 1600) {
  const nodes: Text[] = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) nodes.push(walk.currentNode as Text);
  const items = nodes.map((n) => { const s = original.get(n) ?? n.data; original.set(n, s); return { n, s }; }).filter((i) => /\d/.test(i.s));
  if (!items.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / ms), e = k >= 1 ? 1 : 1 - 2 ** (-10 * k); // ease out: fast, then a soft stop
    for (const { n, s } of items) n.data = k >= 1 ? s : s.replace(NUM, (m) => format(m, e));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
