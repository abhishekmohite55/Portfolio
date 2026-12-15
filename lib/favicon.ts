// Blinks the cursor in the tab icon (owner, 14 Dec) by swapping the icon between two versions of app/icon.svg, because
// Chrome does not play an animation inside an icon. Both are data URLs, so a blink never asks the server for anything.
// Holds still with reduced motion, and with the cursor on while the tab is in the background. Returns a stop function.
const BLINK_MS = 500; // on and off time, the same as the site's other cursors

export const withoutCursor = (svg: string) => svg.replace(/<rect id="cursor"[^>]*>/, '');

export function blinkFavicon(): () => void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]');
  // Touch-only devices (phones): no blink. They rarely show the icon, and each swap made phone Chrome fetch apple-icon.png again (15 Dec).
  if (!link || matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(any-pointer: fine)').matches) return () => {};
  const still = link.href;
  let timer: ReturnType<typeof setInterval> | undefined, stopped = false, on = true;
  void (async () => {
    const svg = await fetch(still).then((r) => (r.ok ? r.text() : '')).catch(() => '');
    if (!svg || stopped) return; // not loaded: the icon stays still
    const url = (s: string) => `data:image/svg+xml,${encodeURIComponent(s)}`;
    const full = url(svg), off = url(withoutCursor(svg));
    timer = setInterval(() => {
      on = document.hidden || !on;
      const next = on ? full : off;
      if (link.href !== next) link.href = next;
    }, BLINK_MS);
  })();
  return () => { stopped = true; clearInterval(timer); link.href = still; };
}
