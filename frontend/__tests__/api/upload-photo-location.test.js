/**
 * POST /api/upload: a photo is stored without the place it was taken.
 *
 * A phone writes the spot a photo was taken into the file itself. Until
 * 2026-12-29 the route stored the bytes it was sent, so a report's photo
 * taken at home published the home's coordinates. These tests send real
 * photos that carry a place through the route, with the CDN call mocked,
 * and read what would have been stored.
 */

import sharp from 'sharp';

jest.mock('next-auth', () => ({ __esModule: true, getServerSession: jest.fn(async () => null) }));
jest.mock('@/app/lib/auth', () => ({ __esModule: true, authOptions: {} }));
jest.mock('@/app/lib/authz', () => ({ __esModule: true, isAdmin: jest.fn(async () => false) }));
jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: {} }));
jest.mock('@/lib/logging', () => ({ __esModule: true, logEvent: jest.fn(async () => {}) }));
jest.mock('@/app/lib/rateLimit', () => ({
  __esModule: true,
  withRateLimit: jest.fn(() => ({ success: true })),
  RateLimitPresets: { UPLOAD: {}, PUBLIC_WRITE: {}, API: {} },
  rateLimitResponse: jest.fn(),
}));
jest.mock('@/app/lib/cascade/render/photo', () => {
  const actual = jest.requireActual('@/app/lib/cascade/render/photo');
  return { __esModule: true, ...actual, getSharp: jest.fn(actual.getSharp) };
});
import { getSharp } from '@/app/lib/cascade/render/photo';

