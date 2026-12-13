// Screen height on phones. The browser bar (Safari, Chrome) hides while scrolling and fires resize with a taller
// innerHeight, which made the landing and the cards grow mid-scroll (owner, 13 Dec). So phones keep one height and take
// a new one only at the top of the page, on a width change, or when a nav tap goes to a section (TabBar.tsx goTo).
// The sections read it as --sh, so each one ends at the lowest visible point with its strip.
let w = 0, h = 0;
export const narrow = () => innerWidth <= 820;
export function syncHeight(force = false) {
  const root = document.documentElement.style;
  if (!narrow()) { w = h = 0; root.removeProperty('--sh'); return; }
  if (!force && innerWidth === w && scrollY > 0) return;
  w = innerWidth; h = innerHeight;
  root.setProperty('--sh', `${h}px`);
}
export const viewH = () => (narrow() && h ? h : innerHeight);
