/**
 * A photo with nothing in it but the picture.
 *
 * A phone writes the spot a photo was taken into the file itself (EXIF GPS),
 * and a lost or found pet's photo is often taken at home. `barePhoto` is what
 * POST /api/upload stores in place of the bytes it was sent, so no caller of
 * that route can publish someone's address by accident.
 *
 * A still photo is drawn again: turned the way the camera was held first,
 * because that is written in the same block that is dropped, then converted
 * to sRGB, and encoded with no metadata. Whatever else the file carried (a
 * thumbnail, a second picture, a clip after the end) goes with it. An
 * animated GIF or WebP would take many seconds to draw again, so its frames
 * are copied as they are and every block that is not a picture is left out.
 *
 * A file that cannot be read is refused. It is never passed through as it
 * came.
 *
 * The server has 512 MB. Measured on 2026-12-29, over what the process
 * already held: a 48-megapixel photo drawn again at its own size took 439 MB,
 * and 39 MB at MAX_EDGE, because a JPEG can be read at a fraction of its size.
 * So photos are capped at the edge the report wizard caps them at
 * (PhotoStep.js), and one is drawn at a time. A progressive JPEG or an
 * interlaced PNG has to be held whole to be read (330 MB for 108
 * megapixels), so those have a lower ceiling; phones write neither.
 */

import { getSharp } from '@/app/lib/cascade/render/photo';

const MAX_EDGE = 2000;
const JPEG_QUALITY = 88;
const MAX_PIXELS = 268_000_000;
const MAX_PIXELS_HELD_WHOLE = 25_000_000;
const TIMEOUT_SECONDS = 20;

/** `code`: UNREADABLE, TOO_LARGE, or UNAVAILABLE when the server has no sharp. */
export class PhotoError extends Error {
  constructor(code) {
    super(`Photo not stored: ${code}`);
    this.code = code;
  }
}

let last = Promise.resolve();
/** Runs `work` once everything asked for before it has finished. */
function oneAtATime(work) {
  const mine = last.then(work);
  last = mine.then(() => {}, () => {}); // keeps no photo while it waits for the next
  return mine;
}

/**
 * @param {Buffer} bytes the file as it was sent
 * @param {string} type image/jpeg, image/png, image/webp or image/gif
 * @returns {Promise<Buffer>} the picture alone, in the same format
 * @throws {PhotoError}
 */
export function barePhoto(bytes, type) {
  return oneAtATime(async () => {
    try {
      if (type === 'image/gif') return bareGif(bytes);
      return await redraw(bytes, type);
    } catch (error) {
      if (error instanceof PhotoError) throw error;
      console.error(`[UPLOAD] Photo could not be read: ${error.message}`);
      throw new PhotoError('UNREADABLE');
    }
  });
}

async function redraw(bytes, type) {
  const sharp = await getSharp();
  if (!sharp) throw new PhotoError('UNAVAILABLE');

  // The ceilings are checked here, from the header, so a photo past one is
  // told apart from a photo that is broken.
  const input = { limitInputPixels: false, failOn: 'none' };
  const { width, height, pages, isProgressive } = await sharp(bytes, input).metadata();
  if (type === 'image/webp' && pages > 1) return bareWebp(bytes);
  if (width * height > (isProgressive ? MAX_PIXELS_HELD_WHOLE : MAX_PIXELS)) throw new PhotoError('TOO_LARGE');

  const drawn = sharp(bytes, input)
    .autoOrient()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
    .timeout({ seconds: TIMEOUT_SECONDS });
  if (type === 'image/png') return drawn.png().toBuffer();
  if (type === 'image/webp') return drawn.webp({ quality: JPEG_QUALITY }).toBuffer();
  return drawn.jpeg({ quality: JPEG_QUALITY }).toBuffer();
}

/** The bytes from `from` to `to`, which must be in the file. */
function slice(bytes, from, to) {
  if (to > bytes.length) throw new Error('the file ends in the middle of a block');
  return bytes.subarray(from, to);
}

const GIF_LOOPS = ['NETSCAPE2.0', 'ANIMEXTS1.0'];

/** A GIF's frames, their timing and its loop. Comments and XMP are left out. */
function bareGif(bytes) {
  const colors = (flags) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
  const endOfData = (at) => {
    let end = at;
    while (slice(bytes, end, end + 1)[0] !== 0) end += bytes[end] + 1;
    return end + 1;
  };

  let at = 13 + colors(slice(bytes, 0, 13)[10]);
  const kept = [slice(bytes, 0, at)];
  // Some GIFs leave out the closing byte, and browsers show them.
  while (at < bytes.length && bytes[at] !== 0x3b) {
    const start = at;
    let keep = true;
    if (bytes[at] === 0x2c) {
      at = endOfData(at + 11 + colors(slice(bytes, at, at + 10)[9]));
    } else if (bytes[at] === 0x21) {
      const label = slice(bytes, at, at + 2)[1];
      keep = label === 0xf9 || (label === 0xff && GIF_LOOPS.includes(bytes.toString('latin1', at + 3, at + 14)));
      at = endOfData(at + 2);
    } else {
      throw new Error('not a GIF block');
    }
    if (keep) kept.push(slice(bytes, start, at));
  }
  if (kept.length === 1) throw new Error('a GIF with no frame');
  return Buffer.concat([...kept, Buffer.from([0x3b])]);
}

const WEBP_PICTURE = ['VP8X', 'ICCP', 'ANIM', 'ANMF', 'ALPH', 'VP8 ', 'VP8L'];

/** An animated WebP's frames and colour profile. EXIF and XMP are left out. */
function bareWebp(bytes) {
  const end = Math.min(bytes.length, 8 + bytes.readUInt32LE(4));
  const kept = [];
  let at = 12;
  while (at < end) {
    const name = slice(bytes, at, at + 8).toString('latin1', 0, 4);
    const size = bytes.readUInt32LE(at + 4);
    const chunk = Buffer.from(slice(bytes, at, at + 8 + size + (size % 2)));
    // The header says whether EXIF (8) and XMP (4) follow. They do not now.
    if (name === 'VP8X') chunk[8] &= ~0x0c;
    if (WEBP_PICTURE.includes(name)) kept.push(chunk);
    at += chunk.length;
  }
  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...kept]);
  const head = Buffer.from('RIFF\0\0\0\0', 'latin1');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}
