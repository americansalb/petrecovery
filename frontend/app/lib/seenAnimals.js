/**
 * "Seen" posts: an animal someone saw and does not have (app/lib/seenWords.js
 * has the why and the words). What is kept, who is told, and what anyone is
 * given.
 *
 * Nothing of the person who posts is asked for or shown. They are known by
 * their browser: a random key in a cookie no script can read, whose hash is
 * kept, so they can take the post down or say which lost pet it is.
 *
 * People post from their own porch. So the public is given the street and a
 * point rounded to about a block (`publicPoint`), and the exact spot goes
 * only to the owner of the pet it turns out to be, as a sighting does.
 */
import prisma from '@/app/lib/prisma';
import { keyMatches, mintOwnerKey, cookiesOf } from '@/app/lib/ownerKey';
import { placeOnly } from '@/app/lib/placeLabel';
import { calculateColorSimilarity, calculateDistance } from '@/app/lib/matching';
import { forcesCovering } from '@/app/lib/forceCoverage';
import { areaCovers } from '@/app/lib/maps/forceArea';
import { wakeForces, WAKE_KINDS } from '@/app/lib/wake';
import { isPushConfigured, sendPushToUser } from '@/app/lib/push';
import { distanceWords, unitsForZone } from '@/app/lib/searchCircle';
import { zoneFor } from '@/app/lib/caseZone';
import { known, timeAgo } from '@/app/lib/caseLabels';
import { COLORS, KINDS, MAX_COLORS, SEEN_DAYS, SEEN_MAX_MINUTES, colorList, kindWord, seenTitle, seenWhen } from '@/app/lib/seenWords';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MILE_M = 1609.344;
const OPEN_CASE = ['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED'];
/** Lost pets offered to whoever posts: this near, lost this lately, this many. */
const OFFER_MILES = 10;
const OFFER_DAYS = 365;
const OFFERED = 3;
/** Owners told without anyone saying it is their pet: nearer, a like color, and only a few. */
const TELL_MILES = { CAT: 3, DOG: 8, OTHER: 5 };
const LIKE_COLOR = 0.5;
const SOME_COLOR = 0.2;
const UNSAID_COLOR = 0.25;
/** What an owner may have called the same coat: a golden dog across the street is tan to whoever saw it. */
const ALSO = { Tan: 'tan golden', Orange: 'orange ginger', Brown: 'brown chocolate', Gray: 'gray silver' };
const alikeWords = (colors) => colorList(colors).map((c) => ALSO[c] || c).join(' ');
const OWNERS_TOLD = 5;
/** Posts in one neighborhood in an hour: past the first, nobody is alerted; past the second, none is taken. */
const QUIET_PAST = 12;
const REFUSE_PAST = 40;
/** The same place a few minutes later is the same sight: its time moves up. */
const SAME_MS = 10 * 60 * 1000;
const SAME_M = 100;

export const seenCookieName = (id) => `rp_seen_${id}`;
export const seenCookie = (id, key) => ({
  name: seenCookieName(id),
  value: key,
  options: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 30 * 24 * 60 * 60 },
});

/** Whether this request is from whoever posted it: their browser's key, or the account they posted from. */
export function isPoster(request, animal, userId = null) {
  if (!animal) return false;
  if (userId && animal.postedById && userId === animal.postedById) return true;
  return keyMatches(cookiesOf(request).get(seenCookieName(animal.id)) || '', animal.posterKeyHash || '');
}

/** Three decimals of a degree: about a hundred meters. */
export const publicPoint = (lat, lng) => ({ lat: Math.round(lat * 1000) / 1000, lng: Math.round(lng * 1000) / 1000 });

/** A photo the site's own upload made, or null. Any other address is somebody else's server. */
export function ownPhoto(url) {
  const text = typeof url === 'string' ? url.trim() : '';
  if (!text || text.length > 500) return null;
  if (process.env.NODE_ENV !== 'production' && /^\/[a-z0-9]/i.test(text)) return text;
  const cdn = process.env.BUNNY_CDN_URL || '';
  if (!cdn) return null;
  try {
    const host = new URL(cdn.startsWith('http') ? cdn : `https://${cdn}`).host;
    const got = new URL(text);
    return got.protocol === 'https:' && got.host === host ? got.toString() : null;
  } catch {
    return null;
  }
}

