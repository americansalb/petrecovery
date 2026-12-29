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
import { CIRCLES, RING, areasOf, heartOf, heldFor, rankAreas } from '@/app/lib/searchCircle';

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

describe('the area a search would give the next person', () => {
  // Founder, 2026-12-27: "where recommended searches are". The force's page names this area on its main button
  // and in "Where to search next", so it has to be the one the pet's own page then opens.
  const all = Object.fromEntries(areasOf(CIRCLES.DOG, { widened: false }).map((a) => [a.key, min(30)]));

  test('an area nobody has searched, by the search\'s own order', async () => {
    given({ zones: rows(MAX.id) });
    const { searches } = await readForceGround([MAX], { now: NOW });
    const { next } = searches[0];
    const board = rankAreas(rows(MAX.id).filter((r) => r.ring !== RING.OUTER).map((r) => ({ ...r, status: 'UNSEARCHED', on: 0, coming: 0, mine: false, full: false, priority: 0 })));
    expect(searches[0].areas.map((a) => a.key)).toContain(next.key);
    expect(next).toMatchObject({ seen: false, line: 'Not searched yet', needs: true });
    expect(next.ring).not.toBe(RING.OUTER);
    expect(board.length).toBeGreaterThan(0);
  });

  test('the one side left when the rest were searched, and never one someone has taken while another is free', async () => {
    const { south, ...others } = all;
    given({ zones: rows(MAX.id, { searchedAt: others, visits: { west: [open('Dana', 12)] } }) });
    const { searches } = await readForceGround([MAX], { withNames: true, now: NOW });
    expect(south).toBeTruthy();
    expect(searches[0].next).toMatchObject({ key: 'south', name: 'South side', line: 'Not searched yet', needs: true });
    // Who took an area is never in what names the next one.
    expect(JSON.stringify(searches[0].next)).not.toContain('Dana');
  });

  test('once every area has been searched, the one searched longest ago, said with when', async () => {
    const when = { ...all, east: min(600) };
    given({ zones: rows(MAX.id, { searchedAt: when }) });
    const { searches } = await readForceGround([MAX], { now: NOW });
    expect(searches[0].next).toMatchObject({ key: 'east', needs: false });
    expect(searches[0].next.line).toMatch(/^(Last searched|Searched) 10 hours ago$/);
    expect(searches[0].next.searchedAt).toBe(min(600).toISOString());
  });

  test('a place the pet was seen lately that nobody has gone to comes first, and one the owner set off for does not', async () => {
    const seenRow = (id) => ({ ...rows(MAX.id)[0], id: `${MAX.id}-seen-${id}`, key: `seen-${id}`, name: 'Where Max was seen', ring: RING.SEEN, sightingId: id, fromMeters: 0, toMeters: 150, centerLatitude: 30.272, centerLongitude: -97.738, heartLatitude: 30.272, heartLongitude: -97.738 });
    const sighting = (more = {}) => ({ id: 's2', missionId: MAX.id, latitude: 30.272, longitude: -97.738, sightedAt: min(40), address: '4100 Burnet Rd, Austin, TX', ownerGoingAt: null, ...more });
    given({ zones: [...rows(MAX.id), seenRow('s2')], sightings: [sighting()] });
    let { searches } = await readForceGround([MAX], { now: NOW });
    expect(searches[0].next).toMatchObject({ key: 'seen-s2', seen: true, needs: true, seenAt: min(40).toISOString() });
    expect(searches[0].next.line).toBe('Seen 40 minutes ago. Nobody has gone there yet');
    // The read asks when the owner said they were going, which is what gives the circle its one person.
    expect(prisma.caseSighting.findMany.mock.calls[0][0].select.ownerGoingAt).toBe(true);

    given({ zones: [...rows(MAX.id), seenRow('s2')], sightings: [sighting({ ownerGoingAt: min(5) })] });
    ({ searches } = await readForceGround([MAX], { now: NOW }));
    expect(searches[0].next.seen).toBe(false);
  });

  test('a search nobody has opened has no area to name', async () => {
    given({ zones: [] });
    const { searches } = await readForceGround([MAX], { now: NOW });
    expect(searches[0].started).toBe(false);
    expect(searches[0].next).toBeNull();
  });
});

