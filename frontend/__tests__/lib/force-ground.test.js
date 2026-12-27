/**
 * The ground a Rescue Force's page draws under its pets
 * (app/lib/forceGround.js), and the rules it is read by.
 *
 * - It only reads. The page is public; opening it must not make a search's
 *   areas or end anybody's visit.
 * - What it knows about a person is that they took an area and when. It
 *   does not know where they are (founder, 2026-12-26: "Don't say they are
 *   there now FYI unless we are literally tracking its gps"), so an area
 *   is `taken` with a time and nothing has a place for a person.
 * - A first name goes to a member of the force and to nobody else.
 * - The green is the search screen's own and fades to nothing in a day
 *   (CLAUDE.md, "Searched is a record, and it fades").
 */

jest.mock('@/app/lib/prisma', () => {
  const model = () => ({
    findMany: jest.fn(async () => []),
    findFirst: jest.fn(async () => null),
    findUnique: jest.fn(async () => null),
    create: jest.fn(),
    createMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  });
  return { __esModule: true, default: { searchZone: model(), searchZoneVisit: model(), searchGrid: model(), caseSighting: model(), case: model() } };
});
jest.mock('@/app/lib/searchBoard', () => ({ __esModule: true, ensureGrid: jest.fn(async () => ({ id: 'grid-1' })) }));
jest.mock('@/app/lib/push', () => ({ __esModule: true, isPushConfigured: jest.fn(() => false), sendPushToUser: jest.fn() }));

import fs from 'fs';
import path from 'path';
import prisma from '@/app/lib/prisma';
import { readForceGround, stillHeld, GROUND_SEARCHES_MAX } from '@/app/lib/forceGround';
import { CIRCLES, RING, areasOf, heartOf, heldFor } from '@/app/lib/searchCircle';

const NOW = new Date('2026-12-26T18:00:00Z').getTime();
const min = (n) => new Date(NOW - n * 60000);
const CENTER = { lat: 30.27, lng: -97.74 };
const MAX = { id: 'case-max', caseNumber: 'AUS-2026-0001', name: 'Max', lat: 30.2701, lng: -97.7402 };

/** Every area of a dog's search, the outer ring included, as rows of the table. */
function rows(caseId, { visits = {}, searchedAt = {} } = {}) {
  return areasOf(CIRCLES.DOG, { widened: true }).map((a) => {
    const heart = heartOf(a, CENTER);
    return {
      id: `${caseId}-${a.key}`,
      caseId,
      key: a.key,
      name: a.name,
      ring: a.ring,
      centerLatitude: CENTER.lat,
      centerLongitude: CENTER.lng,
      fromMeters: a.from,
      toMeters: a.to,
      bearingFrom: a.a,
      bearingTo: a.b,
      heartLatitude: heart.lat,
      heartLongitude: heart.lng,
      minutes: 40,
      sightingId: null,
      priority: 5,
      searchCount: searchedAt[a.key] ? 1 : 0,
      searchedAt: searchedAt[a.key] || null,
      searchedById: searchedAt[a.key] ? 'user-1' : null,
      searchedByName: searchedAt[a.key] ? 'Mike' : null,
      againAt: null,
      visits: visits[a.key] || [],
    };
  });
}
const open = (who, startedMinutesAgo) => ({ id: `v-${who}`, searcherId: `u-${who}`, searcherName: who, startedAt: min(startedMinutesAgo), endedAt: null, askedAt: null });
const done = (zoneId, who, startedMinutesAgo, endedMinutesAgo, covered = 'ALL') => ({ zoneId, searcherId: `u-${who}`, searcherName: who, startedAt: min(startedMinutesAgo), endedAt: min(endedMinutesAgo), outcome: 'SEARCHED', covered });
const area = (search, key) => search.areas.find((a) => a.key === key);

function given({ zones = [], finished = [], grids = [], sightings = [] } = {}) {
  prisma.searchZone.findMany.mockResolvedValue(zones);
  prisma.searchZoneVisit.findMany.mockResolvedValue(finished);
  prisma.searchGrid.findMany.mockResolvedValue(grids);
  prisma.caseSighting.findMany.mockResolvedValue(sightings);
}

