/**
 * The game's own type (2026-12-26): Overpass, drawn from the lettering on
 * American highway signs, for headings, buttons, boards and figures, and a
 * plain sans for everything read. The game is about working out where you
 * are, so it is lettered the way roads tell you.
 *
 * Bundled by next/font rather than linked, so the first paint already
 * has them and no third party is asked at runtime. The two faces every
 * page draws are preloaded; the monospace is not, because only a
 * coordinate and a sign-in code are set in it.
 */

import localFont from 'next/font/local';

// Every face comes from the repo (app/fonts/files, app/fonts/README.md);
// the build fetched them from Google Fonts before, which failed every
// Render deploy for two weeks.
const display = localFont({
  src: [
    { path: '../fonts/files/overpass-latin-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/files/overpass-latin-700.woff2', weight: '700', style: 'normal' },
    { path: '../fonts/files/overpass-latin-800.woff2', weight: '800', style: 'normal' },
  ],
  display: 'swap',
  // Overpass sits high in its line. Even space above and below the capitals
  // is what centres a word in a button or on a sign.
  declarations: [
    { prop: 'ascent-override', value: '95%' },
    { prop: 'descent-override', value: '24%' },
    { prop: 'line-gap-override', value: '0%' },
  ],
  variable: '--pe-font-display',
});
// Instrument Sans as four static TTFs with the whole character set (latin
// and latin-ext in one file each; next/font/local has no unicode-range).
const body = localFont({
  src: [
    { path: '../fonts/files/instrument-all-400.ttf', weight: '400', style: 'normal' },
    { path: '../fonts/files/instrument-all-500.ttf', weight: '500', style: 'normal' },
    { path: '../fonts/files/instrument-all-600.ttf', weight: '600', style: 'normal' },
    { path: '../fonts/files/instrument-all-700.ttf', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--pe-font-body',
});
const mono = localFont({
  src: [
    { path: '../fonts/files/jetbrains-latin-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/files/jetbrains-latin-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--pe-font-mono',
  preload: false,
});

/** The class that sets all three variables, for the game's root. */
export const uiFonts = `${display.variable} ${body.variable} ${mono.variable}`;
