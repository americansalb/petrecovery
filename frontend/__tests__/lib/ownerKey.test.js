/**
 * The owner's key (app/lib/ownerKey.js): how someone who reported a lost
 * pet without signing in runs their own search.
 *
 * Before it, a report made without an account signed nobody in, so the
 * person whose pet had just gone missing opened Mission Control as a
 * visitor. The founder found it on his own search: nothing to mark an
 * area searched, widen the circle or write a message.
 *
 * What is held here: the key is long and random, only its hash is kept,
 * it is compared in constant time, it is good for one report and for
 * sixty days, the cookie that carries it cannot be read by a script or
 * sent by another site, and nothing is looked up for a request that
 * carries no key.
 */

jest.mock('@/app/lib/prisma', () => ({
  __esModule: true,
  default: { case: { findUnique: jest.fn(), findMany: jest.fn() } },
}));

import prisma from '@/app/lib/prisma';
import {
  OWNER_LINK_DAYS, mintOwnerLink, linkMatches,
  OWNER_KEY_DAYS, ownerCookieName, madeCookieName, madeCookie, hashOwnerKey, mintOwnerKey, keyMatches, keyIsFresh, cookiesOf, ownerKeyFrom, ownerCookie, holdsOwnerKey, ownerByKey, casesHeldBy, openSearchesMadeHere,
} from '@/app/lib/ownerKey';

const NOW = new Date('2026-11-12T20:00:00Z').getTime();
const DAY = 24 * 60 * 60 * 1000;
const request = (cookie = '') => new Request('http://localhost/api/mission/case-1/board', { headers: cookie ? { cookie } : {} });

beforeEach(() => {
  jest.clearAllMocks();
  prisma.case.findUnique.mockResolvedValue(null);
  prisma.case.findMany.mockResolvedValue([]);
});

describe('the key', () => {
  test('is long and random, and only its hash is kept', () => {
    const a = mintOwnerKey();
    const b = mintOwnerKey();
    expect(a.key).not.toBe(b.key);
    // 32 random bytes, in letters a link can carry.
    expect(a.key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hash).toBe(hashOwnerKey(a.key));
    expect(a.hash).not.toContain(a.key);
  });

  test('matches its own hash and no other', () => {
    const { key, hash } = mintOwnerKey();
    expect(keyMatches(key, hash)).toBe(true);
    expect(keyMatches(mintOwnerKey().key, hash)).toBe(false);
    expect(keyMatches(`${key}x`, hash)).toBe(false);
  });

  test('nothing that is not a key matches, and nothing throws', () => {
    const { hash } = mintOwnerKey();
    for (const bad of [null, undefined, '', 'short', 12345, {}, [], 'x'.repeat(500)]) expect(keyMatches(bad, hash)).toBe(false);
    for (const bad of [null, undefined, '', 'nothex', 'abc', 12345]) expect(keyMatches(mintOwnerKey().key, bad)).toBe(false);
  });

  test('is good for sixty days from the report', () => {
    expect(OWNER_KEY_DAYS).toBe(60);
    expect(keyIsFresh(new Date(NOW - 59 * DAY), NOW)).toBe(true);
    expect(keyIsFresh(new Date(NOW - 61 * DAY), NOW)).toBe(false);
    expect(keyIsFresh(null, NOW)).toBe(false);
    // A date in the future is not a key that was minted.
    expect(keyIsFresh(new Date(NOW + DAY), NOW)).toBe(false);
  });
});

