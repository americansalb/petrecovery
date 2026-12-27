/**
 * The owner's link (GET /api/mission/[missionId]/own?k=...): the link in
 * the email sent when a report is made without an account. It swaps the
 * key for the cookie that carries it and goes to Mission Control.
 *
 * A wrong or old key changes nothing and is answered the same way, so
 * nothing is learned by trying keys. The way on is always the site's own
 * address, never one read from the request.
 */

jest.mock('@/app/lib/prisma', () => ({ __esModule: true, default: { case: { findFirst: jest.fn() } } }));
jest.mock('@/lib/logging', () => ({ __esModule: true, logEvent: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/app/lib/rateLimit', () => {
  const { NextResponse } = require('next/server');
  return {
    __esModule: true,
    withRateLimitAsync: jest.fn(async () => ({ success: true })),
    rateLimitResponse: jest.fn(() => NextResponse.json({ error: 'Too many requests' }, { status: 429 })),
  };
});

import { NextRequest } from 'next/server';
import prisma from '@/app/lib/prisma';
import { withRateLimitAsync } from '@/app/lib/rateLimit';
import { mintOwnerKey, mintOwnerLink } from '@/app/lib/ownerKey';
import { getBaseUrl } from '@/app/lib/config';
import { GET } from '@/app/api/mission/[missionId]/own/route';

const mine = mintOwnerKey();
const PET = { id: 'case-1', caseNumber: 'AUS-2026-AAAAAA', ownerKeyHash: mine.hash, ownerKeyAt: new Date() };
const open = (k, host = 'evil.example') => GET(new NextRequest(`https://${host}/api/mission/AUS-2026-AAAAAA/own${k == null ? '' : `?k=${k}`}`), { params: Promise.resolve({ missionId: 'AUS-2026-AAAAAA' }) });

beforeEach(() => {
  jest.clearAllMocks();
  withRateLimitAsync.mockResolvedValue({ success: true });
  prisma.case.findFirst.mockResolvedValue(PET);
});

test('the right key is swapped for the cookie, and the way on is Mission Control at the site\'s own address', async () => {
  const res = await open(mine.key);
  expect(res.status).toBe(303);
  // Never the host the request came in on.
  expect(res.headers.get('location')).toBe(`${getBaseUrl()}/mission-control?mission=AUS-2026-AAAAAA`);
  const cookie = res.headers.get('set-cookie');
  expect(cookie).toMatch(new RegExp(`^rp_owner_case-1=${mine.key};`));
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=lax/i);
  expect(cookie).toMatch(/Max-Age=5184000/);
  expect(cookie).toMatch(/Path=\//);
  // The link gives the key and nothing else: it never marks this browser as the one that made the report, which is
  // what the one-search-at-a-time limit counts.
  expect(cookie).not.toMatch(/rp_made_/);
});

test('the key is not left behind: no referrer carries it on, and no cache keeps the answer', async () => {
  const res = await open(mine.key);
  expect(res.headers.get('referrer-policy')).toBe('no-referrer');
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('location')).not.toContain(mine.key);
});

test('a wrong key, no key or an old key sets nothing, and is answered exactly as the right one is', async () => {
  const right = await open(mine.key);
  for (const k of [mintOwnerKey().key, 'short', '', null]) {
    const res = await open(k);
    expect(res.status).toBe(right.status);
    expect(res.headers.get('location')).toBe(right.headers.get('location'));
    expect(res.headers.get('set-cookie')).toBeNull();
  }
  prisma.case.findFirst.mockResolvedValue({ ...PET, ownerKeyAt: new Date(Date.now() - 61 * 24 * 60 * 60 * 1000) });
  expect((await open(mine.key)).headers.get('set-cookie')).toBeNull();
  // A search that never had a key.
  prisma.case.findFirst.mockResolvedValue({ ...PET, ownerKeyHash: null, ownerKeyAt: null });
  expect((await open(mine.key)).headers.get('set-cookie')).toBeNull();
});

test('a search that is not there goes to the same page, which says so', async () => {
  prisma.case.findFirst.mockResolvedValue(null);
  const res = await open(mine.key);
  expect(res.status).toBe(303);
  expect(res.headers.get('set-cookie')).toBeNull();
  expect(res.headers.get('location')).toBe(`${getBaseUrl()}/mission-control?mission=AUS-2026-AAAAAA`);
});

test('it is rate limited, and past the limit nothing is looked up', async () => {
  await open(mine.key);
  expect(withRateLimitAsync.mock.calls[0][1]).toEqual({ windowMs: 60 * 1000, maxRequests: 10, blockDurationMs: 10 * 60 * 1000 });
  expect(withRateLimitAsync.mock.calls[0][2]).toBe('mission:own');
  jest.clearAllMocks();
  withRateLimitAsync.mockResolvedValue({ success: false });
  expect((await open(mine.key)).status).toBe(429);
  expect(prisma.case.findFirst).not.toHaveBeenCalled();
});