beforeEach(() => jest.clearAllMocks());

describe('what the site knows about a person: they took an area, and when', () => {
  test('a taken area carries the time it was taken and, for a member, a first name', async () => {
    given({ zones: rows(MAX.id, { visits: { west: [open('Dana', 12)] } }) });
    const { searches } = await readForceGround([MAX], { withNames: true, now: NOW });
    const west = area(searches[0], 'west');
    expect(west).toMatchObject({ taken: true, since: min(12).toISOString(), who: ['Dana'] });
    expect(searches[0].taken).toBe(1);
  });

  test('someone who is not a member gets no name', async () => {
    given({ zones: rows(MAX.id, { visits: { west: [open('Dana', 12)] } }) });
    const { searches } = await readForceGround([MAX], { withNames: false, now: NOW });
    const west = area(searches[0], 'west');
    expect(west.taken).toBe(true);
    expect(west).not.toHaveProperty('who');
    expect(JSON.stringify(searches)).not.toContain('Dana');
  });

  test('nothing in the read is a place for a person', async () => {
    given({ zones: rows(MAX.id, { visits: { west: [open('Dana', 12)] } }) });
    const { searches } = await readForceGround([MAX], { withNames: true, now: NOW });
    for (const a of searches[0].areas) expect(Object.keys(a)).not.toEqual(expect.arrayContaining(['lat', 'lng', 'position', 'here']));
    // The only places are the search's own centre and a sighting's.
    expect(Object.keys(searches[0])).toEqual(expect.arrayContaining(['center', 'seen']));
  });

  test('a visit the clock has run out on is not counted as taken, and the read does not end it', async () => {
    const long = heldFor(40) + 30;
    given({ zones: rows(MAX.id, { visits: { west: [open('Dana', long)] } }) });
    const { searches } = await readForceGround([MAX], { withNames: true, now: NOW });
    expect(area(searches[0], 'west').taken).toBe(false);
    expect(searches[0].taken).toBe(0);
    expect(prisma.searchZoneVisit.updateMany).not.toHaveBeenCalled();
  });

  test('stillHeld: started, not ended, and inside the time the site holds an area', () => {
    expect(stillHeld({ startedAt: min(10), endedAt: null }, 40, NOW)).toBe(true);
    expect(stillHeld({ startedAt: min(heldFor(40) + 1), endedAt: null }, 40, NOW)).toBe(false);
    expect(stillHeld({ startedAt: min(10), endedAt: min(1) }, 40, NOW)).toBe(false);
    expect(stillHeld({ startedAt: null, endedAt: null }, 40, NOW)).toBe(false);
  });
});

describe('the green fades, and is never a number anyone is shown', () => {
  test('a search twenty minutes ago is strong, one from yesterday morning draws nothing', async () => {
    given({
      zones: rows(MAX.id, { searchedAt: { north: min(20), south: min(30 * 60) } }),
      finished: [done(`${MAX.id}-north`, 'Mike', 70, 20)],
    });
    const { searches } = await readForceGround([MAX], { now: NOW });
    const north = area(searches[0], 'north');
    const south = area(searches[0], 'south');
    expect(north.strength).toBeGreaterThan(0.5);
    expect(north.strength).toBeLessThanOrEqual(1);
    expect(north.fresh).toBe(true);
    expect(south.strength).toBe(0);
    expect(south.fresh).toBe(false);
    // Each still says when it was last searched: an age, never a bare "searched".
    expect(north.searchedAt).toBe(min(20).toISOString());
    expect(south.searchedAt).toBe(min(30 * 60).toISOString());
  });

  test('the counts: searched lately, taken, and the shared goal which counts both', async () => {
    given({
      zones: rows(MAX.id, { visits: { west: [open('Dana', 12)] }, searchedAt: { north: min(20), middle: min(95) } }),
      finished: [done(`${MAX.id}-north`, 'Mike', 70, 20), done(`${MAX.id}-middle`, 'Sarah', 130, 95, 'MOST')],
    });
    const { searches, goal } = await readForceGround([MAX], { now: NOW });
    expect(searches[0]).toMatchObject({ started: true, total: 5, searched: 2, taken: 1, fresh: 3 });
    expect(goal).toEqual({ fresh: 3, total: 5 });
    // The sides nobody has searched lately and nobody has taken, by name.
    expect(searches[0].quiet.sort()).toEqual(['East side', 'South side']);
  });
});

