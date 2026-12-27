/**
 * The faces the game's link-preview card is drawn with.
 *
 * The game owns these so that the OpenGraph route does not import the
 * pet site's font bundle (docs/PROBABLY_EARTH_SPLIT.md, phase 1.5).
 *
 * satori and @resvg/resvg-js both need real TTF buffers: neither reads
 * woff2, and neither may fetch a font at render time. So the two weights
 * the card uses are vendored next to this file (Hanken Grotesk, OFL, see
 * LICENSE.txt; the same cut as app/fonts/files) and read from disk once,
 * at import. Adding a weight to ShareCard.jsx means adding the file here.
 *
 * Node runtime only.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// From the working directory, not from import.meta.url: this module is
// bundled into the server build, so its own path at runtime is inside
// .next, where the .ttf files are not. This is the same resolution the
// pet site's font bundle uses and it is proven in this deployment.
const DIR = join(process.cwd(), 'app', 'lib', 'geo', 'server', 'fonts');

function load(file) {
  return readFileSync(join(DIR, file));
}

export const HANKEN_MEDIUM = load('HankenGrotesk-Medium.ttf');
export const HANKEN_SEMIBOLD = load('HankenGrotesk-SemiBold.ttf');

/** satori wants { name, data, weight, style }. */
export const SATORI_FONTS = [
  { name: 'Hanken Grotesk', data: HANKEN_MEDIUM, weight: 500, style: 'normal' },
  { name: 'Hanken Grotesk', data: HANKEN_SEMIBOLD, weight: 600, style: 'normal' },
];

/** resvg wants raw buffers, a default family, and no system fonts. */
export const RESVG_FONT = {
  fontBuffers: [HANKEN_MEDIUM, HANKEN_SEMIBOLD],
  defaultFontFamily: 'Hanken Grotesk',
  loadSystemFonts: false,
};
