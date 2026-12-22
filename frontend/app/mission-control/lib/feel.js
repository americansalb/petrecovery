/**
 * A short buzz under the thumb when something on the search screen takes:
 * an area picked, an area started, an area searched. Founder, 2026-12-22:
 * "it doesn't feel like a video game. It feels like boring software." A
 * game answers a tap in the hand as well as on the screen.
 *
 * Only on a phone that can (iPhones cannot from a web page), only after
 * the person's own tap, a fraction of a second, and never for anyone who
 * has asked their device for less motion. It says nothing and sends
 * nothing.
 */
export const BUZZ = Object.freeze({ PICK: 8, START: [14, 50, 14], SEARCHED: [18, 60, 28] });

export function buzz(pattern = BUZZ.PICK) {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate(pattern);
  } catch {
    /* no buzz: nothing depends on it */
  }
}
