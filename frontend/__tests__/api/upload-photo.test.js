/** @jest-environment node */
/**
 * POST /api/upload, from the form to the photo store: what is stored has no
 * place in it, and a file that cannot be read is not stored
 * (app/lib/photoMetadata.js).
 */
import sharp from 'sharp';

jest.mock('next-auth', () => ({ getServerSession: jest.fn(async () => null) }));
jest.mock('@/app/lib/auth', () => ({ authOptions: {} }));
jest.mock('@/lib/logging', () => ({ logEvent: jest.fn(async () => {}) }));
jest.mock('@/app/lib/rateLimit', () => ({ withRateLimit: () => ({ success: true }), rateLimitResponse: jest.fn(), RateLimitPresets: {} }));

const stored = [];
let POST;
beforeAll(async () => {
  Object.assign(process.env, { BUNNY_STORAGE_ZONE: 'zone', BUNNY_API_KEY: 'test-only', BUNNY_CDN_URL: 'https://cdn.example.net' });
  global.fetch = jest.fn(async (url, init) => {
    stored.push({ url, body: Buffer.from(init.body) });
    return { ok: true, status: 201, text: async () => '' };
  });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  ({ POST } = await import('@/app/api/upload/route'));
});
beforeEach(() => stored.splice(0));

const send = (bytes, type = 'image/jpeg') => {
  const form = new FormData();
  form.append('file', new File([bytes], 'IMG_0001.jpg', { type }));
  return POST(new Request('http://x/api/upload', { method: 'POST', body: form }));
};

test('a small photo from a phone is stored without the place it was taken', async () => {
  const photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#aabbcc' } })
    .withExifMerge({ IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '42/1 7/1 44/1' } })
    .jpeg()
    .toBuffer();
  expect((await sharp(photo).metadata()).exif).toBeTruthy();
  const res = await send(photo);
  expect(res.status).toBe(200);
  expect(stored).toHaveLength(1);
  expect((await sharp(stored[0].body).metadata()).exif).toBeFalsy();
  expect(stored[0].body.includes(Buffer.from('Phone'))).toBe(false);
});

test('one that cannot be read is refused in words, and nothing is stored', async () => {
  const res = await send(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(300, 9)]));
  expect(res.status).toBe(400);
  expect((await res.json()).error).toBe('That photo could not be read. Try another one, or a screenshot of it.');
  expect(stored).toHaveLength(0);
});
