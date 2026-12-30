/**
 * Pet photos for the flyers and the share images.
 *
 * `loadPetPhoto` fetches a photo once and returns it as a JPEG data URL with
 * its size and its focal point: where sharp's attention crop finds the most
 * detail, which on a pet photo is the pet. `cropPhoto` cuts the photo to the
 * shape a frame needs, around that point (./cropRect.js), so a photo always fills its frame and the pet stays in it.
 *
 * satori cannot fetch remote images and neither renderer decodes WebP, GIF
 * or HEIC or honors EXIF orientation, so every photo goes through sharp:
 * auto-rotated, capped at 1600 px, re-encoded as JPEG. Without sharp only
 * JPEG and PNG pass through, uncropped, with a centered focal point.
 *
 * Returns null on any failure. Node runtime.
 */

import { cropRect } from './cropRect';

const MAX_BYTES = 12 * 1024 * 1024;
// 1600 px across is 213 dpi on a Letter sheet's 7.5 in frame: a sharp print.
// The share images need no more than their own width (SOCIAL_FRAMES). Every
// pixel here is paid for four times over: the JPEG buffer, its base64 data
// URL on the heap, the SVG satori builds around it, and the bitmap resvg
// draws, and the server's memory is small (see refresh.js on pacing).
const PHOTO_MAX = 1600;
const CROP_MAX_W = 1600;
const JPEG_QUALITY = 84;

let sharpPromise = null;
export function getSharp() {
  if (!sharpPromise) {
    sharpPromise = import('sharp')
      .then((m) => {
        const sharp = m.default;
        // libvips keeps recent operations in memory for reuse; nothing here is
        // ever reused, and that cache (50 MB by default) counts against the
        // instance, not the heap.
        try {
          sharp.cache(false);
          sharp.concurrency(1);
        } catch {
          /* older sharp */
        }
        return sharp;
      })
      .catch(() => null);
  }
  return sharpPromise;
}

function dataUrl(buf, type = 'image/jpeg') {
  return `data:${type};base64,${buf.toString('base64')}`;
}

function bufferOf(src) {
  const m = /^data:image\/[a-z+]+;base64,(.+)$/i.exec(src || '');
  return m ? Buffer.from(m[1], 'base64') : null;
}

/**
 * Where the pet is: the center of the square sharp's attention strategy
 * keeps, as fractions of the photo's width and height.
 */
async function findFocal(sharp, buf, w, h) {
  try {
    const s = Math.min(w, h);
    if (s === w && s === h) return { x: 0.5, y: 0.5 };
    const { info } = await sharp(buf)
      .resize({ width: s, height: s, fit: 'cover', position: sharp.strategy.attention })
      .toBuffer({ resolveWithObject: true });
    const left = Math.abs(info.cropOffsetLeft || 0);
    const top = Math.abs(info.cropOffsetTop || 0);
    return { x: w > h ? (left + s / 2) / w : 0.5, y: h > w ? (top + s / 2) / h : 0.5 };
  } catch {
    return { x: 0.5, y: 0.45 };
  }
}

/** A photo from its bytes: rotated, capped, JPEG, with its size and focal point. */
export async function photoFromBuffer(raw, contentType = 'image/jpeg') {
  if (!raw || raw.length === 0 || raw.length > MAX_BYTES) return null;
  const sharp = await getSharp();
  if (sharp) {
    try {
      const { data, info } = await sharp(raw)
        .rotate()
        .resize({ width: PHOTO_MAX, height: PHOTO_MAX, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: JPEG_QUALITY })
        .toBuffer({ resolveWithObject: true });
      const focal = await findFocal(sharp, data, info.width, info.height);
      return { dataUrl: dataUrl(data), w: info.width, h: info.height, aspect: info.width / info.height, focal };
    } catch {
      /* fall through to the passthrough path */
    }
  }
  if (contentType !== 'image/jpeg' && contentType !== 'image/png') return null;
  return { dataUrl: dataUrl(raw, contentType), w: 0, h: 0, aspect: null, focal: { x: 0.5, y: 0.45 } };
}

