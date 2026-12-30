/**
 * A sheet's boxes (./sheets.js) as one SVG, for the share pictures. The
 * photo is one image, already cut to its box (../photo.js). Pure.
 */

const XML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const xml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => XML[c]);
const n = (v) => Math.round(v * 100) / 100;

/** `images`: { photo, qr } as data URLs. `scale` draws the same sheet with more pixels. */
export function toSvg(s, images = {}, scale = 1) {
  const draw = (b) => {
    if (b.kind === 'rect') return `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" fill="${b.fill}"/>`;
    if (b.kind === 'dash') return `<line x1="${n(b.x)}" y1="${n(b.y)}" x2="${n(b.x + b.w)}" y2="${n(b.y + b.h)}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>`;
    if (b.kind === 'photo' || b.kind === 'qr') return images[b.kind] ? `<image x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" preserveAspectRatio="none" href="${xml(images[b.kind])}"/>` : '';
    if (b.kind !== 'text') return '';
    const turn = b.turn ? ` transform="rotate(-90 ${n(b.x)} ${n(b.y)})"` : '';
    return `<text x="${n(b.x)}" y="${n(b.y)}" font-family="${b.face}" font-weight="${b.face === 'Anton' ? 400 : b.bold ? 700 : 500}" font-size="${n(b.size)}" fill="${b.fill}" text-anchor="${b.anchor}"${turn}>${xml(b.t)}</text>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(s.w * scale)}" height="${Math.round(s.h * scale)}" viewBox="0 0 ${s.w} ${s.h}"><rect width="${s.w}" height="${s.h}" fill="#ffffff"/>${s.boxes.map(draw).join('')}</svg>`;
}
