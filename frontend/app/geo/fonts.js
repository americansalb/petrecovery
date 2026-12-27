/**
 * The game's own type (2026-12-27): Hanken Grotesk for everything, large and
 * tight for what matters and plain for what is read. The three game names
 * are shapes, not text (components/marks), so the only other face is
 * Overpass, drawn from the lettering on American highway signs, for the
 * words on a street sign.
 *
 * Bundled by next/font rather than linked, so the first paint already has
 * it and no third party is asked at runtime. Every face comes from the repo
 * (app/fonts/files, app/fonts/README.md): the build fetched them from Google
 * Fonts before, which failed every Render deploy for two weeks.
 */

import localFont from 'next/font/local';

const text = localFont({
  src: [
    { path: '../fonts/files/hanken-latin-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/files/hanken-latin-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/files/hanken-latin-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/files/hanken-latin-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--pe-font-body',
});
const sign = localFont({
  src: [{ path: '../fonts/files/overpass-latin-700.woff2', weight: '700', style: 'normal' }],
  display: 'swap',
  variable: '--pe-font-sign',
  preload: false,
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
export const uiFonts = `${text.variable} ${sign.variable} ${mono.variable}`;