describe('the cookie that carries it', () => {
  test('is named for the one report it opens', () => {
    expect(ownerCookieName('case-1')).toBe('rp_owner_case-1');
  });

  test('cannot be read by a script or sent by another site, and lasts as long as the key', () => {
    const kept = ownerCookie('case-1', 'the-key');
    expect(kept).toMatchObject({ name: 'rp_owner_case-1', value: 'the-key' });
    expect(kept.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 24 * 60 * 60 });
    const was = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    expect(ownerCookie('case-1', 'the-key').options.secure).toBe(true);
    process.env.NODE_ENV = was;
  });

  test('a request\'s cookies are read as they are sent, and a broken one is nobody\'s key', () => {
    const jar = cookiesOf(request('a=1; rp_owner_case-1=abc%2Bdef; broken=%E0%A4%A; empty=; b = 2'));
    expect(jar.get('a')).toBe('1');
    expect(jar.get('rp_owner_case-1')).toBe('abc+def');
    expect(jar.has('broken')).toBe(false);
    expect(jar.get('b')).toBe('2');
    expect(cookiesOf(request()).size).toBe(0);
    expect(cookiesOf(null).size).toBe(0);
    expect(ownerKeyFrom(request('rp_owner_case-1=k1; rp_owner_case-2=k2'), 'case-2')).toBe('k2');
    expect(ownerKeyFrom(request('rp_owner_case-1=k1'), 'case-9')).toBeNull();
    expect(ownerKeyFrom(request('rp_owner_case-1=k1'), null)).toBeNull();
  });
});

describe('holding the key to a search', () => {
  const { key, hash } = mintOwnerKey();
  const pet = { id: 'case-1', reporterId: 'user-avery', ownerKeyHash: hash, ownerKeyAt: new Date(NOW - DAY) };

  test('the right key, for that report, while it is good', () => {
    expect(holdsOwnerKey(request(`rp_owner_case-1=${key}`), pet, NOW)).toBe(true);
    // Another report's cookie carrying this key opens nothing here.
    expect(holdsOwnerKey(request(`rp_owner_case-2=${key}`), pet, NOW)).toBe(false);
    expect(holdsOwnerKey(request(`rp_owner_case-1=${mintOwnerKey().key}`), pet, NOW)).toBe(false);
    expect(holdsOwnerKey(request(), pet, NOW)).toBe(false);
  });

  test('not once it is too old, and not for a report that never had one', () => {
    expect(holdsOwnerKey(request(`rp_owner_case-1=${key}`), { ...pet, ownerKeyAt: new Date(NOW - 61 * DAY) }, NOW)).toBe(false);
    expect(holdsOwnerKey(request(`rp_owner_case-1=${key}`), { ...pet, ownerKeyHash: null }, NOW)).toBe(false);
    expect(holdsOwnerKey(request(`rp_owner_case-1=${key}`), null, NOW)).toBe(false);
  });

  test('the owner by key is the account the report was filed to, and nothing is looked up without a key', async () => {
    expect(await ownerByKey(request(), 'case-1', NOW)).toBeNull();
    expect(await ownerByKey(request('other=1'), 'case-1', NOW)).toBeNull();
    expect(prisma.case.findUnique).not.toHaveBeenCalled();
    prisma.case.findUnique.mockResolvedValue(pet);
    expect(await ownerByKey(request(`rp_owner_case-1=${key}`), 'case-1', NOW)).toEqual({ userId: 'user-avery' });
    // Only what the check needs is read.
    expect(prisma.case.findUnique).toHaveBeenCalledWith({ where: { id: 'case-1' }, select: { id: true, reporterId: true, ownerKeyHash: true, ownerKeyAt: true } });
    expect(await ownerByKey(request(`rp_owner_case-1=${mintOwnerKey().key}`), 'case-1', NOW)).toBeNull();
    prisma.case.findUnique.mockRejectedValue(new Error('down'));
    expect(await ownerByKey(request(`rp_owner_case-1=${key}`), 'case-1', NOW)).toBeNull();
  });
});

