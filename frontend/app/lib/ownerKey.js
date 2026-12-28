/**
 * The owner's key: how someone who reported a lost pet without signing in
 * runs their own search.
 *
 * A report made without an account signs nobody in. Before this, the
 * person whose pet had just gone missing opened Mission Control as a
 * visitor: nothing to mark an area searched, widen the search or write to
 * a helper, until they had set a password from an email. The key closes
 * that. When the report is made, a long random key is minted for that one
 * report. The browser that sent the report keeps it in a cookie no script
 * can read, and the same key is in the link emailed to the address they
 * gave. Whoever holds it is the owner of that one search.
 *
 * What it is, and is not:
 *
 *  - It is for one report. It opens nothing else of the account: not its
 *    other pets, its profile or its password.
 *  - Only its hash is stored (SHA-256), so the database cannot be used to
 *    make one. It is compared in constant time.
 *  - It lasts sixty days from the report, like the cookie that carries it.
 *  - The cookie is HttpOnly, Secure in production and SameSite=Lax, so
 *    another site cannot make the browser act with it.
 *
 * It is also how the site knows a browser already has an open search,
 * which is one of the checks that keep reports from being made in bulk
 * (app/api/reports/create/route.js).
 *
 * The owner's link in a later email. The key is in the first email only,
 * because only its hash is kept. So the email that says "Max was just
 * seen" sent the owner to the search as a visitor, on any browser that
 * was not signed in and was not the one that made the report. Founder,
 * 2026-12-27, having opened it: "it's asking me to sign in and things
 * like that. Shouldn't it recognize the email that I'm the owner? ...
 * Even if I'm not signed in, it should know that." A later email to the
 * owner now carries a link of its own (`mintOwnerLink`): the case, a date
 * a week ahead, and a signature made with the site's secret, so it needs
 * nothing stored and cannot be made by anyone else. Opened, it does what
 * the key does, for that one search, until its date. Like the key it goes
 * only to the address or number the owner gave, never into a page, and
 * it is never accepted from a form: typing an owner's email proves
 * nothing and opens nothing.
 */
import crypto from 'crypto';
import prisma from '@/app/lib/prisma';
import { isCaseOpen } from '@/app/lib/caseStatus';

/** How long a key is good for, from the moment the report is made. */
export const OWNER_KEY_DAYS = 60;
/** How long the owner's link in a later email is good for, from the moment it is sent. */
export const OWNER_LINK_DAYS = 7;
const LINK_PREFIX = 'l1.';
const DAY_SECONDS = 24 * 60 * 60;
const OWNER_KEY_MS = OWNER_KEY_DAYS * 24 * 60 * 60 * 1000;
const PREFIX = 'rp_owner_';
/** How many keys one request is read for: a browser holds one per report it sent. */
const MAX_KEYS_READ = 12;

export const ownerCookieName = (caseId) => `${PREFIX}${caseId}`;
/**
 * A second cookie, set only by the request that makes the report: this browser made it. The owner's link sets the
 * key and never this, so a link someone was sent cannot make their browser count as having a search of its own
 * open (which would stop them reporting their own pet).
 */
const MADE = 'rp_made_';
export const madeCookieName = (caseId) => `${MADE}${caseId}`;

export function hashOwnerKey(key) {
  return crypto.createHash('sha256').update(String(key)).digest('hex');
}

/** A new key, and the hash that is kept. The key itself is never stored. */
export function mintOwnerKey() {
  const key = crypto.randomBytes(32).toString('base64url');
  return { key, hash: hashOwnerKey(key) };
}