/** The street of an address, never its house number. A map lookup writes the number as a part of its own: "6409, Grassmere Lane, ...". */
export const streetOf = (address) => placeOnly(String(address || '').slice(0, 300).replace(/^\s*\d+[a-z]?\s*,\s*/i, '')).slice(0, 80);

/** Where and when, checked: { value } or { error } in words the form shows. */
export function checkSight(body = {}, now = Date.now()) {
  const lat = body.lat == null ? NaN : Number(body.lat);
  const lng = body.lng == null ? NaN : Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { error: 'Mark where you saw it on the map.' };
  const minutes = Math.max(0, Math.min(SEEN_MAX_MINUTES, Math.round(Number(body.minutesAgo) || 0)));
  return { value: { lat, lng, place: streetOf(typeof body.address === 'string' ? body.address : ''), at: new Date(now - minutes * 60000), minutes } };
}

/** A whole post, checked. */
export function checkSeen(body = {}, now = Date.now()) {
  const kind = KINDS.find((k) => k.id === String(body.species || '').toUpperCase());
  if (!kind) return { error: 'Say what kind of animal it is.' };
  const sight = checkSight(body, now);
  if (sight.error) return sight;
  const colors = COLORS.map((c) => c.id).filter((c) => colorList(body.colors).includes(c)).slice(0, MAX_COLORS);
  return { value: { ...sight.value, species: kind.id, colors: colors.join(', '), photo: ownPhoto(body.photoUrl) } };
}

const near = (point, miles) => {
  const lat = miles / 69;
  const lng = miles / (69 * Math.max(0.2, Math.cos((point.lat * Math.PI) / 180)));
  return { latitude: { gte: point.lat - lat, lte: point.lat + lat }, longitude: { gte: point.lng - lng, lte: point.lng + lng } };
};

/**
 * Lost pets it could be, likeliest first: the same kind, lost before it was
 * seen, by how near, how alike the color and how lately. Pure. Each comes
 * with `miles` and `color` (0 to 1). It is a guess to look at a photo by,
 * and no number of it is shown.
 */
export function rankLost(animal, cases = []) {
  const seenAt = new Date(animal.at || animal.lastSeenAt).getTime();
  const lat = animal.lat ?? animal.latitude;
  const lng = animal.lng ?? animal.longitude;
  const bothSaid = (c) => Boolean(animal.colors && known(c.petColor));
  return cases
    .map((c) => {
      const lostAt = new Date(c.lastSeenAt || c.createdAt).getTime();
      return {
        pet: c,
        miles: calculateDistance(lat, lng, c.lastSeenLatitude, c.lastSeenLongitude),
        // Two colors that are both given and nothing alike are two animals. One that is not given says nothing.
        color: bothSaid(c) ? calculateColorSimilarity(alikeWords(animal.colors), c.petColor) : UNSAID_COLOR,
        days: (seenAt - lostAt) / DAY_MS,
      };
    })
    .filter((m) => m.days >= -0.05 && m.days <= OFFER_DAYS && m.miles <= OFFER_MILES && m.color >= SOME_COLOR)
    .map((m) => ({ ...m, rank: m.color + 0.7 * (1 - m.miles / OFFER_MILES) + 0.3 * (1 - Math.max(0, m.days) / OFFER_DAYS) }))
    .sort((a, b) => b.rank - a.rank);
}

/** Lost pets near a point, as rankLost reads them. */
async function lostNear(point, species) {
  const box = near(point, OFFER_MILES);
  return prisma.case.findMany({
    where: { reportType: 'LOST', status: { in: OPEN_CASE }, petSpecies: species === 'OTHER' ? { notIn: ['CAT', 'DOG'] } : species, lastSeenLatitude: box.latitude, lastSeenLongitude: box.longitude },
    select: { id: true, caseNumber: true, reporterId: true, petName: true, petColor: true, petPhotoUrl: true, lastSeenAddress: true, lastSeenLatitude: true, lastSeenLongitude: true, lastSeenAt: true, createdAt: true },
    orderBy: { lastSeenAt: 'desc' },
    take: 200,
  });
}

