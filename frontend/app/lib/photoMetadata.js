/**
 * Takes out of a photo's file everything that is not the picture.
 *
 * A phone writes the exact spot a photo was taken into the file itself
 * (EXIF GPS). A pet's photo is mostly taken at home, and until 2026-12-29
 * the upload route stored a file of 2.5 MB or less as it came, so the
 * address of someone who had lost a pet could be read out of the picture on
 * its page.
 *
 * The picture is not decoded or drawn again: a large phone photo opened in
 * memory takes a good part of the 512 MB server. The file is walked by its
 * own structure, and only the parts a picture needs are copied. The pixels
 * are the same bytes.
 *
 *   JPEG  keeps the image, its color profile and which way up it is; the
 *         last is written back alone, or a phone's photo would lie on its
 *         side. What follows the end of the image goes too: some phones put
 *         a second photo there, with its own copy of the place.
 *   PNG   drops the text, time and EXIF chunks.
 *   WebP  drops the EXIF and XMP chunks.
 *   GIF   has no EXIF, and is left as it is.
 *
 * Pure. `stripPhoto(buffer, type)` gives the clean file, or null where the
 * file does not hold together well enough to be sure of it.
 */

const EXIF = Buffer.from('Exif\0\0', 'latin1');
const ICC = Buffer.from('ICC_PROFILE\0', 'latin1');

/** Which way up the photo is (2 to 8), from an EXIF segment's data, or 0 where it is upright or not said. */
function orientationOf(data) {
  if (data.length < 14 || !data.subarray(0, 6).equals(EXIF)) return 0;
  const tiff = data.subarray(6);
  const little = tiff.toString('latin1', 0, 2) === 'II';
  if (!little && tiff.toString('latin1', 0, 2) !== 'MM') return 0;
  const u16 = (at) => (at + 2 <= tiff.length ? (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at)) : 0);
  const u32 = (at) => (at + 4 <= tiff.length ? (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at)) : 0);
  const ifd = u32(4);
  const count = u16(ifd);
  for (let i = 0; i < count; i += 1) {
    const at = ifd + 2 + i * 12;
    if (at + 12 > tiff.length) return 0;
    if (u16(at) === 0x0112) {
      const way = u16(at + 8);
      return way >= 2 && way <= 8 ? way : 0;
    }
  }
  return 0;
}

/** An EXIF segment that says which way up the photo is and nothing else. */
function orientationSegment(way) {
  const body = Buffer.concat([EXIF, Buffer.from([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, way, 0, 0, 0, 0, 0, 0])]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
}

function stripJpeg(buf) {
  const parts = [buf.subarray(0, 2)];
  let at = 2;
  let way = 0;
  let drawn = false; // an image has begun
  while (at < buf.length) {
    if (buf[at] !== 0xff) return null;
    // Any number of 0xFF can pad the front of a marker.
    while (buf[at + 1] === 0xff) at += 1;
    const marker = buf[at + 1];
    if (marker === undefined) return null;
    if (marker === 0xd9) {
      parts.push(buf.subarray(at, at + 2));
      break; // the end of the picture, and of what is kept
    }
    if (at + 4 > buf.length) return null;
    const size = buf.readUInt16BE(at + 2);
    const end = at + 2 + size;
    if (size < 2 || end > buf.length) return null;
    const data = buf.subarray(at + 4, end);
    if (marker === 0xe1) way = way || orientationOf(data);
    // Of the segments a camera or an app adds, a picture needs three: JFIF, a color profile, Adobe's color marker.
    const app = marker >= 0xe0 && marker <= 0xef;
    const keep = app ? marker === 0xe0 || marker === 0xee || (marker === 0xe2 && data.subarray(0, ICC.length).equals(ICC)) : marker !== 0xfe;
    if (keep) parts.push(buf.subarray(at, end));
    at = end;
    if (marker !== 0xda) continue;
    // The drawn part runs until the next real marker: 0xFF00 is a byte of it, 0xFFD0 to 0xFFD7 are its own rests.
    drawn = true;
    const from = at;
    while (at < buf.length && !(buf[at] === 0xff && at + 1 < buf.length && buf[at + 1] !== 0 && buf[at + 1] !== 0xff && !(buf[at + 1] >= 0xd0 && buf[at + 1] <= 0xd7))) at += 1;
    parts.push(buf.subarray(from, at));
  }
  if (!drawn) return null;
  if (way) {
    // After JFIF where there is one, which has to come first.
    const jfif = parts[1]?.[1] === 0xe0 ? 2 : 1;
    parts.splice(jfif, 0, orientationSegment(way));
  }
  return Buffer.concat(parts);
}

const PNG_DROP = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
function stripPng(buf) {
  const parts = [buf.subarray(0, 8)];
  let at = 8;
  while (at + 12 <= buf.length) {
    const end = at + 12 + buf.readUInt32BE(at);
    if (end > buf.length) return null;
    const type = buf.toString('latin1', at + 4, at + 8);
    if (!PNG_DROP.has(type)) parts.push(buf.subarray(at, end));
    if (type === 'IEND') return Buffer.concat(parts);
    at = end;
  }
  return null;
}

function stripWebp(buf) {
  const parts = [];
  let at = 12;
  const last = Math.min(buf.length, 8 + buf.readUInt32LE(4));
  while (at + 8 <= last) {
    const type = buf.toString('latin1', at, at + 4);
    const size = buf.readUInt32LE(at + 4);
    const end = at + 8 + size + (size % 2);
    if (at + 8 + size > buf.length) return null;
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = Buffer.from(buf.subarray(at, Math.min(end, buf.length)));
      // The header says which kinds follow: these two do not any more.
      if (type === 'VP8X' && size >= 1) chunk[8] &= ~0x0c;
      parts.push(chunk);
    }
    at = end;
  }
  if (!parts.length) return null;
  const body = Buffer.concat(parts);
  const head = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1');
  head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

/** The photo with nothing but the picture in its file, or null where it cannot be made sure of. */
export function stripPhoto(input, type) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  try {
    if (type === 'image/jpeg') return stripJpeg(buf);
    if (type === 'image/png') return stripPng(buf);
    if (type === 'image/webp') return stripWebp(buf);
    return buf;
  } catch {
    return null;
  }
}
