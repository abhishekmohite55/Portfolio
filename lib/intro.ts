// The intro plays once, then not again for site.intro_hours (owner, 14 Dec). A hard refresh plays it again.
// The time it last played is kept in this browser only.
const KEY = 'intro-played';

export const playedRecently = (last: number, hours: number, now: number) => last > 0 && now >= last && now - last < hours * 3_600_000;

// A page is not told that it was hard-refreshed, so the keys are caught just before: Ctrl/Cmd+Shift+R, Ctrl+F5, Shift+F5.
type Keys = { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean };
export const isHardRefresh = (e: Keys) =>
  e.key === 'F5' ? e.ctrlKey || e.shiftKey : e.key.toLowerCase() === 'r' && e.shiftKey && (e.ctrlKey || e.metaKey);

// Decided by a script in the page's <head> (app/layout.tsx), before the browser draws anything: waiting for React showed
// a glimpse of the intro on every reload. It marks <html>; globals.css hides the intro and Home.tsx skips it.
// Storage can be blocked (private windows, strict settings); the intro then plays every time.
const SKIP = 'skip-intro';
export const introScript = (hours: number) =>
  `try{if((${playedRecently})(Number(localStorage.getItem('${KEY}')),${Number(hours)},Date.now()))document.documentElement.classList.add('${SKIP}')}catch{}`;
export const skipIntro = () => document.documentElement.classList.contains(SKIP);
export const introPlayed = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* see above */ } };
export const forgetIntro = (e: KeyboardEvent) => {
  if (isHardRefresh(e)) try { localStorage.removeItem(KEY); } catch { /* see above */ }
};