const milesWords = (miles, zone) => distanceWords(miles * MILE_M, unitsForZone(zone));

/** A lost pet as the "Is it this one?" card shows it: what its own page shows anyone. */
function offer(match) {
  const c = match.pet;
  const zone = zoneFor(c);
  return {
    caseNumber: c.caseNumber,
    name: known(c.petName) || `Lost ${kindWord(c.petSpecies)}`,
    photo: c.petPhotoUrl || null,
    color: known(c.petColor) || '',
    lost: timeAgo(c.lastSeenAt || c.createdAt),
    away: milesWords(match.miles, zone),
  };
}

/** What anyone is given of a post. `sights` newest first. */
export function publicSeen(row, { sights = null } = {}) {
  const at = publicPoint(row.latitude, row.longitude);
  return {
    id: row.id,
    title: seenTitle(row),
    species: row.species,
    colors: row.colors,
    photo: row.photoUrl || null,
    place: row.place || '',
    lat: at.lat,
    lng: at.lng,
    lastSeenAt: new Date(row.lastSeenAt).toISOString(),
    endsAt: new Date(row.endsAt).toISOString(),
    ...(sights ? { sights: sights.map((s) => ({ id: s.id, at: new Date(s.seenAt).toISOString(), place: s.place || '', ...publicPoint(s.latitude, s.longitude) })) } : {}),
  };
}

/** The same as a pet of the force's map and list ("status: seen"), with its own page as `url`. */
export function seenAsPet(row) {
  const a = publicSeen(row);
  return { id: `seen-${a.id}`, name: a.title, species: a.species, status: 'seen', when: seenWhen(a.lastSeenAt), near: a.place ? `Near ${a.place}` : '', photo: a.photo, lat: a.lat, lng: a.lng, needs: 0, url: `/seen/${a.id}` };
}

/** Posts on the map now inside a force's area, newest first. `force`: { area, lat, lng, radiusMiles }. */
export async function seenInForce(force, { now = new Date(), take = 30 } = {}) {
  if (force?.lat == null || force?.lng == null) return [];
  // An area drawn from a town's outline can reach past the radius: the box is generous and the outline decides.
  const box = near({ lat: force.lat, lng: force.lng }, Math.max(15, (force.radiusMiles || 5) * 2));
  const rows = await prisma.seenAnimal.findMany({ where: { status: 'ACTIVE', endsAt: { gt: now }, ...box }, orderBy: { lastSeenAt: 'desc' }, take: 200 });
  return rows.filter((r) => areaCovers(force, { lat: r.latitude, lng: r.longitude })).slice(0, take);
}

/**
 * Keeps a post and tells the people who can use it: the members of the
 * forces whose area it is in (the bell; on duty, their phone), and the
 * owners of lost pets like it nearby. `value` is checkSeen's. Returns
 * { id, key, matches, told } or { error: 'TOO_MANY' }.
 */
export async function createSeen(value, { userId = null, now = new Date() } = {}) {
  const lately = await prisma.seenAnimal.count({ where: { createdAt: { gte: new Date(now.getTime() - HOUR_MS) }, ...near(value, 10) } });
  if (lately >= REFUSE_PAST) return { error: 'TOO_MANY' };
  const { key, hash } = mintOwnerKey();
  const row = await prisma.seenAnimal.create({
    data: {
      species: value.species,
      colors: value.colors,
      photoUrl: value.photo,
      latitude: value.lat,
      longitude: value.lng,
      place: value.place,
      lastSeenAt: value.at,
      endsAt: new Date(value.at.getTime() + SEEN_DAYS * DAY_MS),
      posterKeyHash: hash,
      postedById: userId,
      sights: { create: { latitude: value.lat, longitude: value.lng, place: value.place, seenAt: value.at } },
    },
  });
  const ranked = rankLost(value, await lostNear(value, value.species).catch(() => []));
  const told = lately >= QUIET_PAST ? { members: 0, forces: [], owners: 0 } : await tell(row, ranked, { userId, now });
  // A pet of the poster's own is not offered to them as someone else's: they would be sending it to themself.
  const matches = ranked.filter((m) => !userId || m.pet.reporterId !== userId).slice(0, OFFERED).map(offer);
  return { id: row.id, key, matches, told };
}