describe('the owner\'s link from a later email (?t=)', () => {
  // The email that says a pet was seen carries it (app/lib/witness.js), so the owner lands in their own search
  // on any browser. Founder, 2026-12-27: "Shouldn't it recognize the email that I'm the owner? ... Even if I'm
  // not signed in, it should know that."
  const DAY = 24 * 60 * 60;
  const link = () => mintOwnerLink('case-1');
  const openLink = (t, cookie = '') =>
    GET(new NextRequest(`https://evil.example/api/mission/AUS-2026-AAAAAA/own?t=${t}`, { headers: cookie ? { cookie } : {} }), { params: Promise.resolve({ missionId: 'AUS-2026-AAAAAA' }) });

  test('a good link is kept as the cookie until it ends, and the way on is Mission Control at the site\'s own address', async () => {
    const t = link();
    const res = await openLink(t);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe(`${getBaseUrl()}/mission-control?mission=AUS-2026-AAAAAA`);
    const cookie = res.headers.get('set-cookie');
    expect(cookie.startsWith(`rp_owner_case-1=${t};`)).toBe(true);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    const age = Number(cookie.match(/Max-Age=(\d+)/)[1]);
    expect(age).toBeGreaterThan(7 * DAY - 60);
    expect(age).toBeLessThanOrEqual(7 * DAY);
    expect(cookie).not.toMatch(/rp_made_/);
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('location')).not.toContain(t);
  });

  test('it opens a search whose owner has an account and so never had a key', async () => {
    prisma.case.findFirst.mockResolvedValue({ ...PET, ownerKeyHash: null, ownerKeyAt: null });
    expect((await openLink(link())).headers.get('set-cookie')).toMatch(/^rp_owner_case-1=l1\./);
  });

  test('the browser that made the report keeps its key: a week\'s link does not replace sixty days', async () => {
    const res = await openLink(link(), `rp_owner_case-1=${mine.key}`);
    expect(res.status).toBe(303);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  test('a link for another search, a changed one or an old one sets nothing, and is answered exactly as a good one is', async () => {
    const right = await openLink(link());
    const good = link();
    const [, exp, signature] = good.split('.');
    const old = mintOwnerLink('case-1', Date.now() - 8 * DAY * 1000);
    for (const t of [mintOwnerLink('case-2'), `l1.${Number(exp) + 99999}.${signature}`, `l1.${exp}.${'A'.repeat(43)}`, old, 'l1.', '', mine.key]) {
      const res = await openLink(t);
      expect(res.status).toBe(right.status);
      expect(res.headers.get('location')).toBe(right.headers.get('location'));
      expect(res.headers.get('set-cookie')).toBeNull();
    }
    prisma.case.findFirst.mockResolvedValue(null);
    expect((await openLink(good)).headers.get('set-cookie')).toBeNull();
  });

  test('the link is read only from the address: a form or a typed email opens nothing', () => {
    const fs = require('fs');
    const path = require('path');
    const route = fs.readFileSync(path.join(__dirname, '..', '..', 'app/api/mission/[missionId]/own/route.js'), 'utf8');
    expect(route).toMatch(/const link = asked\.get\('t'\);/);
    expect(route).not.toMatch(/export async function POST|request\.json\(|formData\(/);
    // Nor is anyone looked up by an address they typed.
    expect(route).not.toMatch(/reporter\.email|where: \{ email/);
  });
});

describe('what the owner does from the search screen, with the key and no session', () => {
  const fs = require('fs');
  const path = require('path');
  const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

  test.each([
    ['telling everyone something', 'app/api/missions/[missionId]/notes/route.js'],
    ['marking the pet home', 'app/api/missions/[missionId]/status/route.js'],
  ])('%s: with no session, the owner\'s key is who is asking', (_what, file) => {
    const source = read(file);
    expect(source).toMatch(/import \{ ownerByKey \} from '@\/app\/lib\/ownerKey';/);
    // Only when nobody is signed in, and only for the search in the address: the key of one search opens no other.
    expect(source).toMatch(/session = await getServerSession\(authOptions\);\s*if \(!session\?\.user\?\.id\) \{\s*\/\/[^\n]*\n\s*const owner = await ownerByKey\(request, params\.missionId\);\s*if \(owner\) session = \{ user: \{ id: owner\.userId, role: 'USER' \} \};\s*\}/);
    // Never an admin or a moderator by key.
    expect(source).not.toMatch(/owner\.userId, role: '(ADMIN|MODERATOR)'/);
  });
});

test('the site config sends no-store for the link, after the rule for every other API answer', () => {
  const config = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'next.config.js'), 'utf8');
  const every = config.indexOf("source: '/api/:path*'");
  const own = config.indexOf("source: '/api/mission/:missionId/own'");
  expect(every).toBeGreaterThan(-1);
  expect(own).toBeGreaterThan(every);
  expect(config.slice(own, own + 260)).toMatch(/key: 'Cache-Control',\s+value: 'no-store'/);
});