describe('the owner\'s link in a later email', () => {
  // Founder, 2026-12-27, having opened his search from the email that said his pet was seen: "it's asking me to
  // sign in and things like that. Shouldn't it recognize the email that I'm the owner? ... Even if I'm not
  // signed in, it should know that." The key is in the first email only (only its hash is kept), so a later
  // email carries a link the site signs: the case, a date a week ahead, and a signature.
  const SECRET = process.env.NEXTAUTH_SECRET;
  afterEach(() => {
    process.env.NEXTAUTH_SECRET = SECRET;
  });
  const link = mintOwnerLink('case-1', NOW);

  test('is the case\'s own, dated a week ahead, and holds nothing of the owner', () => {
    expect(link).toMatch(/^l1\.\d{10}\.[A-Za-z0-9_-]{43}$/);
    expect(Number(link.split('.')[1]) * 1000).toBe(Math.floor(NOW / 1000) * 1000 + OWNER_LINK_DAYS * DAY);
    expect(OWNER_LINK_DAYS).toBe(7);
    // The same case and moment make the same link: nothing random is in it and nothing is stored for it.
    expect(mintOwnerLink('case-1', NOW)).toBe(link);
    expect(mintOwnerLink('case-2', NOW)).not.toBe(link);
    expect(link).not.toMatch(/case-1|avery|@/);
  });

  test('opens that case until its date, and no other case', () => {
    expect(linkMatches(link, 'case-1', NOW)).toBe(true);
    expect(linkMatches(link, 'case-1', NOW + 6 * DAY)).toBe(true);
    expect(linkMatches(link, 'case-1', NOW + 7 * DAY + 1000)).toBe(false);
    expect(linkMatches(link, 'case-2', NOW)).toBe(false);
    expect(linkMatches(link, '', NOW)).toBe(false);
  });

  test('cannot be made or stretched by anyone else: a changed date, a changed signature, another secret', () => {
    const [, exp, signature] = link.split('.');
    // A later date on a true signature.
    expect(linkMatches(`l1.${Number(exp) + 86400}.${signature}`, 'case-1', NOW)).toBe(false);
    expect(linkMatches(`l1.${exp}.${signature.slice(0, -1)}${signature.endsWith('A') ? 'B' : 'A'}`, 'case-1', NOW)).toBe(false);
    expect(linkMatches(`l1.${exp}.${'A'.repeat(43)}`, 'case-1', NOW)).toBe(false);
    // Signed by this site but dated further ahead than a link is ever made for: not one of ours.
    const far = mintOwnerLink('case-1', NOW + 30 * DAY);
    expect(linkMatches(far, 'case-1', NOW)).toBe(false);
    process.env.NEXTAUTH_SECRET = 'another-secret-entirely-000';
    expect(linkMatches(link, 'case-1', NOW)).toBe(false);
  });

  test('with no secret to sign with, no link is made and none is taken', () => {
    for (const secret of ['', 'short']) {
      process.env.NEXTAUTH_SECRET = secret;
      expect(mintOwnerLink('case-1', NOW)).toBeNull();
      expect(linkMatches(link, 'case-1', NOW)).toBe(false);
    }
    delete process.env.NEXTAUTH_SECRET;
    expect(mintOwnerLink('case-1', NOW)).toBeNull();
    process.env.NEXTAUTH_SECRET = SECRET;
    expect(mintOwnerLink('', NOW)).toBeNull();
  });

  test('nothing that is not a link matches, and nothing throws', () => {
    const { key } = mintOwnerKey();
    for (const bad of [null, undefined, 42, {}, '', 'l1.', 'l1..', `l1.${'9'.repeat(10)}`, key, `l1.abc.${'A'.repeat(43)}`, `l2.${link.slice(3)}`, `${link}.more`, `${link}x`, 'l1.'.padEnd(500, 'A')]) {
      expect(linkMatches(bad, 'case-1', NOW)).toBe(false);
    }
  });

  test('held in the same cookie as the key, it makes the browser the owner of that one search', () => {
    const pet = { id: 'case-1', reporterId: 'user-avery', ownerKeyHash: mintOwnerKey().hash, ownerKeyAt: new Date(NOW - DAY) };
    expect(holdsOwnerKey(request(`rp_owner_case-1=${link}`), pet, NOW)).toBe(true);
    expect(holdsOwnerKey(request(`rp_owner_case-2=${link}`), { ...pet, id: 'case-2' }, NOW)).toBe(false);
    expect(holdsOwnerKey(request(`rp_owner_case-1=${link}`), pet, NOW + 8 * DAY)).toBe(false);
    // A report made by someone signed in has no key at all. Its owner's link still opens it: this is how an
    // owner with an account is known on a browser they are not signed in on.
    expect(holdsOwnerKey(request(`rp_owner_case-1=${link}`), { ...pet, ownerKeyHash: null, ownerKeyAt: null }, NOW)).toBe(true);
    // And a link outlives the sixty days of the key it stands beside, for its own week.
    expect(holdsOwnerKey(request(`rp_owner_case-1=${link}`), { ...pet, ownerKeyAt: new Date(NOW - 90 * DAY) }, NOW)).toBe(true);
    expect(holdsOwnerKey(request(`rp_owner_case-1=${link}`), null, NOW)).toBe(false);
  });

  test('the owner by link is the account the report was filed to', async () => {
    prisma.case.findUnique.mockResolvedValue({ id: 'case-1', reporterId: 'user-avery', ownerKeyHash: null, ownerKeyAt: null });
    expect(await ownerByKey(request(`rp_owner_case-1=${link}`), 'case-1', NOW)).toEqual({ userId: 'user-avery' });
    expect(await ownerByKey(request(`rp_owner_case-1=${mintOwnerLink('case-9', NOW)}`), 'case-1', NOW)).toBeNull();
    // A report with nobody it was filed to has no owner to be.
    prisma.case.findUnique.mockResolvedValue({ id: 'case-1', reporterId: null, ownerKeyHash: null, ownerKeyAt: null });
    expect(await ownerByKey(request(`rp_owner_case-1=${link}`), 'case-1', NOW)).toBeNull();
  });

  test('its cookie ends when the link does, and is as closed to scripts and other sites as the key\'s', () => {
    const cookie = ownerCookie('case-1', link, NOW);
    expect(cookie.name).toBe('rp_owner_case-1');
    expect(cookie.value).toBe(link);
    expect(cookie.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: OWNER_LINK_DAYS * 24 * 60 * 60 });
    expect(ownerCookie('case-1', link, NOW + 3 * DAY).options.maxAge).toBe(4 * 24 * 60 * 60);
    expect(ownerCookie('case-1', link, NOW + 30 * DAY).options.maxAge).toBe(0);
    // A key's cookie is as it was.
    expect(ownerCookie('case-1', mintOwnerKey().key, NOW).options.maxAge).toBe(OWNER_KEY_DAYS * 24 * 60 * 60);
  });

  test('a search held by link is among the searches a browser holds, and is never one it made', async () => {
    prisma.case.findMany.mockResolvedValue([{ id: 'case-1', caseNumber: 'AUS-1', petName: 'Max', status: 'ACTIVE', reportType: 'LOST', ownerKeyHash: null, ownerKeyAt: null }]);
    const held = await casesHeldBy(request(`rp_owner_case-1=${link}`), { now: NOW });
    expect(held.map((c) => c.id)).toEqual(['case-1']);
    // The link sets no "made here" cookie, so it never counts against the one-search limit of a guest.
    expect(await casesHeldBy(request(`rp_owner_case-1=${link}`), { madeHere: true, now: NOW })).toEqual([]);
  });
});