async function tell(row, ranked, { userId, now }) {
  const told = { members: 0, forces: [], owners: 0 };
  const title = `${seenTitle(row)} seen${row.place ? ` near ${row.place}` : ''}`;
  const url = `/seen/${row.id}`;
  const data = { seenId: row.id };
  const like = ranked.filter((m) => m.color >= LIKE_COLOR && m.miles <= (TELL_MILES[row.species] || TELL_MILES.OTHER) && m.pet.reporterId && m.pet.reporterId !== userId);
  const owners = [...new Map(like.map((m) => [m.pet.reporterId, m])).values()].slice(0, OWNERS_TOLD);
  for (const m of owners) {
    const name = known(m.pet.petName) || `your ${kindWord(row.species)}`;
    const body = `It was not caught. Open it and see whether it is ${name}.`;
    try {
      await prisma.notification.create({ data: { userId: m.pet.reporterId, type: 'SIGHTING', title, message: body, actionUrl: url, data: JSON.stringify({ ...data, caseId: m.pet.id }) } });
      told.owners += 1;
      if (isPushConfigured()) sendPushToUser(prisma, m.pet.reporterId, { title, body, url }).catch(() => {});
    } catch (error) {
      console.error('[seen] owner not told:', error?.message);
    }
  }
  try {
    const forces = (await forcesCovering({ lat: row.latitude, lng: row.longitude })).filter((f) => f.covers && f.isAcceptingCases !== false);
    if (forces.length) {
      const woke = await wakeForces({
        forceIds: forces.map((f) => f.id),
        exceptUserId: userId,
        exceptUserIds: owners.map((m) => m.pet.reporterId),
        kind: WAKE_KINDS.SEEN,
        title,
        body: 'It was not caught. If you see it too, add where.',
        url,
        data,
        now,
      });
      told.members = woke.bell;
      if (woke.bell) told.forces = forces.map((f) => f.name);
    }
  } catch (error) {
    console.error('[seen] forces not told:', error?.message);
  }
  return told;
}

const SELECT_SIGHTS = { sights: { orderBy: { seenAt: 'desc' }, take: 30 } };

/** A post that has not been taken down, on the map or off it, with its sights. */
export async function readSeen(id) {
  if (typeof id !== 'string' || !/^[a-z0-9]{10,40}$/i.test(id)) return null;
  const row = await prisma.seenAnimal.findUnique({ where: { id }, include: SELECT_SIGHTS });
  return row && row.status === 'ACTIVE' ? row : null;
}

/** Someone saw it too. It stays on the map from that time. */
export async function addSight(row, value) {
  const newest = row.sights?.[0];
  const same = newest && Math.abs(value.at - new Date(newest.seenAt)) <= SAME_MS && calculateDistance(newest.latitude, newest.longitude, value.lat, value.lng) * MILE_M <= SAME_M;
  if (same) await prisma.seenAnimalSight.update({ where: { id: newest.id }, data: { seenAt: new Date(Math.max(value.at, new Date(newest.seenAt))) } });
  else await prisma.seenAnimalSight.create({ data: { animalId: row.id, latitude: value.lat, longitude: value.lng, place: value.place, seenAt: value.at } });
  // Seen earlier than the last time anyone saw it: kept in the list, and the pin stays where it is.
  if (value.at >= new Date(row.lastSeenAt)) {
    await prisma.seenAnimal.update({
      where: { id: row.id },
      data: { latitude: value.lat, longitude: value.lng, place: value.place || (same ? row.place : ''), lastSeenAt: value.at, endsAt: new Date(value.at.getTime() + SEEN_DAYS * DAY_MS) },
    });
  }
}

/** The post is taken down by whoever posted it, or an admin. The row is kept, off every page. */
export const removeSeen = (id) => prisma.seenAnimal.update({ where: { id }, data: { status: 'REMOVED' } });

/** The lost pet it was said to be. */
export const linkSeen = (id, caseId) => prisma.seenAnimal.update({ where: { id }, data: { caseId } });

