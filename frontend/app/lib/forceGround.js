/**
 * The ground of a Rescue Force's open searches, for the map on its page:
 * each lost pet's circle and areas, how lately each area was searched,
 * which are taken and since when, and the latest sighting.
 *
 * Read only. The force's page is public and is opened by people who are
 * not searching, so nothing here makes a search's areas (ensureZones) or
 * ends a visit the clock has run out on (sweepStaleVisits): a search
 * nobody has opened yet is drawn without areas, and a visit the site would
 * have stopped counting is left out by the same rule the sweep uses.
 *
 * What the site knows about a person is that they took an area, and when.
 * It does not know where they are (founder, 2026-12-26: "Don't say they
 * are there now FYI unless we are literally tracking its gps"). So an area
 * is `taken` with a time, and nothing here puts a person on the map.
 *
 * The green is the search screen's own: `searchStrength`
 * (app/mission-control/lib/ground.js), which fades to nothing over a day.
 * It is sent for shading and never shown as a number.
 */

import prisma from '@/app/lib/prisma';
import { RING, heldFor, rankAreas, needsSearch } from '@/app/lib/searchCircle';
import { areaLine } from '@/app/lib/areaSearch';
import { zoneForBoard, circleSightings, freshOf } from '@/app/lib/searchZones';
import { searchStrength, FADE_HOURS } from '@/app/mission-control/lib/ground';
import { freshAreas, searchedLately, FRESH_HOURS } from '@/app/lib/trail';

/** How many searches the map draws ground for: the newest. The rest keep their pins. */
export const GROUND_SEARCHES_MAX = 12;

const ZONE_FIELDS = {
  id: true,
  caseId: true,
  key: true,
  name: true,
  ring: true,
  centerLatitude: true,
  centerLongitude: true,
  fromMeters: true,
  toMeters: true,
  bearingFrom: true,
  bearingTo: true,
  heartLatitude: true,
  heartLongitude: true,
  minutes: true,
  sightingId: true,
  priority: true,
  searchCount: true,
  searchedAt: true,
  searchedById: true,
  searchedByName: true,
  againAt: true,
};

const iso = (at) => (at ? new Date(at).toISOString() : null);
// Stands for the owner where the board asks who the owner is. Never an account's id, and never sent anywhere.
const THE_OWNER = 'the-owner';
const round = (n) => Math.round(n * 100) / 100;

/** A visit that still counts as someone having the area: started, not ended, and inside the time the site holds it. */
export function stillHeld(visit, minutes, now = Date.now()) {
  if (!visit?.startedAt || visit.endedAt) return false;
  return now - new Date(visit.startedAt).getTime() <= heldFor(minutes) * 60 * 1000;
}

/**
 * One area as the force's map draws it: its shape, how strongly it counts
 * as searched right now, and whether someone has taken it. Names go only
 * where `withNames` says (a member of the force).
 */
function areaForMap(board, row, { withNames, now }) {
  const taken = board.status === 'IN_PROGRESS';
  return {
    key: row.key,
    name: row.name,
    ring: row.ring,
    from: row.fromMeters,
    to: row.toMeters,
    a: row.bearingFrom,
    b: row.bearingTo,
    // The circle round a sighting has its own centre; the rest share the search's.
    ...(row.ring === RING.SEEN ? { center: { lat: row.centerLatitude, lng: row.centerLongitude } } : {}),
    strength: round(searchStrength(board, now)),
    fresh: searchedLately(board, now),
    searchedAt: iso(board.history?.[0]?.at || row.searchedAt),
    taken,
    since: taken ? iso(board.claimedAt) : null,
    ...(withNames && taken ? { who: (board.who || []).map((w) => w.name).filter(Boolean) } : {}),
  };
}

/**
 * The ground of these lost pets' searches, in the order given.
 * `pets`: [{ id, caseNumber, name, lat, lng }] (a case's id is its pet's).
 *
 * { searches: [{ caseId, caseNumber, center, started, areas, seen, taken, searched, fresh, total, quiet, next }],
 *   goal: { fresh, total } }
 *
 * `quiet` is the names of the search's own areas that nobody has searched
 * in the last twelve hours and nobody has taken, as a sentence takes them.
 * `next` is the area the search would give the next person, by the search's
 * own order (app/lib/searchCircle.js, rankAreas): { key, name, ring, seen,
 * line, needs, urgent }, or null for a search with no area to give. The
 * force's page names it on its main button and in "Where to search next",
 * so it says the area the pet's page then opens.
 */