// The route reads the CDN's settings when it is first loaded.
let POST;
const cdn = jest.fn();
beforeAll(async () => {
  process.env.BUNNY_STORAGE_ZONE = 'test-zone';
  process.env.BUNNY_API_KEY = 'test-key';
  process.env.BUNNY_CDN_URL = 'https://cdn.example.com';
  ({ POST } = await import('@/app/api/upload/route'));
});
const realFetch = global.fetch;
beforeEach(() => {
  cdn.mockReset().mockImplementation(async () => new Response(null, { status: 201 }));
  global.fetch = cdn;
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

/** 51 deg 30' 32.3" N, 0 deg 7' 39.9" W, as a phone writes it (IFD3 is the GPS block). */
const PLACE = {
  IFD0: { Make: 'TestPhone' },
  IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '51/1 30/1 3230/100', GPSLongitudeRef: 'W', GPSLongitude: '0/1 7/1 3990/100' },
};
const PLACE_XMP =
  '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
  + '<rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" exif:GPSLatitude="51,30.538N" exif:GPSLongitude="0,7.665W"/>'
  + '</rdf:RDF></x:xmpmeta>';

/** Red on the left, blue on the right: 60 wide, 40 high as it lies in the file. */
const picture = () => sharp({
  create: { width: 60, height: 40, channels: 3, background: '#0000ff' },
}).composite([{ input: { create: { width: 30, height: 40, channels: 3, background: '#ff0000' } }, left: 0, top: 0 }]);
const placed = (orientation = 1) => picture().withMetadata({ orientation }).withExifMerge(PLACE).withXmp(PLACE_XMP);

/** Whether an EXIF block names a GPS block (tag 0x8825) in its first directory. */
function hasGps(exif) {
  if (!exif) return false;
  const tiff = exif.subarray(exif.toString('latin1', 0, 4) === 'Exif' ? 6 : 0);
  const little = tiff.toString('latin1', 0, 2) === 'II';
  const u16 = (at) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const u32 = (at) => (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  const dir = u32(4);
  return Array.from({ length: u16(dir) }, (_, i) => u16(dir + 2 + i * 12)).includes(0x8825);
}

async function send(bytes, type) {
  const form = new FormData();
  form.append('file', new File([bytes], 'photo', { type }));
  form.append('context', 'pet');
  const res = await POST(new Request('http://localhost:3000/api/upload', { method: 'POST', body: form }));
  return { res, body: await res.json(), stored: cdn.mock.calls.length ? Buffer.from(cdn.mock.calls[0][1].body) : null };
}

async function expectNoPlace(stored) {
  const meta = await sharp(stored).metadata();
  expect(hasGps(meta.exif)).toBe(false);
  expect(meta.exif).toBeUndefined();
  expect(meta.xmp).toBeUndefined();
  const text = stored.toString('latin1');
  for (const mark of ['Exif\0\0', 'GPSLatitude', 'TestPhone', '51,30.538N']) expect(text).not.toContain(mark);
}

/** Two frames of 20 by 20, red then blue. */
const animation = () => {
  const frame = (rgb) => Buffer.from(Array.from({ length: 400 }, () => rgb).flat());
  return sharp(Buffer.concat([frame([255, 0, 0]), frame([0, 0, 255])]), { raw: { width: 20, height: 40, channels: 3, pageHeight: 20 } });
};
async function expectSameFrames(stored, sent) {
  const [a, b] = await Promise.all([stored, sent].map((bytes) => sharp(bytes, { animated: true }).metadata()));
  for (const key of ['pages', 'pageHeight', 'width', 'loop', 'delay']) expect([key, a[key]]).toEqual([key, b[key]]);
  expect(a.pages).toBe(2);
  const [x, y] = await Promise.all([stored, sent].map((bytes) => sharp(bytes, { animated: true }).raw().toBuffer()));
  expect(x.equals(y)).toBe(true);
}

async function colorAt(bytes, x, y) {
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  const [r, , b] = data.subarray((y * info.width + x) * info.channels);
  if (r > 245 && b < 10) return 'red';
  if (b > 245 && r < 10) return 'blue';
  return `neither (${r}, ${b})`;
}

describe('the place a photo was taken is not stored', () => {
  test.each([
    ['image/jpeg', () => placed().jpeg().toBuffer(), 'jpeg'],
    ['image/png', () => placed().png().toBuffer(), 'png'],
    ['image/webp', () => placed().webp().toBuffer(), 'webp'],
  ])('%s', async (type, make, format) => {
    const photo = await make();
    // The photo sent does carry one, or this test would prove nothing.
    expect(hasGps((await sharp(photo).metadata()).exif)).toBe(true);
    expect((await sharp(photo).metadata()).xmp.toString()).toContain('51,30.538N');

    const { res, stored } = await send(photo, type);
    expect(res.status).toBe(200);
    expect(cdn).toHaveBeenCalledTimes(1);
    await expectNoPlace(stored);
    expect((await sharp(stored).metadata()).format).toBe(format);
  });

  test('nor what a phone puts after the end of the photo', async () => {
    const photo = await placed().jpeg().toBuffer();
    const { stored } = await send(Buffer.concat([await picture().jpeg().toBuffer(), photo]), 'image/jpeg');
    await expectNoPlace(stored);
  });

  test('an animated WebP keeps its frames and loses its place', async () => {
    const clip = await animation().webp({ loop: 3, delay: [80, 120] }).withExif(PLACE).withXmp(PLACE_XMP).toBuffer();
    expect(hasGps((await sharp(clip).metadata()).exif)).toBe(true);
    const { stored } = await send(clip, 'image/webp');
    await expectNoPlace(stored);
    await expectSameFrames(stored, clip);
  });

  test('an animated GIF keeps its frames and loses its comment and its XMP', async () => {
    const plain = await animation().gif({ loop: 3, delay: [80, 120] }).toBuffer();
    const noted = Buffer.from(PLACE_XMP.slice(0, 240), 'latin1');
    const xmp = Buffer.concat([Buffer.from('\x21\xff\x0bXMP DataXMP', 'latin1'), Buffer.from([noted.length]), noted, Buffer.from([0])]);
    const comment = Buffer.concat([Buffer.from([0x21, 0xfe, 10]), Buffer.from('51,30.538N', 'latin1'), Buffer.from([0])]);
    const start = 13 + (plain[10] & 0x80 ? 3 << ((plain[10] & 7) + 1) : 0);
    const clip = Buffer.concat([plain.subarray(0, start), xmp, comment, plain.subarray(start)]);
    expect((await sharp(clip).metadata()).pages).toBe(2);

    const { res, stored } = await send(clip, 'image/gif');
    expect(res.status).toBe(200);
    await expectNoPlace(stored);
    expect(stored.toString('latin1')).not.toContain('XMP Data');
    await expectSameFrames(stored, clip);
  });
});

describe('the picture itself is kept', () => {
  test('a photo taken with the phone on its side is stored the right way up', async () => {
    const photo = await placed(6).jpeg().toBuffer();
    expect((await sharp(photo).metadata()).orientation).toBe(6);
    const { stored } = await send(photo, 'image/jpeg');
    const { width, height, orientation } = await sharp(stored).metadata();
    expect([width, height, orientation]).toEqual([40, 60, undefined]);
    // A quarter turn clockwise: what was on the left is on top.
    expect(await colorAt(stored, 20, 10)).toBe('red');
    expect(await colorAt(stored, 20, 50)).toBe('blue');
  });

  test('a phone\'s wide colours are converted, not left to be misread', async () => {
    const photo = await picture().withIccProfile('p3').png().toBuffer();
    const raw = await sharp(photo, { ignoreIcc: true }).raw().toBuffer();
    expect(raw[0]).toBeLessThan(240); // the same red is a smaller number in P3
    const { stored } = await send(photo, 'image/png');
    expect((await sharp(stored).metadata()).icc).toBeUndefined();
    expect(await colorAt(stored, 10, 10)).toBe('red');
  });

  test('a photo larger than the server can hold is made smaller, and its new size is reported', async () => {
    const photo = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#888' } }).jpeg().toBuffer();
    const { body, stored } = await send(photo, 'image/jpeg');
    const { width, height } = await sharp(stored).metadata();
    expect([width, height]).toEqual([2000, 1500]);
    expect(body.size).toBe(stored.length);
  });
});

describe('a photo that cannot be read is refused, never passed through', () => {
  test.each([
    ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe1, 1, 2, 3, 4, 5, 6, 7, 8, 9])],
    ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])],
    ['image/webp', Buffer.from('RIFF\xff\0\0\0WEBPjunk', 'latin1')],
    ['image/gif', Buffer.from('GIF89a\x01\0\x01\0\0\0\0junk', 'latin1')],
    ['image/gif', Buffer.from('GIF89a', 'latin1')],
  ])('%s', async (type, bytes) => {
    const { res, body } = await send(bytes, type);
    expect([res.status, body.error]).toEqual([400, 'That photo could not be opened.']);
    expect(cdn).not.toHaveBeenCalled();
  });

  test('a progressive photo that has to be held whole and is too big for that', async () => {
    const photo = await sharp({ create: { width: 6000, height: 4500, channels: 3, background: '#888' } }).jpeg({ progressive: true }).toBuffer();
    const { res, body } = await send(photo, 'image/jpeg');
    expect([res.status, body.error]).toEqual([400, 'That photo is too large. A smaller copy will work.']);
    expect(cdn).not.toHaveBeenCalled();
  });

  test('and so is every photo while the server cannot draw one', async () => {
    getSharp.mockResolvedValueOnce(null);
    const { res } = await send(await placed().jpeg().toBuffer(), 'image/jpeg');
    expect(res.status).toBe(503);
    expect(cdn).not.toHaveBeenCalled();
  });
});

test('photos are drawn one at a time: the server has 512 MB', async () => {
  const photo = await placed().jpeg().toBuffer();
  let release;
  getSharp.mockClear();
  getSharp.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve(sharp); }));
  const first = send(photo, 'image/jpeg');
  const second = send(photo, 'image/jpeg');
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(getSharp).toHaveBeenCalledTimes(1);
  release();
  expect([(await first).res.status, (await second).res.status]).toEqual([200, 200]);
  expect(getSharp).toHaveBeenCalledTimes(2);
});
