#!/usr/bin/env node
/**
 * Render public/geo-card.svg to public/geo-card.jpg.
 *
 * The fallback share card has to be a photograph's format. Facebook,
 * Slack, iMessage, WhatsApp, X and LinkedIn all decline an SVG og:image,
 * so the card that every Probably Earth page without one of its own falls
 * back to was unfurling as no picture at all - on the lobby, which is the
 * URL people actually paste. The Earth in it makes a PNG of most of a
 * megabyte, and WhatsApp skips a picture that big, so it is a JPEG.
 *
 * It is rendered here and committed rather than drawn per request:
 * /api/geo/og already draws a real card for a shared result, and making
 * the *fallback* a render too would put satori and resvg in the path of
 * every preview crawl, on the 256 MiB heap that this deployment shares
 * with the pet site.
 *
 * Run after editing the SVG:  node scripts/build-geo-card.js
 * __tests__/link-previews.test.js asserts the picture exists and that no
 * share card points at an SVG.
 */
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'public', 'geo-card.svg');
const OUT = join(ROOT, 'public', 'geo-card.jpg');
const FONTS = join(ROOT, 'app', 'lib', 'geo', 'server', 'fonts');
const WIDTH = 1200;

async function main() {
  const { Resvg } = require('@resvg/resvg-js');
  const sharp = require('sharp');
  // resvg opens no files and reads no webp, so the Earth goes in as a PNG.
  const earth = 'geo/earth/still-dusk.webp';
  const inline = await sharp(join(ROOT, 'public', earth)).png().toBuffer();
  const svg = readFileSync(SRC, 'utf8').replace(earth, `data:image/png;base64,${inline.toString('base64')}`);

  // Drawn with the vendored faces only: no system fonts exist here.
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: WIDTH },
    font: {
      // Files, not buffers: this build of resvg ignores fontBuffers
      // without saying so and draws in whatever it finds instead.
      fontFiles: [join(FONTS, 'Overpass-ExtraBold.ttf')],
      defaultFontFamily: 'Overpass',
      loadSystemFonts: false,
    },
  })
    .render()
    .asPng();

  const jpeg = await sharp(png).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  writeFileSync(OUT, jpeg);
  console.log(`geo-card.jpg written: ${jpeg.length} bytes`);
}

main();
