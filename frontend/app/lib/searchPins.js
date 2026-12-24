/**
 * Where flyers are up and which homes were asked, one mark to a place
 * (SearchPin).
 *
 * Founder, 2026-12-24: "should we not see where the flyers have been
 * posted?" Until then "Put up flyers" ended with a press on "Done" and a
 * line of text, so nobody could see which corners had one: two people
 * put flyers on the same pole and a whole side had none.
 *
 * Whoever put them up clicks the map at each place. Everyone with the
 * pet's link sees the marks, because the next person with flyers needs to
 * know where they are not. Who put one up goes only where names go (the
 * owner and the forces looking, app/lib/searcher.js). A mark on a home
 * says somebody asked near there and nothing about who lives there.
 *
 * `flyerGap` (app/lib/searchMarks.js) is what the marks are for: the side of the ground round
 * where the pet was last seen that has the fewest flyers, which the
 * owner's and the helper's step then names (app/lib/searchSteps.js).
 *
 * This file reads and writes the rows. What a screen works out from them is
 * app/lib/searchMarks.js, which reads no database.
 */
import prisma from '@/app/lib/prisma';
import { distanceMeters } from '@/app/lib/searchGrid';
import { firstWord } from '@/app/lib/searchText';
import { SIGHTING_MAX_KM } from '@/app/lib/sightingLimits';

export const PIN_KINDS = ['FLYERS', 'DOORS'];
/** How many places one press can save, and how many marks of all kinds one search holds. */
export const PINS_AT_ONCE = 60;
export const PINS_MOST = 1500;

const number = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** The places sent, checked: [{ lat, lng }], or null where any of them is not a place on the map near this search. */
export function placesFrom(list, center) {
  if (!Array.isArray(list) || !list.length || list.length > PINS_AT_ONCE) return null;
  const out = [];
  for (const one of list) {
    const lat = number(one?.lat);
    const lng = number(one?.lng);
    if (lat == null || lng == null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    if (center && distanceMeters(center, { lat, lng }) > SIGHTING_MAX_KM * 1000) return null;
    out.push({ lat, lng });
  }
  return out;
}

/** The marks of a search, newest first. `by` is sent to whoever may see names, `mine` marks the reader's own. */
export async function readPins(caseId, { withNames = false, viewer = null } = {}) {
  const rows = await prisma.searchPin.findMany({
    where: { caseId, removedAt: null },
    orderBy: { putAt: 'desc' },
    take: PINS_MOST,
    select: { id: true, kind: true, latitude: true, longitude: true, putAt: true, byId: true, byName: true },
  });
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    lat: r.latitude,
    lng: r.longitude,
    at: r.putAt,
    ...(viewer && r.byId === viewer ? { mine: true } : {}),
    ...(withNames ? { by: r.byName || null } : {}),
  }));
}

/** Put marks on the map. Resolves to { added } or { error: 'BAD_KIND' | 'BAD_PLACES' | 'TOO_MANY' }. */
export async function addPins({ caseId, kind, places, center = null, searcher = null, name = '', now = Date.now() }) {
  if (!PIN_KINDS.includes(kind)) return { error: 'BAD_KIND' };
  const checked = placesFrom(places, center);
  if (!checked) return { error: 'BAD_PLACES' };
  const held = await prisma.searchPin.count({ where: { caseId, removedAt: null } });
  if (held + checked.length > PINS_MOST) return { error: 'TOO_MANY' };
  const byName = searcher?.firstName || firstWord(name) || null;
  const putAt = new Date(now);
  await prisma.searchPin.createMany({ data: checked.map((p) => ({ caseId, kind, latitude: p.lat, longitude: p.lng, putAt, byId: searcher?.id || null, byName })) });
  return { added: checked.length };
}

/** Take a mark off the map: the person who put it there, or whoever runs the search. The row is kept. */
export async function removePin({ caseId, id, searcher, now = Date.now() }) {
  if (!searcher) return { error: 'NOT_ALLOWED' };
  const row = await prisma.searchPin.findFirst({ where: { id: String(id || ''), caseId, removedAt: null }, select: { id: true, byId: true } });
  if (!row) return { error: 'NOT_FOUND' };
  if (!searcher.leads && row.byId !== searcher.id) return { error: 'NOT_ALLOWED' };
  await prisma.searchPin.update({ where: { id: row.id }, data: { removedAt: new Date(now) } });
  return { removed: row.id };
}
