/**
 * What a report gives the flyers and the share pictures: the words
 * (./facts.js) and the photos with their shapes. Imports nothing heavy (no
 * react-pdf, resvg or sharp), so both renderers use it without dragging
 * native deps into each other's webpack trace.
 */

import { zoneFor } from '@/app/lib/caseZone';
import { flyerFacts } from './facts';

/** The IANA zone where the pet was lost, from the last-seen point; Central when there is none. */
export { zoneFor };

/**
 * Read intrinsic pixel dimensions from a PNG/JPEG data URL so a photo that
 * came without them still gets a frame of its own shape.
 * Returns {w,h} or null (unknown format).
 */
export function imageDimsFromDataUrl(dataUrl) {
  try {
    const m = /^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/=]+)/i.exec(dataUrl || '');
    if (!m) return null;
    // Decode only a header window; SOF/IHDR live near the front.
    const buf = Buffer.from(m[2].slice(0, 262144), 'base64');
    if (m[1].toLowerCase() === 'png') {
      if (buf.length < 24 || buf.readUInt32BE(12) !== 0x49484452) return null; // "IHDR"
      return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    }
    // JPEG: walk markers to the first SOFn frame header.
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = buf[i + 1];
      if (marker === 0xff) {
        i += 1;
        continue;
      }
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd9)) {
        i += 2;
        continue;
      }
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) return null;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
    return null;
  } catch {
    return null;
  }
}

/** Photos as objects with their shape and focal point, from either shared shape. */
function photosFrom(shared) {
  const out = [];
  const objs = Array.isArray(shared.photos) ? shared.photos.filter((p) => p && p.dataUrl) : [];
  for (const p of objs) {
    const dims = p.w > 0 && p.h > 0 ? { w: p.w, h: p.h } : imageDimsFromDataUrl(p.dataUrl);
    out.push({
      src: p.dataUrl,
      dataUrl: p.dataUrl,
      w: dims?.w || 0,
      h: dims?.h || 0,
      aspect: dims && dims.w > 0 && dims.h > 0 ? dims.w / dims.h : null,
      focal: p.focal || { x: 0.5, y: 0.45 },
    });
  }
  if (!out.length) {
    const urls = (shared.photoDataUrls && shared.photoDataUrls.filter(Boolean)) || [];
    if (!urls.length && shared.photoDataUrl) urls.push(shared.photoDataUrl);
    for (const u of urls) {
      const dims = imageDimsFromDataUrl(u);
      out.push({
        src: u,
        dataUrl: u,
        w: dims?.w || 0,
        h: dims?.h || 0,
        aspect: dims && dims.w > 0 && dims.h > 0 ? dims.w / dims.h : null,
        focal: { x: 0.5, y: 0.45 },
      });
    }
  }
  return out.slice(0, 3);
}

/**
 * @param {object} caseData a Case row (+ pet)
 * @param {object} shared the photos, the QR code, the map and the place looked up for the kit
 */
export function normalizeFlyerData(caseData, shared = {}) {
  const photos = photosFrom(shared);
  return {
    facts: flyerFacts(caseData, {
      zone: zoneFor(caseData),
      placeLabel: shared.placeLabel,
      photo: photos.length > 0,
      qr: Boolean(shared.qrDataUrl),
      map: Boolean(shared.map),
    }),
    map: shared.map || null, // stitched last-seen map spec (render/staticMap.js)
    photos, // [{src, w, h, aspect (w/h), focal}]
    qrDataUrl: shared.qrDataUrl || null,
  };
}