export async function readForceGround(pets = [], { withNames = false, now = Date.now() } = {}) {
  const drawn = pets.filter((p) => p && p.lat != null && p.lng != null).slice(0, GROUND_SEARCHES_MAX);
  const ids = drawn.map((p) => p.id);
  if (!ids.length) return { searches: [], goal: { fresh: 0, total: 0 } };

  const [rows, finished, grids, sightings] = await Promise.all([
    prisma.searchZone.findMany({
      where: { caseId: { in: ids } },
      select: {
        ...ZONE_FIELDS,
        visits: {
          where: { endedAt: null, startedAt: { not: null } },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: { id: true, searcherId: true, searcherName: true, startedAt: true, endedAt: true, askedAt: true },
        },
      },
    }),
    // Every search of the last day: older ones have faded to nothing and draw nothing.
    prisma.searchZoneVisit.findMany({
      where: { caseId: { in: ids }, outcome: { in: ['SEARCHED', 'MARKED'] }, endedAt: { not: null, gte: new Date(now - FADE_HOURS * 60 * 60 * 1000) } },
      orderBy: { endedAt: 'desc' },
      take: 600,
      select: { zoneId: true, searcherId: true, searcherName: true, startedAt: true, endedAt: true, outcome: true, covered: true },
    }),
    prisma.searchGrid.findMany({ where: { caseId: { in: ids } }, select: { caseId: true, widenedAt: true } }),
    prisma.caseSighting.findMany({
      where: { missionId: { in: ids }, OR: [{ witnessState: null }, { witnessState: { not: 'NOT_THE_PET' } }] },
      orderBy: { sightedAt: 'desc' },
      take: 120,
      select: { id: true, missionId: true, latitude: true, longitude: true, sightedAt: true, address: true, ownerGoingAt: true },
    }),
  ]);

  const history = new Map();
  for (const visit of finished || []) {
    const list = history.get(visit.zoneId) || [];
    list.push(visit);
    history.set(visit.zoneId, list);
  }
  const widened = new Set((grids || []).filter((g) => g.widenedAt).map((g) => g.caseId));
  const rowsByCase = new Map();
  for (const row of rows || []) {
    const list = rowsByCase.get(row.caseId) || [];
    list.push(row);
    rowsByCase.set(row.caseId, list);
  }
  // Every sighting the read gave, by pet, newest first. One with no place is on no map, and still counts
  // towards the newest the search follows (`freshOf` drops it after taking the newest, as the board's read does).
  const seenByCase = new Map();
  for (const s of sightings || []) {
    const list = seenByCase.get(s.missionId) || [];
    list.push(s);
    seenByCase.set(s.missionId, list);
  }
  const placed = (s) => typeof s.latitude === 'number' && typeof s.longitude === 'number';

  let goalFresh = 0;
  let goalTotal = 0;
  const searches = drawn.map((pet) => {
    const seenAll = seenByCase.get(pet.id) || [];
    const latest = seenAll.find(placed) || null;
    // The fresh sightings as the board takes them, by the board's own function, so each area is as urgent here
    // as on the search's own board. The reader is nobody in particular: a circle the owner has set off for has
    // its one person (`ownerId` is only ever compared with the reader, who is null here).
    const freshForBoard = freshOf(seenAll, now);
    const freshSeen = new Set(freshForBoard.map((s) => s.id));
    const own = (rowsByCase.get(pet.id) || []).map((row) => ({ ...row, visits: (row.visits || []).filter((v) => stillHeld(v, row.minutes, now)) }));
    const first = own.find((row) => row.ring !== RING.SEEN);
    const center = first ? { lat: first.centerLatitude, lng: first.centerLongitude } : { lat: pet.lat, lng: pet.lng };
    // The circles the board has, by the board's own rule: the newest few fresh sightings near the search. A
    // circle of any other sighting is still a row of the table, and is not ground the board gives anyone, so the
    // page must not name it on a slide (it did: "Slide to go to the sighting" of a circle the board had dropped).
    const circles = new Set(circleSightings(freshForBoard, center).map((s) => s.id));
    const shown = own
      // The outer ring is part of a search once it is widened, and a sighting's circle while the board has it or someone has it.
      .filter((row) => row.ring !== RING.OUTER || widened.has(pet.id))
      .filter((row) => row.ring !== RING.SEEN || circles.has(row.sightingId) || row.visits.length > 0);
    const ctx = { withNames, ownerId: THE_OWNER, caseId: pet.id, name: pet.name, sightings: freshForBoard, origin: center, now, history };
    const boards = shown.map((row) => [zoneForBoard(row, ctx), row]);
    const up = rankAreas(boards.map(([board]) => board))[0] || null;
    const areas = boards.map(([board, row]) => areaForMap(board, row, { withNames, now }));
    const counted = freshAreas(boards.map(([board]) => board), now);
    goalFresh += counted.fresh;
    goalTotal += counted.total;
    return {
      caseId: pet.id,
      caseNumber: pet.caseNumber,
      center,
      started: own.length > 0,
      areas,
      seen: latest ? { at: iso(latest.sightedAt), lat: latest.latitude, lng: latest.longitude, address: latest.address || null, fresh: freshSeen.has(latest.id) } : null,
      taken: areas.filter((a) => a.taken).length,
      // `searched`: areas of the search's own that someone searched in the last twelve hours. `fresh` adds the
      // ones taken now, which is what the shared goal counts (app/lib/trail.js).
      searched: areas.filter((a) => a.ring !== RING.SEEN && a.fresh).length,
      fresh: counted.fresh,
      total: counted.total,
      quiet: areas.filter((a) => a.ring !== RING.SEEN && !a.taken && !a.fresh).map((a) => a.name),
      next: up
        ? {
            key: up.key,
            name: up.name,
            ring: up.ring,
            seen: up.ring === RING.SEEN,
            // How it stands, as the area's own card says it: "Not searched yet", "Last searched 8 hours ago".
            line: areaLine(up, now),
            needs: needsSearch(up) && !(up.on > 0),
            urgent: up.priority || 0,
            searchedAt: iso(up.searchedAt),
            // For the circle round a sighting: when that sighting was, which is not always the pet's latest.
            seenAt: iso(up.sightingAt),
          }
        : null,
    };
  });

  return { searches, goal: { fresh: goalFresh, total: goalTotal } };
}

export { FRESH_HOURS };