describe('which ground is part of a search', () => {
  test('the outer ring only once the search is widened', async () => {
    given({ zones: rows(MAX.id) });
    const narrow = await readForceGround([MAX], { now: NOW });
    expect(narrow.searches[0].areas.map((a) => a.ring)).not.toContain(RING.OUTER);
    expect(narrow.searches[0].total).toBe(5);

    given({ zones: rows(MAX.id), grids: [{ caseId: MAX.id, widenedAt: min(60) }] });
    const wide = await readForceGround([MAX], { now: NOW });
    expect(wide.searches[0].areas.filter((a) => a.ring === RING.OUTER)).toHaveLength(8);
    expect(wide.searches[0].total).toBe(13);
  });

  test('a search nobody has opened has no areas, and is drawn from where the pet was lost', async () => {
    given({});
    const { searches, goal } = await readForceGround([MAX], { now: NOW });
    expect(searches[0]).toMatchObject({ started: false, areas: [], total: 0, center: { lat: MAX.lat, lng: MAX.lng } });
    expect(goal).toEqual({ fresh: 0, total: 0 });
  });

  test('the latest sighting, fresh while the search still follows it', async () => {
    given({
      zones: rows(MAX.id),
      sightings: [
        { id: 's2', missionId: MAX.id, latitude: 30.272, longitude: -97.738, sightedAt: min(40), address: '4100 Burnet Rd, Austin, TX' },
        { id: 's1', missionId: MAX.id, latitude: 30.26, longitude: -97.75, sightedAt: min(3000), address: 'Somewhere else' },
      ],
    });
    const { searches } = await readForceGround([MAX], { now: NOW });
    expect(searches[0].seen).toEqual({ at: min(40).toISOString(), lat: 30.272, lng: -97.738, address: '4100 Burnet Rd, Austin, TX', fresh: true });
    // A sighting the owner said was not the pet is not asked for.
    expect(prisma.caseSighting.findMany.mock.calls[0][0].where.OR).toEqual([{ witnessState: null }, { witnessState: { not: 'NOT_THE_PET' } }]);
  });

  test('only the newest searches are drawn, and a pet with no place is left out', async () => {
    given({});
    const many = Array.from({ length: GROUND_SEARCHES_MAX + 4 }, (_, i) => ({ id: `c${i}`, caseNumber: `N-${i}`, name: `Pet ${i}`, lat: 30 + i / 100, lng: -97 }));
    const { searches } = await readForceGround([{ id: 'nowhere', caseNumber: 'X', name: 'Nowhere', lat: null, lng: null }, ...many], { now: NOW });
    expect(searches).toHaveLength(GROUND_SEARCHES_MAX);
    expect(searches.map((s) => s.caseId)).not.toContain('nowhere');
    expect(await readForceGround([], { now: NOW })).toEqual({ searches: [], goal: { fresh: 0, total: 0 } });
  });
});

describe('the page is public, so the read changes nothing', () => {
  test('no row is made, changed or removed', async () => {
    given({ zones: rows(MAX.id, { visits: { west: [open('Dana', 500)] } }) });
    await readForceGround([MAX], { withNames: true, now: NOW });
    for (const model of Object.values(prisma)) {
      for (const write of ['create', 'createMany', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany']) expect(model[write]).not.toHaveBeenCalled();
    }
  });

  test('the source does not call what makes areas or ends visits', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'app/lib/forceGround.js'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code).not.toMatch(/ensureZones|sweepStaleVisits|readZones|\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(/);
  });
});
