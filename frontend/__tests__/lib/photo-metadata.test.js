/** @jest-environment node */
/**
 * A photo is stored without the place it was taken.
 *
 * Found on 2026-12-29 while building "Seen": a phone writes where a photo
 * was taken into the file, and the upload route stored photos of 2.5 MB or
 * less as they came. A lost pet's photo is mostly taken at home. These
 * tests make real files that carry a place, and read the place back out of
 * what would be stored.
 */
import sharp from 'sharp';
import { stripPhoto } from '@/app/lib/photoMetadata';

const HOME = { IFD0: { Make: 'Phone', ImageDescription: 'At home' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '42/1 7/1 44/1', GPSLongitudeRef: 'W', GPSLongitude: '88/1 19/1 23/1' } };
/** 96 by 64, with a corner that shows which way up it is. */
const picture = () => sharp({ create: { width: 96, height: 64, channels: 3, background: '#8899aa' } }).composite([{ input: { create: { width: 24, height: 16, channels: 3, background: '#ff2200' } }, top: 0, left: 0 }]);
const jpeg = (over = {}, orientation = undefined) => picture().withExif(HOME).withMetadata({ ...(orientation ? { orientation } : {}) }).withExifMerge(HOME).jpeg({ quality: 90, ...over }).toBuffer();
const pixels = (buf) => sharp(buf).raw().toBuffer();
const says = (buf) => /Phone|At home|Exif[\s\S]{0,400}\x00N\x00/.test(buf.toString('latin1'));

describe('JPEG, as phones send it', () => {
  test('the place, the phone and the caption are gone, and the picture is the same bytes', async () => {
    const before = await jpeg();
    expect(says(before)).toBe(true);
    expect((await sharp(before).metadata()).exif).toBeTruthy();
    const after = stripPhoto(before, 'image/jpeg');
    expect(says(after)).toBe(false);
    expect((await sharp(after).metadata()).exif).toBeFalsy();
    expect((await pixels(after)).equals(await pixels(before))).toBe(true);
  });

  test('a photo taken sideways still stands the right way up, and says nothing else', async () => {
    const before = await jpeg({}, 6);
    const after = stripPhoto(before, 'image/jpeg');
    const meta = await sharp(after).metadata();
    expect(meta.orientation).toBe(6);
    expect(says(after)).toBe(false);
    const upright = (buf) => sharp(buf).rotate().raw().toBuffer({ resolveWithObject: true });
    const [a, b] = [await upright(before), await upright(after)];
    expect([b.info.width, b.info.height]).toEqual([64, 96]);
    expect(b.data.equals(a.data)).toBe(true);
  });

  test('one saved in several passes is read to its end', async () => {
    const before = await jpeg({ progressive: true });
    const after = stripPhoto(before, 'image/jpeg');
    expect(says(after)).toBe(false);
    expect((await pixels(after)).equals(await pixels(before))).toBe(true);
  });

  test('a second photo some phones put after the first goes with its place', async () => {
    const one = await jpeg();
    const after = stripPhoto(Buffer.concat([one, await jpeg()]), 'image/jpeg');
    expect(says(after)).toBe(false);
    expect(after.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
    expect(after.equals(stripPhoto(one, 'image/jpeg'))).toBe(true);
  });

  test('the color profile stays: without it a photo from a phone changes color', async () => {
    const before = await picture().withIccProfile('p3').withExifMerge(HOME).jpeg().toBuffer();
    expect((await sharp(before).metadata()).icc).toBeTruthy();
    const after = stripPhoto(before, 'image/jpeg');
    expect((await sharp(after).metadata()).icc).toEqual((await sharp(before).metadata()).icc);
    expect(says(after)).toBe(false);
  });
});

describe('PNG and WebP', () => {
  test.each([['image/png', 'png'], ['image/webp', 'webp']])('%s loses the place and keeps the picture', async (type, as) => {
    const before = await picture().withExifMerge(HOME)[as]().toBuffer();
    expect((await sharp(before).metadata()).exif).toBeTruthy();
    const after = stripPhoto(before, type);
    expect((await sharp(after).metadata()).exif).toBeFalsy();
    expect(says(after)).toBe(false);
    expect((await pixels(after)).equals(await pixels(before))).toBe(true);
  });
});

describe('a file that cannot be made sure of is not stored', () => {
  test('cut short in its head, or not a photo behind its first bytes', async () => {
    const good = await jpeg();
    for (const bad of [good.subarray(0, 40), Buffer.concat([good.subarray(0, 3), Buffer.alloc(200, 7)]), Buffer.from([0xff, 0xd8, 0xff])]) expect(stripPhoto(bad, 'image/jpeg')).toBeNull();
    expect(stripPhoto((await picture().png().toBuffer()).subarray(0, 60), 'image/png')).toBeNull();
  });

  test('the upload route stores what comes out of it, for every form on the site', () => {
    const route = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'app/api/upload/route.js'), 'utf8');
    expect(route).toMatch(/const picture = stripPhoto\(buffer, file\.type\);\s*if \(!picture\) \{/);
    expect(route).toMatch(/body: picture,/);
    expect(route).not.toMatch(/body: buffer/);
  });
});
