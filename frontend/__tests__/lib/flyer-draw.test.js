/**
 * The flyers and the share pictures, really drawn: that each is one page,
 * and that the words come out in the poster face at the size the layout
 * measured. The first draw of 2026-12-30 came out of the picture library in
 * whatever typeface the machine had, half as wide again as its box, because
 * the installed resvg-js ignores fonts handed to it as buffers.
 */
import fs from 'fs';
import sharp from 'sharp';
import { generateFlyerPdf, FLYER_VARIANTS } from '@/app/lib/cascade/render/flyers/index';
import { generateSocialCard, SOCIAL_SIZES } from '@/app/lib/cascade/render/social/index';
import { layout, SHEETS } from '@/app/lib/cascade/render/flyers/sheets';
import { normalizeFlyerData } from '@/app/lib/cascade/render/flyers/normalize';
import { widthOf } from '@/app/lib/cascade/render/flyers/measure';
import { photoFromBuffer, framePhoto } from '@/app/lib/cascade/render/photo';
import { RESVG_FONT } from '@/app/lib/cascade/render/fonts/index';

const PET = {
  caseNumber: 'AUS-2026-HF27J2', reportType: 'LOST', petName: 'Tiffany', petSpecies: 'DOG', petColor: 'brown, white', petSize: 'TINY',
  lastSeenAddress: 'Sleepy Hollow Road, Carpentersville, Illinois, United States', lastSeenAt: new Date('2026-07-06T18:00:00Z'), ownerPhone: '8475550142', ownerEmail: 'Not provided',
};

let photo;
beforeAll(async () => {
  // Tall, as a phone takes it: grey, with a red pet a third of the way down.
  const pet = await sharp({ create: { width: 160, height: 160, channels: 3, background: '#dd2222' } }).png().toBuffer();
  const file = await sharp({ create: { width: 480, height: 960, channels: 3, background: '#999999' } }).composite([{ input: pet, left: 160, top: 260 }]).jpeg().toBuffer();
  photo = await photoFromBuffer(file);
});

test('the picture library is given the typefaces by path', () => {
  expect(RESVG_FONT.fontBuffers).toBeUndefined();
  expect(RESVG_FONT.fontFiles.map((f) => f.split('/').pop())).toEqual(['Inter-Medium.ttf', 'Inter-Bold.ttf', 'Anton-Regular.ttf']);
  for (const f of RESVG_FONT.fontFiles) expect(fs.existsSync(f)).toBe(true);
});

test.each(Object.keys(FLYER_VARIANTS))('%s is one page, set in the poster face', async (kind) => {
  const pdf = (await generateFlyerPdf(PET, kind, { photos: [photo] })).toString('latin1');
  expect(pdf.startsWith('%PDF')).toBe(true);
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
  expect(pdf).toMatch(/\/FontName \/[A-Z]{6}\+Anton-Regular/);
});

test.each(Object.entries(SOCIAL_SIZES))('%s: LOST DOG is as wide as the layout says, in the poster face', async (kind, spec) => {
  const card = await generateSocialCard(PET, kind, { photos: [photo] });
  const s = layout(spec.size, normalizeFlyerData(PET, { photos: [photo] }).facts);
  const scale = card.width / SHEETS[spec.size].w;
  const head = s.boxes.find((b) => b.role === 'head');
  const { data, info } = await sharp(card.buffer).extract({ left: 0, top: Math.round((head.y - head.size * 0.5) * scale), width: card.width, height: 1 }).raw().toBuffer({ resolveWithObject: true });
  const dark = [];
  for (let x = 0; x < info.width; x += 1) if (data[x * info.channels] < 90) dark.push(x);
  // The row crosses the letters of the bar: from the first to the last it is the measured width, less the edges' own air.
  const left = dark[0] / scale;
  const drawn = (dark[dark.length - 1] - dark[0]) / scale;
  const name = s.boxes.find((b) => b.role === 'name' && b.y === head.y);
  const wanted = name ? s.w - head.x * 2 : widthOf(head.t, head.size, 'Anton');
  expect(drawn).toBeGreaterThan(wanted * 0.93);
  expect(drawn).toBeLessThanOrEqual(wanted);
  expect(left).toBeGreaterThan(0);
});

test('a tall photo in a wide picture keeps the pet, in the middle, with nothing hard at its sides', async () => {
  const url = await framePhoto(photo, 1200 / 498, { maxW: 600, least: 1.45 });
  const { data, info } = await sharp(Buffer.from(url.split(',')[1], 'base64')).raw().toBuffer({ resolveWithObject: true });
  expect(info.width / info.height).toBeCloseTo(1200 / 498, 1);
  const at = (x, y) => [...data.subarray((Math.round(y * info.height) * info.width + Math.round(x * info.width)) * info.channels).subarray(0, 3)];
  const red = at(0.5, 0.45);
  expect(red[0]).toBeGreaterThan(180);
  expect(red[1]).toBeLessThan(90);
  // A chat that keeps only the middle square of the picture still has the pet.
  for (let x = 0.27; x < 0.73; x += 0.01) {
    const [a, b] = [at(x, 0.95), at(x + 0.01, 0.95)];
    expect(Math.abs(a[1] - b[1])).toBeLessThan(40);
  }
});