describe('the searches a browser holds', () => {
  test('are the ones whose keys it really has: a made-up cookie is not a search', async () => {
    const mine = mintOwnerKey();
    const old = mintOwnerKey();
    prisma.case.findMany.mockResolvedValue([
      { id: 'case-1', caseNumber: 'AUS-1', petName: 'Max', status: 'ACTIVE', resolution: null, reportType: 'LOST', lastSeenLatitude: 30.2672, lastSeenLongitude: -97.7431, ownerKeyHash: mine.hash, ownerKeyAt: new Date(NOW - DAY) },
      { id: 'case-2', caseNumber: 'AUS-2', petName: 'Bo', status: 'ACTIVE', reportType: 'LOST', ownerKeyHash: mintOwnerKey().hash, ownerKeyAt: new Date(NOW - DAY) },
      { id: 'case-3', caseNumber: 'AUS-3', petName: 'Kit', status: 'ACTIVE', reportType: 'LOST', ownerKeyHash: old.hash, ownerKeyAt: new Date(NOW - 90 * DAY) },
    ]);
    const held = await casesHeldBy(request(`rp_owner_case-1=${mine.key}; rp_owner_case-2=guess; rp_owner_case-3=${old.key}; session=x`), { now: NOW });
    // With what says where the search is run (app/lib/searchHome.js), so a link back to it opens that place.
    expect(held).toEqual([{ id: 'case-1', caseNumber: 'AUS-1', petName: 'Max', status: 'ACTIVE', reportType: 'LOST', expiresAt: null, resolution: null, lastSeenLatitude: 30.2672, lastSeenLongitude: -97.7431 }]);
    const { searchHome } = require('@/app/lib/searchHome');
    expect(searchHome(held[0])).toBe('/cases/AUS-1');
    // The hash never leaves this file.
    expect(JSON.stringify(held)).not.toMatch(/ownerKey/);
    expect(prisma.case.findMany.mock.calls[0][0].where).toEqual({ id: { in: ['case-1', 'case-2', 'case-3'] } });
  });

  test('none without a key cookie, with no lookup; and a pile of cookies is not read without end', async () => {
    expect(await casesHeldBy(request('session=x'), { now: NOW })).toEqual([]);
    expect(prisma.case.findMany).not.toHaveBeenCalled();
    const many = Array.from({ length: 40 }, (_, i) => `rp_owner_c${i}=k${i}`).join('; ');
    await casesHeldBy(request(many), { now: NOW });
    expect(prisma.case.findMany.mock.calls[0][0].where.id.in).toHaveLength(12);
  });

  test('the ones this browser made itself: a key that arrived in a link is the owner\'s, and is not a search of this browser\'s own', async () => {
    // Someone is sent the link to another person\'s search and opens it. They hold its key. If that counted as
    // their own open search, they could not report their own pet.
    const theirs = mintOwnerKey();
    const mine = mintOwnerKey();
    const rows = [
      { id: 'case-1', caseNumber: 'AUS-1', petName: 'Max', status: 'ACTIVE', reportType: 'LOST', expiresAt: null, ownerKeyHash: theirs.hash, ownerKeyAt: new Date(NOW - DAY) },
      { id: 'case-2', caseNumber: 'AUS-2', petName: 'Bo', status: 'ACTIVE', reportType: 'LOST', expiresAt: null, ownerKeyHash: mine.hash, ownerKeyAt: new Date(NOW - DAY) },
    ];
    prisma.case.findMany.mockImplementation(async ({ where }) => rows.filter((r) => where.id.in.includes(r.id)));
    const cookie = `rp_owner_case-1=${theirs.key}; rp_owner_case-2=${mine.key}; rp_made_case-2=1`;
    expect((await casesHeldBy(request(cookie), { now: NOW })).map((c) => c.id)).toEqual(['case-1', 'case-2']);
    expect((await casesHeldBy(request(cookie), { madeHere: true, now: NOW })).map((c) => c.id)).toEqual(['case-2']);
    // The mark alone, without the key, is nothing.
    expect(await casesHeldBy(request('rp_made_case-2=1'), { madeHere: true, now: NOW })).toEqual([]);
    expect(madeCookieName('case-2')).toBe('rp_made_case-2');
    expect(madeCookie('case-2')).toMatchObject({ name: 'rp_made_case-2', value: '1', options: { httpOnly: true, sameSite: 'lax', path: '/' } });
  });

  test('the open searches this browser made come newest first, with when each pet was lost, for the strip under the top bar', async () => {
    const a = mintOwnerKey();
    const b = mintOwnerKey();
    const c = mintOwnerKey();
    const row = (id, key, made, extra = {}) => ({ id, caseNumber: `AUS-${id}`, petName: id, status: 'ACTIVE', reportType: 'LOST', expiresAt: null, createdAt: new Date(made), lastSeenAt: new Date(made - 3600000), ownerKeyHash: key.hash, ownerKeyAt: new Date(made), ...extra });
    prisma.case.findMany.mockResolvedValue([
      row('older', a, NOW - 5 * DAY),
      row('newest', b, NOW - DAY),
      row('closed', c, NOW - 1000, { status: 'REUNITED' }),
    ]);
    const cookie = `rp_owner_older=${a.key}; rp_made_older=1; rp_owner_newest=${b.key}; rp_made_newest=1; rp_owner_closed=${c.key}; rp_made_closed=1`;
    const open = await openSearchesMadeHere(request(cookie), NOW);
    expect(open.map((x) => x.id)).toEqual(['newest', 'older']);
    expect(open[0].lastSeenAt).toEqual(new Date(NOW - DAY - 3600000));
    expect(prisma.case.findMany.mock.calls[0][0].select).toMatchObject({ createdAt: true, lastSeenAt: true });
    expect(JSON.stringify(open)).not.toMatch(/ownerKey/);
  });
});