describe('a sighting\'s circle is on this ground only while the search\'s board has it', () => {
  // Found on 2026-12-28, driving the page: with more sightings than the board keeps circles for, the force's page
  // named a circle the board had dropped ("Slide to go to the sighting"), and the pet's page, not finding it,
  // gave the person another area. The page keeps a circle by the board's own rule now: the newest few fresh
  // sightings near the search (app/lib/searchZones.js, `freshOf` and `circleSightings`), or one someone has.
  const NEAR = { lat: 30.272, lng: -97.738 };
  const circleRow = (id, at = NEAR) => ({ ...rows(MAX.id)[0], id: `${MAX.id}-seen-${id}`, key: `seen-${id}`, name: 'Where Max was seen', ring: RING.SEEN, sightingId: id, fromMeters: 0, toMeters: 150, centerLatitude: at.lat, centerLongitude: at.lng, heartLatitude: at.lat, heartLongitude: at.lng });
  const seenRow = (id, minutesAgo, more = {}) => ({ id, missionId: MAX.id, latitude: NEAR.lat, longitude: NEAR.lng, sightedAt: min(minutesAgo), address: '4100 Burnet Rd, Austin, TX', ownerGoingAt: null, ...more });
  const circlesOf = (search) => search.areas.filter((a) => a.ring === RING.SEEN).map((a) => a.key).sort();

  test('with more fresh sightings than the board keeps circles for, the oldest one\'s circle is not drawn or named', async () => {
    // The owner has set off for each of the three newest, so each has its one person. Nobody has the fourth.
    const going = { ownerGoingAt: min(2) };
    const sightings = [seenRow('s4', 10, going), seenRow('s3', 20, going), seenRow('s2', 30, going), seenRow('s1', 40)];
    given({ zones: [...rows(MAX.id), ...['s4', 's3', 's2', 's1'].map((id) => circleRow(id))], sightings });
    const { searches } = await readForceGround([MAX], { now: NOW });
    expect(circlesOf(searches[0])).toEqual(['seen-s2', 'seen-s3', 'seen-s4']);
    // The area named is one the board would give: before, it was 'seen-s1', which the board does not have.
    expect(searches[0].next).toMatchObject({ seen: false, line: 'Not searched yet' });
    expect(searches[0].areas.map((a) => a.key)).toContain(searches[0].next.key);
  });

  test('a circle made for a sighting far from the search is not drawn or named', async () => {
    // 6 km north: further than anyone is sent to a sighting (SEEN_CIRCLE_REACH_METERS, 5 km).
    const far = { lat: CENTER.lat + 6000 / 111320, lng: CENTER.lng };
    given({ zones: [...rows(MAX.id), circleRow('far', far)], sightings: [seenRow('far', 15, { latitude: far.lat, longitude: far.lng })] });
    const { searches } = await readForceGround([MAX], { now: NOW });
    expect(circlesOf(searches[0])).toEqual([]);
    expect(searches[0].next.seen).toBe(false);
    // It is still the pet's latest sighting, for the pin on the map.
    expect(searches[0].seen).toMatchObject({ lat: far.lat, fresh: true });
  });

  test('a circle someone has stays drawn until they are done, as on the board', async () => {
    const sightings = [seenRow('s4', 10), seenRow('s3', 20), seenRow('s2', 30), seenRow('s1', 40)];
    const held = { ...circleRow('s1'), visits: [open('Dana', 12)] };
    given({ zones: [...rows(MAX.id), circleRow('s4'), circleRow('s3'), circleRow('s2'), held], sightings });
    const { searches } = await readForceGround([MAX], { withNames: true, now: NOW });
    expect(circlesOf(searches[0])).toEqual(['seen-s1', 'seen-s2', 'seen-s3', 'seen-s4']);
    expect(area(searches[0], 'seen-s1').taken).toBeTruthy();
    // A circle is one person's, so the one that is taken is never the area named.
    expect(searches[0].next.key).not.toBe('seen-s1');
  });

  test('a sighting with no place is on no map, and still counts as one the search has read', async () => {
    given({ zones: rows(MAX.id), sightings: [seenRow('nowhere', 5, { latitude: null, longitude: null }), seenRow('s1', 40)] });
    const { searches } = await readForceGround([MAX], { now: NOW });
    expect(searches[0].seen).toMatchObject({ at: min(40).toISOString(), lat: NEAR.lat, fresh: true });
  });

  test('the rule is the board\'s own: this file keeps none of its own', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'app/lib/forceGround.js'), 'utf8');
    expect(src).toMatch(/import \{ zoneForBoard, circleSightings, freshOf \} from '@\/app\/lib\/searchZones';/);
    expect(src).toMatch(/const freshForBoard = freshOf\(seenAll, now\);/);
    expect(src).toMatch(/const circles = new Set\(circleSightings\(freshForBoard, center\)\.map\(\(s\) => s\.id\)\);/);
    expect(src).toMatch(/\.filter\(\(row\) => row\.ring !== RING\.SEEN \|\| circles\.has\(row\.sightingId\) \|\| row\.visits\.length > 0\)/);
    // No window, count or distance of its own for a sighting.
    const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code).not.toMatch(/SIGHTING_PRIORITY_WINDOW_MS|SEEN_CIRCLES_MAX|SEEN_CIRCLE_REACH_METERS|distanceMeters/);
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