/** @returns {Promise<null | {dataUrl:string, w:number, h:number, aspect:number, focal:{x:number,y:number}}>} */
export async function loadPetPhoto(url) {
  if (!url || typeof url !== 'string' || !/^https?:\/\//.test(url)) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (!contentType.startsWith('image/')) return null;
    return await photoFromBuffer(Buffer.from(await res.arrayBuffer()), contentType);
  } catch {
    return null;
  }
}

/** The old shape, for callers that only want the data URL. */
export async function loadPetImageDataUrl(url) {
  const photo = await loadPetPhoto(url);
  return photo ? photo.dataUrl : null;
}

const cropCache = new WeakMap();

/**
 * The photo cut to `aspect` (width over height) around its focal point,
 * which sits `focalAt` of the way down the frame, as a data URL no wider
 * than `maxW` (the frame's own width, for a share image). The photo itself when it already has that shape and fits, or
 * when sharp is not there. Cached per photo, shape and width.
 */
export async function cropPhoto(photo, aspect, { maxW = CROP_MAX_W, focalAt = 0.5 } = {}) {
  if (!photo?.dataUrl) return null;
  const rect = cropRect(photo.w, photo.h, photo.focal, aspect, focalAt) || { left: 0, top: 0, width: photo.w, height: photo.h };
  if (rect.width === photo.w && rect.height === photo.h && !(photo.w > maxW)) return photo.dataUrl;
  const key = `${aspect.toFixed(3)}@${maxW}@${focalAt}`;
  let byAspect = cropCache.get(photo);
  if (!byAspect) {
    byAspect = new Map();
    cropCache.set(photo, byAspect);
  }
  if (byAspect.has(key)) return byAspect.get(key);
  const sharp = await getSharp();
  const buf = bufferOf(photo.dataUrl);
  if (!sharp || !buf) return photo.dataUrl;
  try {
    const out = await sharp(buf)
      .extract(rect)
      .resize({ width: Math.min(rect.width, maxW), withoutEnlargement: true })
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer();
    const url = dataUrl(out);
    byAspect.set(key, url);
    return url;
  } catch {
    return photo.dataUrl;
  }
}

/**
 * The photo for a wide box. A tall phone photo cut to a wide strip loses the
 * pet's ears and chin, so it is cut no wider than `least` and stands in the
 * middle, its sides fading into the same photo out of focus. A photo that is
 * wide enough fills the box. One JPEG `maxW` wide, as a data URL.
 */
export async function framePhoto(photo, aspect, { maxW = CROP_MAX_W, least = 0, focalAt = 0.46 } = {}) {
  const have = photo?.w > 0 && photo?.h > 0 ? photo.w / photo.h : 0;
  // A photo taken on its side (4:3) already has the pet across it, and is shown whole.
  const shape = Math.min(aspect, have >= 1.3 ? have : least);
  if (!least || !have || shape >= aspect * 0.96) return cropPhoto(photo, aspect, { maxW, focalAt });
  const sharp = await getSharp();
  const buf = bufferOf(photo.dataUrl);
  if (!sharp || !buf) return cropPhoto(photo, aspect, { maxW, focalAt });
  try {
    const W = maxW;
    const H = Math.round(maxW / aspect);
    const w = Math.round(H * shape);
    const rect = cropRect(photo.w, photo.h, photo.focal, shape, focalAt) || { left: 0, top: 0, width: photo.w, height: photo.h };
    const fade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}"><defs><linearGradient id="f"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".14" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="${w}" height="${H}" fill="url(#f)"/></svg>`);
    const pet = await sharp(buf).extract(rect).resize({ width: w, height: H, fit: 'fill' }).ensureAlpha().composite([{ input: fade, blend: 'dest-in' }]).png().toBuffer();
    // Out of focus: the photo made tiny, then large again.
    const tiny = await sharp(buf).extract(rect).resize({ width: 24, height: 12, fit: 'fill' }).blur(1.2).modulate({ brightness: 0.8 }).toBuffer();
    const out = await sharp(await sharp(tiny).resize({ width: W, height: H, fit: 'fill', kernel: 'cubic' }).toBuffer())
      .composite([{ input: pet, left: Math.round((W - w) / 2), top: 0 }])
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer();
    return dataUrl(out);
  } catch {
    return cropPhoto(photo, aspect, { maxW, focalAt });
  }
}
