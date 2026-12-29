/**
 * The owner's link (GET /api/mission/[missionId]/own?k=...): the link in
 * the email sent when a report is made without an account. It swaps the
 * key for the cookie that carries it and goes to where that search is run.
 *
 * For a lost pet whose search is open that is the pet's own page: founder,
 * 2026-12-28, asked whether the emailed owner's link should open the pet's
 * page instead of the search screen, "Pet page links". Any other report
 * (a found pet's, a search that has ended) opens the search screen, as it
 * did, so nobody is given a page with a second tap on it
 * (app/lib/searchHome.js).
 *
 * A wrong or old key changes nothing and is answered the same way, so
 * nothing is learned by trying keys: where the link goes is decided by the
 * report, never by the key. The way on is always the site's own address,
 * never one read from the request.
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
// A lost pet, still being searched for, with the place every report has.
const PET = { id: 'case-1', caseNumber: 'AUS-2026-AAAAAA', ownerKeyHash: mine.hash, ownerKeyAt: new Date(), status: 'ACTIVE', resolution: null, reportType: 'LOST', lastSeenLatitude: 30.2672, lastSeenLongitude: -97.7431 };
const PET_PAGE = `${getBaseUrl()}/cases/AUS-2026-AAAAAA`;
const SEARCH_SCREEN = `${getBaseUrl()}/mission-control?mission=AUS-2026-AAAAAA`;
const open = (k, host = 'evil.example') => GET(new NextRequest(`https://${host}/api/mission/AUS-2026-AAAAAA/own${k == null ? '' : `?k=${k}`}`), { params: Promise.resolve({ missionId: 'AUS-2026-AAAAAA' }) });

beforeEach(() => {
  jest.clearAllMocks();
  withRateLimitAsync.mockResolvedValue({ success: true });
  prisma.case.findFirst.mockResolvedValue(PET);
});

test('the right key is swapped for the cookie, and the way on is the pet\'s own page at the site\'s own address', async () => {
  const res = await open(mine.key);
  expect(res.status).toBe(303);
  // Never the host the request came in on, and no longer another screen: the search is run from the pet's page.
  expect(res.headers.get('location')).toBe(PET_PAGE);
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

test('a search that is not there goes to the search screen, which says so', async () => {
  prisma.case.findFirst.mockResolvedValue(null);
  const res = await open(mine.key);
  expect(res.status).toBe(303);
  expect(res.headers.get('set-cookie')).toBeNull();
  expect(res.headers.get('location')).toBe(SEARCH_SCREEN);
});

describe('where the link goes is decided by the report, never by the key', () => {
  test('the page is asked what says where a search is run, and nothing else about the pet', async () => {
    await open(mine.key);
    expect(prisma.case.findFirst.mock.calls[0][0].select).toEqual({
      id: true,
      caseNumber: true,
      ownerKeyHash: true,
      ownerKeyAt: true,
      status: true,
      resolution: true,
      reportType: true,
      lastSeenLatitude: true,
      lastSeenLongitude: true,
    });
  });

  test.each([
    ['a found pet\'s report', { reportType: 'FOUND' }],
    ['a pet that is home', { status: 'REUNITED' }],
    ['a pet marked home while its status is still open', { resolution: 'REUNITED' }],
    ['a search that was closed', { status: 'CLOSED_OTHER' }],
    ['a report with no place on the map', { lastSeenLatitude: null, lastSeenLongitude: null }],
  ])('%s opens the pet\'s page, except an old report with no place, which opens the search screen', async (_what, over) => {
    prisma.case.findFirst.mockResolvedValue({ ...PET, ...over });
    const res = await open(mine.key);
    expect(res.status).toBe(303);
    // Until 2026-12-29 ("make it 100%") all of these opened the search screen, whose one card for a found pet or a
    // search that is over led to the pet's page.
    expect(res.headers.get('location')).toBe('lastSeenLatitude' in over ? SEARCH_SCREEN : PET_PAGE);
    // The key still makes them the owner there.
    expect(res.headers.get('set-cookie')).toMatch(new RegExp(`^rp_owner_case-1=${mine.key};`));
  });

  test.each([
    ['a lost pet still being searched for', {}, PET_PAGE],
    ['a found pet\'s report', { reportType: 'FOUND' }, PET_PAGE],
    ['a search that was closed', { status: 'CLOSED_OTHER' }, PET_PAGE],
    ['a report with no place on the map', { lastSeenLatitude: null, lastSeenLongitude: null }, SEARCH_SCREEN],
  ])('%s: a wrong key, an old one and none at all land where the right one does', async (_what, over, where) => {
    prisma.case.findFirst.mockResolvedValue({ ...PET, ...over });
    expect((await open(mine.key)).headers.get('location')).toBe(where);
    for (const k of [mintOwnerKey().key, 'short', '', null]) {
      const res = await open(k);
      expect(res.headers.get('location')).toBe(where);
      expect(res.headers.get('set-cookie')).toBeNull();
    }
  });

  test('the address is the report\'s own number, whatever the link was typed as', async () => {
    const res = await GET(new NextRequest('https://evil.example/api/mission/case-1/own?k=x'), { params: Promise.resolve({ missionId: 'case-1' }) });
    expect(res.headers.get('location')).toBe(PET_PAGE);
  });

  test('the route builds no address of its own: it asks the one rule', () => {
    const route = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'app/api/mission/[missionId]/own/route.js'), 'utf8');
    expect(route).toMatch(/import \{ searchHome, searchScreen \} from '@\/app\/lib\/searchHome';/);
    expect(route).toMatch(/NextResponse\.redirect\(`\$\{getBaseUrl\(\)\}\$\{pet \? searchHome\(pet\) : searchScreen\(missionId\)\}`, 303\)/);
    expect(route).not.toMatch(/mission-control\?mission=/);
  });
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
  // not signed in, it should know that." Their own search is the pet's own page (2026-12-28: "Pet page links").
  const DAY = 24 * 60 * 60;
  const link = () => mintOwnerLink('case-1');
  const openLink = (t, cookie = '') =>
    GET(new NextRequest(`https://evil.example/api/mission/AUS-2026-AAAAAA/own?t=${t}`, { headers: cookie ? { cookie } : {} }), { params: Promise.resolve({ missionId: 'AUS-2026-AAAAAA' }) });

  test('a good link is kept as the cookie until it ends, and the way on is the pet\'s own page at the site\'s own address', async () => {
    const t = link();
    const res = await openLink(t);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe(PET_PAGE);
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
      expect(res.headers.get('location')).toBe(PET_PAGE);
      expect(res.headers.get('set-cookie')).toBeNull();
    }
    prisma.case.findFirst.mockResolvedValue(null);
    expect((await openLink(good)).headers.get('set-cookie')).toBeNull();
  });

  test('a found pet\'s reporter is taken to the pet\'s page by it, as its reporter', async () => {
    prisma.case.findFirst.mockResolvedValue({ ...PET, reportType: 'FOUND' });
    const res = await openLink(link());
    expect(res.headers.get('location')).toBe(PET_PAGE);
    expect(res.headers.get('set-cookie')).toMatch(/^rp_owner_case-1=l1\./);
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