/** Whether a key is the one a hash was made from, compared in constant time. */
export function keyMatches(key, hash) {
  if (typeof key !== 'string' || key.length < 20 || key.length > 200 || typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return false;
  const a = Buffer.from(hashOwnerKey(key), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** What links are signed with: the site's own secret, which is never sent anywhere. Without one, no link is made or taken. */
function linkSecret() {
  const secret = process.env.NEXTAUTH_SECRET || '';
  return secret.length >= 16 ? secret : '';
}

function linkSignature(secret, caseId, exp) {
  return crypto.createHmac('sha256', secret).update(`owner-link.v1|${caseId}|${exp}`).digest('base64url');
}

/**
 * The owner's link for a later email about one search: `l1.<when it ends,
 * in seconds>.<signature>`, or null where the site has no secret to sign
 * with. Nothing is stored for it. It opens that one search as its owner
 * until its date (GET /api/mission/[missionId]/own?t=...).
 */
export function mintOwnerLink(caseId, now = Date.now()) {
  const secret = linkSecret();
  if (!caseId || !secret) return null;
  const exp = Math.floor(now / 1000) + OWNER_LINK_DAYS * DAY_SECONDS;
  return `${LINK_PREFIX}${exp}.${linkSignature(secret, String(caseId), exp)}`;
}

/** When a link ends, as a time in milliseconds, or 0 for anything that is not shaped like one. */
function linkEnds(token) {
  if (typeof token !== 'string' || token.length > 120 || !token.startsWith(LINK_PREFIX)) return 0;
  const parts = token.slice(LINK_PREFIX.length).split('.');
  if (parts.length !== 2 || !/^\d{9,11}$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) return 0;
  return Number(parts[0]) * 1000;
}

/**
 * Whether a link is this site's own for this case and still good: signed
 * with the site's secret, compared in constant time, not past its date,
 * and not dated further ahead than a link is ever made for.
 */
export function linkMatches(token, caseId, now = Date.now()) {
  const secret = linkSecret();
  const ends = linkEnds(token);
  if (!secret || !caseId || !ends || ends <= now || ends > now + (OWNER_LINK_DAYS * DAY_SECONDS + 300) * 1000) return false;
  const [exp, signature] = token.slice(LINK_PREFIX.length).split('.');
  const a = Buffer.from(signature, 'base64url');
  const b = Buffer.from(linkSignature(secret, String(caseId), Number(exp)), 'base64url');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Whether a key minted at `mintedAt` is still good. */
export function keyIsFresh(mintedAt, now = Date.now()) {
  if (!mintedAt) return false;
  const age = now - new Date(mintedAt).getTime();
  return age >= 0 && age < OWNER_KEY_MS;
}

/** A request's cookies as a Map. Works on a Request or a NextRequest. */
export function cookiesOf(request) {
  const out = new Map();
  const header = request?.headers?.get?.('cookie') || '';
  for (const part of header.split(';')) {
    const at = part.indexOf('=');
    if (at < 1) continue;
    const name = part.slice(0, at).trim();
    if (!name || out.has(name)) continue;
    try {
      out.set(name, decodeURIComponent(part.slice(at + 1).trim()));
    } catch {
      // A value that is not valid is nobody's key.
    }
  }
  return out;
}

/** The key this request carries for one case, or null. */
export function ownerKeyFrom(request, caseId) {
  if (!caseId) return null;
  return cookiesOf(request).get(ownerCookieName(caseId)) || null;
}

/**
 * The cookie that carries a key, or the owner's link from a later email:
 * name, value and how it is set. A key's cookie lasts as long as a key
 * does; a link's until the link ends.
 */
export function ownerCookie(caseId, key, now = Date.now()) {
  const ends = linkEnds(key);
  const maxAge = ends ? Math.max(0, Math.floor((ends - now) / 1000)) : OWNER_KEY_DAYS * DAY_SECONDS;
  return {
    name: ownerCookieName(caseId),
    value: key,
    options: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge },
  };
}

/** The cookie that says this browser made the report: set beside the key when the report is made, and by nothing else. */
export function madeCookie(caseId) {
  return { name: madeCookieName(caseId), value: '1', options: ownerCookie(caseId, '').options };
}

/**
 * Whether what a browser carries for a case row ({ id, ownerKeyHash,
 * ownerKeyAt }) makes it the owner: the report's key while it is good, or
 * the owner's link from a later email until its date.
 */
function carriesOwner(carried, pet, now) {
  if (!pet?.id || !carried) return false;
  if (pet.ownerKeyHash && keyIsFresh(pet.ownerKeyAt, now) && keyMatches(carried, pet.ownerKeyHash)) return true;
  return linkMatches(carried, pet.id, now);
}

/** Whether this request holds the good key for a case row ({ id, ownerKeyHash, ownerKeyAt }), or its owner's link. */
export function holdsOwnerKey(request, pet, now = Date.now()) {
  if (!pet?.id) return false;
  return carriesOwner(ownerKeyFrom(request, pet.id), pet, now);
}

/**
 * The owner of a case, where the request holds its key: { userId } (the
 * account the report was filed to), or null. For the routes that ask for a
 * session and act for the owner: with the key, the owner is who is asking.
 */
export async function ownerByKey(request, caseId, now = Date.now()) {
  // Nothing is looked up for a request that carries no key for this case.
  if (!ownerKeyFrom(request, caseId)) return null;
  const pet = await prisma.case.findUnique({ where: { id: String(caseId) }, select: { id: true, reporterId: true, ownerKeyHash: true, ownerKeyAt: true } }).catch(() => null);
  if (!pet || !pet.reporterId || !holdsOwnerKey(request, pet, now)) return null;
  return { userId: pet.reporterId };
}

/**
 * The cases this browser holds a good key for: [{ id, caseNumber, petName,
 * status, reportType, expiresAt, createdAt, lastSeenAt, resolution,
 * lastSeenLatitude, lastSeenLongitude }]. It is how the site knows a browser
 * already has a search open, without asking who is using it. With
 * `madeHere`, only the ones this browser itself reported (see MADE).
 */
export async function casesHeldBy(request, { madeHere = false, now = Date.now() } = {}) {
  const jar = cookiesOf(request);
  const held = [...jar.entries()].filter(([name]) => name.startsWith(PREFIX) && (!madeHere || jar.get(madeCookieName(name.slice(PREFIX.length))) === '1')).slice(0, MAX_KEYS_READ);
  if (!held.length) return [];
  const keyOf = new Map(held.map(([name, value]) => [name.slice(PREFIX.length), value]));
  const rows = await prisma.case
    .findMany({
      where: { id: { in: [...keyOf.keys()] } },
      select: { id: true, caseNumber: true, petName: true, status: true, resolution: true, reportType: true, expiresAt: true, createdAt: true, lastSeenAt: true, lastSeenLatitude: true, lastSeenLongitude: true, ownerKeyHash: true, ownerKeyAt: true },
    })
    .catch(() => []);
  return (rows || [])
    .filter((row) => carriesOwner(keyOf.get(row.id), row, now))
    .map(({ id, caseNumber, petName, status, resolution, reportType, expiresAt, createdAt, lastSeenAt, lastSeenLatitude, lastSeenLongitude }) => ({
      id,
      caseNumber,
      petName,
      status,
      reportType,
      expiresAt: expiresAt || null,
      createdAt,
      lastSeenAt,
      // What says where the search is run (app/lib/searchHome.js): a link back to it opens that place.
      resolution: resolution || null,
      lastSeenLatitude,
      lastSeenLongitude,
    }));
}

/**
 * The lost-pet searches this browser itself reported and that are still open: what the one-search limit for
 * someone not signed in counts (app/api/reports/create/route.js). A closed search, or one past its date that was
 * never closed, does not count. The report form asks before its first question (GET /api/owner/open-search), so
 * a guest who already has one is told then, not after twelve screens. The same answer, newest first, is the
 * strip under the top bar that takes the guest back to their search on every page.
 */
export async function openSearchesMadeHere(request, now = Date.now()) {
  const held = await casesHeldBy(request, { madeHere: true, now });
  // Newest first: the strip under the top bar (app/components/OwnerSearchStrip.js) names one search, the latest.
  const made = (c) => new Date(c.createdAt || 0).getTime() || 0;
  return held
    .filter((c) => c.reportType === 'LOST' && isCaseOpen(c.status) && !(c.expiresAt && new Date(c.expiresAt).getTime() < now))
    .sort((a, b) => made(b) - made(a));
}
