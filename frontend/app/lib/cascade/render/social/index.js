/**
 * generateSocialCard(caseData, kind, shared) -> { buffer, width, height }
 *
 * The share pictures: laid out by ../flyers/sheets.js like the flyers,
 * written as an SVG (../flyers/svg.js) and drawn by @resvg/resvg-js, which
 * is dynamic-imported inside the fn so webpack never tries to bundle its
 * native `.node`. Node runtime only. Callers isolate a resvg load failure
 * and simply omit the picture - the flyers (pure JS) still work.
 */

import { normalizeFlyerData } from '../flyers/normalize';
import { layout } from '../flyers/sheets';
import { toSvg } from '../flyers/svg';
import { framePhoto, getSharp } from '../photo';

const JPEG_QUALITY = 86;
// The link preview is drawn at one and a half times the board (1800 by 945),
// so it stays crisp where a messenger shows it large. The square and the
// story stay at the board's size: Instagram serves them at 1080 wide
// whatever is uploaded. The raster is the ceiling: on the production
// instance a 4.7-megapixel draw (the square at twice, the story at one and
// a half) ran it out of memory mid-redraw on 2026-11-06 and the server
// restarted; 2.1 megapixels (the story at its size) has always drawn.
const SCALE = { og: 1.5, square: 1, story: 1 };

export const SOCIAL_SIZES = {
  SOCIAL_OG: { size: 'og', width: 1200, height: 630, label: 'Link preview (1200×630)' },
  SOCIAL_SQUARE: { size: 'square', width: 1080, height: 1080, label: 'Instagram square (1080×1080)' },
  SOCIAL_STORY: { size: 'story', width: 1080, height: 1920, label: 'Instagram story (1080×1920)' },
};

/**
 * @param {object} caseData Case row (+ pet)
 * @param {'SOCIAL_OG'|'SOCIAL_SQUARE'|'SOCIAL_STORY'} kind
 * @param {{photos?:Array, photoDataUrl?:string, qrDataUrl?:string, description?:string}} shared
 * @returns {Promise<{buffer:Buffer, width:number, height:number, mimeType:string, ext:string}>}
 */
export async function generateSocialCard(caseData, kind, shared = {}) {
  const [{ Resvg }, fonts] = await Promise.all([import('@resvg/resvg-js'), import('../fonts/index.js')]);
  const spec = SOCIAL_SIZES[kind] || SOCIAL_SIZES.SOCIAL_OG;
  const scale = SCALE[spec.size];
  const data = normalizeFlyerData(caseData, shared);
  const s = layout(spec.size, data.facts);
  const box = s.boxes.find((b) => b.kind === 'photo');
  const photo = box ? await framePhoto(data.photos[0], box.w / box.h, { maxW: Math.round(box.w * scale), least: box.least }) : null;
  const png = new Resvg(toSvg(s, { photo }, scale), { fitTo: { mode: 'original' }, font: fonts.RESVG_FONT }).render().asPng();
  const width = Math.round(spec.width * scale);
  const height = Math.round(spec.height * scale);

  // A photo is a JPEG's job: the same image is a fifth of the PNG, and a link
  // preview loads in a moment on a phone. PNG only when sharp is not there.
  const sharp = await getSharp();
  if (sharp) {
    try {
      const jpeg = await sharp(png).jpeg({ quality: JPEG_QUALITY, progressive: true, mozjpeg: true }).toBuffer();
      return { buffer: jpeg, width, height, mimeType: 'image/jpeg', ext: 'jpg' };
    } catch {
      /* the PNG below */
    }
  }
  return { buffer: png, width, height, mimeType: 'image/png', ext: 'png' };
}
