/**
 * generateFlyerPdf(caseData, kind, shared) -> Buffer
 *
 * Pure-JS print PDF via @react-pdf/renderer (no browser). react-pdf is
 * dynamic-imported inside the fn so it never lands in another module's webpack
 * trace and to keep cold start light. Node runtime only.
 *
 * The sheet is laid out first (./sheets.js), the photo is cut to its box
 * around the pet (../photo.js), and ./Flyer.jsx draws the boxes.
 *
 * The JSX here and in Flyer.jsx is compiled against `h` from ./pdfReact, the
 * React react-pdf itself loads; see that file for why.
 */

/** @jsxRuntime classic */
/** @jsx h */
import { h } from './pdfReact';
import { registerFlyerFonts } from './registerFonts';
import { normalizeFlyerData } from './normalize';
import { layout } from './sheets';
import { cropPhoto } from '../photo';

export { normalizeFlyerData } from './normalize';

export const FLYER_VARIANTS = {
  FLYER_LETTER: { variant: 'letter', label: 'Flyer with tear-off tabs (Letter)' },
  FLYER_HALF: { variant: 'half', label: 'Two half sheets (Letter)' },
  FLYER_POSTER: { variant: 'poster', label: 'Poster (11×17)' },
};

/**
 * @param {object} caseData a Case row (+ pet, + optional reward/contact overrides)
 * @param {'FLYER_LETTER'|'FLYER_HALF'|'FLYER_POSTER'} kind
 * @param {{photos?:Array, photoDataUrl?:string, qrDataUrl?:string, map?:object, placeLabel?:string}} shared
 * @returns {Promise<Buffer>}
 */
export async function generateFlyerPdf(caseData, kind, shared = {}) {
  const { renderToBuffer } = await import('@react-pdf/renderer');
  const { FlyerDocument } = await import('./Flyer.jsx');
  registerFlyerFonts();
  const spec = FLYER_VARIANTS[kind] || FLYER_VARIANTS.FLYER_LETTER;
  const data = normalizeFlyerData(caseData, shared);
  const s = layout(spec.variant, data.facts);
  const box = s.boxes.find((b) => b.kind === 'photo');
  const photo = box ? await cropPhoto(data.photos[0], box.w / box.h, { focalAt: 0.44 }) : null;
  return renderToBuffer(<FlyerDocument s={s} images={{ photo, qr: data.qrDataUrl }} map={data.map} title={`${data.facts.found ? 'Found' : 'Lost'} ${data.facts.word} ${data.facts.name}`.trim()} />);
}
